/*
 * VIS-2 widget "Befeuchter": humidifier behind a smart plug, controlled by the ioBroker script "luftbefeuchter".
 * Short tap: writes <basis>.tippen (the script starts the last menu setting, or switches off).
 * Empty water tank: red tile "Tank leer", a tap does nothing, the notice stands only in the popup.
 * Long press: popup with Aus / An / Auto, run time or auto settings, humidity ring.
 * The widget writes wishes with ack:false and shows only values the script confirmed (ack:true).
 */
import React from 'react';

import type { RxRenderWidgetProps, RxWidgetInfo, VisRxWidgetProps, VisRxWidgetState } from '@iobroker/types-vis-2';
import type VisRxWidget from '@iobroker/types-vis-2/visRxWidget';

import { BefeuchterBild, BefeuchterPopup, ensureBefeuchterStyles } from '../components/BefeuchterPopup';
import { Scaled } from '../components/Scaled';
import { TILE_BASE, Tile } from '../components/Tile';
import { ensureWeihnachtStyles } from '../components/WeihnachtIcons';
import { asModus, kachelZeile, type BefModus, type BefStatus } from '../lib/befeuchter';
import { ACK_TIMEOUT_MS } from '../lib/model';
import { ensureStyles, v } from '../lib/theme';
import { MOTION_FIELDS, PREFIX, SET_INFO, motionClass } from '../lib/vis';
import { StateWatcher } from '../lib/watch';

const LONG_PRESS_MS = 500;
const BASIS = '0_userdata.0.luftbefeuchter';
/** states of the script the widget reads */
const DPS = [
    'modus',
    'laeuft',
    'laufzeitMin',
    'timerBis',
    'ziel',
    'grund',
    'empfangSteckdose',
    'empfangSensor',
    'nachtruhe',
    'fensterPause',
    'letzte',
    'heuteSek',
    'tankLeer',
    'tankSeit',
    'tankPruefung',
    'aufgefuellt',
    // only for the confirmation of a tap
    'tippen',
] as const;
/** states the widget writes */
type Wunsch = 'modus' | 'laufzeitMin' | 'ziel' | 'nachtruhe' | 'fensterPause' | 'tippen' | 'aufgefuellt';

interface BefRxData {
    basis: string;
    label: string;
    oidFeuchte: string;
    oidTemperatur: string;
    fensterText: string;
    animation: string;
    animationStufe: string;
    nachtAus: boolean;
}

interface BefState extends VisRxWidgetState {
    /** wishes waiting for the script */
    zhWait: Wunsch[];
    zhFailed: boolean;
    zhPress: boolean;
    zhPopup: boolean;
    zhNow: number;
}

export default class ZuhauseBefeuchter extends (window.visRxWidget as typeof VisRxWidget)<BefRxData, BefState> {
    private watcher?: StateWatcher;
    private longTimer?: ReturnType<typeof setTimeout>;
    private clock?: ReturnType<typeof setInterval>;
    private timers = new Map<string, ReturnType<typeof setTimeout>>();
    private confirmed = new Map<string, ioBroker.StateValue>();
    /** wish -> whether our unconfirmed write was seen already */
    private writes = new Map<Wunsch, { val: ioBroker.StateValue; seen: boolean }>();

    constructor(props: VisRxWidgetProps) {
        super(props);
        this.state = { ...this.state, zhWait: [], zhFailed: false, zhPress: false, zhPopup: false, zhNow: Date.now() };
    }

    static getWidgetInfo(): RxWidgetInfo {
        return {
            id: 'tplZuhauseBefeuchter',
            ...SET_INFO,
            visName: 'ZuhauseBefeuchter',
            visWidgetLabel: 'bef_label',
            visAttrs: [
                {
                    name: 'common',
                    label: 'group_common',
                    fields: [
                        { name: 'basis', type: 'text', label: 'bef_base', tooltip: 'bef_base_tip', default: BASIS },
                        { name: 'label', type: 'text', label: 'bef_name', default: 'Befeuchter' },
                        { name: 'oidFeuchte', type: 'id', label: 'bef_oid_humidity' },
                        { name: 'oidTemperatur', type: 'id', label: 'bef_oid_temperature' },
                        {
                            name: 'fensterText',
                            type: 'text',
                            label: 'bef_windows',
                            tooltip: 'bef_windows_tip',
                            default: '',
                        },
                    ],
                },
                { name: 'motion', label: 'group_animation', fields: MOTION_FIELDS },
            ],
            visDefaultStyle: { width: TILE_BASE, height: TILE_BASE },
            visPrev: 'widgets/vis-2-widgets-zuhause/img/prev-kachel.png',
        };
    }

