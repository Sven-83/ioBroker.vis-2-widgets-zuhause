/*
 * Popup of the oven tile (ZuhauseBackofen), layout as the approved preview backofen.html (Sven 28.11.2026):
 * before the start: oven / microwave, heating modes or power levels, temperature, duration ("ohne Ende"),
 * fast preheat, one big start button with a summary; while running: ring, values and a big stop button.
 * Plus/minus repeat while held (faster the longer, double steps after 2 s).
 */
import React from 'react';

import {
    fmtClock,
    fmtDauer,
    fmtMmSs,
    holdDelay,
    holdStep,
    MAX_MICRO_S,
    MAX_OVEN_S,
    MIKRO,
    modeOf,
    OFEN,
    type Phase,
    PHASE_TEXT,
    POPUP_IDLE_MS,
    type Wish,
    wish,
} from '../lib/backofen';
import { v } from '../lib/theme';
import { Frame, useAutoClose } from './ControlPopups';
import { useSchmal } from './Schmal';

export interface BackofenSel {
    art: 'ofen' | 'mikro';
    key: string;
    mKey: string;
    soll: number;
    dauer: number;
    mDauer: number;
    fast: boolean;
}

export interface BackofenRun {
    name: string;
    microwave: boolean;
    cavity?: number;
    setpoint?: number;
    /** s left, undefined = no end */
    left?: number;
    duration?: number;
    preheatDone: boolean;
    fast: boolean;
}

export interface BackofenPopupProps {
    title: string;
    /** clock of the widget (no Date.now() while rendering) */
    now: number;
    phase: Phase;
    cavity?: number;
    door: 'offen' | 'zu' | '';
    blocked: string;
    /** text of the script (error / starting) */
    note: string;
    noteBad: boolean;
    finishedAt?: number;
    run?: BackofenRun;
    initial: BackofenSel;
    onStart: (w: Wish, sel: BackofenSel) => void;
    onStop: () => void;
    /** switch the oven off (standby); while running the script stops first */
    onOff: () => void;
    /** the oven is switched on (button "Ausschalten" visible) */
    poweredOn: boolean;
    onClose: () => void;
}

const ICONS: Record<string, string> = {
    HotAir: 'M4 4h16v16H4z M8 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0 M12 8v8 M8 12h8',
    TopBottomHeating: 'M4 4h16v16H4z M7 7h10 M7 17h10',
    TopBottomHeatingEco: 'M4 4h16v16H4z M7 7h10 M7 17h10 M10 12c1-2 3-2 4 0-1 2-3 2-4 0',
    HotAirGrilling: 'M4 4h16v16H4z M7 7l1.5 2 1.5-2 1.5 2 1.5-2 1.5 2 1.5-2 M9 14a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
    PizzaSetting: 'M4 4h16v16H4z M7 17h10 M9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
    BottomHeating: 'M4 4h16v16H4z M7 17h10',
    SlowCook: 'M4 4h16v16H4z M8 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0 M12 10v2l1.5 1',
    KeepWarm: 'M4 4h16v16H4z M9 15c0-2 2-2 2-4 M13 15c0-2 2-2 2-4',
    Defrost: 'M4 4h16v16H4z M12 7v10 M8 9l8 6 M16 9l-8 6',
    PreHeating: 'M4 4h16v16H4z M12 16V8 M9 11l3-3 3 3',
    PreheatOvenware: 'M4 4h16v16H4z M7 14h10l-1 3H8z M9 11c0-1 1-1 1-2 M13 11c0-1 1-1 1-2',
    mikro: 'M3 5h18v14H3z M15 5v14 M6 9c2-1 4 1 6 0 M6 13c2-1 4 1 6 0 M18 9v1 M18 13v1',
};

function Ico({ d, size = 22 }: { d: string; size?: number }): React.JSX.Element {
    return (
        <svg
            viewBox="0 0 24 24"
            width={size}
            height={size}
            fill="none"
            stroke="currentColor"
            strokeWidth={1.6}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
            style={{ flex: 'none' }}
        >
            <path d={d} />
        </svg>
    );
}

