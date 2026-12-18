/*
 * Popup of the washing machine tile (ZuhauseWaschmaschine), layout as the approved preview waschmaschine.html
 * (Sven 10.12.2026, Weg A): before the start 20 programs (marked: selected at the device; programs outside the
 * API grey unless chosen there), temperature, spin, "Zeitpunkt" (Sofort / Fertig um / Start um in an own
 * window like the climate timer), the device's extras shown only, one big start button; while running a ring
 * with the time left, values, an estimated phase strip (calm, no pulsing), Pause / Fortsetzen / Abbrechen
 * (twice). Below: five maintenance cards with "Erledigt".
 */
import React from 'react';

import {
    ABORT_ARM_MS,
    type CareItem,
    type CareKey,
    dayLabel,
    endOf,
    EXTRAS,
    extraText,
    fmtClock,
    fmtLeft,
    OP_TEXT,
    type Phase,
    POPUP_IDLE_MS,
    PRESET_HOURS,
    presetTarget,
    progOf,
    PROGS,
    type Sel,
    selFor,
    spinsOf,
    spinText,
    stepIn,
    stepTarget,
    tempText,
    WASH_PHASES,
    washPhase,
    type Wish,
    wishOf,
} from '../lib/waschmaschine';
import { v } from '../lib/theme';
import { Frame, useAutoClose } from './ControlPopups';
import { useSchmal } from './Schmal';

export interface WaschDevice {
    /** program selected at the device (key after LaundryCare.Washer.Program.) */
    key: string;
    temp: string | null;
    spin: string | null;
    /** option name -> value of the device (extras) */
    extras: Record<string, unknown>;
    /** duration of the selected program in s (newest value) */
    dur?: number;
}

export interface WaschRun {
    name: string;
    temp: string | null;
    spin: string | null;
    extras: string[];
    /** s left (Run/Pause) */
    left?: number;
    progress: number;
    /** DelayedStart: end and start time (ms) */
    endAt?: number;
    startAt?: number;
    startedBy: string;
}

export interface WaschPopupProps {
    title: string;
    now: number;
    phase: Phase;
    /** OperationState tail */
    op: string;
    door: 'offen' | 'zu' | 'verriegelt' | '';
    remoteStart: boolean;
    /** blocker for the start (from startBlocked, without the program) */
    blockedFor: (key: string) => string;
    note: string;
    noteBad: boolean;
    finishedAt?: number;
    device: WaschDevice;
    run?: WaschRun;
    care: CareItem[];
    washes: number;
    initial: Sel;
    onStart: (w: Wish, sel: Sel) => void;
    onPause: () => void;
    onResume: () => void;
    onAbort: () => void;
    /** switch off (only offered when ready or finished, the script checks again) */
    onOff: () => void;
    onDone: (k: CareKey) => void;
    onClose: () => void;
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
// full border shorthand: mixing border and borderColor leaves a wrong colour after a change in React
const lit: React.CSSProperties = { background: v('sw-on'), border: `1px solid ${v('sw-on')}`, color: v('sw-on-fg') };
const box: React.CSSProperties = {
    background: '#26262a',
    border: `1px solid ${v('border')}`,
    borderRadius: 13,
    padding: '5px 9px',
    display: 'flex',
    flexDirection: 'column',
    gap: 3,
    minWidth: 0,
};
const cap: React.CSSProperties = { fontSize: 10.5, letterSpacing: '0.08em', fontWeight: 600, color: v('text-2') };
const big: React.CSSProperties = {
    height: 42,
    borderRadius: 14,
    border: 'none',
    fontFamily: 'inherit',
    fontSize: 16,
    fontWeight: 700,
    cursor: 'pointer',
    width: '100%',
};
const HINT = '#ffb35c';
const POWER = 'M12 3v8 M6.5 6.5a8 8 0 1 0 11 0';
const offStyle: React.CSSProperties = {
    height: 42,
    padding: '0 14px',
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
    gap: 6,
    whiteSpace: 'nowrap',
};

export const CARE_ICON: Record<CareKey, string> = {
    trommel: 'M4 3h16v18H4z M4 6h16 M6 13a6 6 0 1 0 12 0a6 6 0 1 0-12 0 M9.5 13a2.5 2.5 0 0 1 5 0',
    sieb: 'M4 5h16l-6 7v6l-4 2v-8z',
    pumpe: 'M5 12a7 7 0 1 0 14 0a7 7 0 1 0-14 0 M12 5v4 M12 15v4 M5 12h4 M15 12h4',
    schublade: 'M3 8h18v10H3z M3 8l3-4h12l3 4 M9 12h6',
    dichtung: 'M4 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0 M7 12a5 5 0 1 0 10 0a5 5 0 1 0-10 0',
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
                whiteSpace: 'nowrap',
            }}
        >
            <i style={{ width: 7, height: 7, borderRadius: '50%', background: dot }} />
            {children}
        </span>
    );
}

