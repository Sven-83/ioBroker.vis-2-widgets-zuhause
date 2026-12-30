/*
 * Popups on long press (hand-over 11.1): brightness of a dimmer, height of a blind, setpoint of the
 * floor heating. They close by themselves: 0.6 s after a quick choice, 1.2 s after the last slider
 * movement, 5 s without any input. Every input restarts the time; "✕" and a tap outside close at once.
 */
import React from 'react';
import { createPortal } from 'react-dom';

import { HAUBE_LEVELS, HAUBE_TIMERS, type HaubePreset, presetLevelWrites, type PresetWrite } from '../lib/haube';
import { formatNumber } from '../lib/model';
import {
    CURVE_POINTS,
    curveKnots,
    curveToRaw,
    curveValid,
    type Curve,
    type CurvePoint,
    POPUP_CLOSE_MS,
} from '../lib/plan';
import { fonts, v } from '../lib/theme';
import { schmalRahmen } from '../lib/schmal';
import { useEbene } from './Ebene';
import { Icon } from './Icon';
import { useEcke, SchmalKontext, useFensterMeldung, useSchmal } from './Schmal';

/**
 * Timer that closes the popup; restart with the delay of the last input.
 * With `ebene` the popup reports itself to a ZuhauseRuecksprung widget; when one is there, it closes the popup
 * after the central idle time and the own timer stays off (short popups pass no `ebene` and keep theirs).
 */
export function useAutoClose(onClose: () => void, ebene?: string): (ms: number) => void {
    const timer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const zentral = useEbene(ebene ?? '', onClose, !!ebene);
    // the parent passes a new function on every render (new values arrive while the popup is open);
    // a ref keeps the timer running instead of restarting it with the idle time
    const close = React.useRef(onClose);
    React.useLayoutEffect(() => {
        close.current = onClose;
    });
    const restart = React.useCallback(
        (ms: number): void => {
            if (timer.current) {
                clearTimeout(timer.current);
            }
            if (zentral.current) {
                return;
            }
            timer.current = setTimeout(() => close.current(), ms);
        },
        // zentral is a ref (stable), read at call time
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [],
    );
    React.useEffect(() => {
        restart(POPUP_CLOSE_MS.idle);
        const onKey = (e: KeyboardEvent): void => {
            if (e.key === 'Escape') {
                close.current();
            }
        };
        window.addEventListener('keydown', onKey);
        return () => {
            window.removeEventListener('keydown', onKey);
            if (timer.current) {
                clearTimeout(timer.current);
            }
        };
    }, [restart]);
    return restart;
}

/** Writes only after the slider rested for a moment, not every intermediate value */
export function useDebounced(fn: (n: number) => void, ms = 250): (n: number) => void {
    const timer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const pending = React.useRef<number | undefined>(undefined);
    const latest = React.useRef(fn);
    React.useLayoutEffect(() => {
        latest.current = fn;
    });
    // the popup may close before the time is up: write the last value then
    React.useEffect(
        () => () => {
            if (timer.current) {
                clearTimeout(timer.current);
            }
            if (pending.current !== undefined) {
                latest.current(pending.current);
            }
        },
        [],
    );
    return React.useCallback(
        (n: number): void => {
            if (timer.current) {
                clearTimeout(timer.current);
            }
            pending.current = n;
            timer.current = setTimeout(() => {
                pending.current = undefined;
                latest.current(n);
            }, ms);
        },
        [ms],
    );
}