const btnBase: React.CSSProperties = {
    borderRadius: 12,
    border: `1px solid ${v('sw-off-bd')}`,
    background: v('sw-off-bg'),
    color: v('sw-off-fg'),
    fontFamily: 'inherit',
    fontWeight: 600,
    cursor: 'pointer',
};
const box: React.CSSProperties = {
    background: '#26262a',
    border: `1px solid ${v('border')}`,
    borderRadius: 13,
    padding: '8px 10px',
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
    minWidth: 0,
};
const POWER = 'M12 3v8 M6.5 6.5a8 8 0 1 0 11 0';
const offStyle: React.CSSProperties = {
    height: 54,
    borderRadius: 14,
    border: `1.5px solid ${v('warn-bd')}`,
    background: 'transparent',
    color: v('warn-fg'),
    fontFamily: 'inherit',
    fontSize: 15,
    fontWeight: 700,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
};
const cap: React.CSSProperties = { fontSize: 11, letterSpacing: '0.08em', fontWeight: 600, color: v('text-2') };

/** plus/minus that repeats while held */
function HoldButton({
    label,
    onStep,
    touch,
}: {
    label: string;
    onStep: (big: boolean) => boolean;
    touch: () => void;
}): React.JSX.Element {
    const timer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const stop = React.useCallback((): void => {
        if (timer.current) {
            clearTimeout(timer.current);
            timer.current = undefined;
        }
    }, []);
    React.useEffect(() => stop, [stop]);
    const down = (e: React.PointerEvent): void => {
        e.preventDefault();
        stop();
        touch();
        const t0 = Date.now();
        onStep(false);
        const next = (): void => {
            timer.current = setTimeout(
                () => {
                    const held = Date.now() - t0;
                    if (!onStep(holdStep(1, held) > 1)) {
                        return stop();
                    }
                    next();
                },
                holdDelay(Date.now() - t0),
            );
        };
        next();
    };
    return (
        <button
            type="button"
            className="zh-btn"
            aria-label={label === '+' ? 'mehr' : 'weniger'}
            onPointerDown={down}
            onPointerUp={stop}
            onPointerLeave={stop}
            onPointerCancel={stop}
            onContextMenu={e => e.preventDefault()}
            style={{ ...btnBase, width: 40, height: 40, fontSize: 20, flex: 'none', touchAction: 'none' }}
        >
            {label === '-' ? '−' : '+'}
        </button>
    );
}

function Stepper(p: {
    caption: string;
    value: React.ReactNode;
    onStep: (dir: 1 | -1, big: boolean) => boolean;
    touch: () => void;
}): React.JSX.Element {
    return (
        <div style={box}>
            <span style={cap}>{p.caption}</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <HoldButton
                    label="-"
                    onStep={big => p.onStep(-1, big)}
                    touch={p.touch}
                />
                <b style={{ flex: 1, textAlign: 'center', fontSize: 24, fontWeight: 600, whiteSpace: 'nowrap' }}>
                    {p.value}
                </b>
                <HoldButton
                    label="+"
                    onStep={big => p.onStep(1, big)}
                    touch={p.touch}
                />
            </div>
        </div>
    );
}

function Pill({ dot, children }: { dot: string; children: React.ReactNode }): React.JSX.Element {
    return (
        <span
            style={{
                height: 26,
                padding: '0 10px',
                borderRadius: 13,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 12.5,
                fontWeight: 600,
                background: v('sw-off-bg'),
                border: `1px solid ${v('sw-off-bd')}`,
                color: v('sw-off-fg'),
            }}
        >
            <i style={{ width: 7, height: 7, borderRadius: '50%', background: dot }} />
            {children}
        </span>
    );
}