function Step(p: {
    caption: string;
    value: string;
    can: [boolean, boolean];
    onStep: (dir: 1 | -1) => void;
}): React.JSX.Element {
    const b = (dir: 1 | -1): React.JSX.Element => (
        <button
            type="button"
            className="zh-btn"
            aria-label={dir > 0 ? 'mehr' : 'weniger'}
            disabled={!p.can[dir > 0 ? 1 : 0]}
            onClick={() => p.onStep(dir)}
            style={{
                ...btnBase,
                width: 36,
                height: 34,
                fontSize: 20,
                flex: 'none',
                opacity: p.can[dir > 0 ? 1 : 0] ? 1 : 0.35,
                cursor: p.can[dir > 0 ? 1 : 0] ? 'pointer' : 'default',
            }}
        >
            {dir > 0 ? '+' : '−'}
        </button>
    );
    return (
        <div style={box}>
            <span style={cap}>{p.caption}</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                {b(-1)}
                <b style={{ flex: 1, textAlign: 'center', fontSize: 19, fontWeight: 600, whiteSpace: 'nowrap' }}>
                    {p.value}
                </b>
                {b(1)}
            </div>
        </div>
    );
}

/** time window like the climate timer: Fertig um / Start um, presets, ±15 min, Übernehmen */
function TimeWindow(p: {
    now: number;
    durMs: number;
    mode: 'end' | 'start';
    target: number | null;
    onChange: (mode: 'end' | 'start', target: number | null) => void;
    onOk: () => void;
    onCancel: () => void;
}): React.JSX.Element {
    const { now, durMs, mode, target } = p;
    const end = target === null ? now + durMs : endOf(mode, target, durMs);
    const start = end - durMs;
    const shown = mode === 'end' ? end : start;
    const presetBtn: React.CSSProperties = {
        ...btnBase,
        height: 36,
        borderRadius: 10,
        color: v('text'),
        fontSize: 16,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        lineHeight: 1,
        fontVariantNumeric: 'tabular-nums',
    };
    const small = (on: boolean): React.CSSProperties => ({
        fontSize: 10.5,
        fontWeight: 500,
        marginTop: 2,
        color: on ? v('sw-on-fg') : v('text-2'),
    });
    return (
        <div
            style={{
                position: 'absolute',
                inset: -4,
                background: '#222225',
                border: `1px solid ${v('sw-off-bd')}`,
                borderRadius: 16,
                zIndex: 5,
                padding: '8px 14px 10px',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
            }}
        >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ flex: 1, fontSize: 16, fontWeight: 600 }}>
                    {mode === 'end' ? 'Wann soll die Wäsche fertig sein?' : 'Wann soll die Maschine starten?'}
                </span>
                <button
                    type="button"
                    className="zh-btn"
                    aria-label="schließen"
                    onClick={p.onCancel}
                    style={{ ...btnBase, width: 38, height: 38, fontSize: 17, color: v('text') }}
                >
                    ✕
                </button>
            </div>
            <div
                style={{
                    display: 'flex',
                    background: '#1f1f22',
                    border: `1px solid ${v('sw-off-bd')}`,
                    borderRadius: 8,
                    padding: 2,
                    gap: 2,
                }}
            >
                {(['end', 'start'] as const).map(m => (
                    <button
                        key={m}
                        type="button"
                        onClick={() => {
                            // same moment, other view
                            const t = target === null ? null : endOf(mode, target, durMs) - (m === 'end' ? 0 : durMs);
                            p.onChange(m, t);
                        }}
                        style={{
                            flex: 1,
                            height: 30,
                            border: 'none',
                            borderRadius: 6,
                            fontFamily: 'inherit',
                            fontSize: 13,
                            fontWeight: 600,
                            letterSpacing: '0.06em',
                            cursor: 'pointer',
                            background: mode === m ? v('sw-on') : 'transparent',
                            color: mode === m ? v('sw-on-fg') : v('text-2'),
                        }}
                    >
                        {m === 'end' ? 'FERTIG UM' : 'START UM'}
                    </button>
                ))}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 7 }}>
                <button
                    type="button"
                    onClick={() => p.onChange(mode, null)}
                    style={{ ...presetBtn, ...(target === null ? lit : null) }}
                >
                    Sofort<small style={small(target === null)}>jetzt</small>
                </button>
                {PRESET_HOURS.map(h => {
                    const t = presetTarget(h, mode, durMs, now);
                    const on = t !== null && t === target;
                    return (
                        <button
                            key={h}
                            type="button"
                            disabled={t === null}
                            onClick={() => t !== null && p.onChange(mode, t)}
                            style={{
                                ...presetBtn,
                                ...(on ? lit : null),
                                opacity: t === null ? 0.3 : 1,
                                cursor: t === null ? 'default' : 'pointer',
                            }}
                        >
                            {String(h).padStart(2, '0')}:00
                            <small style={small(on)}>{t === null ? '' : dayLabel(t, now)}</small>
                        </button>
                    );
                })}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 14 }}>
                {([-1, 1] as const).map(dir => (
                    <React.Fragment key={dir}>
                        {dir > 0 ? (
                            <div
                                style={{
                                    minWidth: 150,
                                    textAlign: 'center',
                                    fontSize: 30,
                                    fontWeight: 600,
                                    lineHeight: 1,
                                    fontVariantNumeric: 'tabular-nums',
                                }}
                            >
                                {target === null ? 'Sofort' : fmtClock(shown)}
                                <small
                                    style={{
                                        display: 'block',
                                        fontSize: 11.5,
                                        color: v('text-2'),
                                        fontWeight: 500,
                                        marginTop: 3,
                                    }}
                                >
                                    {target === null ? '' : dayLabel(shown, now)}
                                </small>
                            </div>
                        ) : null}
                        <button
                            type="button"
                            className="zh-btn"
                            aria-label={dir > 0 ? 'später' : 'früher'}
                            onClick={() => p.onChange(mode, stepTarget(target, dir, mode, durMs, now))}
                            style={{ ...btnBase, width: 52, height: 38, fontSize: 22 }}
                        >
                            {dir > 0 ? '+' : '−'}
                        </button>
                    </React.Fragment>
                ))}
            </div>
            <div style={{ textAlign: 'center', fontSize: 12.5, color: v('text-2') }}>
                Start ca. <b style={{ color: v('text') }}>{fmtClock(start)}</b> · fertig{' '}
                <b style={{ color: v('text') }}>{fmtClock(end)}</b>
                {dayLabel(end, now) === 'morgen' ? ' (morgen)' : ''} · Dauer {fmtLeft(durMs / 1000)} · höchstens 24 h
                voraus
            </div>
            <button
                type="button"
                className="zh-btn"
                onClick={p.onOk}
                style={{ ...big, flex: 'none', background: v('sw-on'), color: v('sw-on-fg') }}
            >
                Übernehmen
            </button>
        </div>
    );
}