export function Frame({
    kind,
    title,
    label,
    onClose,
    children,
    width = 360,
    hint = 'Schließt nach dem Verstellen automatisch · ohne Eingabe nach 5 s',
    backdropCloses = true,
}: {
    kind: string;
    title: string;
    label: string;
    onClose: () => void;
    children: React.ReactNode;
    width?: number;
    /** line at the bottom; empty = none */
    hint?: string;
    /** false: a tap outside does not close (calibration) */
    backdropCloses?: boolean;
}): React.JSX.Element {
    // iPhone app zoomed in: the popup goes into the visible part, in phone size (lib/schmal.ts)
    const schmal = useSchmal();
    const r = schmal ? schmalRahmen(schmal, [window.innerWidth, window.innerHeight]) : null;
    useFensterMeldung(!!r);
    const dialog = useEcke(r?.ecke ?? null);
    // the tap that opened the popup still sends its click, which would hit whatever is now under the finger:
    // only clicks that started inside the popup count (detail 0 = keyboard)
    const begonnen = React.useRef(false);
    return createPortal(
        <div
            onPointerDownCapture={() => {
                begonnen.current = true;
            }}
            onClickCapture={e => {
                if (e.detail > 0 && !begonnen.current) {
                    e.preventDefault();
                    e.stopPropagation();
                }
            }}
            onPointerDown={e => backdropCloses && e.target === e.currentTarget && onClose()}
            style={{
                position: 'fixed',
                inset: 0,
                zIndex: 2000,
                // phone: evenly dark, no tiles shining through beside the popup (28.12.)
                background: r ? 'rgba(10,10,12,0.94)' : 'rgba(10,10,12,0.55)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: fonts.text,
                color: v('text'),
            }}
        >
            <div
                ref={dialog}
                role="dialog"
                aria-label={label}
                style={{
                    ...(r
                        ? {
                              position: 'absolute',
                              left: r.left,
                              top: r.top,
                              width: r.width,
                              maxHeight: r.maxHeight,
                              transform: `scale(${r.zoom})`,
                              transformOrigin: '0 0',
                              overflowY: 'auto',
                              scrollbarWidth: 'thin',
                              scrollbarColor: '#55555c transparent',
                              transition: 'top .25s ease, max-height .25s ease',
                              padding: 16,
                              gap: 12,
                          }
                        : {
                              width,
                              maxWidth: 'calc(100vw - 32px)',
                              transition: 'width .25s ease',
                              padding: 20,
                              gap: 16,
                          }),
                    boxSizing: 'border-box',
                    background: v('card'),
                    border: `1px solid ${v('sw-off-bd')}`,
                    borderRadius: 22,
                    display: 'flex',
                    flexDirection: 'column',
                    boxShadow: '0 20px 60px rgba(0,0,0,0.5)',
                }}
            >
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        // phone: the popup scrolls, the header with "✕" stays (18.12.)
                        ...(r
                            ? {
                                  position: 'sticky',
                                  top: -16,
                                  zIndex: 5,
                                  flex: 'none',
                                  margin: '-16px -16px 0',
                                  padding: `16px ${16 + (r.ecke?.[0] ?? 0)}px 8px 16px`,
                                  background: v('card'),
                              }
                            : {}),
                    }}
                >
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                        <span style={{ fontSize: 12, letterSpacing: '0.1em', fontWeight: 600, color: v('text-2') }}>
                            {kind}
                        </span>
                        <span style={{ fontSize: 20, fontWeight: 600 }}>{title}</span>
                    </div>
                    <button
                        type="button"
                        className="zh-btn"
                        aria-label="Schließen"
                        onClick={onClose}
                        style={{
                            width: 44,
                            height: 44,
                            borderRadius: 12,
                            border: `1px solid ${v('sw-off-bd')}`,
                            background: v('sw-off-bg'),
                            color: v('text'),
                            fontSize: 18,
                        }}
                    >
                        ✕
                    </button>
                </div>
                <SchmalKontext.Provider value={!!r}>{children}</SchmalKontext.Provider>
                {hint ? <span style={{ fontSize: 11, color: v('text-2'), textAlign: 'center' }}>{hint}</span> : null}
            </div>
        </div>,
        document.body,
    );
}

function Steps<T extends number>({
    values,
    current,
    label,
    onPick,
}: {
    values: T[];
    current: number;
    label: (v: T) => string;
    onPick: (v: T) => void;
}): React.JSX.Element {
    return (
        <div style={{ display: 'flex', gap: 6 }}>
            {values.map(val => {
                const on = Math.abs(current - val) < 0.01;
                return (
                    <button
                        key={val}
                        type="button"
                        className="zh-btn"
                        aria-pressed={on}
                        onClick={() => onPick(val)}
                        style={{
                            flex: 1,
                            height: 44,
                            borderRadius: 10,
                            border: `1px solid ${on ? v('sw-on') : v('sw-off-bd')}`,
                            background: on ? v('sw-on') : v('sw-off-bg'),
                            color: on ? v('sw-on-fg') : v('sw-off-fg'),
                            fontSize: 13,
                            fontWeight: 600,
                            padding: 0,
                        }}
                    >
                        {label(val)}
                    </button>
                );
            })}
        </div>
    );
}

const sliderStyle: React.CSSProperties = { width: '100%', accentColor: '#f2c14e', height: 32 };

// ---------------------------------------------------------------- dimmer

