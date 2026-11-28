/*
 * VIS-2 widget "Spülmaschine": tile + popup for a Home Connect dishwasher (adapter homeconnect).
 * Display only (Sven 27.11.2026): a tap opens the popup, nothing is ever written to the appliance.
 * Look like the other appliances (status-on/off, Sven 28.11.): green while running / planned / finished,
 * dashed when off. Ring + time left while running; "fertig HH:MM" until the door is opened.
 * Maintenance hints come from the script "spuelmaschine" (<basis>.wartung.*); the tile shows the symbol
 * of the hint top right, several change every 3 s. No connection: wlan badge, no hint symbols.
 */
import React from 'react';

import type { RxRenderWidgetProps, RxWidgetInfo, VisRxWidgetProps, VisRxWidgetState } from '@iobroker/types-vis-2';
import type VisRxWidget from '@iobroker/types-vis-2/visRxWidget';

import { Icon } from '../components/Icon';
import { Scaled } from '../components/Scaled';
import { HINT_ICON, SpuelPopup } from '../components/SpuelPopup';
import { TILE_BASE, Tile } from '../components/Tile';
import {
    activeHints,
    activeOptions,
    DP,
    fmtClock,
    fmtDuration,
    fmtWhen,
    plannedEnd,
    HINT_NAME,
    HINTS,
    type Hint,
    OPTIONS,
    phase,
    phaseActive,
    PHASE_TEXT,
    programName,
    progressPct,
    secondsLeft,
    shownHint,
    tileSub,
} from '../lib/spuelmaschine';
import { ensureStyles, fonts, v } from '../lib/theme';
import { MOTION_FIELDS, PREFIX, SET_INFO, motionAllowed, motionClass } from '../lib/vis';
import { StateWatcher } from '../lib/watch';

const DEFAULT_BASIS = '0_userdata.0.spuelmaschine';
const OPTION_IDS = OPTIONS.map(([k]) => `programs.active.options.${k}`);

interface SpuelRxData {
    geraet: string;
    basis: string;
    label: string;
    animation: string;
    animationStufe: string;
    nachtAus: boolean;
}

interface SpuelState extends VisRxWidgetState {
    zhPopup: boolean;
    zhNow: number;
}

export default class ZuhauseSpuelmaschine extends (window.visRxWidget as typeof VisRxWidget)<SpuelRxData, SpuelState> {
    private watcher?: StateWatcher;
    private clock?: ReturnType<typeof setInterval>;
    private clockMs = 0;

    constructor(props: VisRxWidgetProps) {
        super(props);
        this.state = { ...this.state, zhPopup: false, zhNow: Date.now() };
    }

