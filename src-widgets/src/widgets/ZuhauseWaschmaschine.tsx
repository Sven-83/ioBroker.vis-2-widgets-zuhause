/*
 * VIS-2 widget "Waschmaschine": tile + popup for a Home Connect washing machine (adapter homeconnect).
 * Starts only through the ioBroker script "waschmaschine" (select, set, start, read back – Spec
 * homeconnect-waschmaschine v3): the widget writes the wish as JSON to <basis>.start and true to
 * <basis>.pause/fortsetzen/abbrechen, the key of a done care item to <basis>.erledigt; nothing to the appliance.
 * Tile like oven/dishwasher (Sven 07.12.2026): status-off dashed + LED when on, green while running / planned /
 * finished, red on error or when the script stopped a start; ring + time left with a turning drum (stands
 * while paused), planned = "Start HH:MM" / "fertig HH:MM" every 4 s, maintenance symbol top right (several
 * every 3 s), wlan badge without connection.
 */
import React from 'react';

import type { RxRenderWidgetProps, RxWidgetInfo, VisRxWidgetProps, VisRxWidgetState } from '@iobroker/types-vis-2';
import type VisRxWidget from '@iobroker/types-vis-2/visRxWidget';

import { Scaled } from '../components/Scaled';
import { TILE_BASE, Tile } from '../components/Tile';
import { CARE_ICON, type WaschDevice, WaschPopup, type WaschRun } from '../components/WaschPopup';
import { ensureStyles, fonts } from '../lib/theme';
import { MOTION_FIELDS, PREFIX, SET_INFO, motionAllowed, motionClass } from '../lib/vis';
import {
    careItems,
    type CareKey,
    DP,
    enumTail,
    EST,
    EXTRAS,
    extrasOn,
    fmtClock,
    fmtLeft,
    folderChanged,
    folderOf,
    folderToWatch,
    remoteStartHint,
    PHASE_TEXT,
    PLANNED_CHANGE_MS,
    phase,
    phaseActive,
    progKey,
    progOf,
    programName,
    progressOf,
    shownOp,
    finishedAtOf,
    secondsLeft,
    type Sel,
    selFromDevice,
    shownCare,
    SPIN,
    startBlocked,
    TEMP,
    type Wish,
} from '../lib/waschmaschine';
import { StateWatcher } from '../lib/watch';

/** holding the tile this long opens the popup without waiting for the release */
const HOLD_OPEN_MS = 400;
const DEFAULT_BASIS = '0_userdata.0.waschmaschine';
/** icon waschmaschine of components/Icon.tsx: case fixed, drum + laundry turn */
const CASE = 'M5 3h14v18H5z M5 7h14 M8 5h1';
const DRUM = 'M7 14a5 5 0 1 0 10 0a5 5 0 1 0-10 0 M10 13.5c1-1.2 3-.3 4 .8';
const ACTIVE_OPT = 'programs.active.options.';
const SEL_OPT = 'programs.selected.options.';
const OPTION_NAMES = [TEMP, SPIN, EST, ...EXTRAS.map(e => e.api)];

function WashIcon({ spin, paused, size }: { spin: boolean; paused: boolean; size: number }): React.JSX.Element {
    return (
        <svg
            viewBox="0 0 24 24"
            width={size}
            height={size}
            fill="none"
            stroke="currentColor"
            strokeWidth={1.7}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
            style={{ overflow: 'visible', flexShrink: 0 }}
        >
            <path d={CASE} />
            <path
                d={DRUM}
                className={spin ? 'zh-a-spin' : undefined}
                style={paused ? { animationPlayState: 'paused' } : undefined}
            />
        </svg>
    );
}

interface WaschRxData {
    geraet: string;
    basis: string;
    label: string;
    animation: string;
    animationStufe: string;
    nachtAus: boolean;
}

interface WaschState extends VisRxWidgetState {
    zhPopup: boolean;
    zhNow: number;
}

export default class ZuhauseWaschmaschine extends (window.visRxWidget as typeof VisRxWidget)<WaschRxData, WaschState> {
    private watcher?: StateWatcher;
    private clock?: ReturnType<typeof setInterval>;
    private clockMs = 0;
    private watchedFolder = '';
    /** time mode chosen last (kept while the page is open) */
    private lastMode: 'end' | 'start' = 'end';

    constructor(props: VisRxWidgetProps) {
        super(props);
        this.state = { ...this.state, zhPopup: false, zhNow: Date.now() };
    }