export function DimmerPopup(p: {
    title: string;
    level: number;
    onLevel: (level: number) => void;
    onOff: () => void;
    onClose: () => void;
}): React.JSX.Element {
    const restart = useAutoClose(p.onClose);
    const writeLater = useDebounced(p.onLevel);
    // starts with the value at opening; the popup shows its own changes (it closes after a few seconds)
    const [level, setLevel] = React.useState(p.level);
    return (
        <Frame
            kind="DIMMER"
            title={p.title}
            label="Helligkeit"
            onClose={p.onClose}
        >
            <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
                <div
                    style={{
                        width: 110,
                        height: 110,
                        borderRadius: '50%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#f2c14e',
                        background: `radial-gradient(circle, rgba(242,193,78,${(0.15 + (0.85 * level) / 100).toFixed(2)}) 0%, rgba(242,193,78,0) 70%)`,
                    }}
                >
                    <Icon
                        name="licht"
                        on={level > 0}
                        dimmer={level}
                        size={80}
                    />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <span style={{ fontFamily: fonts.numbers, fontSize: 46, fontWeight: 600, lineHeight: 1 }}>
                        {Math.round(level)} %
                    </span>
                    <span style={{ fontSize: 12, color: v('text-2') }}>Helligkeit</span>
                </div>
            </div>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, color: v('text-2') }}>
                Helligkeit
                <input
                    type="range"
                    min={1}
                    max={100}
                    step={1}
                    value={Math.max(1, level)}
                    onChange={e => {
                        const n = Number(e.target.value);
                        setLevel(n);
                        writeLater(n);
                        restart(POPUP_CLOSE_MS.slider);
                    }}
                    style={sliderStyle}
                />
            </label>
            <Steps
                values={[10, 30, 50, 75, 100]}
                current={level}
                label={x => `${x} %`}
                onPick={x => {
                    setLevel(x);
                    p.onLevel(x);
                    restart(POPUP_CLOSE_MS.quick);
                }}
            />
            <button
                type="button"
                className="zh-btn"
                onClick={() => {
                    p.onOff();
                    p.onClose();
                }}
                style={{
                    height: 44,
                    borderRadius: 12,
                    border: `1px solid ${v('sw-off-bd')}`,
                    background: 'transparent',
                    color: v('text'),
                    fontSize: 14,
                    fontWeight: 600,
                }}
            >
                Ausschalten
            </button>
        </Frame>
    );
}

// ---------------------------------------------------------------- blind

/** Calibration of a blind through the rollo script (Spec rollo-kalibrierung 3.4) */
export interface RolloCalibration {
    /** Shelly position 0-100, live */
    raw: number;
    curve: Curve;
    /** drive to Shelly % */
    onDrive: (raw: number) => void;
    onSave: (curve: Curve) => void;
    onReset: () => void;
}

/** Window with the shade; closed part = 100 - open, slats run while moving */
function BlindWindow({
    open,
    moving,
    w,
    h,
}: {
    open: number;
    moving: boolean;
    w: number;
    h: number;
}): React.JSX.Element {
    return (
        <div
            aria-hidden
            style={{
                position: 'relative',
                width: w,
                height: h,
                flex: 'none',
                boxSizing: 'border-box',
                borderRadius: 10,
                border: '5px solid #dfe4e8',
                background:
                    'linear-gradient(90deg, transparent calc(50% - 3px), #dfe4e8 0 calc(50% + 3px), transparent 0), linear-gradient(#8fc2ee, #cfe0ea 60%, #e9d9a8)',
                overflow: 'hidden',
            }}
        >
            <div
                className={moving ? 'zh-rollo-faehrt' : undefined}
                style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    top: 0,
                    height: '100%',
                    transform: `scaleY(${(100 - open) / 100})`,
                    transformOrigin: 'top',
                    transition: 'transform .5s linear',
                    background: 'repeating-linear-gradient(#cdd5dc 0 5px, #aab5bf 5px 7px, #66727d 7px 9px)',
                }}
            />
        </div>
    );
}

