/*
 * VIS-2 widget "Backofen": tile + popup for a Home Connect oven with microwave (adapter homeconnect).
 * Starts only through the ioBroker script "backofen" (start with read-back check, Spec homeconnect-backofen):
 * the widget writes the wish as JSON to <basis>.start and true to <basis>.stopp, nothing to the appliance.
 * Tile like the dishwasher (Sven 28.11.2026): status-on/off, orange ring while heating up, green ring with
 * the time left, "fertig HH:MM", check mark when preheating is done, red when the script stopped a start.
 */
import React from 'react';

import type { RxRenderWidgetProps, RxWidgetInfo, VisRxWidgetProps, VisRxWidgetState } from '@iobroker/types-vis-2';
import type VisRxWidget from '@iobroker/types-vis-2/visRxWidget';

import { type BackofenRun, type BackofenSel, BackofenPopup } from '../components/BackofenPopup';
import { Scaled } from '../components/Scaled';
import { TILE_BASE, Tile } from '../components/Tile';
import {
    DP,
    enumTail,
    fmtClock,
    fmtLeft,
    heatProgress,
    isMicrowave,
    isNoEnd,
    phase,
    phaseActive,
    PHASE_TEXT,
    preheatBadge,
    programName,
    secondsLeft,
    startBlocked,
    trustedCavity,
    type Wish,
} from '../lib/backofen';
import { ensureStyles, fonts } from '../lib/theme';
import { MOTION_FIELDS, PREFIX, SET_INFO, motionAllowed, motionClass } from '../lib/vis';
import { StateWatcher } from '../lib/watch';

const DEFAULT_BASIS = '0_userdata.0.backofen';
/** icon backofen of the register (lib/icons.ts) + heat lines (components/Icon.tsx) */
const OVEN = 'M3 5h18v14H3z M5 8h11v8H5z M18.5 9v.5 M18.5 12v.5 M18.5 15v.5';
const HEAT = ['M8 13.5c.6-.8-.6-1.4 0-2.2', 'M10.5 13.5c.6-.8-.6-1.4 0-2.2', 'M13 13.5c.6-.8-.6-1.4 0-2.2'];
const WAVES = ['M7 10.5c1-.7 2 .7 3 0s2 .7 3 0', 'M7 12.5c1-.7 2 .7 3 0s2 .7 3 0', 'M7 14.5c1-.7 2 .7 3 0s2 .7 3 0'];
const STYLE_ID = 'zh-backofen-styles';
const CSS =
    '@keyframes zh-bo-wave{0%,100%{opacity:.25;transform:scaleX(.7)}50%{opacity:1;transform:scaleX(1)}}' +
    '.zh-bo-wave{animation:zh-bo-wave 1.1s ease-in-out infinite;transform-box:fill-box;transform-origin:left center}' +
    '.zh-bo-fast{animation-duration:1.3s!important}' +
    '.zh-still .zh-bo-wave,.zh-dezent .zh-bo-wave{animation:none}';

function ensureOwnStyles(): void {
    if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) {
        return;
    }
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CSS;
    document.head.appendChild(style);
}

function OvenIcon({ anim, size }: { anim: 'none' | 'heat' | 'heatfast' | 'mikro'; size: number }): React.JSX.Element {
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
            <path d={OVEN} />
            {anim === 'heat' || anim === 'heatfast'
                ? HEAT.map((d, i) => (
                      <path
                          key={d}
                          d={d}
                          className={`zh-a-rise${['', ' zh-d2', ' zh-d3'][i]}${anim === 'heatfast' ? ' zh-bo-fast' : ''}`}
                      />
                  ))
                : null}
            {anim === 'mikro'
                ? WAVES.map((d, i) => (
                      <path
                          key={d}
                          d={d}
                          className="zh-bo-wave"
                          style={{ animationDelay: `${i * 0.25}s` }}
                      />
                  ))
                : null}
        </svg>
    );
}

interface BackofenRxData {
    geraet: string;
    basis: string;
    label: string;
    animation: string;
    animationStufe: string;
    nachtAus: boolean;
}

interface BackofenState extends VisRxWidgetState {
    zhPopup: boolean;
    zhNow: number;
}

export default class ZuhauseBackofen extends (window.visRxWidget as typeof VisRxWidget)<BackofenRxData, BackofenState> {
    private watcher?: StateWatcher;
    private clock?: ReturnType<typeof setInterval>;
    private clockMs = 0;
    /** last choice in the popup (kept while the page is open) */
    private sel: BackofenSel = {
        art: 'ofen',
        key: 'HotAir',
        mKey: 'Max',
        soll: 180,
        dauer: 0,
        mDauer: 60,
        fast: false,
    };

    constructor(props: VisRxWidgetProps) {
        super(props);
        this.state = { ...this.state, zhPopup: false, zhNow: Date.now() };
    }

