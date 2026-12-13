/*
 * VIS-2 widget "Gartenlicht": all garden lamps in one tile. The picture shows exactly the lamps that are on.
 * Short tap: something on -> all off, otherwise all on. Long press: popup with lamps, groups and run times.
 * Writes only the switch data points of the lamps, <basis>.laufzeiten and <basis>.gruppen; the ioBroker
 * script "gartenlicht" does the timing and confirms both (ack). Shows only confirmed values.
 */
import React from 'react';

import type { RxRenderWidgetProps, RxWidgetInfo, VisRxWidgetProps, VisRxWidgetState } from '@iobroker/types-vis-2';
import type VisRxWidget from '@iobroker/types-vis-2/visRxWidget';

import { GartenBild } from '../components/GartenIcons';
import { GartenPopup, type GartenLampe } from '../components/GartenPopup';
import { Scaled } from '../components/Scaled';
import { TILE_BASE, Tile } from '../components/Tile';
import { ensureWeihnachtStyles } from '../components/WeihnachtIcons';
import {
    lampeText,
    lampWindows,
    parseGartenPlan,
    parseGruppen,
    parseLampen,
    serializeGruppen,
    type GartenPlan,
    type Gruppe,
    type LampeConfig,
} from '../lib/gartenlicht';
import { ACK_TIMEOUT_MS } from '../lib/model';
import { ensureStyles, v } from '../lib/theme';
import { MOTION_FIELDS, PREFIX, SET_INFO, motionClass } from '../lib/vis';
import { StateWatcher } from '../lib/watch';
import { sunsetWeek, weekdayIndex } from '../lib/weihnacht';

const LONG_PRESS_MS = 500;
const BASIS = '0_userdata.0.gartenlicht';
const STATUS = ['hand', 'handBis', 'nachtTimer', 'naechsterStart'] as const;

interface GartenRxData {
    basis: string;
    label: string;
    lampen: string;
    animation: string;
    animationStufe: string;
    nachtAus: boolean;
}

interface GartenState extends VisRxWidgetState {
    /** lamps whose command waits for the confirmation: wanted value */
    zhWanted: Record<string, boolean>;
    zhUnconfirmed: Record<string, boolean>;
    /** data points (laufzeiten, gruppen) waiting for the script */
    zhSaving: string[];
    zhFailed: boolean;
    zhPress: boolean;
    zhPopup: boolean;
    zhNow: number;
    zhLat: number | null;
    zhLon: number | null;
}

const onlineId = (l: LampeConfig): string =>
    /\.Relay\d\.Switch$/.test(l.oid) ? l.oid.replace(/\.Relay\d\.Switch$/, '.online') : '';

export default class ZuhauseGartenlicht extends (window.visRxWidget as typeof VisRxWidget)<GartenRxData, GartenState> {
    private watcher?: StateWatcher;
    private longTimer?: ReturnType<typeof setTimeout>;
    private clock?: ReturnType<typeof setInterval>;
    private timers = new Map<string, ReturnType<typeof setTimeout>>();
    /** last confirmed values: while a command waits for its ack, the tile keeps showing these */
    private confirmed = new Map<string, ioBroker.StateValue>();
    /** data point -> written JSON and whether our unconfirmed write was already seen */
    private writes = new Map<string, { json: string; seen: boolean }>();

    constructor(props: VisRxWidgetProps) {
        super(props);
        this.state = {
            ...this.state,
            zhWanted: {},
            zhUnconfirmed: {},
            zhSaving: [],
            zhFailed: false,
            zhPress: false,
            zhPopup: false,
            zhNow: Date.now(),
            zhLat: null,
            zhLon: null,
        };
    }