export function RolloPopup(p: {
    title: string;
    position: number;
    onPosition: (pos: number) => void;
    onClose: () => void;
    /** position comes live from the rollo script: show it instead of the chosen value */
    live?: boolean;
    moving?: boolean;
    /** visible target while moving */
    target?: number;
    calibration?: RolloCalibration;
}): React.JSX.Element {
    const restart = useAutoClose(p.onClose);
    const writeLater = useDebounced(p.onPosition);
    const [pos, setPos] = React.useState(p.position);
    const [view, setView] = React.useState<'main' | 'kal'>('main');
    // the slider follows the live position, unless it was touched in the last 1.5 s
    const touched = React.useRef(0);
    React.useEffect(() => {
        if (p.live && Date.now() - touched.current > 1500) {
            setPos(p.position);
        }
    }, [p.live, p.position]);

    if (view === 'kal' && p.calibration) {
        return (
            <Frame
                kind="ROLLO · KALIBRIEREN"
                title={p.title}
                label="Rollo kalibrieren"
                onClose={p.onClose}
                width={420}
                hint="Schließt in dieser Ansicht nicht von selbst"
                backdropCloses={false}
            >
                <CalibrationView
                    cal={p.calibration}
                    moving={!!p.moving}
                    restart={() => restart(POPUP_CLOSE_MS.kalibrieren)}
                    onDone={() => {
                        setView('main');
                        restart(POPUP_CLOSE_MS.idle);
                    }}
                />
            </Frame>
        );
    }

    const shown = p.live ? p.position : pos;
    const text = shown <= 0 ? 'zu' : `${Math.round(shown)} %`;
    const moving = !!p.live && !!p.moving;
    const closing = moving && typeof p.target === 'number' && p.target < p.position;
    return (
        <Frame
            kind="ROLLO"
            title={p.title}
            label="Höhensteuerung"
            onClose={p.onClose}
        >
            <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
                <BlindWindow
                    open={shown}
                    moving={moving}
                    w={120}
                    h={160}
                />
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <span style={{ fontFamily: fonts.numbers, fontSize: 46, fontWeight: 600, lineHeight: 1 }}>
                        {text}
                    </span>
                    <span style={{ fontSize: 12, color: v('text-2') }}>geöffnet</span>
                    <span
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            fontSize: 12,
                            fontWeight: 600,
                            color: v('sw-on'),
                            opacity: moving ? 1 : 0,
                            transition: 'opacity .2s',
                        }}
                    >
                        <span className={closing ? 'zh-rollo-pfeil-zu' : 'zh-rollo-pfeil-auf'}>
                            {closing ? '▼' : '▲'}
                        </span>
                        {closing ? 'fährt zu' : 'fährt auf'}
                        {typeof p.target === 'number' ? ` · Ziel ${Math.round(p.target)} %` : ''}
                    </span>
                </div>
            </div>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, color: v('text-2') }}>
                Höhe
                <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={pos}
                    onChange={e => {
                        const n = Number(e.target.value);
                        touched.current = Date.now();
                        setPos(n);
                        writeLater(n);
                        restart(POPUP_CLOSE_MS.slider);
                    }}
                    style={sliderStyle}
                />
            </label>
            <Steps
                values={[0, 25, 50, 75, 100]}
                current={p.live ? (moving ? -1 : p.position) : pos}
                label={x => (x === 0 ? 'zu' : x === 100 ? 'auf' : `${x} %`)}
                onPick={x => {
                    touched.current = Date.now();
                    setPos(x);
                    p.onPosition(x);
                    restart(POPUP_CLOSE_MS.quick);
                }}
            />
            {p.calibration ? (
                <button
                    type="button"
                    className="zh-btn"
                    onClick={() => {
                        setView('kal');
                        restart(POPUP_CLOSE_MS.kalibrieren);
                    }}
                    style={{
                        alignSelf: 'center',
                        height: 40,
                        padding: '0 16px',
                        borderRadius: 12,
                        border: `1px solid ${v('sw-off-bd')}`,
                        background: 'transparent',
                        color: v('sw-off-fg'),
                        fontSize: 13,
                        fontWeight: 600,
                    }}
                >
                    ⚙&nbsp; Kalibrieren
                </button>
            ) : null}
        </Frame>
    );
}

const kalBtn: React.CSSProperties = {
    border: `1px solid ${v('sw-off-bd')}`,
    background: v('sw-off-bg'),
    color: v('sw-off-fg'),
    borderRadius: 12,
    fontSize: 13,
    fontWeight: 600,
    padding: 0,
};