    static getWidgetInfo(): RxWidgetInfo {
        return {
            id: 'tplZuhauseBackofen',
            ...SET_INFO,
            visName: 'ZuhauseBackofen',
            visWidgetLabel: 'backofen_label',
            visAttrs: [
                {
                    name: 'common',
                    label: 'group_common',
                    fields: [
                        {
                            name: 'geraet',
                            type: 'text',
                            label: 'backofen_device',
                            tooltip: 'backofen_device_tip',
                            default: '',
                        },
                        {
                            name: 'basis',
                            type: 'text',
                            label: 'backofen_base',
                            tooltip: 'backofen_base_tip',
                            default: DEFAULT_BASIS,
                        },
                        { name: 'label', type: 'text', label: 'backofen_name', default: 'Backofen' },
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
        return ZuhauseBackofen.getWidgetInfo();
    }

    static getI18nPrefix(): string {
        return PREFIX;
    }

    componentDidMount(): void {
        super.componentDidMount();
        ensureStyles();
        ensureOwnStyles();
        this.watcher = new StateWatcher(this.props.context.socket, this.onStates);
        this.watch();
        this.startClock(30_000);
    }

    onRxDataChanged(): void {
        this.watch();
    }

    componentWillUnmount(): void {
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

    private watch(): void {
        const ids = Object.values(DP).map(dp => this.dev(dp));
        ids.push(`${this.basis}.status`, `${this.basis}.grund`);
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

    private startClock(ms: number): void {
        if (this.clock) {
            clearInterval(this.clock);
        }
        this.clockMs = ms;
        this.clock = setInterval(() => this.setState({ zhNow: Date.now() }), ms);
    }

    private onStates = (): void => {
        // microwave and the last minutes count in seconds
        const op = enumTail(this.val(this.dev(DP.operation)));
        const wanted =
            op === 'Run' && isMicrowave(this.val(this.dev(DP.active))) ? 1000 : op === 'Run' ? 10_000 : 30_000;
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

    private onKeyDown = (e: React.KeyboardEvent): void => {
        if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
            e.preventDefault();
            this.open();
        }
    };

    private closePopup = (): void => this.setState({ zhPopup: false });

    private start = (w: Wish, sel: BackofenSel): void => {
        this.sel = sel;
        this.props.context.setValue(`${this.basis}.start`, JSON.stringify(w));
    };

    private stop = (): void => {
        this.props.context.setValue(`${this.basis}.stopp`, true);
    };

    private off = (): void => {
        this.props.context.setValue(`${this.basis}.aus`, true);
    };

    // ---------------------------------------------------------------- render

    renderWidgetBody(props: RxRenderWidgetProps): React.JSX.Element {
        super.renderWidgetBody(props);
        const d = this.state.rxData;
        const now = this.state.zhNow;
        const name = d.label || 'Backofen';
        const program = this.val(this.dev(DP.active));
        const cavity = trustedCavity(this.snap(this.dev(DP.cavity)), this.val(this.dev(DP.operation)), program, now);
        const setpoint = this.num(this.dev(DP.setpoint));
        const scriptStatus = this.val(`${this.basis}.status`);
        const grund = String(this.val(`${this.basis}.grund`) ?? '');
        const ph = phase({
            connected: this.val(this.dev(DP.connected)),
            power: this.val(this.dev(DP.power)),
            operation: this.val(this.dev(DP.operation)),
            program,
            cavity,
            setpoint,
            scriptStatus,
        });
        const microwave = isMicrowave(program);
        const duration = this.num(this.dev(DP.duration));
        const noEnd = isNoEnd(duration);
        const running = ph === 'heizt' || ph === 'laeuft';
        const remSnap = this.snap(this.dev(DP.remaining));
        const left = running && !noEnd ? secondsLeft(remSnap?.val, remSnap?.ts, now) : undefined;
        const opSnap = this.snap(this.dev(DP.operation));
        const finishedAt = ph === 'fertig' ? opSnap?.ts : undefined;
        const badge =
            running &&
            !microwave &&
            preheatBadge(
                [this.snap(this.dev(DP.preheat)), this.snap(this.dev(DP.preheatRegular))].filter(
                    (s): s is { val: ioBroker.StateValue; ts: number } => !!s,
                ),
                now,
            );
        const levelClass = motionClass(d.animationStufe, d.nachtAus, new Date(now));
        const motion = motionAllowed(levelClass) && d.animation !== 'keine';
        const active = phaseActive(ph);
        const offline = ph === 'offline';

        // ---- tile
        const anim = !motion || !running ? 'none' : microwave ? 'mikro' : ph === 'heizt' ? 'heatfast' : 'heat';
        const ring = (p: number, heat: boolean): React.JSX.Element => (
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
                    stroke={heat ? '#ff8a3d' : 'currentColor'}
                    strokeWidth={3}
                    strokeLinecap="round"
                    strokeDasharray={125.7}
                    strokeDashoffset={125.7 * (1 - p / 100)}
                    style={{ transition: 'stroke-dashoffset .6s' }}
                />
            </svg>
        );
        let sub: React.ReactNode = null;
        let ringP: number | null = null;
        let heatRing = false;
        if (ph === 'heizt' && cavity !== undefined && setpoint !== undefined) {
            ringP = heatProgress(cavity, setpoint);
            heatRing = true;
            sub = (
                <>
                    {Math.round(cavity)}
                    <small style={{ fontWeight: 500 }}>/{setpoint}°</small>
                </>
            );
        } else if (ph === 'laeuft') {
            if (left !== undefined && duration) {
                ringP = (1 - left / duration) * 100;
                sub = (
                    <>
                        <small style={{ fontWeight: 500 }}>noch </small>
                        {fmtLeft(left, microwave)}
                    </>
                );
            } else {
                ringP = 100;
                sub = cavity !== undefined ? `${Math.round(cavity)}°` : 'läuft';
            }
        } else if (ph === 'fertig') {
            sub = (
                <>
                    <small style={{ fontWeight: 500 }}>fertig </small>
                    {finishedAt ? fmtClock(finishedAt) : ''}
                </>
            );
        } else if (ph === 'startet') {
            sub = <small style={{ fontWeight: 500 }}>startet …</small>;
        }
        const body =
            ph === 'fehler' ? (
                <span
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 3,
                        fontFamily: fonts.text,
                    }}
                >
                    <OvenIcon
                        anim="none"
                        size={30}
                    />
                    <span style={{ fontSize: 12, fontWeight: 600 }}>gestoppt</span>
                    <small style={{ fontSize: 11, fontWeight: 500 }}>am Ofen prüfen</small>
                </span>
            ) : ringP !== null || sub ? (
                <span
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 4,
                        fontFamily: fonts.text,
                    }}
                >
                    {ringP !== null ? (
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
                            {ring(ringP, heatRing)}
                            <OvenIcon
                                anim={anim}
                                size={24}
                            />
                        </span>
                    ) : (
                        <OvenIcon
                            anim="none"
                            size={30}
                        />
                    )}
                    <span style={{ fontSize: 12, fontWeight: 600, lineHeight: 1 }}>{sub}</span>
                </span>
            ) : (
                <span
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 4,
                        fontFamily: fonts.text,
                        opacity: offline ? 0.5 : 1,
                    }}
                >
                    <OvenIcon
                        anim="none"
                        size={30}
                    />
                    <span style={{ fontSize: 13, fontWeight: 600, lineHeight: 1.1 }}>{name}</span>
                    {offline ? null : (
                        <small style={{ fontSize: 12, fontWeight: 500, lineHeight: 1 }}>
                            {cavity !== undefined && cavity > 50 ? `${Math.round(cavity)}° warm` : PHASE_TEXT[ph]}
                        </small>
                    )}
                </span>
            );
        const check = badge ? (
            <span
                title="Vorheizen fertig"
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
                    width={13}
                    height={13}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2.6}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden
                >
                    <path d="M5 12l4 4 10-10" />
                </svg>
            </span>
        ) : null;
        const status = `${PHASE_TEXT[ph]}${grund ? ` – ${grund}` : ''}`;

