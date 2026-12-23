/*
 * VIS-2 widget "Urlaub": vacation mode, controlled by the ioBroker script "urlaub".
 * A tap opens the popup: start, return, switch on. Ending needs the PIN: the widget only asks for the PIN dialog
 * (target "urlaub"), the PIN script checks it and tells the vacation script.
 * The widget writes wishes with ack:false and shows only values the script confirmed (ack:true).
 */
import React from 'react';

import type { RxRenderWidgetProps, RxWidgetInfo, VisRxWidgetProps, VisRxWidgetState } from '@iobroker/types-vis-2';
import type VisRxWidget from '@iobroker/types-vis-2/visRxWidget';

import { PinPad } from '../components/Overlays';
import { Scaled } from '../components/Scaled';
import { TILE_BASE, Tile } from '../components/Tile';
import { Schneekugel, UrlaubPopup, ensureUrlaubStyles } from '../components/UrlaubPopup';
import { ACK_TIMEOUT_MS, PIN_DIGITS_DEFAULT } from '../lib/model';
import { ensureStyles, v } from '../lib/theme';
import { asPhase, istSommer, kachelZeile, laeuft, phaseText, reihenfolge, type UrlaubPhase } from '../lib/urlaub';
import { MOTION_FIELDS, PIN_DEFAULTS, PREFIX, SET_INFO, motionClass, requestPin } from '../lib/vis';
import { StateWatcher } from '../lib/watch';

const BASIS = '0_userdata.0.urlaub';
const PIN_ZIEL = 'urlaub';
const SCHUETTEL_MS = 1200;
/** states of the script the widget reads */
const DPS = [
    'status',
    'start',
    'rueckkehr',
    'fenster',
    'kamerasAus',
    'meldung',
    'schaltenAktiv',
    // only for the confirmation of "switch on"
    'ein',
] as const;
type Wunsch = 'start' | 'rueckkehr' | 'ein';

interface UrlaubRxData {
    basis: string;
    label: string;
    animation: string;
    animationStufe: string;
    nachtAus: boolean;
}

interface UrlaubState extends VisRxWidgetState {
    /** wishes waiting for the script, the first one is sent */
    zhQueue: { dp: Wunsch; val: number | boolean }[];
    zhFailed: boolean;
    zhPopup: boolean;
    /** a wish was answered since the popup opened: show the script's message */
    zhAntwort: boolean;
    zhPin: boolean;
    zhStart: boolean;
    zhNow: number;
}

export default class ZuhauseUrlaub extends (window.visRxWidget as typeof VisRxWidget)<UrlaubRxData, UrlaubState> {
    private watcher?: StateWatcher;
    private clock?: ReturnType<typeof setInterval>;
    private ackTimer?: ReturnType<typeof setTimeout>;
    private startTimer?: ReturnType<typeof setTimeout>;
    private confirmed = new Map<string, ioBroker.StateValue>();
    /** the wish on its way and whether our unconfirmed write was seen already */
    private unterwegs?: { dp: Wunsch; val: ioBroker.StateValue; seen: boolean };
    private lastPhase?: UrlaubPhase;

    constructor(props: VisRxWidgetProps) {
        super(props);
        this.state = {
            ...this.state,
            zhQueue: [],
            zhFailed: false,
            zhPopup: false,
            zhAntwort: false,
            zhPin: false,
            zhStart: false,
            zhNow: Date.now(),
        };
    }