    static getWidgetInfo(): RxWidgetInfo {
        return {
            id: 'tplZuhauseSpuelmaschine',
            ...SET_INFO,
            visName: 'ZuhauseSpuelmaschine',
            visWidgetLabel: 'spuel_label',
            visAttrs: [
                {
                    name: 'common',
                    label: 'group_common',
                    fields: [
                        {
                            name: 'geraet',
                            type: 'text',
                            label: 'spuel_device',
                            tooltip: 'spuel_device_tip',
                            default: '',
                        },
                        {
                            name: 'basis',
                            type: 'text',
                            label: 'spuel_base',
                            tooltip: 'spuel_base_tip',
                            default: DEFAULT_BASIS,
                        },
                        { name: 'label', type: 'text', label: 'spuel_name', default: 'Spülm.' },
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
        return ZuhauseSpuelmaschine.getWidgetInfo();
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

    private hintId(h: Hint): string {
        return `${this.basis}.wartung.${h}`;
    }

    private watch(): void {
        const ids = [...Object.values(DP), ...OPTION_IDS].map(dp => this.dev(dp));
        ids.push(...HINTS.map(h => this.hintId(h)));
        void this.watcher?.watch(ids.filter(Boolean));
    }

    private val(id: string): ioBroker.StateValue | undefined {
        return id ? this.watcher?.snapshot(id)?.val : undefined;
    }

    private ts(id: string): number | undefined {
        return id ? this.watcher?.snapshot(id)?.ts : undefined;
    }

    private startClock(ms: number): void {
        if (this.clock) {
            clearInterval(this.clock);
        }
        this.clockMs = ms;
        this.clock = setInterval(() => this.setState({ zhNow: Date.now() }), ms);
    }

    private onStates = (): void => {
        // hints change every 3 s; the time left only needs a fresh minute
        const wanted = this.hints().length > 1 ? 1000 : 30_000;
        if (wanted !== this.clockMs) {
            this.startClock(wanted);
        }
        this.setState({ zhNow: Date.now() });
    };

    private hints(): Hint[] {
        const values: Partial<Record<Hint, unknown>> = {};
        for (const h of HINTS) {
            values[h] = this.val(this.hintId(h));
        }
        return activeHints(values);
    }

    // ---------------------------------------------------------------- actions (only the popup)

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

    // ---------------------------------------------------------------- render

    renderWidgetBody(props: RxRenderWidgetProps): React.JSX.Element {
        super.renderWidgetBody(props);
        const d = this.state.rxData;
        const now = this.state.zhNow;
        const name = d.label || 'Spülm.';
        const ph = phase({
            connected: this.val(this.dev(DP.connected)),
            power: this.val(this.dev(DP.power)),
            operation: this.val(this.dev(DP.operation)),
        });
        const offline = ph === 'offline';
        const left =
            ph === 'laeuft'
                ? secondsLeft(this.val(this.dev(DP.remaining)), this.ts(this.dev(DP.remaining)), now)
                : undefined;
        const startIn =
            ph === 'geplant'
                ? secondsLeft(this.val(this.dev(DP.startIn)), this.ts(this.dev(DP.startIn)), now)
                : undefined;
        const finishedAt = this.ts(this.dev(DP.finished));
        const progress = ph === 'laeuft' ? progressPct(this.val(this.dev(DP.progress))) : ph === 'fertig' ? 100 : 0;
        const hints = offline ? [] : this.hints();
        const hint = shownHint(hints, now);
        const sub = tileSub(ph, { left, startIn, finishedAt });
        const active = phaseActive(ph);
        const levelClass = motionClass(d.animationStufe, d.nachtAus, new Date(now));
        const motion = motionAllowed(levelClass) && d.animation !== 'keine';
        const status = `${PHASE_TEXT[ph]}${sub && sub.pre ? `, ${sub.pre} ${sub.value}` : ''}${
            hints.length ? ` · ${hints.map(h => HINT_NAME[h]).join(', ')}` : ''
        }`;

        const icon = (
            <Icon
                name="spuelmaschine"
                on={ph === 'laeuft'}
                animate={motion && ph === 'laeuft'}
                size={ph === 'laeuft' ? 24 : 30}
            />
        );
        const body = (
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
                {ph === 'laeuft' ? (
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
                                strokeDashoffset={125.7 * (1 - progress / 100)}
                                style={{ transition: 'stroke-dashoffset .6s' }}
                            />
                        </svg>
                        {icon}
                    </span>
                ) : (
                    icon
                )}
                {ph === 'laeuft' || ph === 'geplant' || ph === 'fertig' ? null : (
                    <span style={{ fontSize: 13, fontWeight: 600, lineHeight: 1.1 }}>{name}</span>
                )}
                {sub ? (
                    <span style={{ fontSize: 12, fontWeight: 600, lineHeight: 1 }}>
                        {sub.pre ? <small style={{ fontWeight: 500 }}>{sub.pre} </small> : null}
                        {ph === 'an' || ph === 'aus' || ph === 'fehler' ? (
                            <small style={{ fontWeight: 500 }}>{sub.value}</small>
                        ) : (
                            sub.value
                        )}
                    </span>
                ) : null}
            </span>
        );
        const badge = hint ? (
            <span
                key={hint}

                title={HINT_NAME[hint]}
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
                    <path d={HINT_ICON[hint]} />
                </svg>
            </span>
        ) : null;

        // popup values
        const program = programName(
            this.val(this.dev(ph === 'laeuft' || ph === 'geplant' || ph === 'fertig' ? DP.active : DP.selected)),
        );
        const rows: [string, React.ReactNode][] = [];
        let ringText = '–';
        let ringSub = '';
        if (offline) {
            ringText = '?';
            ringSub = 'keine Verbindung';
            rows.push(['Zustand', 'nicht verbunden']);
            if (finishedAt) {
                rows.push(['Letzter Lauf', `fertig ${fmtWhen(finishedAt, now)}`]);
            }
            rows.push([
                '',
                <small
                    key="hint"
                    style={{ color: v('text-2'), fontWeight: 500 }}
                >
                    Gerät oder Home-Connect-Cloud nicht erreichbar. Werte kommen zurück, sobald die Verbindung steht.
                </small>,
            ]);
        } else {
            rows.push([
                ph === 'laeuft' || ph === 'fertig' || ph === 'geplant' ? 'Programm' : 'Gewählt',
                program || '–',
            ]);
            rows.push(['Zustand', PHASE_TEXT[ph]]);
            if (ph === 'laeuft') {
                ringText = left !== undefined ? fmtDuration(left) : 'läuft';
                ringSub = `noch · ${progress} %`;
                if (left !== undefined) {
                    rows.push([
                        'Ende',
                        <span key="ende">
                            {fmtClock(now + left * 1000)} Uhr{' '}
                            <small style={{ color: v('text-2'), fontWeight: 500 }}>(geschätzt)</small>
                        </span>,
                    ]);
                }
            } else if (ph === 'geplant') {
                ringText = startIn !== undefined ? fmtDuration(startIn) : '–';
                ringSub = 'bis zum Start';
                if (startIn !== undefined) {
                    rows.push(['Start', `${fmtClock(now + startIn * 1000)} Uhr`]);
                }
            } else if (ph === 'fertig') {
                ringText = finishedAt ? fmtClock(finishedAt) : 'fertig';
                ringSub = 'fertig';
            } else {
                ringText = PHASE_TEXT[ph];
                // switched on: like the display of the appliance, the end if started now
                const duration = ph === 'an' ? this.val(this.dev(DP.remaining)) : undefined;
                const end = ph === 'an' ? plannedEnd(duration, now) : undefined;
                if (end !== undefined && typeof duration === 'number') {
                    ringSub = `fertig um ${fmtClock(end)}`;
                    rows.push(['Dauer', fmtDuration(duration)]);
                    rows.push([
                        'Fertig um',
                        <span key="plan">
                            {fmtClock(end)} Uhr{' '}
                            <small style={{ color: v('text-2'), fontWeight: 500 }}>(bei Start jetzt)</small>
                        </span>,
                    ]);
                } else {
                    ringSub = finishedAt ? `letzter Lauf ${fmtWhen(finishedAt, now)}` : '';
                }
                if (finishedAt) {
                    rows.push(['Letzter Lauf', `fertig ${fmtWhen(finishedAt, now)}`]);
                }
            }
            if (ph === 'laeuft' || ph === 'geplant') {
                const opts: Record<string, unknown> = {};
                for (const [k] of OPTIONS) {
                    opts[k] = this.val(this.dev(`programs.active.options.${k}`));
                }
                const names = activeOptions(opts);
                if (names.length) {
                    rows.push(['Extras', names.join(', ')]);
                }
            }
        }
        const doorTail = String(this.val(this.dev(DP.door)) ?? '')
            .split('.')
            .pop();
        const door = doorTail === 'Open' ? 'offen' : doorTail === 'Closed' || doorTail === 'Locked' ? 'zu' : '';

        return (
            <Scaled base={TILE_BASE}>
                {scale => (
                    <>
                        <Tile
                            look={active ? 'status-on' : 'status-off'}
                            label=""
                            hideEmptyLabel
                            ariaLabel={`${name}, ${status}`}
                            title={status}
                            icon={body}
                            overlay={badge}
                            clickable={!this.props.editMode}
                            led={(ph === 'an' || active) && !hint}
                            noReception={offline}
                            levelClass={levelClass}
                            scale={scale}
                            onPointerUp={this.open}
                            onKeyDown={this.props.editMode ? undefined : this.onKeyDown}
                        />
                        {this.state.zhPopup && !this.props.editMode ? (
                            <SpuelPopup
                                title={d.label && d.label !== 'Spülm.' ? d.label : 'Geschirrspüler'}
                                phase={ph}
                                door={door}
                                progress={progress}
                                ringText={ringText}
                                ringSub={ringSub}
                                rows={rows}
                                hints={hints}
                                onClose={this.closePopup}
                            />
                        ) : null}
                    </>
                )}
            </Scaled>
        );
    }
}