export function BackofenPopup(p: BackofenPopupProps): React.JSX.Element {
    const restart = useAutoClose(p.onClose);
    const touch = React.useCallback(() => restart(POPUP_IDLE_MS), [restart]);
    React.useEffect(() => touch(), [touch]);
    const [sel, setSel] = React.useState<BackofenSel>(p.initial);
    // the latest selection for the hold timers (they live longer than one render); change() keeps it current
    const selRef = React.useRef(sel);

    const running = p.phase === 'heizt' || p.phase === 'laeuft';
    const dot =
        p.phase === 'offline' || p.phase === 'fehler'
            ? v('warn-bd')
            : p.phase === 'heizt'
              ? '#ff8a3d'
              : p.phase === 'aus'
                ? '#77756e'
                : v('st-led');

    const change = (f: (s: BackofenSel) => BackofenSel | null): boolean => {
        const next = f(selRef.current);
        if (!next) {
            return false;
        }
        selRef.current = next;
        setSel(next);
        return true;
    };

    const ofen = sel.art === 'ofen';
    const mode = modeOf(sel.key);
    // iPhone app, folded (lib/schmal.ts): ring above the values, steppers and buttons in fewer columns
    const schmal = !!useSchmal();
    const w = wish(sel);
    const summary = ofen
        ? `${mode?.[2] ?? sel.key} · ${w.soll} °C · ${w.dauer ? `${fmtDauer(w.dauer)}, fertig ${fmtClock(p.now + w.dauer * 1000)}` : 'ohne Ende'}${w.fast ? ' · schnell' : ''}`
        : `Mikrowelle ${MIKRO.find(m => m[0] === sel.mKey)?.[1] ?? ''} · ${fmtMmSs(w.dauer)}`;

    const head = (
        <div style={{ display: 'flex', gap: 6, marginTop: -8, flexWrap: 'wrap' }}>
            <Pill dot={dot}>{PHASE_TEXT[p.phase]}</Pill>
            {p.phase !== 'offline' && p.cavity !== undefined ? (
                <Pill dot="#77756e">{Math.round(p.cavity)} °C</Pill>
            ) : null}
            {p.phase !== 'offline' && p.door ? <Pill dot="#77756e">Tür {p.door}</Pill> : null}
        </div>
    );

    let body: React.ReactNode;
    if (p.phase === 'offline') {
        body = (
            <div style={{ ...box, padding: 16, fontSize: 14, color: v('text-2') }}>
                Ofen oder Home-Connect-Cloud nicht erreichbar. Starten ist erst wieder möglich, wenn die Verbindung
                steht. Am Gerät lässt er sich immer bedienen.
            </div>
        );
    } else if (running && p.run) {
        const r = p.run;
        const R = 62;
        const C = 2 * Math.PI * R;
        let prog: number;
        let big: string;
        let small: string;
        const heat = p.phase === 'heizt';
        if (heat && r.cavity !== undefined && r.setpoint) {
            prog = Math.max(0, Math.min(100, ((r.cavity - 20) / (r.setpoint - 20)) * 100));
            big = `${Math.round(r.cavity)}°`;
            small = `heizt auf ${r.setpoint} °C`;
        } else if (r.left !== undefined && r.duration) {
            prog = (1 - r.left / r.duration) * 100;
            big = r.microwave && r.left < 600 ? fmtMmSs(r.left) : fmtDauer(Math.max(60, r.left));
            small = `noch · ${Math.round(prog)} %`;
        } else {
            prog = 100;
            big = r.cavity !== undefined ? `${Math.round(r.cavity)}°` : 'läuft';
            small = r.setpoint ? `hält ${r.setpoint} °C · ohne Ende` : 'ohne Ende';
        }
        const rows: [string, React.ReactNode][] = [['Programm', r.name]];
        if (!r.microwave && r.setpoint) {
            rows.push(['Temperatur', `${r.cavity !== undefined ? Math.round(r.cavity) : '–'} / ${r.setpoint} °C`]);
        }
        rows.push([
            'Ende',
            r.left !== undefined ? (
                `${fmtClock(p.now + r.left * 1000)} Uhr`
            ) : (
                <span key="e">
                    ohne Ende <small style={{ color: v('text-2'), fontWeight: 500 }}>(Stopp von Hand)</small>
                </span>
            ),
        ]);
        if (!r.microwave) {
            rows.push(['Vorheizen', r.preheatDone ? 'fertig' : 'läuft']);
        }
        if (r.fast) {
            rows.push(['Extras', 'Schnellaufheizen']);
        }
        body = (
            <>
                <div
                    style={{
                        display: 'grid',
                        gridTemplateColumns: schmal ? '1fr' : '180px 1fr',
                        justifyItems: schmal ? 'center' : undefined,
                        gap: schmal ? 10 : 18,
                        alignItems: 'center',
                        background: '#26262a',
                        border: `1px solid ${v('border')}`,
                        borderRadius: 16,
                        padding: '12px 14px',
                    }}
                >
                    <div style={{ position: 'relative', width: 170, height: 170 }}>
                        <svg
                            viewBox="0 0 140 140"
                            width={170}
                            height={170}
                            aria-hidden
                            style={{ position: 'absolute', inset: 0, transform: 'rotate(-90deg)' }}
                        >
                            <circle
                                cx={70}
                                cy={70}
                                r={R}
                                fill="none"
                                stroke="#3a3a40"
                                strokeWidth={9}
                            />
                            <circle
                                cx={70}
                                cy={70}
                                r={R}
                                fill="none"
                                stroke={heat ? '#ff8a3d' : v('st-led')}
                                strokeWidth={9}
                                strokeLinecap="round"
                                strokeDasharray={C}
                                strokeDashoffset={C * (1 - prog / 100)}
                                style={{ transition: 'stroke-dashoffset .6s, stroke .4s' }}
                            />
                        </svg>
                        <div
                            style={{
                                position: 'absolute',
                                inset: 0,
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                        >
                            <b style={{ fontSize: 36, fontWeight: 600, lineHeight: 1 }}>{big}</b>
                            <small style={{ fontSize: 11.5, color: v('text-2'), marginTop: 4 }}>{small}</small>
                        </div>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '8px 14px', fontSize: 16 }}>
                        {rows.map(([a, b]) => (
                            <React.Fragment key={a}>
                                <span style={{ color: v('text-2'), fontSize: 13.5, alignSelf: 'center' }}>{a}</span>
                                <b style={{ fontWeight: 600 }}>{b}</b>
                            </React.Fragment>
                        ))}
                    </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: schmal ? '1fr 130px' : '1fr 170px', gap: 8 }}>
                    <button
                        type="button"
                        className="zh-btn"
                        onClick={() => {
                            touch();
                            p.onStop();
                        }}
                        style={{
                            height: 54,
                            borderRadius: 14,
                            border: 'none',
                            background: v('warn-bd'),
                            color: '#fff',
                            fontFamily: 'inherit',
                            fontSize: 17,
                            fontWeight: 700,
                            cursor: 'pointer',
                        }}
                    >
                        Stopp
                    </button>
                    <button
                        type="button"
                        className="zh-btn"
                        onClick={() => {
                            touch();
                            p.onOff();
                        }}
                        style={offStyle}
                    >
                        <Ico
                            d={POWER}
                            size={20}
                        />
                        Stopp + Aus
                    </button>
                </div>
            </>
        );
    } else {
        const blocked = p.blocked;
        const note =
            p.note ||
            blocked ||
            (p.phase === 'fertig' && p.finishedAt
                ? `Fertig um ${fmtClock(p.finishedAt)} – Tür öffnen, dann wieder bereit`
                : '');
        body = (
            <>
                <div
                    style={{
                        display: 'flex',
                        gap: 4,
                        background: '#26262a',
                        border: `1px solid ${v('border')}`,
                        borderRadius: 12,
                        padding: 3,
                    }}
                >
                    {(['ofen', 'mikro'] as const).map(a => (
                        <button
                            key={a}
                            type="button"
                            onClick={() => {
                                touch();
                                change(s => ({ ...s, art: a }));
                            }}
                            style={{
                                flex: 1,
                                height: 34,
                                border: 'none',
                                borderRadius: 9,
                                fontFamily: 'inherit',
                                fontSize: 14,
                                fontWeight: 600,
                                cursor: 'pointer',
                                background: sel.art === a ? v('sw-off-bg') : 'transparent',
                                color: sel.art === a ? v('text') : v('text-2'),
                                boxShadow: sel.art === a ? `inset 0 0 0 1px ${v('sw-off-bd')}` : 'none',
                            }}
                        >
                            {a === 'ofen' ? 'Backofen' : 'Mikrowelle'}
                        </button>
                    ))}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 6 }}>
                    {(ofen ? OFEN.map(m => [m[0], m[1]] as [string, string]) : MIKRO).map(([k, n]) => {
                        const on = ofen ? sel.key === k : sel.mKey === k;
                        return (
                            <button
                                key={k}
                                type="button"
                                onClick={() => {
                                    touch();
                                    change(s => {
                                        if (!ofen) {
                                            return { ...s, mKey: k };
                                        }
                                        const m = modeOf(k);
                                        return {
                                            ...s,
                                            key: k,
                                            soll: m ? Math.min(m[4], Math.max(m[3], s.soll)) : s.soll,
                                        };
                                    });
                                }}
                                style={{
                                    ...btnBase,
                                    height: 58,
                                    borderRadius: 11,
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: 3,
                                    fontSize: 11.5,
                                    lineHeight: 1.05,
                                    padding: '0 4px',
                                    minWidth: 0,
                                    ...(on
                                        ? { background: v('sw-on'), borderColor: v('sw-on'), color: v('sw-on-fg') }
                                        : null),
                                }}
                            >
                                <Ico d={ofen ? ICONS[k] : ICONS.mikro} />
                                {n}
                            </button>
                        );
                    })}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: schmal ? '1fr 1fr' : '1fr 1fr 130px', gap: 8 }}>
                    {ofen ? (
                        <Stepper
                            caption="TEMPERATUR"
                            touch={touch}
                            value={
                                <>
                                    {sel.soll}
                                    <small style={{ fontSize: 13, color: v('text-2'), fontWeight: 500 }}> °C</small>
                                </>
                            }
                            onStep={(dir, bigStep) =>
                                change(s => {
                                    const m = modeOf(s.key);
                                    const n = Math.min(
                                        m?.[4] ?? 300,
                                        Math.max(m?.[3] ?? 30, s.soll + dir * (bigStep ? 10 : 5)),
                                    );
                                    return n === s.soll ? null : { ...s, soll: n };
                                })
                            }
                        />
                    ) : (
                        <div style={{ ...box, opacity: 0.45 }}>
                            <span style={cap}>TEMPERATUR</span>
                            <b style={{ fontSize: 15, color: v('text-2'), textAlign: 'center', lineHeight: '40px' }}>
                                keine (Mikrowelle)
                            </b>
                        </div>
                    )}
                    {ofen ? (
                        <Stepper
                            caption="DAUER"
                            touch={touch}
                            value={sel.dauer ? fmtDauer(sel.dauer) : <span style={{ fontSize: 16 }}>ohne Ende</span>}
                            onStep={(dir, bigStep) =>
                                change(s => {
                                    const n = Math.min(MAX_OVEN_S, Math.max(0, s.dauer + dir * (bigStep ? 600 : 300)));
                                    return n === s.dauer ? null : { ...s, dauer: n };
                                })
                            }
                        />
                    ) : (
                        <Stepper
                            caption="DAUER (PFLICHT)"
                            touch={touch}
                            value={fmtMmSs(sel.mDauer)}
                            onStep={(dir, bigStep) =>
                                change(s => {
                                    const n = Math.min(MAX_MICRO_S, Math.max(15, s.mDauer + dir * (bigStep ? 30 : 15)));
                                    return n === s.mDauer ? null : { ...s, mDauer: n };
                                })
                            }
                        />
                    )}
                    <div style={{ ...box, opacity: ofen ? 1 : 0.45, gridColumn: schmal ? '1 / -1' : undefined }}>
                        <span style={cap}>SCHNELL&shy;AUFHEIZEN</span>
                        <button
                            type="button"
                            disabled={!ofen || !mode?.[5]}
                            onClick={() => {
                                touch();
                                change(s => ({ ...s, fast: !s.fast }));
                            }}
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 8,
                                height: 40,
                                background: 'none',
                                border: 'none',
                                color: v('text'),
                                fontFamily: 'inherit',
                                fontSize: 13.5,
                                fontWeight: 600,
                                cursor: 'pointer',
                                padding: 0,
                                opacity: ofen && mode?.[5] ? 1 : 0.4,
                                textAlign: 'left',
                            }}
                        >
                            <span
                                style={{
                                    width: 38,
                                    height: 22,
                                    borderRadius: 11,
                                    position: 'relative',
                                    flex: 'none',
                                    background: w.fast ? v('sw-on-fg') : '#4a4a50',
                                }}
                            >
                                <span
                                    style={{
                                        position: 'absolute',
                                        top: 3,
                                        left: w.fast ? 19 : 3,
                                        width: 16,
                                        height: 16,
                                        borderRadius: '50%',
                                        background: w.fast ? v('sw-on') : '#9a978e',
                                        transition: 'left .2s',
                                    }}
                                />
                            </span>
                            {!ofen ? '–' : mode?.[5] ? (w.fast ? 'an' : 'aus') : 'nicht bei dieser Heizart'}
                        </button>
                    </div>
                </div>
                <div
                    style={{
                        display: 'grid',
                        gridTemplateColumns: p.poweredOn && !schmal ? '1fr 150px' : '1fr',
                        gap: 8,
                    }}
                >
                    <button
                        type="button"
                        className="zh-btn"
                        disabled={!!blocked || p.phase === 'startet'}
                        onClick={() => {
                            touch();
                            p.onStart(w, selRef.current);
                        }}
                        style={{
                            height: 54,
                            borderRadius: 14,
                            border: 'none',
                            fontFamily: 'inherit',
                            fontSize: 17,
                            fontWeight: 700,
                            cursor: blocked ? 'default' : 'pointer',
                            background: blocked || p.phase === 'startet' ? v('sw-off-bg') : v('sw-on'),
                            color: blocked || p.phase === 'startet' ? '#77756e' : v('sw-on-fg'),
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                        }}
                    >
                        {p.phase === 'startet' ? 'Wird gestartet und geprüft …' : `Starten · ${summary}`}
                    </button>
                    {p.poweredOn ? (
                        <button
                            type="button"
                            className="zh-btn"
                            onClick={() => {
                                touch();
                                p.onOff();
                            }}
                            style={offStyle}
                        >
                            <Ico
                                d={POWER}
                                size={20}
                            />
                            Ausschalten
                        </button>
                    ) : null}
                </div>
                <span
                    style={{
                        fontSize: 12,
                        textAlign: 'center',
                        minHeight: 16,
                        color: p.noteBad || (!p.note && blocked) ? v('warn-fg') : v('text-2'),
                    }}
                >
                    {note}
                </span>
            </>
        );
    }

    return (
        <Frame
            kind="GERÄTE"
            title={p.title}
            label={`${p.title}: ${PHASE_TEXT[p.phase]}`}
            onClose={p.onClose}
            width={590}
            hint=""
        >
            <div
                onPointerDown={touch}
                style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
            >
                {head}
                {body}
            </div>
        </Frame>
    );
}