    static getWidgetInfo(): RxWidgetInfo {
        return {
            id: 'tplZuhauseUrlaub',
            ...SET_INFO,
            visName: 'ZuhauseUrlaub',
            visWidgetLabel: 'urlaub_label',
            visAttrs: [
                {
                    name: 'common',
                    label: 'group_common',
                    fields: [
                        {
                            name: 'basis',
                            type: 'text',
                            label: 'urlaub_base',
                            tooltip: 'urlaub_base_tip',
                            default: BASIS,
                        },
                        { name: 'label', type: 'text', label: 'urlaub_name', default: 'Urlaub' },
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
        return ZuhauseUrlaub.getWidgetInfo();
    }

    static getI18nPrefix(): string {
        return PREFIX;
    }

    componentDidMount(): void {
        super.componentDidMount();
        ensureStyles();
        ensureUrlaubStyles();
        this.watcher = new StateWatcher(this.props.context.socket, this.onStates);
        this.watch();
        this.clock = setInterval(() => this.setState({ zhNow: Date.now() }), 20_000);
    }

    onRxDataChanged(): void {
        this.watch();
    }

    componentWillUnmount(): void {
        clearInterval(this.clock);
        clearTimeout(this.ackTimer);
        clearTimeout(this.startTimer);
        this.watcher?.stop();
        super.componentWillUnmount();
    }

    // ---------------------------------------------------------------- data points

    private id(dp: string): string {
        return `${(this.state.rxData.basis || BASIS).trim().replace(/\.$/, '')}.${dp}`;
    }

    private watch(): void {
        void this.watcher?.watch(DPS.map(dp => this.id(dp)));
    }

    /** last confirmed value, undefined = none seen yet */
    private ack(dp: string): ioBroker.StateValue | undefined {
        const id = this.id(dp);
        const s = this.watcher?.snapshot(id);
        if (s?.ack) {
            this.confirmed.set(id, s.val);
        }
        return this.confirmed.get(id);
    }

    private zeit(dp: 'start' | 'rueckkehr'): number {
        const n = Number(this.ack(dp));
        return Number.isFinite(n) ? n : 0;
    }

    private text(dp: string): string {
        const x = this.ack(dp);
        return typeof x === 'string' ? x : '';
    }

    private onStates = (): void => {
        const phase = asPhase(this.ack('status'));
        // the globe is shaken once when the vacation is switched on or begins, not when the page loads
        if (
            this.lastPhase !== undefined &&
            this.lastPhase !== phase &&
            ((this.lastPhase === 'aus' && phase !== 'aus') || (this.lastPhase === 'geplant' && laeuft(phase)))
        ) {
            clearTimeout(this.startTimer);
            this.setState({ zhStart: true });
            this.startTimer = setTimeout(() => this.setState({ zhStart: false }), SCHUETTEL_MS);
        }
        if (this.ack('status') !== undefined) {
            this.lastPhase = phase;
        }
        const u = this.unterwegs;
        const s = u && this.watcher?.snapshot(this.id(u.dp));
        if (u && s && !s.ack) {
            u.seen = true;
        } else if (u && s && (u.seen || s.val === u.val)) {
            this.unterwegs = undefined;
            clearTimeout(this.ackTimer);
            const rest = this.state.zhQueue.slice(1);
            // a refused time comes back with its old value: do not go on to "switch on"
            const weiter = u.dp === 'ein' || s.val === u.val ? rest : [];
            this.setState({ zhQueue: weiter, zhAntwort: true }, () => this.sende());
        }
        this.setState({ zhNow: Date.now() });
    };

    // ---------------------------------------------------------------- actions

    /** sends the first wish of the queue; the next one follows after its confirmation */
    private sende(): void {
        const w = this.state.zhQueue[0];
        if (!w || this.unterwegs) {
            return;
        }
        this.unterwegs = { ...w, seen: false };
        clearTimeout(this.ackTimer);
        this.ackTimer = setTimeout(() => {
            this.unterwegs = undefined;
            this.setState({ zhQueue: [], zhFailed: true });
        }, ACK_TIMEOUT_MS * 2);
        this.props.context.setValue(this.id(w.dp), w.val);
    }

    private wuensche(zhQueue: UrlaubState['zhQueue']): void {
        if (this.props.editMode || this.state.zhQueue.length) {
            return;
        }
        this.setState({ zhQueue, zhFailed: false, zhAntwort: false }, () => this.sende());
    }

    private onEin = (start: number, rueckkehr: number): void =>
        this.wuensche([
            { dp: 'start', val: start },
            { dp: 'rueckkehr', val: rueckkehr },
            { dp: 'ein', val: true },
        ]);

    private onAendern = (start: number, rueckkehr: number): void => {
        const neu = { start, rueckkehr };
        this.wuensche(
            reihenfolge(start, this.zeit('rueckkehr'))
                .filter(dp => neu[dp] !== this.zeit(dp))
                .map(dp => ({ dp, val: neu[dp] })),
        );
    };

    private onBeenden = (): void => {
        this.setState({ zhPopup: false });
        if (requestPin({ ziel: PIN_ZIEL, titel: this.pinTitel() })) {
            return;
        }
        // no ZuhausePin widget on the page: own pad with the data points of the PIN script
        this.props.context.setValue(PIN_DEFAULTS.oidZiel, PIN_ZIEL);
        this.setState({ zhPin: true });
    };

    private pinTitel(): string {
        return laeuft(asPhase(this.ack('status'))) ? 'Urlaub beenden' : 'Urlaub absagen';
    }

    private open = (): void => {
        if (!this.props.editMode) {
            this.setState({ zhPopup: true, zhAntwort: false, zhFailed: false, zhNow: Date.now() });
        }
    };

    private onKeyDown = (e: React.KeyboardEvent): void => {
        if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
            e.preventDefault();
            this.open();
        }
    };

    private closePopup = (): void => this.setState({ zhPopup: false });

    // ---------------------------------------------------------------- render

    renderWidgetBody(props: RxRenderWidgetProps): React.JSX.Element {
        super.renderWidgetBody(props);
        const d = this.state.rxData;
        const now = this.state.zhNow;
        const phase = asPhase(this.ack('status'));
        const start = this.zeit('start');
        const rueckkehr = this.zeit('rueckkehr');
        const an = laeuft(phase);
        const name = d.label || 'Urlaub';
        const zeile = kachelZeile(phase, start, rueckkehr);
        const pending = this.state.zhQueue.length > 0;

        return (
            <Scaled base={TILE_BASE}>
                {scale => (
                    <>
                        <Tile
                            look={an ? 'switch-on' : 'switch-off'}
                            label=""
                            hideEmptyLabel
                            ariaLabel={`${name}: ${phaseText(phase, start, rueckkehr)}`}
                            title={phaseText(phase, start, rueckkehr)}
                            icon={null}
                            sub={zeile}
                            overlay={
                                <>
                                    <span style={{ position: 'absolute', left: 11.5, top: 10 }}>
                                        <Schneekugel
                                            phase={phase}
                                            sommer={istSommer(new Date(now))}
                                            schuetteln={this.state.zhStart}
                                            flaeche={an ? v('sw-on') : v('sw-off-bg')}
                                            width={63}
                                        />
                                    </span>
                                    {/* same height as the label of the other tiles */}
                                    <span
                                        style={{
                                            position: 'absolute',
                                            left: 4,
                                            right: 4,
                                            top: 53,
                                            textAlign: 'center',
                                            lineHeight: 1.1,
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis',
                                            whiteSpace: 'nowrap',
                                        }}
                                    >
                                        {name}
                                    </span>
                                </>
                            }
                            clickable={!this.props.editMode}
                            pending={pending}
                            unconfirmed={this.state.zhFailed}
                            levelClass={motionClass(
                                d.animation === 'keine' ? 'aus' : d.animationStufe,
                                d.nachtAus,
                                new Date(now),
                            )}
                            scale={scale}
                            onPointerUp={e => e.button <= 0 && this.open()}
                            onKeyDown={this.props.editMode ? undefined : this.onKeyDown}
                        />
                        {this.state.zhPopup && !this.props.editMode ? (
                            <UrlaubPopup
                                title={name}
                                phase={phase}
                                start={start}
                                rueckkehr={rueckkehr}
                                fenster={this.text('fenster')}
                                kamerasAus={this.text('kamerasAus')}
                                meldung={this.state.zhAntwort && !pending ? this.text('meldung') : ''}
                                beobachtung={this.ack('schaltenAktiv') === false}
                                pending={pending}
                                failed={this.state.zhFailed}
                                now={now}
                                onEin={this.onEin}
                                onAendern={this.onAendern}
                                onBeenden={this.onBeenden}
                                onClose={this.closePopup}
                            />
                        ) : null}
                        {this.state.zhPin ? (
                            <PinPad
                                title={this.pinTitel()}
                                hint="PIN eingeben"
                                digits={PIN_DIGITS_DEFAULT}
                                onComplete={entry => this.props.context.setValue(PIN_DEFAULTS.oidEingabe, entry)}
                                onClose={() => this.setState({ zhPin: false })}
                            />
                        ) : null}
                    </>
                )}
            </Scaled>
        );
    }
}