    static getWidgetInfo(): RxWidgetInfo {
        return {
            id: 'tplZuhauseGartenlicht',
            ...SET_INFO,
            visName: 'ZuhauseGartenlicht',
            visWidgetLabel: 'garten_label',
            visAttrs: [
                {
                    name: 'common',
                    label: 'group_common',
                    fields: [
                        {
                            name: 'basis',
                            type: 'text',
                            label: 'garten_base',
                            tooltip: 'garten_base_tip',
                            default: BASIS,
                        },
                        { name: 'label', type: 'text', label: 'garten_name', default: 'Gartenlicht' },
                        {
                            name: 'lampen',
                            type: 'text',
                            label: 'garten_lamps',
                            tooltip: 'garten_lamps_tip',
                            default: '[]',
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
        return ZuhauseGartenlicht.getWidgetInfo();
    }

    static getI18nPrefix(): string {
        return PREFIX;
    }

    componentDidMount(): void {
        super.componentDidMount();
        ensureStyles();
        ensureWeihnachtStyles(); // ring of the long press
        this.watcher = new StateWatcher(this.props.context.socket, this.onStates);
        this.watch();
        this.clock = setInterval(() => this.setState({ zhNow: Date.now() }), 30_000);
        void this.loadLocation();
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

    /** coordinates of the ioBroker system for the sunset shown in the popup */
    private async loadLocation(): Promise<void> {
        try {
            const obj = await this.props.context.socket.getObject('system.config');
            const lat = Number(obj?.common?.latitude);
            const lon = Number(obj?.common?.longitude);
            if (Number.isFinite(lat) && Number.isFinite(lon) && (lat || lon)) {
                this.setState({ zhLat: lat, zhLon: lon });
            }
        } catch {
            // no location: the popup shows "sunset ± min" without the time
        }
    }

    // ---------------------------------------------------------------- data points

    private lampen(): LampeConfig[] {
        return parseLampen(this.state.rxData.lampen);
    }

    private id(dp: string): string {
        return `${(this.state.rxData.basis || BASIS).trim().replace(/\.$/, '')}.${dp}`;
    }

    private watch(): void {
        const ids = [this.id('laufzeiten'), this.id('gruppen')];
        for (const l of this.lampen()) {
            ids.push(l.oid, onlineId(l), ...STATUS.map(s => this.id(`${l.key}.${s}`)));
        }
        void this.watcher?.watch(ids.filter(Boolean));
    }

    /** last confirmed value of a data point, undefined = none seen yet */
    private ack(id: string): ioBroker.StateValue | undefined {
        const s = id ? this.watcher?.snapshot(id) : undefined;
        if (s?.ack) {
            this.confirmed.set(id, s.val);
        }
        return this.confirmed.get(id);
    }

    private on(l: LampeConfig): boolean {
        return this.ack(l.oid) === true;
    }

    private online(l: LampeConfig): boolean {
        // the first answer is still missing: no warning yet
        return this.ack(onlineId(l)) !== false;
    }

    private onStates = (): void => {
        for (const [dp, w] of this.writes) {
            const s = this.watcher?.snapshot(this.id(dp));
            if (s && !s.ack) {
                w.seen = true;
            } else if (s && (w.seen || s.val === w.json)) {
                this.writes.delete(dp);
            }
        }
        this.setState(s => {
            const wanted = { ...s.zhWanted };
            const unconfirmed = { ...s.zhUnconfirmed };
            for (const l of this.lampen()) {
                const snap = this.watcher?.snapshot(l.oid);
                if (!snap?.ack) {
                    continue;
                }
                if (wanted[l.key] === snap.val) {
                    delete wanted[l.key];
                }
                if (!(l.key in wanted)) {
                    delete unconfirmed[l.key];
                }
            }
            return {
                zhWanted: wanted,
                zhUnconfirmed: unconfirmed,
                zhSaving: s.zhSaving.filter(dp => this.writes.has(dp)),
                zhNow: Date.now(),
            };
        });
    };

    private after(key: string, ms: number, fn: () => void): void {
        clearTimeout(this.timers.get(key));
        this.timers.set(key, setTimeout(fn, ms));
    }

    // ---------------------------------------------------------------- actions

    private switchLamps = (keys: string[], on: boolean): void => {
        if (this.props.editMode) {
            return;
        }
        // lamps that already are in the wanted state are left alone: no needless command
        const todo = this.lampen().filter(l => keys.includes(l.key) && this.online(l) && this.on(l) !== on);
        if (!todo.length) {
            return;
        }
        this.setState(s => {
            const wanted = { ...s.zhWanted };
            const unconfirmed = { ...s.zhUnconfirmed };
            for (const l of todo) {
                wanted[l.key] = on;
                delete unconfirmed[l.key];
            }
            return { zhWanted: wanted, zhUnconfirmed: unconfirmed };
        });
        for (const l of todo) {
            this.props.context.setValue(l.oid, on);
            this.after(l.key, ACK_TIMEOUT_MS, () =>
                this.setState(s => {
                    if (!(l.key in s.zhWanted)) {
                        return null;
                    }
                    const wanted = { ...s.zhWanted };
                    delete wanted[l.key];
                    return { zhWanted: wanted, zhUnconfirmed: { ...s.zhUnconfirmed, [l.key]: true } };
                }),
            );
        }
    };

    private save(dp: 'laufzeiten' | 'gruppen', json: string): void {
        if (this.props.editMode) {
            return;
        }
        this.writes.set(dp, { json, seen: false });
        this.setState(s => ({ zhSaving: [...s.zhSaving.filter(x => x !== dp), dp], zhFailed: false }));
        this.props.context.setValue(this.id(dp), json);
        this.after(dp, ACK_TIMEOUT_MS * 2, () => {
            if (this.writes.delete(dp)) {
                this.setState(s => ({ zhSaving: s.zhSaving.filter(x => x !== dp), zhFailed: true }));
            }
        });
    }

    private savePlan = (plan: GartenPlan): void => this.save('laufzeiten', JSON.stringify(plan));
    private saveGroups = (gruppen: Gruppe[]): void => this.save('gruppen', serializeGruppen(gruppen));
    private closePopup = (): void => this.setState({ zhPopup: false });

    private tapAll(): void {
        if (Object.keys(this.state.zhWanted).length) {
            return; // the last command still runs
        }
        const lampen = this.lampen();
        this.switchLamps(
            lampen.map(l => l.key),
            !lampen.some(l => this.on(l)),
        );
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
            this.tapAll();
        }
    };

    private onKeyDown = (e: React.KeyboardEvent): void => {
        if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
            e.preventDefault();
            this.tapAll();
        }
    };

    // ---------------------------------------------------------------- render

    private renderPopup(lampen: LampeConfig[], now: Date): React.JSX.Element {
        const keys = lampen.map(l => l.key);
        const plan = parseGartenPlan(this.ack(this.id('laufzeiten')), keys);
        const sunsets = sunsetWeek(now, this.state.zhLat, this.state.zhLon);
        const day = weekdayIndex(now);
        const views: GartenLampe[] = lampen.map(l => {
            const st = (dp: (typeof STATUS)[number]): ioBroker.StateValue | undefined =>
                this.ack(this.id(`${l.key}.${dp}`));
            const status = {
                on: this.on(l),
                online: this.online(l),
                hand: st('hand') === true,
                handBis: Number(st('handBis')) || 0,
                nachtTimer: st('nachtTimer') === true,
                naechsterStart: Number(st('naechsterStart')) || 0,
            };
            return {
                ...l,
                on: status.on,
                online: status.online,
                pending: l.key in this.state.zhWanted,
                unconfirmed: !!this.state.zhUnconfirmed[l.key],
                status: lampeText(status, lampWindows(plan, l.key, day, sunsets[day]), now),
            };
        });
        return (
            <GartenPopup
                lampen={views}
                plan={plan}
                gruppen={parseGruppen(this.ack(this.id('gruppen')), keys)}
                saving={this.state.zhSaving.length > 0}
                failed={this.state.zhFailed}
                sunsets={sunsets}
                now={now}
                onSwitch={this.switchLamps}
                onSave={this.savePlan}
                onGroups={this.saveGroups}
                onClose={this.closePopup}
            />
        );
    }

    renderWidgetBody(props: RxRenderWidgetProps): React.JSX.Element {
        super.renderWidgetBody(props);
        const d = this.state.rxData;
        const now = new Date(this.state.zhNow);
        const lampen = this.lampen();
        const ons = lampen.map(l => this.on(l));
        const count = ons.filter(Boolean).length;
        const offline = lampen.filter(l => !this.online(l));
        const name = d.label || 'Gartenlicht';
        const text = !count ? 'aus' : count === lampen.length ? 'alle an' : `${count} von ${lampen.length} an`;
        const pending = Object.keys(this.state.zhWanted).length > 0;

        return (
            <Scaled base={TILE_BASE}>
                {scale => (
                    <>
                        <Tile
                            look={offline.length ? 'warn' : count ? 'switch-on' : 'switch-off'}
                            label={name}
                            ariaLabel={`${name}: ${text}`}
                            title={offline.length ? `${offline.map(l => l.name).join(', ')}: kein Empfang` : text}
                            icon={
                                <GartenBild
                                    lampen={lampen}
                                    on={ons}
                                />
                            }
                            overlay={
                                <>
                                    {count && count < lampen.length && !pending ? (
                                        <span style={{ position: 'absolute', right: 7, top: 5, fontSize: 11 }}>
                                            {count}/{lampen.length}
                                        </span>
                                    ) : null}
                                    {this.state.zhPress ? (
                                        <span
                                            style={{
                                                position: 'absolute',
                                                inset: 0,
                                                borderRadius: v('radius-tile'),
                                                border: `2px solid ${count ? '#fff' : v('sw-on')}`,
                                                pointerEvents: 'none',
                                                animation: `zh-wn-press ${LONG_PRESS_MS}ms linear forwards`,
                                            }}
                                        />
                                    ) : null}
                                </>
                            }
                            clickable={!this.props.editMode}
                            noReception={offline.length > 0}
                            pending={pending}
                            unconfirmed={Object.keys(this.state.zhUnconfirmed).length > 0}
                            levelClass={motionClass(d.animationStufe, d.nachtAus, now)}
                            scale={scale}
                            onPointerDown={this.onPointerDown}
                            onPointerUp={this.onPointerUp}
                            onPointerLeave={this.cancelPress}
                            onPointerCancel={this.cancelPress}
                            onKeyDown={this.props.editMode ? undefined : this.onKeyDown}
                        />
                        {this.state.zhPopup && !this.props.editMode && lampen.length
                            ? this.renderPopup(lampen, now)
                            : null}
                    </>
                )}
            </Scaled>
        );
    }
}