export function WaschPopup(p: WaschPopupProps): React.JSX.Element {
    const restart = useAutoClose(p.onClose);
    const touch = React.useCallback(() => restart(POPUP_IDLE_MS), [restart]);
    // iPhone app, folded (lib/schmal.ts): fewer columns, ring above the values (Sven 17.12.2026)
    const schmal = !!useSchmal();
    React.useEffect(() => touch(), [touch]);
    const [sel, setSel] = React.useState<Sel>(p.initial);
    const [zw, setZw] = React.useState<{ mode: 'end' | 'start'; target: number | null } | null>(null);
    const [abortArm, setAbortArm] = React.useState(0);
    React.useEffect(() => {
        if (!abortArm) {
            return undefined;
        }
        const t = setTimeout(() => setAbortArm(0), ABORT_ARM_MS);
        return () => clearTimeout(t);
    }, [abortArm]);

    const now = p.now;
    const op = p.op;
    const dev = p.device;
    const prog = progOf(sel.key) ?? PROGS[1];
    // duration: the device's newest value when its program (with its extras) is taken over
    const durS = sel.fromDev && sel.key === dev.key && dev.dur ? dev.dur : prog.d;
    const durMs = durS * 1000;
    const endAt = sel.endAt && sel.endAt >= now + durMs ? sel.endAt : 0;

    const dot =
        p.phase === 'offline' || p.phase === 'fehler' || p.phase === 'gestoppt'
            ? v('warn-bd')
            : p.phase === 'laeuft' || p.phase === 'geplant' || p.phase === 'startet'
              ? v('sw-on')
              : p.phase === 'aus'
                ? '#77756e'
                : v('st-led');
    const head = (
        <div style={{ display: 'flex', gap: 6, marginTop: -8, flexWrap: 'wrap' }}>
            <Pill dot={dot}>{p.phase === 'offline' ? 'nicht verbunden' : (OP_TEXT[op] ?? op ?? '–')}</Pill>
            {p.phase !== 'offline' && p.door ? <Pill dot="#77756e">Tür {p.door}</Pill> : null}
            {p.phase !== 'offline' ? <Pill dot={p.remoteStart ? v('st-led') : v('warn-bd')}>Fernstart</Pill> : null}
        </div>
    );

    const offBtn = (
        <button
            type="button"
            className="zh-btn"
            aria-label="Waschmaschine ausschalten"
            onClick={() => {
                touch();
                p.onOff();
            }}
            style={offStyle}
        >
            <svg
                viewBox="0 0 24 24"
                width={18}
                height={18}
                fill="none"
                stroke="currentColor"
                strokeWidth={1.8}
                strokeLinecap="round"
                aria-hidden
            >
                <path d={POWER} />
            </svg>
            Aus
        </button>
    );

    const choose = op === 'Ready' || op === 'Inactive' || op === '' || p.phase === 'startet' || p.phase === 'gestoppt';
    let body: React.ReactNode;

    if (p.phase === 'offline') {
        body = (
            <div style={{ ...box, padding: 16, fontSize: 14, color: v('text-2') }}>
                Waschmaschine oder Home-Connect-Cloud nicht erreichbar. Starten ist erst wieder möglich, wenn die
                Verbindung steht. Am Gerät lässt sie sich immer bedienen.
            </div>
        );
    } else if (choose) {
        const blocked = p.blockedFor(sel.key);
        const devExtras = sel.fromDev && sel.key === dev.key ? dev.extras : {};
        const extrasTxt = EXTRAS.map(e => extraText(e, devExtras[e.api])).filter(Boolean) as string[];
        const temps = prog.t;
        const spins = spinsOf(prog);
        const ti = sel.temp === null ? -1 : temps.indexOf(sel.temp);
        const si = sel.spin === null ? -1 : spins.indexOf(sel.spin);
        const devName = (progOf(dev.key)?.n ?? '').replace(/[\u00ad\u200b]/g, '');
        const note =
            p.note ||
            blocked ||
            (sel.fromDev
                ? `Vom Gerät übernommen${extrasTxt.length ? `: ${extrasTxt.join(', ')}` : ' (keine Extras)'}.`
                : `Programm am Tablet gewählt – ${
                      Object.keys(dev.extras).some(k =>
                          extraText(
                              EXTRAS.find(e => e.api === k)!,
                              dev.extras[k],
                          ),
                      )
                          ? `Extras vom Gerät (${devName}) fallen weg. `
                          : ''
                  }Extras nur am Gerät wählbar.`);
        const noteColor = p.noteBad ? v('warn-fg') : !p.note && blocked ? HINT : v('text-2');
        const startEnd = endAt || now + durMs;
        const summary = `${prog.n.replace(/[\u00ad\u200b]/g, '')} · ${tempText(sel.temp)}${sel.spin ? ` · ${spinText(sel.spin)}` : ''}${endAt ? ` · fertig ${fmtClock(endAt)}` : ''}`;

        body = (
            <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div
                    style={{
                        display: 'grid',
                        gridTemplateColumns: `repeat(${schmal ? 4 : 7}, minmax(0, 1fr))`,
                        gap: 5,
                    }}
                >
                    {PROGS.map(x => {
                        const atDev = x.k === dev.key;
                        const disabled = !x.api && !atDev;
                        return (
                            <button
                                key={x.k}
                                type="button"
                                disabled={disabled}
                                onClick={() => {
                                    touch();
                                    setZw(null);
                                    setSel(s =>
                                        atDev
                                            ? {
                                                  ...s,
                                                  key: x.k,
                                                  temp: dev.temp,
                                                  spin: dev.spin,
                                                  endAt: 0,
                                                  fromDev: true,
                                                  ...fit(x.k, dev),
                                              }
                                            : { ...selFor(x.k, s.mode) },
                                    );
                                }}
                                style={{
                                    ...btnBase,
                                    position: 'relative',
                                    height: 28,
                                    borderRadius: 10,
                                    fontSize: 11.5,
                                    lineHeight: 1.05,
                                    padding: '0 3px',
                                    minWidth: 0,
                                    textAlign: 'center',
                                    ...(x.k === sel.key ? lit : null),
                                    boxShadow: atDev ? `inset 0 -3px 0 ${HINT}` : 'none',
                                    opacity: disabled ? 0.3 : 1,
                                    cursor: disabled ? 'default' : 'pointer',
                                }}
                            >
                                {x.n}
                            </button>
                        );
                    })}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: schmal ? '1fr 1fr' : '1fr 1fr 1fr', gap: 7 }}>
                    <Step
                        caption="TEMPERATUR"
                        value={tempText(sel.temp)}
                        can={[ti > 0, ti >= 0 && ti < temps.length - 1]}
                        onStep={dir => {
                            touch();
                            setSel(s => ({ ...s, temp: stepIn(temps, s.temp, dir) }));
                        }}
                    />
                    <Step
                        caption="SCHLEUDERN · U/MIN"
                        value={prog.sMax ? spinText(sel.spin) : '–'}
                        can={[si > 0, si >= 0 && si < spins.length - 1]}
                        onStep={dir => {
                            touch();
                            setSel(s => ({ ...s, spin: stepIn(spins, s.spin, dir) }));
                        }}
                    />
                    <button
                        type="button"
                        className="zh-btn"
                        onClick={() => {
                            touch();
                            setZw({
                                mode: sel.mode,
                                target: endAt ? (sel.mode === 'end' ? endAt : endAt - durMs) : null,
                            });
                        }}
                        style={{
                            ...box,
                            ...(schmal ? { gridColumn: '1 / -1' } : null),
                            cursor: 'pointer',
                            justifyContent: 'space-between',
                            color: v('text'),
                            fontFamily: 'inherit',
                            border: `1px solid ${endAt ? v('sw-on') : v('border')}`,
                            textAlign: 'center',
                        }}
                    >
                        <span style={{ ...cap, textAlign: 'left' }}>ZEITPUNKT</span>
                        <span
                            style={{
                                display: 'flex',
                                alignItems: 'baseline',
                                justifyContent: 'center',
                                gap: 6,
                                height: 26,
                            }}
                        >
                            {endAt ? (
                                <span style={{ fontSize: 12, fontWeight: 600, color: v('sw-on') }}>
                                    {sel.mode === 'end' ? 'FERTIG' : 'START'}
                                </span>
                            ) : null}
                            <b style={{ fontSize: 21, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                                {!endAt ? 'Sofort' : fmtClock(sel.mode === 'end' ? endAt : endAt - durMs)}
                            </b>
                        </span>
                        <span style={{ fontSize: 11, color: v('text-2') }}>
                            {!endAt
                                ? `fertig ca. ${fmtClock(startEnd)}`
                                : sel.mode === 'end'
                                  ? `Start ca. ${fmtClock(endAt - durMs)}${dayLabel(endAt, now) === 'morgen' ? ' · morgen' : ''}`
                                  : `fertig ca. ${fmtClock(endAt)}${dayLabel(endAt - durMs, now) === 'morgen' ? ' · morgen' : ''}`}
                        </span>
                    </button>
                </div>
                <div
                    style={{
                        display: 'grid',
                        gridTemplateColumns: `repeat(${schmal ? 3 : 6}, minmax(0, 1fr))`,
                        gap: 5,
                    }}
                >
                    {EXTRAS.map(e => {
                        const t = extraText(e, devExtras[e.api]);
                        const ok = prog.only.includes(e.k);
                        return (
                            <span
                                key={e.k}
                                style={{
                                    ...btnBase,
                                    height: 24,
                                    borderRadius: 8,
                                    fontSize: 11.5,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    whiteSpace: 'nowrap',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    padding: '0 4px',
                                    cursor: 'default',
                                    ...(t ? lit : null),
                                    opacity: ok || t ? 1 : 0.3,
                                }}
                            >
                                {t ?? e.n}
                            </span>
                        );
                    })}
                    <span
                        style={{
                            fontSize: 11,
                            color: v('text-2'),
                            alignSelf: 'center',
                            textAlign: 'center',
                            lineHeight: 1.15,
                        }}
                    >
                        Extras am Gerät
                        <br />
                        Dauer {fmtLeft(durS)}
                    </span>
                </div>
                <div
                    style={{
                        display: 'grid',
                        gridTemplateColumns: op === 'Ready' && !p.phase.startsWith('start') ? '1fr auto' : '1fr',
                        gap: 8,
                    }}
                >
                    <button
                        type="button"
                        className="zh-btn"
                        disabled={!!blocked || p.phase === 'startet'}
                        onClick={() => {
                            touch();
                            p.onStart(wishOf(sel, durMs, now), sel);
                        }}
                        style={{
                            ...big,
                            background: blocked || p.phase === 'startet' ? v('sw-off-bg') : v('sw-on'),
                            color: blocked || p.phase === 'startet' ? '#77756e' : v('sw-on-fg'),
                            cursor: blocked ? 'default' : 'pointer',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                        }}
                    >
                        {p.phase === 'startet' ? 'Wird gestartet und geprüft …' : `Starten · ${summary}`}
                    </button>
                    {op === 'Ready' && !p.phase.startsWith('start') ? offBtn : null}
                </div>
                <span style={{ fontSize: 12, textAlign: 'center', minHeight: 15, color: noteColor }}>{note}</span>
                {zw ? (
                    <TimeWindow
                        now={now}
                        durMs={durMs}
                        mode={zw.mode}
                        target={zw.target}
                        onChange={(mode, target) => {
                            touch();
                            setZw({ mode, target });
                        }}
                        onCancel={() => {
                            touch();
                            setZw(null);
                        }}
                        onOk={() => {
                            touch();
                            setSel(s => ({
                                ...s,
                                mode: zw.mode,
                                endAt: zw.target === null ? 0 : endOf(zw.mode, zw.target, durMs),
                            }));
                            setZw(null);
                        }}
                    />
                ) : null}
            </div>
        );
    } else {
        const r = p.run;
        const err = op === 'Error' || op === 'ActionRequired';
        const pct = r?.progress ?? 0;
        const R = 62;
        const Cc = 2 * Math.PI * R;
        let bt: string;
        let bs: string;
        if (op === 'DelayedStart') {
            bt = r?.endAt ? fmtClock(r.endAt) : '–';
            bs = `fertig um${r?.startAt ? ` · Start ${fmtClock(r.startAt)}` : ''}`;
        } else if (op === 'Finished') {
            bt = p.finishedAt ? fmtClock(p.finishedAt) : 'fertig';
            bs = 'fertig – Tür öffnen';
        } else if (err) {
            bt = '!';
            bs = op === 'Error' ? 'Fehler am Gerät' : 'Aktion nötig';
        } else if (op === 'Aborting') {
            bt = '…';
            bs = 'bricht ab';
        } else {
            bt = r?.left !== undefined ? fmtLeft(r.left) : 'läuft';
            bs = `${op === 'Pause' ? 'pausiert' : 'noch'} · ${pct} %`;
        }
        const ring = op === 'Pause' ? v('sw-on') : err ? v('warn-bd') : v('st-led');
        const rows: [string, React.ReactNode][] = [['Programm', r?.name ?? '–']];
        rows.push([
            'Einstellung',
            `${tempText(r?.temp)}${r?.spin ? ` · ${spinText(r.spin)} U/min` : ''}${r?.extras.length ? ` · ${r.extras.join(', ')}` : ''}`,
        ]);
        if ((op === 'Run' || op === 'Pause') && r?.left !== undefined) {
            rows.push([
                'Ende',
                <span key="e">
                    {fmtClock(now + r.left * 1000)} Uhr{' '}
                    <small style={{ color: v('text-2'), fontWeight: 500 }}>(geschätzt)</small>
                </span>,
            ]);
        }
        if (op === 'Finished' && p.finishedAt) {
            rows.push(['Fertig seit', `${fmtClock(p.finishedAt)} Uhr`]);
        }
        if (err) {
            rows.push([
                'Hinweis',
                <small
                    key="h"
                    style={{ fontWeight: 500, color: v('warn-fg') }}
                >
                    {op === 'Error'
                        ? 'Die Maschine meldet einen Fehler, aber keinen Grund. Code am Display ablesen.'
                        : 'Bitte an der Maschine nachsehen (z. B. Tür, Wasserhahn, Unwucht).'}
                </small>,
            ]);
        }
        if (r?.startedBy) {
            rows.push(['Gestartet', r.startedBy]);
        }
        const ph = washPhase(pct);
        const abortBtn = (label: string): React.JSX.Element => (
            <button
                type="button"
                className="zh-btn"
                onClick={() => {
                    touch();
                    if (abortArm && Date.now() - abortArm < ABORT_ARM_MS) {
                        setAbortArm(0);
                        p.onAbort();
                    } else {
                        setAbortArm(Date.now());
                    }
                }}
                style={{ ...big, background: v('warn-bd'), color: '#fff' }}
            >
                {abortArm ? 'Wirklich abbrechen?' : label}
            </button>
        );
        let btns: React.ReactNode = null;
        if (op === 'Run' || op === 'Pause') {
            btns = (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <button
                        type="button"
                        className="zh-btn"
                        onClick={() => {
                            touch();
                            if (op === 'Run') {
                                p.onPause();
                            } else {
                                p.onResume();
                            }
                        }}
                        style={{
                            ...big,
                            ...(op === 'Run'
                                ? {
                                      background: v('sw-off-bg'),
                                      color: v('text'),
                                      border: `1px solid ${v('sw-off-bd')}`,
                                  }
                                : { background: v('sw-on'), color: v('sw-on-fg') }),
                        }}
                    >
                        {op === 'Run' ? 'Pause' : 'Fortsetzen'}
                    </button>
                    {abortBtn('Abbrechen')}
                </div>
            );
        } else if (op === 'DelayedStart') {
            btns = abortBtn('Startvorwahl abbrechen');
        } else if (op === 'ActionRequired') {
            btns = abortBtn('Abbrechen');
        } else if (op === 'Finished') {
            btns = offBtn;
        }
        body = (
            <>
                <div
                    style={{
                        display: 'grid',
                        gridTemplateColumns: schmal ? '1fr' : '170px 1fr',
                        justifyItems: schmal ? 'center' : undefined,
                        gap: schmal ? 10 : 16,
                        alignItems: 'center',
                        background: '#26262a',
                        border: `1px solid ${v('border')}`,
                        borderRadius: 16,
                        padding: '10px 14px',
                    }}
                >
                    <div style={{ position: 'relative', width: 160, height: 160 }}>
                        <svg
                            viewBox="0 0 140 140"
                            width={160}
                            height={160}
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
                                stroke={ring}
                                strokeWidth={9}
                                strokeLinecap="round"
                                strokeDasharray={Cc}
                                strokeDashoffset={Cc * (1 - pct / 100)}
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
                            <b style={{ fontSize: 34, fontWeight: 600, lineHeight: 1 }}>{bt}</b>
                            <small style={{ fontSize: 11.5, color: v('text-2'), marginTop: 4 }}>{bs}</small>
                        </div>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '7px 14px', fontSize: 15.5 }}>
                        {rows.map(([a, b]) => (
                            <React.Fragment key={a}>
                                <span style={{ color: v('text-2'), fontSize: 13, alignSelf: 'center' }}>{a}</span>
                                <b style={{ fontWeight: 600 }}>{b}</b>
                            </React.Fragment>
                        ))}
                        {op === 'Run' || op === 'Pause' ? (
                            <>
                                <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 4, marginTop: 2 }}>
                                    {WASH_PHASES.map((x, i) => (
                                        <i
                                            key={x}
                                            style={{
                                                flex: 1,
                                                height: 6,
                                                borderRadius: 3,
                                                background: i < ph ? v('st-on-bd') : i === ph ? v('st-led') : '#3a3a40',
                                            }}
                                        />
                                    ))}
                                </div>
                                <div
                                    style={{ gridColumn: '1 / -1', display: 'flex', fontSize: 10.5, color: '#8b8981' }}
                                >
                                    {WASH_PHASES.map(x => (
                                        <span
                                            key={x}
                                            style={{ flex: 1, textAlign: 'center' }}
                                        >
                                            {x}
                                        </span>
                                    ))}
                                </div>
                            </>
                        ) : null}
                    </div>
                </div>
                {btns}
                <span
                    style={{
                        fontSize: 12,
                        textAlign: 'center',
                        minHeight: 15,
                        color: p.noteBad ? v('warn-fg') : v('text-2'),
                    }}
                >
                    {p.note ||
                        (op === 'Finished'
                            ? 'Tür öffnen = zurück zur Programmwahl'
                            : op === 'DelayedStart'
                              ? 'Startvorwahl läuft – die Maschine startet von selbst'
                              : '')}
                </span>
            </>
        );
    }

    const careCards = p.care.map(c => (
        <div
            key={c.k}
            style={{
                minWidth: 0,
                overflow: 'hidden',
                height: 70,
                borderRadius: 13,
                background: c.faellig ? 'rgba(255,179,92,.08)' : '#26262a',
                border: `1px solid ${c.faellig ? HINT : v('border')}`,
                padding: '7px 8px 6px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                opacity: c.known ? 1 : 0.5,
            }}
        >
            <div
                style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'flex-start',
                    gap: 5,
                    fontSize: 13,
                    fontWeight: 600,
                    lineHeight: 1.1,
                }}
            >
                <Ico d={CARE_ICON[c.k]} />
                <span>{c.n}</span>
            </div>
            {c.faellig && !c.auto ? (
                <button
                    type="button"
                    className="zh-btn"
                    onClick={() => {
                        touch();
                        p.onDone(c.k);
                    }}
                    style={{
                        height: 26,
                        borderRadius: 8,
                        border: 'none',
                        background: HINT,
                        color: '#2a1a05',
                        fontFamily: 'inherit',
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: 'pointer',
                    }}
                >
                    Erledigt
                </button>
            ) : c.faellig ? (
                <span style={{ fontSize: 10.5, color: HINT, fontWeight: 600, whiteSpace: 'nowrap' }}>
                    Programm starten
                </span>
            ) : (
                <div>
                    <div
                        style={{
                            fontSize: 12,
                            color: v('text-2'),
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                        }}
                    >
                        {c.text}
                    </div>
                    <div
                        style={{ height: 4, borderRadius: 2, background: '#3a3a40', overflow: 'hidden', marginTop: 3 }}
                    >
                        <i
                            style={{
                                display: 'block',
                                height: '100%',
                                width: `${Math.round(c.frac * 100)}%`,
                                background: v('st-on-bd'),
                            }}
                        />
                    </div>
                </div>
            )}
        </div>
    ));

    return (
        <Frame
            kind="GERÄTE · WÄSCHE"
            title={p.title}
            label={`${p.title}: ${OP_TEXT[op] ?? op}`}
            onClose={p.onClose}
            width={590}
            hint=""
        >
            <div
                onPointerDown={touch}
                style={{ display: 'flex', flexDirection: 'column', gap: 7 }}
            >
                {head}
                {body}
                <div
                    style={{
                        fontSize: 11.5,
                        letterSpacing: '0.1em',
                        fontWeight: 600,
                        color: v('text-2'),
                        textTransform: 'uppercase',
                        display: 'flex',
                        justifyContent: 'space-between',
                    }}
                >
                    Wartung
                    <small style={{ letterSpacing: 0, textTransform: 'none', fontWeight: 500, color: '#77756e' }}>
                        {p.washes} Wäschen gezählt · Telegram bei fällig
                    </small>
                </div>
                <div
                    style={{
                        display: 'grid',
                        gridTemplateColumns: `repeat(${schmal ? 3 : 5}, minmax(0, 1fr))`,
                        gap: 6,
                    }}
                >
                    {careCards}
                </div>
            </div>
        </Frame>
    );
}

/** device values that fit the program (the device may report a temperature of another program for a moment) */
function fit(key: string, dev: WaschDevice): Partial<Sel> {
    const pr = progOf(key);
    if (!pr) {
        return {};
    }
    return {
        temp: dev.temp && pr.t.includes(dev.temp) ? dev.temp : pr.tDef,
        spin: pr.sMax ? (dev.spin && spinsOf(pr).includes(dev.spin) ? dev.spin : pr.s) : null,
    };
}