    // Do not delete: VIS-2 reads the widget configuration through the instance
    // eslint-disable-next-line class-methods-use-this
    getWidgetInfo(): RxWidgetInfo {
        return ZuhauseBefeuchter.getWidgetInfo();
    }

    static getI18nPrefix(): string {
        return PREFIX;
    }

    componentDidMount(): void {
        super.componentDidMount();
        ensureStyles();
        ensureWeihnachtStyles(); // ring of the long press
        ensureBefeuchterStyles();
        this.watcher = new StateWatcher(this.props.context.socket, this.onStates);
        this.watch();
        this.clock = setInterval(() => this.setState({ zhNow: Date.now() }), 20_000);
    }

    onRxDataChanged(): void {
        this.watch();
    }

    componentWillUnmount(): void {
        clearTimeout(this.longTimer);
        this.timers.forEach(t => clearTimeout(t));
        clearInterval(this.clock);
        this.watcher?.stop();
        super.componentWillUnmount();
    }

    // ---------------------------------------------------------------- data points

    private id(dp: string): string {
        return `${(this.state.rxData.basis || BASIS).trim().replace(/\.$/, '')}.${dp}`;
    }

    private watch(): void {
        const d = this.state.rxData;
        const ids = [...DPS.map(dp => this.id(dp)), d.oidFeuchte, d.oidTemperatur];
        void this.watcher?.watch(ids.filter(Boolean));
    }

    /** last confirmed value, undefined = none seen yet */
    private ack(id: string): ioBroker.StateValue | undefined {
        const s = id ? this.watcher?.snapshot(id) : undefined;
        if (s?.ack) {
            this.confirmed.set(id, s.val);
        }
        return this.confirmed.get(id);
    }

    private num(id: string): number | null {
        const x = this.ack(id);
        const n = typeof x === 'number' ? x : typeof x === 'string' && x !== '' ? Number(x) : NaN;
        return Number.isFinite(n) ? n : null;
    }

    private status(): BefStatus {
        const d = this.state.rxData;
        return {
            modus: asModus(this.ack(this.id('modus'))),
            laeuft: this.ack(this.id('laeuft')) === true,
            rh: d.oidFeuchte ? this.num(d.oidFeuchte) : null,
            laufzeitMin: this.num(this.id('laufzeitMin')) ?? 60,
            timerBis: this.num(this.id('timerBis')) ?? 0,
            ziel: this.num(this.id('ziel')) ?? 50,
            grund: String(this.ack(this.id('grund')) ?? ''),
            // the first answer is still missing: no warning yet
            empfangSteckdose: this.ack(this.id('empfangSteckdose')) !== false,
            empfangSensor: this.ack(this.id('empfangSensor')) !== false,
            tankLeer: this.ack(this.id('tankLeer')) === true,
            tankSeit: this.num(this.id('tankSeit')) ?? 0,
            tankPruefung: this.ack(this.id('tankPruefung')) === true,
        };
    }

    private onStates = (): void => {
        for (const [dp, w] of this.writes) {
            const s = this.watcher?.snapshot(this.id(dp));
            if (s && !s.ack) {
                w.seen = true;
            } else if (s && (w.seen || s.val === w.val)) {
                this.writes.delete(dp);
                clearTimeout(this.timers.get(dp));
            }
        }
        this.setState(s => ({ zhWait: s.zhWait.filter(dp => this.writes.has(dp)), zhNow: Date.now() }));
    };

    // ---------------------------------------------------------------- actions

    private wish(dp: Wunsch, val: ioBroker.StateValue): void {
        if (this.props.editMode) {
            return;
        }
        this.writes.set(dp, { val, seen: false });
        this.setState(s => ({ zhWait: [...s.zhWait.filter(x => x !== dp), dp], zhFailed: false }));
        this.props.context.setValue(this.id(dp), val);
        clearTimeout(this.timers.get(dp));
        this.timers.set(
            dp,
            setTimeout(() => {
                if (this.writes.delete(dp)) {
                    this.setState(s => ({ zhWait: s.zhWait.filter(x => x !== dp), zhFailed: true }));
                }
            }, ACK_TIMEOUT_MS * 2),
        );
    }

    private tap(): void {
        const s = this.status();
        if (this.state.zhWait.length || !s.empfangSteckdose || s.tankLeer) {
            return; // the last wish still runs, the plug cannot switch, or there is no water
        }
        this.wish('tippen', true);
    }