/** Calibration: choose a point, set the blind with ▲/▼ where it looks right, save */
function CalibrationView({
    cal,
    moving,
    restart,
    onDone,
}: {
    cal: RolloCalibration;
    moving: boolean;
    restart: () => void;
    onDone: () => void;
}): React.JSX.Element {
    const [point, setPoint] = React.useState<CurvePoint>(50);
    const [raw, setRaw] = React.useState(() => cal.curve[50] ?? curveToRaw(cal.curve, 50));
    const [msg, setMsg] = React.useState<{ text: string; err: boolean } | null>(null);
    const [askReset, setAskReset] = React.useState(false);
    const driveLater = useDebounced(cal.onDrive, 300);
    const hold = React.useRef<{ t?: ReturnType<typeof setTimeout>; i?: ReturnType<typeof setInterval> }>({});
    const resetTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

    const stopHold = (): void => {
        clearTimeout(hold.current.t);
        clearInterval(hold.current.i);
    };
    // entering the view drives to the stored (or linear) value of 50 %
    React.useEffect(() => {
        cal.onDrive(raw);
        return () => {
            stopHold();
            clearTimeout(resetTimer.current);
        };
        // only once on entering
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const pick = (pt: CurvePoint): void => {
        const r = cal.curve[pt] ?? curveToRaw(cal.curve, pt);
        setPoint(pt);
        setRaw(r);
        setMsg(null);
        cal.onDrive(r);
        restart();
    };
    const nudge = (d: number): void => {
        setRaw(r => {
            const n = Math.max(1, Math.min(99, r + d));
            driveLater(n);
            return n;
        });
        setMsg(null);
        restart();
    };
    const arrow = (d: 1 | -1): React.JSX.Element => (
        <button
            type="button"
            className="zh-btn"
            aria-label={d > 0 ? 'höher' : 'tiefer'}
            onClick={() => nudge(d)}
            onPointerDown={() => {
                stopHold();
                hold.current.t = setTimeout(() => {
                    hold.current.i = setInterval(() => nudge(d * 5), 400);
                }, 500);
            }}
            onPointerUp={stopHold}
            onPointerLeave={stopHold}
            onPointerCancel={stopHold}
            style={{ ...kalBtn, width: 64, height: 56, fontSize: 22, color: v('text') }}
        >
            {d > 0 ? '▲' : '▼'}
        </button>
    );

    const save = (): void => {
        const c: Curve = { ...cal.curve, [point]: raw };
        if (!curveValid(c)) {
            setMsg({ text: `${point} % muss zwischen den Nachbarpunkten liegen – nicht gespeichert`, err: true });
            return;
        }
        cal.onSave(c);
        setMsg({ text: `Gespeichert: ${point} % = Shelly ${raw} %`, err: false });
        restart();
    };
    const reset = (): void => {
        clearTimeout(resetTimer.current);
        if (!askReset) {
            setAskReset(true);
            resetTimer.current = setTimeout(() => setAskReset(false), 3000);
            return;
        }
        setAskReset(false);
        cal.onReset();
        setMsg({ text: 'Zurückgesetzt: gleichmäßig wie vorher', err: false });
        restart();
    };

    return (
        <>
            <span style={{ fontSize: 13, lineHeight: 1.4, color: v('text-2') }}>
                Punkt wählen, Rollo mit ▲ ▼ so stellen, dass es <b style={{ color: v('text') }}>richtig aussieht</b>,
                dann speichern.
            </span>
            <div style={{ display: 'flex', gap: 6 }}>
                {CURVE_POINTS.map(pt => {
                    const on = pt === point;
                    const saved = cal.curve[pt] !== undefined;
                    return (
                        <button
                            key={pt}
                            type="button"
                            className="zh-btn"
                            aria-pressed={on}
                            onClick={() => pick(pt)}
                            style={{
                                ...kalBtn,
                                flex: 1,
                                height: 58,
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 2,
                                border: `1px solid ${on ? v('sw-on') : saved ? v('st-on-bd') : v('sw-off-bd')}`,
                                background: on ? v('sw-on') : v('sw-off-bg'),
                                color: on ? v('sw-on-fg') : v('sw-off-fg'),
                            }}
                        >
                            <span style={{ fontFamily: fonts.numbers, fontSize: 20 }}>{pt} %</span>
                            <span style={{ fontSize: 11, color: !on && saved ? v('st-on-fg') : undefined }}>
                                {saved ? `Shelly ${cal.curve[pt]} %` : 'nicht kalibriert'}
                            </span>
                        </button>
                    );
                })}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <BlindWindow
                    open={cal.raw}
                    moving={moving}
                    w={96}
                    h={128}
                />
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <span style={{ fontSize: 12, color: v('text-2') }}>Shelly-Wert</span>
                    <span style={{ fontFamily: fonts.numbers, fontSize: 40, fontWeight: 600, lineHeight: 1 }}>
                        {Math.round(cal.raw)} %
                    </span>
                    <span style={{ fontSize: 12, color: v('text-2') }}>
                        Ziel {raw} % · sichtbar soll: {point} %
                    </span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {arrow(1)}
                    {arrow(-1)}
                </div>
            </div>
            <CurveChart
                curve={cal.curve}
                point={point}
                raw={cal.raw}
            />
            <span
                style={{
                    fontSize: 12,
                    textAlign: 'center',
                    minHeight: 16,
                    color: msg?.err ? v('warn-fg') : v('st-on-fg'),
                }}
            >
                {msg?.text ?? ''}
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
                <button
                    type="button"
                    className="zh-btn"
                    onClick={reset}
                    style={{
                        ...kalBtn,
                        flex: 1,
                        height: 44,
                        border: `1px solid ${askReset ? v('warn-bd') : v('sw-off-bd')}`,
                        color: askReset ? v('warn-fg') : v('sw-off-fg'),
                    }}
                >
                    {askReset ? 'Wirklich? Nochmal tippen' : 'Zurücksetzen'}
                </button>
                <button
                    type="button"
                    className="zh-btn"
                    disabled={moving}
                    onClick={save}
                    style={{
                        ...kalBtn,
                        flex: 1,
                        height: 44,
                        border: `1px solid ${v('sw-on')}`,
                        background: v('sw-on'),
                        color: v('sw-on-fg'),
                        opacity: moving ? 0.4 : 1,
                    }}
                >
                    Speichern
                </button>
            </div>
            <button
                type="button"
                className="zh-btn"
                onClick={onDone}
                style={{ ...kalBtn, alignSelf: 'center', height: 40, padding: '0 16px', background: 'transparent' }}
            >
                Fertig
            </button>
        </>
    );
}

/** Curve: dashed = linear, yellow = calibration, white dot = current Shelly value at the chosen point */
function CurveChart({ curve, point, raw }: { curve: Curve; point: CurvePoint; raw: number }): React.JSX.Element {
    const W = 380;
    const H = 92;
    const pad = 6;
    const X = (x: number): number => pad + (x / 100) * (W - 2 * pad);
    const Y = (y: number): number => H - pad - (y / 100) * (H - 2 * pad);
    const k = curveKnots(curve);
    return (
        <svg
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="none"
            style={{ width: '100%', height: H }}
            aria-hidden
        >
            <line
                x1={X(0)}
                y1={Y(0)}
                x2={X(100)}
                y2={Y(100)}
                stroke="#44444a"
                strokeDasharray="4 4"
            />
            <polyline
                points={k.map(([vx, r]) => `${X(vx)},${Y(r)}`).join(' ')}
                fill="none"
                stroke="#f2c14e"
                strokeWidth={2.5}
                strokeLinejoin="round"
            />
            {k.map(([vx, r]) => (
                <circle
                    key={vx}
                    cx={X(vx)}
                    cy={Y(r)}
                    r={vx === point ? 5 : 3.5}
                    fill={vx === point ? '#f2c14e' : '#2b2b2f'}
                    stroke="#f2c14e"
                    strokeWidth={2}
                />
            ))}
            <circle
                className="zh-rollo-punkt"
                cx={X(point)}
                cy={Y(raw)}
                r={4}
                fill="#ece9e1"
            />
            <text
                x={X(0) + 4}
                y={14}
                fill="#a3a19a"
                fontSize={11}
            >
                Shelly-%
            </text>
            <text
                x={X(100) - 4}
                y={H - 10}
                fill="#a3a19a"
                fontSize={11}
                textAnchor="end"
            >
                sichtbar %
            </text>
        </svg>
    );
}

// ---------------------------------------------------------------- setpoint (floor heating)

export interface Preset {
    label: string;
    value: number;
}

/** "Eco:19, Komfort:21.5, Bad:24" -> presets */
export function parsePresets(text: string): Preset[] {
    return String(text || '')
        .split(/[,;\n]+/)
        .map(s => s.split(':'))
        .filter(parts => parts.length === 2 && Number.isFinite(Number(parts[1].replace(',', '.'))))
        .map(([label, value]) => ({ label: label.trim(), value: Number(value.replace(',', '.')) }));
}

export function SetpointPopup(p: {
    title: string;
    setpoint: number;
    min: number;
    max: number;
    step: number;
    presets: Preset[];
    lang: string;
    onSetpoint: (value: number) => void;
    onClose: () => void;
}): React.JSX.Element {
    const restart = useAutoClose(p.onClose);
    const [value, setValue] = React.useState(p.setpoint);
    const set = (n: number, ms: number): void => {
        const clamped = Math.max(p.min, Math.min(p.max, Math.round(n / p.step) * p.step));
        setValue(clamped);
        p.onSetpoint(clamped);
        restart(ms);
    };
    const btn: React.CSSProperties = {
        width: 64,
        height: 64,
        borderRadius: 16,
        border: `1px solid ${v('sw-off-bd')}`,
        background: v('sw-off-bg'),
        color: v('text'),
        fontFamily: fonts.numbers,
        fontSize: 30,
        fontWeight: 600,
    };
    return (
        <Frame
            kind="SOLLTEMPERATUR"
            title={p.title}
            label="Solltemperatur"
            onClose={p.onClose}
        >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <button
                    type="button"
                    className="zh-btn"
                    aria-label="kälter"
                    onClick={() => set(value - p.step, POPUP_CLOSE_MS.slider)}
                    style={btn}
                >
                    −
                </button>
                <span style={{ fontFamily: fonts.numbers, fontSize: 52, fontWeight: 600, lineHeight: 1 }}>
                    {formatNumber(value, 1, p.lang)}°
                </span>
                <button
                    type="button"
                    className="zh-btn"
                    aria-label="wärmer"
                    onClick={() => set(value + p.step, POPUP_CLOSE_MS.slider)}
                    style={btn}
                >
                    +
                </button>
            </div>
            {p.presets.length ? (
                <div style={{ display: 'flex', gap: 6 }}>
                    {p.presets.map(pr => {
                        const on = Math.abs(pr.value - value) < 0.01;
                        return (
                            <button
                                key={pr.label}
                                type="button"
                                className="zh-btn"
                                aria-pressed={on}
                                onClick={() => set(pr.value, POPUP_CLOSE_MS.quick)}
                                style={{
                                    flex: 1,
                                    height: 52,
                                    borderRadius: 12,
                                    border: `1px solid ${on ? v('sw-on') : v('sw-off-bd')}`,
                                    background: on ? v('sw-on') : v('sw-off-bg'),
                                    color: on ? v('sw-on-fg') : v('sw-off-fg'),
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: 2,
                                    fontSize: 12,
                                    fontWeight: 600,
                                    padding: 0,
                                }}
                            >
                                <span>{pr.label}</span>
                                <span style={{ fontFamily: fonts.numbers, fontSize: 16 }}>
                                    {formatNumber(pr.value, 1, p.lang)}°
                                </span>
                            </button>
                        );
                    })}
                </div>
            ) : null}
        </Frame>
    );
}

// ---------------------------------------------------------------- hood

/** Button of the hood popup; `sel` = chosen value (green), `lit` = light on (yellow), `stop` = red */
function HaubeButton(p: {
    text: string;
    look?: 'sel' | 'lit' | 'stop';
    disabled?: boolean;
    onClick: () => void;
}): React.JSX.Element {
    const looks: Record<string, React.CSSProperties> = {
        sel: { background: v('st-on-bg'), border: `1.5px solid ${v('st-on-bd')}`, color: v('st-on-fg') },
        lit: { background: v('sw-on'), border: `1px solid ${v('sw-on')}`, color: v('sw-on-fg') },
        stop: { background: v('warn-bg'), border: `1px solid #6b3134`, color: v('warn-fg') },
        off: { background: v('sw-off-bg'), border: `1px solid ${v('sw-off-bd')}`, color: v('sw-off-fg') },
    };
    return (
        <button
            type="button"
            className="zh-btn"
            aria-pressed={p.look === 'sel' || p.look === 'lit'}
            disabled={p.disabled}
            onClick={p.onClick}
            style={{
                height: 44,
                padding: 0,
                borderRadius: 12,
                fontSize: 15,
                fontWeight: 600,
                opacity: p.disabled ? 0.38 : 1,
                cursor: p.disabled ? 'default' : 'pointer',
                ...looks[p.look || 'off'],
            }}
        >
            {p.text}
        </button>
    );
}

function HaubeLine({ label, children }: { label: string; children: React.ReactNode }): React.JSX.Element {
    const schmal = React.useContext(SchmalKontext);
    // phone: the buttons of a line share the whole width
    const spalten = schmal ? React.Children.toArray(children).length : 5;
    return (
        <div style={{ display: 'grid', gridTemplateColumns: '52px 1fr', alignItems: 'center', gap: 10, minHeight: 52 }}>
            <span style={{ fontSize: 14, fontWeight: 600 }}>{label}</span>
            {/* five equal columns, so the buttons of all lines stand exactly below each other */}
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${spalten}, 1fr)`, gap: 6 }}>{children}</div>
        </div>
    );
}

/** Switch "Jetzt" / "Voreinstellung" at the top of the hood popup */
function HaubeMode({ preset, onChange }: { preset: boolean; onChange: (preset: boolean) => void }): React.JSX.Element {
    const part = (active: boolean, text: string, value: boolean): React.JSX.Element => (
        <button
            type="button"
            role="radio"
            className="zh-btn"
            aria-checked={active}
            onClick={() => onChange(value)}
            style={{
                position: 'relative',
                border: 0,
                background: 'transparent',
                color: active ? v('text') : v('text-2'),
                fontSize: 14,
                fontWeight: 600,
            }}
        >
            {text}
        </button>
    );
    return (
        <div
            role="radiogroup"
            aria-label="Was wird eingestellt"
            style={{
                position: 'relative',
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                height: 44,
                boxSizing: 'border-box',
                padding: 3,
                background: '#1f1f22',
                border: `1px solid ${v('border')}`,
                borderRadius: 12,
            }}
        >
            <i
                style={{
                    position: 'absolute',
                    left: 3,
                    top: 3,
                    bottom: 3,
                    width: 'calc(50% - 3px)',
                    borderRadius: 9,
                    background: v('sw-off-bd'),
                    transform: preset ? 'translateX(100%)' : undefined,
                    transition: 'transform .18s ease',
                }}
            />
            {part(!preset, 'Jetzt', false)}
            {part(preset, 'Voreinstellung', true)}
        </div>
    );
}

export function HaubePopup(p: {
    title: string;
    status: string;
    connected: boolean;
    level: number;
    light: boolean;
    timerActive: boolean;
    timerTotal: number;
    timerText: string;
    preset: HaubePreset;
    onLevel: (level: number) => void;
    onLight: (light: boolean) => void;
    onTimer: (minutes: number) => void;
    onTimerStop: () => void;
    onPreset: (writes: PresetWrite[]) => void;
    onClose: () => void;
}): React.JSX.Element {
    const restart = useAutoClose(p.onClose);
    // always opens on "Jetzt": a stored choice could change the preset by accident
    const [editPreset, setEditPreset] = React.useState(false);
    const { preset } = p;
    const canRun = p.connected && p.level > 0;

    const note = editPreset
        ? preset.level === 0
            ? 'Stufe 0 schaltet nur das Licht ein; „alles aus“ ist nicht möglich.'
            : 'Startet beim kurzen Tipp, wenn die Haube aus ist. Die Haube ändert sich hier nicht.'
        : p.timerActive
          ? `Noch ${p.timerText}, danach geht der Lüfter aus. Stopp lässt ihn weiterlaufen.`
          : p.level
            ? 'Antippen startet den Timer, danach geht der Lüfter aus.'
            : 'Der Timer braucht einen laufenden Lüfter.';

    return (
        <Frame
            kind="DUNSTABZUG"
            title={p.title}
            label={p.title}
            onClose={p.onClose}
            width={440}
            hint=""
        >
            <div
                onClickCapture={() => restart(POPUP_CLOSE_MS.idle)}
                style={{ display: 'flex', flexDirection: 'column', gap: 4 }}
            >
                <span style={{ fontSize: 12, color: v('text-2'), marginBottom: 8 }}>{p.status}</span>
                <HaubeMode
                    preset={editPreset}
                    onChange={setEditPreset}
                />
                <div style={{ height: 4 }} />
                <HaubeLine label="Licht">
                    {editPreset ? (
                        <HaubeButton
                            text={preset.light ? 'An' : 'Aus'}
                            look={preset.light ? 'lit' : undefined}
                            // not greyed out at level 0: the light is part of that preset, it just cannot go off
                            onClick={() => {
                                if (preset.level > 0) {
                                    p.onPreset([{ key: 'light', value: !preset.light }]);
                                }
                            }}
                        />
                    ) : (
                        <HaubeButton
                            text={p.light ? 'An' : 'Aus'}
                            look={p.light ? 'lit' : undefined}
                            disabled={!p.connected}
                            onClick={() => p.onLight(!p.light)}
                        />
                    )}
                </HaubeLine>
                <HaubeLine label="Stufe">
                    {HAUBE_LEVELS.map(n =>
                        editPreset ? (
                            <HaubeButton
                                key={n}
                                text={String(n)}
                                look={preset.level === n ? 'sel' : undefined}
                                onClick={() => p.onPreset(presetLevelWrites(preset, n))}
                            />
                        ) : (
                            <HaubeButton
                                key={n}
                                text={String(n)}
                                look={p.level === n ? 'sel' : undefined}
                                disabled={!p.connected}
                                onClick={() => p.onLevel(n)}
                            />
                        ),
                    )}
                </HaubeLine>
                <HaubeLine label="Timer">
                    {editPreset ? (
                        <HaubeButton
                            text="Ohne"
                            look={preset.timer === 0 ? 'sel' : undefined}
                            onClick={() => p.onPreset([{ key: 'timer', value: 0 }])}
                        />
                    ) : null}
                    {HAUBE_TIMERS.map(m =>
                        editPreset ? (
                            <HaubeButton
                                key={m}
                                text={`${m} Min`}
                                look={preset.timer === m ? 'sel' : undefined}
                                disabled={preset.level === 0}
                                onClick={() => p.onPreset([{ key: 'timer', value: m }])}
                            />
                        ) : (
                            <HaubeButton
                                key={m}
                                text={`${m} Min`}
                                look={p.timerActive && p.timerTotal === m ? 'sel' : undefined}
                                disabled={!canRun}
                                onClick={() => p.onTimer(m)}
                            />
                        ),
                    )}
                    {!editPreset && p.timerActive ? (
                        <HaubeButton
                            text="Stopp"
                            look="stop"
                            onClick={p.onTimerStop}
                        />
                    ) : null}
                </HaubeLine>
                <span style={{ fontSize: 12, color: v('text-2'), minHeight: 30, lineHeight: '15px', marginTop: 6 }}>
                    {note}
                </span>
            </div>
        </Frame>
    );
}