    static getWidgetInfo(): RxWidgetInfo {
        return {
            id: 'tplZuhauseWaschmaschine',
            ...SET_INFO,
            visName: 'ZuhauseWaschmaschine',
            visWidgetLabel: 'waschmaschine_label',
            visAttrs: [
                {
                    name: 'common',
                    label: 'group_common',
                    fields: [
                        {
                            name: 'geraet',
                            type: 'text',
                            label: 'waschmaschine_device',
                            tooltip: 'waschmaschine_device_tip',
                            default: '',
                        },
                        {
                            name: 'basis',
                            type: 'text',
                            label: 'waschmaschine_base',
                            tooltip: 'waschmaschine_base_tip',
                            default: DEFAULT_BASIS,
                        },
                        { name: 'label', type: 'text', label: 'waschmaschine_name', default: 'Waschm.' },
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
        return ZuhauseWaschmaschine.getWidgetInfo();
    }

    static getI18nPrefix(): string {
        return PREFIX;
    }

    componentDidMount(): void {
        super.componentDidMount();
        ensureStyles();
        this.watcher = new StateWatcher(this.props.context.socket, this.onStates);
        this.watch();
        this.startClock(30_000);
    }

    onRxDataChanged(): void {
        this.watch();
    }

    componentWillUnmount(): void {
        this.cancelHold();
        if (this.clock) {
            clearInterval(this.clock);
        }
        this.watcher?.stop();
        super.componentWillUnmount();
    }

    // ---------------------------------------------------------------- data

    /** homeconnect.0.<haId>, set in the VIS editor (no device id in the repo) */
    private get device(): string {
        return (this.state.rxData.geraet || '').trim().replace(/\.$/, '');
    }

    private get basis(): string {
        return (this.state.rxData.basis || DEFAULT_BASIS).trim().replace(/\.$/, '');
    }

    private dev(dp: string): string {
        return this.device ? `${this.device}.${dp}` : '';
    }

    /**
     * Also the options folder of the program selected at the device (changes with the selection).
     * An unknown selection keeps the folder: the watcher clears its values on every new set of ids,
     * so "unknown" right after a re-subscribe must not count as a change (that looped, 11.12.2026).
     */
    private watch(): void {
        const folder = folderToWatch(folderOf(progKey(this.val(this.dev(DP.selected)))), this.watchedFolder);
        this.watchedFolder = folder;
        const ids = Object.values(DP).map(dp => this.dev(dp));
        for (const n of OPTION_NAMES) {
            ids.push(this.dev(`${ACTIVE_OPT}${n}`));
            if (folder) {
                ids.push(this.dev(`${SEL_OPT}${folder}.${n}`));
            }
        }
        for (const s of ['status', 'grund', 'wartung', 'waeschen.gesamt', 'letzterStart', 'fertigUm']) {
            ids.push(`${this.basis}.${s}`);
        }
        void this.watcher?.watch(ids.filter(Boolean));
    }

    private snap(id: string): { val: ioBroker.StateValue; ts: number } | undefined {
        return id ? this.watcher?.snapshot(id) : undefined;
    }

    private val(id: string): ioBroker.StateValue | undefined {
        return this.snap(id)?.val;
    }

    private num(id: string): number | undefined {
        const x = this.val(id);
        return typeof x === 'number' && Number.isFinite(x) ? x : undefined;
    }

    /** option of the selected program: folder or active.options, the newer counts (09.12.2026) */
    private devOpt(folder: string, name: string): ioBroker.StateValue | undefined {
        const a = this.snap(this.dev(`${ACTIVE_OPT}${name}`));
        const f = folder ? this.snap(this.dev(`${SEL_OPT}${folder}.${name}`)) : undefined;
        const s = a && (!f || a.ts > f.ts) ? a : f;
        return s?.val;
    }

    private startClock(ms: number): void {
        if (this.clock) {
            clearInterval(this.clock);
        }
        this.clockMs = ms;
        this.clock = setInterval(() => this.setState({ zhNow: Date.now() }), ms);
    }

    private onStates = (): void => {
        const folder = folderOf(progKey(this.val(this.dev(DP.selected))));
        if (folderChanged(folder, this.watchedFolder)) {
            this.watch();
        }
        // planned tile and several care hints change every few seconds
        const op = enumTail(this.val(this.dev(DP.operation)));
        const care = careItems(this.val(`${this.basis}.wartung`), Date.now()).filter(c => c.faellig).length;
        const wanted = op === 'DelayedStart' || care > 1 ? 1000 : op === 'Run' ? 10_000 : 30_000;
        if (wanted !== this.clockMs) {
            this.startClock(wanted);
        }
        this.setState({ zhNow: Date.now() });
    };

    // ---------------------------------------------------------------- actions (only through the script)

    private open = (): void => {
        if (!this.props.editMode) {
            this.setState({ zhPopup: true, zhNow: Date.now() });
        }
    };

    /**
     * A long press opens the popup too: the tablet browser cancels a held touch (pointercancel, no pointerup),
     * so opening only on release did nothing after a long press (11.12.2026). Moving off the tile cancels.
     */
    private holdTimer?: ReturnType<typeof setTimeout>;
    private holdOpened = false;

    private cancelHold(): void {
        if (this.holdTimer) {
            clearTimeout(this.holdTimer);
            this.holdTimer = undefined;
        }
    }

    private onPointerDown = (e: React.PointerEvent): void => {
        if (this.props.editMode || e.button > 0) {
            return;
        }
        this.cancelHold();
        this.holdOpened = false;
        this.holdTimer = setTimeout(() => {
            this.holdTimer = undefined;
            this.holdOpened = true;
            this.open();
        }, HOLD_OPEN_MS);
    };

    private onPointerUp = (): void => {
        this.cancelHold();
        if (!this.holdOpened) {
            this.open();
        }
        this.holdOpened = false;
    };

    private onPointerLeave = (): void => this.cancelHold();

    private onKeyDown = (e: React.KeyboardEvent): void => {
        if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
            e.preventDefault();
            this.open();
        }
    };

    private closePopup = (): void => this.setState({ zhPopup: false });

    private write = (name: string, value: ioBroker.StateValue): void => {
        this.props.context.setValue(`${this.basis}.${name}`, value);
    };

    private start = (w: Wish, sel: Sel): void => {
        this.lastMode = sel.mode;
        this.write('start', JSON.stringify(w));
    };

    // ---------------------------------------------------------------- render

    renderWidgetBody(props: RxRenderWidgetProps): React.JSX.Element {
        super.renderWidgetBody(props);
        const d = this.state.rxData;
        const now = this.state.zhNow;
        const name = d.label || 'Waschm.';
        const scriptStatus = this.val(`${this.basis}.status`);
        // Knitterschutz after the end (Run again without a new program) is shown as finished (16.12.2026)
        const op = shownOp(enumTail(this.val(this.dev(DP.operation))), scriptStatus);
        const grund = String(this.val(`${this.basis}.grund`) ?? '');
        const ph = phase({
            connected: this.val(this.dev(DP.connected)),
            operation: op,
            scriptStatus,
        });
        const offline = ph === 'offline';
        const active = phaseActive(ph);
        const warn = ph === 'fehler' || ph === 'gestoppt';
        const levelClass = motionClass(d.animationStufe, d.nachtAus, new Date(now));
        const motion = motionAllowed(levelClass) && d.animation !== 'keine';

        // running values
        const total = this.num(this.dev(`${ACTIVE_OPT}${EST}`));
        const remSnap = this.snap(this.dev(DP.remaining));
        const left = op === 'Run' || op === 'Pause' ? secondsLeft(remSnap?.val, remSnap?.ts, now) : undefined;
        const pct = progressOf(op, left, total, this.val(this.dev(DP.progress)));
        const finSnap = this.snap(this.dev(DP.finishIn));
        const finLeft = op === 'DelayedStart' ? secondsLeft(finSnap?.val, finSnap?.ts, now) : undefined;
        const endAt = finLeft !== undefined ? now + finLeft * 1000 : undefined;
        const startAt = endAt !== undefined && total ? endAt - total * 1000 : undefined;
        const opSnap = this.snap(this.dev(DP.operation));
        const finishedAt = op === 'Finished' ? finishedAtOf(opSnap?.ts, this.val(`${this.basis}.fertigUm`)) : undefined;

        // care
        const care = careItems(this.val(`${this.basis}.wartung`), now);
        const hint = offline ? null : shownCare(care, now);
        const pressRemote = remoteStartHint(ph, this.val(this.dev(DP.door)), this.val(this.dev(DP.remoteStart)));

        // ---- tile
        const ringSvg = (p: number): React.JSX.Element => (
            <svg
                viewBox="0 0 44 44"
                width={44}
                height={44}
                aria-hidden
                style={{ position: 'absolute', inset: 0, transform: 'rotate(-90deg)' }}
            >
                <circle
                    cx={22}
                    cy={22}
                    r={20}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={3}
                    opacity={0.18}
                />
                <circle
                    cx={22}
                    cy={22}
                    r={20}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={3}
                    strokeLinecap="round"
                    strokeDasharray={125.7}
                    strokeDashoffset={125.7 * (1 - p / 100)}
                    style={{ transition: 'stroke-dashoffset .6s' }}
                />
            </svg>
        );
        const small = (t: string): React.JSX.Element => <small style={{ fontWeight: 500 }}>{t}</small>;
        const col = (gap: number, children: React.ReactNode, extra?: React.CSSProperties): React.JSX.Element => (
            <span
                style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap,
                    fontFamily: fonts.text,
                    ...extra,
                }}
            >
                {children}
            </span>
        );
        const sub = (children: React.ReactNode): React.JSX.Element => (
            <span style={{ fontSize: 12, fontWeight: 600, lineHeight: 1, whiteSpace: 'nowrap' }}>{children}</span>
        );
        let body: React.JSX.Element;
        if (ph === 'laeuft') {
            body = col(
                4,
                <>
                    <span
                        style={{
                            position: 'relative',
                            width: 44,
                            height: 44,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                    >
                        {ringSvg(pct)}
                        <WashIcon
                            spin={motion && op !== 'Aborting'}
                            paused={op === 'Pause'}
                            size={24}
                        />
                    </span>
                    {sub(
                        op === 'Pause' ? (
                            'Pause'
                        ) : op === 'Aborting' ? (
                            small('bricht ab')
                        ) : left !== undefined ? (
                            <>
                                {small('noch ')}
                                {fmtLeft(left)}
                            </>
                        ) : (
                            'läuft'
                        ),
                    )}
                </>,
            );
        } else if (ph === 'geplant') {
            const showStart = Math.floor(now / PLANNED_CHANGE_MS) % 2 === 1 && startAt !== undefined;
            body = col(
                4,
                <>
                    <WashIcon
                        spin={false}
                        paused={false}
                        size={30}
                    />
                    {sub(
                        showStart ? (
                            <>
                                {small('Start ')}
                                {fmtClock(startAt)}
                            </>
                        ) : endAt !== undefined ? (
                            <>
                                {small('fertig ')}
                                {fmtClock(endAt)}
                            </>
                        ) : (
                            'geplant'
                        ),
                    )}
                </>,
            );
        } else if (ph === 'fertig') {
            body = col(
                4,
                <>
                    <WashIcon
                        spin={false}
                        paused={false}
                        size={30}
                    />
                    {sub(
                        <>
                            {small('fertig ')}
                            {finishedAt ? fmtClock(finishedAt) : ''}
                        </>,
                    )}
                </>,
            );
        } else if (ph === 'startet') {
            body = col(
                4,
                <>
                    <WashIcon
                        spin={false}
                        paused={false}
                        size={30}
                    />
                    {sub(small('startet …'))}
                </>,
            );
        } else if (warn) {
            body = col(
                3,
                <>
                    <WashIcon
                        spin={false}
                        paused={false}
                        size={30}
                    />
                    <span style={{ fontSize: 12, fontWeight: 600 }}>
                        {ph === 'gestoppt' ? 'gestoppt' : op === 'Error' ? 'Fehler' : 'Aktion nötig'}
                    </span>
                    <small style={{ fontSize: 11, fontWeight: 500 }}>am Gerät prüfen</small>
                </>,
            );
        } else {
            body = col(
                4,
                <>
                    <WashIcon
                        spin={false}
                        paused={false}
                        size={30}
                    />
                    <span style={{ fontSize: 13, fontWeight: 600, lineHeight: 1.1 }}>{name}</span>
                    {offline ? null : pressRemote ? (
                        <small style={{ fontSize: 11, fontWeight: 600, lineHeight: 1.05, color: '#ffb35c' }}>
                            Fernstart
                            <br />
                            drücken
                        </small>
                    ) : (
                        <small style={{ fontSize: 12, fontWeight: 500, lineHeight: 1 }}>{PHASE_TEXT[ph]}</small>
                    )}
                </>,
                { opacity: offline ? 0.5 : 1 },
            );
        }
        const badge = hint ? (
            <span
                key={hint.k}
                title={hint.n.replace(/\u00ad/g, '')}
                style={{
                    position: 'absolute',
                    right: 5,
                    top: 5,
                    width: 20,
                    height: 20,
                    borderRadius: '50%',
                    background: '#ffb35c',
                    color: '#2a1a05',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 1,
                }}
            >
                <svg
                    viewBox="0 0 24 24"
                    width={14}
                    height={14}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2.2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden
                >
                    <path d={CARE_ICON[hint.k]} />
                </svg>
            </span>
        ) : null;
        const status = `${PHASE_TEXT[ph]}${pressRemote ? ' – Fernstart am Gerät drücken' : ''}${grund ? ` – ${grund}` : ''}`;

        // ---- popup data
        const selected = progKey(this.val(this.dev(DP.selected)));
        const folder = folderOf(selected);
        const extras: Record<string, unknown> = {};
        for (const e of EXTRAS) {
            extras[e.api] = this.devOpt(folder, e.api);
        }
        const device: WaschDevice = {
            key: selected,
            temp: enumTail(this.devOpt(folder, TEMP)) || null,
            spin: enumTail(this.devOpt(folder, SPIN)) || null,
            extras,
            dur: (() => {
                const x = this.devOpt(folder, EST);
                return typeof x === 'number' && x > 0 ? x : undefined;
            })(),
        };
        let run: WaschRun | undefined;
        if (!['Ready', 'Inactive', ''].includes(op)) {
            const activeSnap = this.snap(this.dev(DP.active));
            const activeOpts: Record<string, unknown> = {};
            for (const e of EXTRAS) {
                activeOpts[e.api] = this.val(this.dev(`${ACTIVE_OPT}${e.api}`));
            }
            let startedBy = 'am Gerät';
            try {
                const ls = JSON.parse(String(this.val(`${this.basis}.letzterStart`) || '{}')) as {
                    key?: string;
                    at?: number;
                };
                if (
                    ls.at &&
                    activeSnap?.ts &&
                    ls.key === progKey(activeSnap.val) &&
                    Math.abs(activeSnap.ts - ls.at) < 5 * 60_000
                ) {
                    startedBy = `Tablet ${fmtClock(ls.at)}`;
                }
            } catch {
                // keep "am Gerät"
            }
            run = {
                name: programName(activeSnap?.val ?? this.val(this.dev(DP.selected))),
                temp: enumTail(this.val(this.dev(`${ACTIVE_OPT}${TEMP}`))) || null,
                spin: enumTail(this.val(this.dev(`${ACTIVE_OPT}${SPIN}`))) || null,
                extras: extrasOn(activeOpts),
                left,
                progress: pct,
                endAt,
                startAt,
                startedBy,
            };
        }
        const doorTail = enumTail(this.val(this.dev(DP.door)));
        const door =
            doorTail === 'Open' ? 'offen' : doorTail === 'Locked' ? 'verriegelt' : doorTail === 'Closed' ? 'zu' : '';
        const remoteStart = this.val(this.dev(DP.remoteStart)) === true;
        const washes = this.num(`${this.basis}.waeschen.gesamt`) ?? 0;

        return (
            <Scaled base={TILE_BASE}>
                {scale => (
                    <>
                        <Tile
                            look={warn ? 'warn' : active ? 'status-on' : 'status-off'}
                            label=""
                            hideEmptyLabel
                            ariaLabel={`${name}, ${status}`}
                            title={status}
                            icon={body}
                            overlay={badge}
                            clickable={!this.props.editMode}
                            led={warn ? undefined : (active || ph === 'an') && !hint}
                            noReception={offline}
                            levelClass={levelClass}
                            scale={scale}
                            onPointerDown={this.onPointerDown}
                            onPointerUp={this.onPointerUp}
                            onPointerLeave={this.onPointerLeave}
                            onKeyDown={this.props.editMode ? undefined : this.onKeyDown}
                        />
                        {this.state.zhPopup && !this.props.editMode ? (
                            <WaschPopup
                                title={name === 'Waschm.' ? 'Waschmaschine' : name}
                                now={now}
                                phase={ph}
                                op={op}
                                door={door}
                                remoteStart={remoteStart}
                                blockedFor={key =>
                                    startBlocked({
                                        phase: ph,
                                        op,
                                        remoteStart,
                                        door: this.val(this.dev(DP.door)),
                                        prog: progOf(key),
                                    })
                                }
                                note={
                                    ph === 'gestoppt' || ph === 'startet'
                                        ? grund
                                        : grund && scriptStatus === 'bereit'
                                          ? grund
                                          : ''
                                }
                                noteBad={ph === 'gestoppt'}
                                finishedAt={finishedAt}
                                device={device}
                                run={run}
                                care={care}
                                washes={washes}
                                initial={selFromDevice(device, this.lastMode)}
                                onStart={this.start}
                                onPause={() => this.write('pause', true)}
                                onResume={() => this.write('fortsetzen', true)}
                                onAbort={() => this.write('abbrechen', true)}
                                onOff={() => this.write('aus', true)}
                                onDone={(k: CareKey) => this.write('erledigt', k)}
                                onClose={this.closePopup}
                            />
                        ) : null}
                    </>
                )}
            </Scaled>
        );
    }
}