    private onPointerDown = (e: React.PointerEvent): void => {
        if (this.props.editMode || e.button > 0) {
            return;
        }
        clearTimeout(this.longTimer);
        this.setState({ zhPress: true });
        this.longTimer = setTimeout(() => {
            this.longTimer = undefined;
            this.setState({ zhPopup: true, zhPress: false });
        }, LONG_PRESS_MS);
    };

    private cancelPress = (): void => {
        clearTimeout(this.longTimer);
        this.longTimer = undefined;
        if (this.state.zhPress) {
            this.setState({ zhPress: false });
        }
    };

    private onPointerUp = (): void => {
        const short = this.longTimer !== undefined;
        this.cancelPress();
        if (short) {
            this.tap();
        }
    };

    private onKeyDown = (e: React.KeyboardEvent): void => {
        if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
            e.preventDefault();
            this.tap();
        }
    };

    private closePopup = (): void => this.setState({ zhPopup: false });

    // ---------------------------------------------------------------- render

    renderWidgetBody(props: RxRenderWidgetProps): React.JSX.Element {
        super.renderWidgetBody(props);
        const d = this.state.rxData;
        const now = this.state.zhNow;
        const s = this.status();
        const name = d.label || 'Befeuchter';
        const zeile = kachelZeile(s, now);
        const keinEmpfang = !s.empfangSteckdose || !s.empfangSensor;
        const pending = this.state.zhWait.length > 0;
        const title = !s.empfangSteckdose
            ? 'Steckdose: kein Empfang'
            : !s.empfangSensor
              ? 'Thermometer: keine Daten'
              : s.tankLeer
                ? 'Wassertank leer'
                : `${name}: ${s.laeuft ? 'läuft' : 'aus'}`;

        return (
            <Scaled base={TILE_BASE}>
                {scale => (
                    <>
                        <Tile
                            look={s.tankLeer ? 'warn' : s.laeuft ? 'switch-on' : 'switch-off'}
                            label={name}
                            sub={zeile}
                            ariaLabel={
                                s.tankLeer
                                    ? `${name}: Wassertank leer`
                                    : `${name}: ${s.laeuft ? 'läuft' : 'aus'}, ${zeile}`
                            }
                            title={title}
                            icon={
                                <BefeuchterBild
                                    on={s.laeuft}
                                    leer={s.tankLeer}
                                />
                            }
                            overlay={
                                this.state.zhPress ? (
                                    <span
                                        style={{
                                            position: 'absolute',
                                            inset: 0,
                                            borderRadius: v('radius-tile'),
                                            border: `2px solid ${s.laeuft ? '#fff' : v('sw-on')}`,
                                            pointerEvents: 'none',
                                            animation: `zh-wn-press ${LONG_PRESS_MS}ms linear forwards`,
                                        }}
                                    />
                                ) : null
                            }
                            clickable={!this.props.editMode}
                            noReception={keinEmpfang}
                            pending={pending}
                            unconfirmed={this.state.zhFailed}
                            levelClass={motionClass(d.animationStufe, d.nachtAus, new Date(now))}
                            scale={scale}
                            onPointerDown={this.onPointerDown}
                            onPointerUp={this.onPointerUp}
                            onPointerLeave={this.cancelPress}
                            onPointerCancel={this.cancelPress}
                            onKeyDown={this.props.editMode ? undefined : this.onKeyDown}
                        />
                        {this.state.zhPopup && !this.props.editMode ? (
                            <BefeuchterPopup
                                title={name}
                                status={s}
                                letzte={String(this.ack(this.id('letzte')) ?? 'an')}
                                nachtruhe={this.ack(this.id('nachtruhe')) !== false}
                                fensterPause={this.ack(this.id('fensterPause')) !== false}
                                fensterText={d.fensterText || 'Fensterkontakte aus dem Skript'}
                                temperatur={d.oidTemperatur ? this.num(d.oidTemperatur) : null}
                                heuteSek={this.num(this.id('heuteSek')) ?? 0}
                                pending={pending}
                                failed={this.state.zhFailed}
                                now={now}
                                onModus={(m: BefModus) => this.wish('modus', m)}
                                onLaufzeit={min => this.wish('laufzeitMin', min)}
                                onZiel={z => this.wish('ziel', z)}
                                onNachtruhe={an => this.wish('nachtruhe', an)}
                                onFensterPause={an => this.wish('fensterPause', an)}
                                onAufgefuellt={() => this.wish('aufgefuellt', true)}
                                onClose={this.closePopup}
                            />
                        ) : null}
                    </>
                )}
            </Scaled>
        );
    }
}