        // ---- popup
        const run: BackofenRun | undefined = running
            ? {
                  name: programName(program),
                  microwave,
                  cavity,
                  setpoint: microwave ? undefined : setpoint,
                  left,
                  duration: noEnd ? undefined : duration,
                  preheatDone: ph !== 'heizt',
                  fast: this.val(this.dev(DP.fast)) === true,
              }
            : undefined;
        const doorTail = enumTail(this.val(this.dev(DP.door)));
        const door = doorTail === 'Open' ? 'offen' : doorTail === 'Closed' || doorTail === 'Locked' ? 'zu' : '';

        return (
            <Scaled base={TILE_BASE}>
                {scale => (
                    <>
                        <Tile
                            look={ph === 'fehler' ? 'warn' : active ? 'status-on' : 'status-off'}
                            label=""
                            hideEmptyLabel
                            ariaLabel={`${name}, ${status}`}
                            title={status}
                            icon={body}
                            overlay={check}
                            clickable={!this.props.editMode}
                            led={ph === 'fehler' ? undefined : (active || ph === 'an') && !badge}
                            noReception={offline}
                            levelClass={levelClass}
                            scale={scale}
                            onPointerUp={this.open}
                            onKeyDown={this.props.editMode ? undefined : this.onKeyDown}
                        />
                        {this.state.zhPopup && !this.props.editMode ? (
                            <BackofenPopup
                                title={name}
                                now={now}
                                phase={ph}
                                cavity={cavity}
                                door={door}
                                blocked={startBlocked({
                                    phase: ph,
                                    remoteStart: this.val(this.dev(DP.remoteStart)),
                                    door: this.val(this.dev(DP.door)),
                                })}
                                note={
                                    ph === 'fehler' || ph === 'startet'
                                        ? grund
                                        : grund && scriptStatus === 'bereit'
                                          ? grund
                                          : ''
                                }
                                noteBad={ph === 'fehler'}
                                finishedAt={finishedAt}
                                run={run}
                                initial={this.sel}
                                onStart={this.start}
                                onStop={this.stop}
                                onOff={this.off}
                                poweredOn={!offline && enumTail(this.val(this.dev(DP.power))) === 'On'}
                                onClose={this.closePopup}
                            />
                        ) : null}
                    </>
                )}
            </Scaled>
        );
    }
}
