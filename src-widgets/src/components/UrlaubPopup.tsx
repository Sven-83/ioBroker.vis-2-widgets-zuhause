/*
 * Vacation mode: picture of the tile (snow globe, Sven 23.12.2026: house and fir with snow in winter, palm with
 * sand in summer, shaken once when the vacation starts) and the popup (start, return, switch on, "back again").
 * Pure presentation: every change goes to the widget, which writes it for the script.
 */
import React from 'react';

import {
    fmtTag,
    fmtUhr,
    heizText,
    laeuft,
    mitTag,
    monatsblatt,
    phaseText,
    pruefe,
    RUECKKEHR_ZEIT,
    START_ZEIT,
    stepUhr,
    tagesbeginn,
    type UrlaubPhase,
} from '../lib/urlaub';
import { v } from '../lib/theme';
import { ohnePin } from '../lib/vis';
import { Frame, useAutoClose } from './ControlPopups';
import { useSchmal } from './Schmal';

/** choosing two dates takes a while: close only after a minute without input */
const OHNE_EINGABE_MS = 60_000;

const URLAUB_CSS = `
@keyframes zh-ur-fall{0%{opacity:0;transform:translate(0,0)}12%{opacity:1}85%{opacity:1}100%{opacity:0;transform:translate(var(--x),34px)}}
@keyframes zh-ur-kipp{0%,100%{transform:rotate(-2deg)}50%{transform:rotate(2deg)}}
@keyframes zh-ur-frage{0%,60%,100%{transform:rotate(0)}68%{transform:rotate(-6deg)}78%{transform:rotate(5deg)}88%{transform:rotate(-3deg)}}
@keyframes zh-ur-schuettel{0%,100%{transform:rotate(0)}20%{transform:rotate(-14deg)}45%{transform:rotate(12deg)}70%{transform:rotate(-7deg)}}
@keyframes zh-ur-warm{0%,100%{opacity:.5;transform:translateY(1.5px)}50%{opacity:1;transform:translateY(-2.5px)}}
.zh-ur-kugel{transform-origin:44px 52px}
.zh-ur-geplant .zh-ur-kugel{animation:zh-ur-kipp 7s ease-in-out infinite}
.zh-ur-ueberfaellig .zh-ur-kugel{animation:zh-ur-frage 9s ease-in-out infinite}
.zh-ur-start .zh-ur-kugel{animation:zh-ur-schuettel 1.1s ease-in-out 1}
.zh-ur-palme{transform-origin:47px 38px}
.zh-ur-an .zh-ur-palme{animation:zh-ur-kipp 8s ease-in-out infinite}
.zh-ur-flocke{transform:translateY(var(--y));opacity:.9}
.zh-ur-an .zh-ur-flocke{animation:zh-ur-fall var(--d) linear var(--s) infinite}
.zh-ur-warm{opacity:.85;animation:zh-ur-warm 5s ease-in-out infinite}
.zh-ur-warm:nth-child(2){animation-delay:-1.6s}.zh-ur-warm:nth-child(3){animation-delay:-3.2s}
.zh-still .zh-ur *{animation:none!important}
.zh-dezent .zh-ur-geplant .zh-ur-kugel,.zh-dezent .zh-ur-ueberfaellig .zh-ur-kugel,.zh-dezent .zh-ur-palme{animation:none}
@media (prefers-reduced-motion:reduce){.zh-ur *{animation:none!important}}
`;

export function ensureUrlaubStyles(): void {
    if (!document.getElementById('zh-ur-css')) {
        const s = document.createElement('style');
        s.id = 'zh-ur-css';
        s.textContent = URLAUB_CSS;
        document.head.appendChild(s);
    }
}

/** x, y, seconds, delay */
const FLOCKEN: readonly [number, number, number, number][] = [
    [30, 6, 5, 0],
    [36, 4, 6.5, -2],
    [42, 3, 5.5, -4],
    [48, 4, 7, -1],
    [54, 5, 6, -3],
    [59, 8, 6.5, -5],
    [33, 8, 7.5, -6],
];

let zaehler = 0;

/** snow globe, drawn in 88 x 58; `flaeche` is the colour behind it (tile surface) */
export function Schneekugel({
    phase,
    sommer,
    schuetteln,
    flaeche,
    width = 80,
}: {
    phase: UrlaubPhase;
    sommer: boolean;
    schuetteln?: boolean;
    flaeche: string;
    width?: number;
}): React.JSX.Element {
    const [clip] = React.useState(() => `zh-ur-clip-${++zaehler}`);
    const an = laeuft(phase);
    const voll = { fill: 'currentColor', stroke: 'none' } as const;
    return (
        <svg
            className={`zh-ur zh-ur-${phase}${an ? ' zh-ur-an' : ''}${schuetteln ? ' zh-ur-start' : ''}`}
            width={width}
            height={(width * 58) / 88}
            viewBox="0 0 88 58"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
            style={{ display: 'block', overflow: 'visible', opacity: phase === 'aus' ? 0.6 : 1 }}
        >
            <clipPath id={clip}>
                <circle
                    cx={44}
                    cy={24}
                    r={19.5}
                />
            </clipPath>
            <g className="zh-ur-kugel">
                <circle
                    cx={44}
                    cy={24}
                    r={20}
                    fill={sommer ? '#9bd4f5' : an ? '#5f93c4' : '#4a5f74'}
                    stroke="none"
                />
                <g clipPath={`url(#${clip})`}>
                    {sommer ? (
                        <>
                            <path
                                d="M22 38q12-7 26-3t20 1v10H22z"
                                fill="#f1d9a0"
                                stroke="none"
                            />
                            <g
                                className="zh-ur-palme"
                                stroke="#2f7d4a"
                            >
                                <path
                                    d="M47 36q-1-9 2-17"
                                    stroke="#8a5f3a"
                                />
                                <path d="M49 19q-6-6-12 0M49 19q-9-1-10 7M49 19q5-7 11-1M49 19q8-1 9 7" />
                            </g>
                            <circle
                                cx={33}
                                cy={16}
                                r={3.5}
                                fill="#ffd34d"
                                stroke="none"
                            />
                        </>
                    ) : (
                        <>
                            <path
                                d="M22 38q22-7 44 0v8H22z"
                                fill="#fff"
                                stroke="none"
                            />
                            <path
                                d="M34 36v-9l8-7 8 7v9z"
                                fill="#c96a56"
                                stroke="#fff"
                            />
                            <path
                                d="M40 36v-6h4v6z"
                                fill={an ? '#ffd667' : '#3a2a22'}
                                stroke="none"
                            />
                            <path
                                d="M56 20l5 8h-3l4 8H50l4-8h-3z"
                                fill="#2f7d4a"
                                stroke="none"
                            />
                        </>
                    )}
                    {an
                        ? FLOCKEN.map(([x, y, d, s], i) => (
                              <circle
                                  key={x}
                                  className="zh-ur-flocke"
                                  cx={x}
                                  cy={y}
                                  r={i % 2 ? 1.5 : 1.1}
                                  fill={sommer ? '#8a5a12' : '#fff'}
                                  stroke="none"
                                  style={
                                      {
                                          '--x': `${i % 2 ? 4 : -4}px`,
                                          '--y': `${(i * 11) % 27}px`,
                                          '--d': `${d}s`,
                                          '--s': `${s}s`,
                                      } as React.CSSProperties
                                  }
                              />
                          ))
                        : null}
                </g>
                <circle
                    cx={44}
                    cy={24}
                    r={20.5}
                    stroke="#dfe9f2"
                    strokeWidth={1.6}
                />
                <path
                    d="M31 13q3-4 7-5"
                    stroke="#fff"
                    opacity={0.9}
                />
                <path
                    d="M31 43h26l4 10H27z"
                    fill="#8a6a4c"
                    stroke="#5d4430"
                    strokeWidth={1}
                />
            </g>
            {phase === 'vorheizen' ? (
                <g stroke="#c8371b">
                    {[14, 73, 80].map(x => (
                        <path
                            key={x}
                            className="zh-ur-warm"
                            d={`M${x} 34c-2.5-2.5 2.5-4 0-7`}
                        />
                    ))}
                </g>
            ) : null}
            {phase === 'ueberfaellig' ? (
                <>
                    <circle
                        cx={76}
                        cy={12}
                        r={7}
                        {...voll}
                    />
                    <text
                        x={76}
                        y={16}
                        textAnchor="middle"
                        fill={flaeche}
                        stroke="none"
                        fontSize={11}
                        fontWeight={700}
                    >
                        ?
                    </text>
                </>
            ) : null}
        </svg>
    );
}

// ---------------------------------------------------------------- popup

const MONATE = [
    'Januar',
    'Februar',
    'März',
    'April',
    'Mai',
    'Juni',
    'Juli',
    'August',
    'September',
    'Oktober',
    'November',
    'Dezember',
];

function Knopf({
    text,
    label,
    art = 'grau',
    disabled,
    onClick,
    style,
}: {
    text: string;
    label?: string;
    art?: 'grau' | 'gelb';
    disabled?: boolean;
    onClick: () => void;
    style?: React.CSSProperties;
}): React.JSX.Element {
    const gelb = art === 'gelb';
    return (
        <button
            type="button"
            className="zh-btn"
            aria-label={label}
            disabled={disabled}
            onClick={onClick}
            style={{
                height: 44,
                minWidth: 44,
                padding: '0 12px',
                borderRadius: 12,
                border: `1px solid ${gelb ? v('sw-on') : v('sw-off-bd')}`,
                background: gelb ? v('sw-on') : v('sw-off-bg'),
                color: gelb ? v('sw-on-fg') : v('sw-off-fg'),
                fontSize: 15,
                fontWeight: 600,
                opacity: disabled ? 0.4 : 1,
                ...style,
            }}
        >
            {text}
        </button>
    );
}

export type Feld = 'start' | 'rueckkehr';

function Kalender({
    start,
    rueckkehr,
    now,
    flach,
    onTag,
}: {
    start: number;
    rueckkehr: number;
    now: number;
    /** phone: lower days */
    flach: boolean;
    onTag: (tag: number) => void;
}): React.JSX.Element {
    const heute = tagesbeginn(now);
    const [blatt, setBlatt] = React.useState(() => {
        const d = new Date(rueckkehr || now);
        return { j: d.getFullYear(), m: d.getMonth() };
    });
    const jetzt = new Date(now);
    const monatDiff = (blatt.j - jetzt.getFullYear()) * 12 + blatt.m - jetzt.getMonth();
    const blaettern = (n: number): void => {
        const d = new Date(blatt.j, blatt.m + n, 1);
        setBlatt({ j: d.getFullYear(), m: d.getMonth() });
    };
    const von = tagesbeginn(start || now);
    const bis = rueckkehr ? tagesbeginn(rueckkehr) : 0;
    return (
        <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Knopf
                    text="‹"
                    label="Monat zurück"
                    disabled={monatDiff <= 0}
                    onClick={() => blaettern(-1)}
                />
                <b style={{ fontSize: 16, fontWeight: 600 }}>
                    {MONATE[blatt.m]} {blatt.j}
                </b>
                <Knopf
                    text="›"
                    label="Monat vor"
                    disabled={monatDiff >= 11}
                    onClick={() => blaettern(1)}
                />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,1fr)', rowGap: 2, marginTop: 8 }}>
                {['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(w => (
                    <span
                        key={w}
                        style={{ textAlign: 'center', fontSize: 12, color: v('text-2'), paddingBottom: 4 }}
                    >
                        {w}
                    </span>
                ))}
                {monatsblatt(blatt.j, blatt.m).map((tag, i) => {
                    if (tag === null) {
                        return <span key={`leer${i}`} />;
                    }
                    const rand = tag === von || tag === bis;
                    const drin = bis > 0 && tag > von && tag < bis;
                    return (
                        <button
                            key={tag}
                            type="button"
                            className="zh-btn"
                            aria-label={fmtTag(tag)}
                            aria-pressed={rand}
                            disabled={tag < heute}
                            onClick={() => onTag(tag)}
                            style={{
                                height: flach ? 33 : 40,
                                padding: 0,
                                border: tag === heute && !rand ? `1px solid ${v('text-2')}` : 0,
                                borderRadius: drin ? 0 : 11,
                                background: rand ? v('sw-on') : drin ? 'rgba(242,193,78,.2)' : 'transparent',
                                color: rand ? v('sw-on-fg') : v('text'),
                                opacity: tag < heute ? 0.3 : 1,
                                fontSize: 15,
                                fontWeight: rand ? 600 : 500,
                            }}
                        >
                            {new Date(tag).getDate()}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

function ZeitFeld({
    titel,
    wert,
    leer,
    aktiv,
    gesperrt,
    onWaehlen,
    onUhr,
    zusatz,
}: {
    titel: string;
    wert: number;
    /** text without a value */
    leer: string;
    aktiv: boolean;
    gesperrt?: boolean;
    onWaehlen: () => void;
    onUhr: (ms: number) => void;
    zusatz?: React.ReactNode;
}): React.JSX.Element {
    const wt = wert ? new Date(wert).toLocaleDateString('de-DE', { weekday: 'short' }).replace('.', '') : '';
    return (
        <div
            style={{
                border: `1px solid ${aktiv ? v('sw-on') : v('border')}`,
                borderRadius: 14,
                padding: '8px 10px',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: 8,
                minHeight: 62,
                boxSizing: 'border-box',
            }}
        >
            <button
                type="button"
                className="zh-btn"
                aria-label={`${titel} im Kalender wählen`}
                aria-pressed={aktiv}
                disabled={gesperrt}
                onClick={onWaehlen}
                style={{
                    flex: 1,
                    minWidth: 92,
                    minHeight: 44,
                    border: 0,
                    padding: 0,
                    background: 'transparent',
                    textAlign: 'left',
                    color: v('text'),
                }}
            >
                <span style={{ display: 'block', fontSize: 12, color: v('text-2') }}>{titel}</span>
                <span style={{ fontSize: 17, fontWeight: 600, whiteSpace: 'nowrap' }}>
                    {wert ? `${wt} ${fmtTag(wert)}` : leer}
                    {wert && gesperrt ? ` ${fmtUhr(wert)}` : ''}
                </span>
            </button>
            {wert && !gesperrt ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <Knopf
                        text="−"
                        label={`${titel} früher`}
                        onClick={() => onUhr(stepUhr(wert, -1))}
                    />
                    <b style={{ width: 50, textAlign: 'center', fontSize: 17, fontWeight: 600 }}>{fmtUhr(wert)}</b>
                    <Knopf
                        text="+"
                        label={`${titel} später`}
                        onClick={() => onUhr(stepUhr(wert, 1))}
                    />
                </div>
            ) : null}
            {zusatz}
        </div>
    );
}

export interface UrlaubPopupProps {
    title: string;
    phase: UrlaubPhase;
    /** confirmed values of the script */
    start: number;
    rueckkehr: number;
    /** open or silent windows, lines of text */
    fenster: string;
    kamerasAus: string;
    /** answer of the script to the last wish */
    meldung: string;
    beobachtung: boolean;
    pending: boolean;
    failed: boolean;
    now: number;
    onEin: (start: number, rueckkehr: number) => void;
    onAendern: (start: number, rueckkehr: number) => void;
    onBeenden: () => void;
    onClose: () => void;
}

export function UrlaubPopup(p: UrlaubPopupProps): React.JSX.Element {
    const restart = useAutoClose(p.onClose, 'urlaub');
    React.useEffect(() => restart(OHNE_EINGABE_MS), [restart]);
    // the context of Frame is only set for its children, so ask the store itself
    const schmal = useSchmal() !== null;
    const an = laeuft(p.phase);
    const aus = p.phase === 'aus';
    /** own choice until it is sent; null = shows the confirmed value */
    const [wahl, setWahl] = React.useState<{ start: number | null; rueckkehr: number | null }>({
        start: null,
        rueckkehr: null,
    });
    const [feld, setFeld] = React.useState<Feld>('rueckkehr');
    // the script has taken over (or refused) the choice: show its values again
    const wartete = React.useRef(false);
    React.useEffect(() => {
        if (wartete.current && !p.pending && !p.failed) {
            setWahl({ start: null, rueckkehr: null });
            setFeld('rueckkehr');
        }
        wartete.current = p.pending;
    }, [p.pending, p.failed]);

    const start = an ? p.start : (wahl.start ?? (aus ? 0 : p.start));
    const rueckkehr = wahl.rueckkehr ?? (aus ? 0 : p.rueckkehr);
    const geaendert = !aus && (start !== p.start || rueckkehr !== p.rueckkehr);
    const fehler = aus || geaendert ? pruefe(an ? 0 : start, rueckkehr, p.now) : '';
    const tag = (t: number): void => {
        if (feld === 'start' && !an) {
            setWahl(w => ({ ...w, start: mitTag(t, start, START_ZEIT) }));
            setFeld('rueckkehr');
        } else {
            setWahl(w => ({ ...w, rueckkehr: mitTag(t, rueckkehr, RUECKKEHR_ZEIT) }));
        }
    };
    const hinweise = [
        ...(p.phase === 'aus' ? [] : p.fenster.split('\n')),
        an && p.kamerasAus ? `Kameras aus: ${p.kamerasAus}` : '',
    ].filter(Boolean);
    const punkt = (t: string, x: string): React.JSX.Element => (
        <div style={{ display: 'flex', gap: 8 }}>
            <span style={{ color: v('text-2'), width: 62, flex: 'none' }}>{t}</span>
            <span>{x}</span>
        </div>
    );

    return (
        <Frame
            kind="URLAUB"
            title={phaseText(p.phase, p.start, p.rueckkehr)}
            label={p.title}
            onClose={p.onClose}
            width={690}
            hint=""
        >
            <div
                onClickCapture={() => restart(OHNE_EINGABE_MS)}
                style={{
                    display: 'grid',
                    gridTemplateColumns: schmal ? '1fr' : '300px 1fr',
                    gap: schmal ? 14 : 22,
                    alignItems: 'start',
                }}
            >
                <Kalender
                    start={start}
                    rueckkehr={rueckkehr}
                    now={p.now}
                    flach={schmal}
                    onTag={tag}
                />
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0 }}>
                    <div
                        style={{
                            display: schmal ? 'grid' : 'contents',
                            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                            gap: 10,
                        }}
                    >
                        <ZeitFeld
                            titel="Start"
                            wert={start}
                            leer="Sofort"
                            aktiv={feld === 'start' && !an}
                            gesperrt={an}
                            onWaehlen={() => setFeld('start')}
                            onUhr={ms => setWahl(w => ({ ...w, start: ms }))}
                            zusatz={
                                aus && start ? (
                                    <Knopf
                                        text="Sofort"
                                        onClick={() => setWahl(w => ({ ...w, start: 0 }))}
                                    />
                                ) : null
                            }
                        />
                        <ZeitFeld
                            titel="Rückkehr"
                            wert={rueckkehr}
                            leer="Tag wählen"
                            aktiv={feld === 'rueckkehr' || an}
                            onWaehlen={() => setFeld('rueckkehr')}
                            onUhr={ms => setWahl(w => ({ ...w, rueckkehr: ms }))}
                        />
                    </div>
                    <div
                        style={{
                            padding: '9px 12px',
                            borderRadius: 12,
                            background: v('sw-off-bg'),
                            fontSize: 13.5,
                            lineHeight: 1.45,
                            minHeight: schmal ? 0 : 78,
                            boxSizing: 'border-box',
                        }}
                    >
                        {p.failed ? (
                            <span style={{ color: v('warn-fg') }}>
                                Das Skript hat nicht geantwortet – bitte nochmal versuchen.
                            </span>
                        ) : fehler ? (
                            <span>{fehler}</span>
                        ) : (
                            <>
                                {punkt('Heizung', heizText(start, rueckkehr, p.now))}
                                {punkt('Rollos', 'morgens auf, abends zu')}
                                {punkt('Kameras', 'Wohnung und Keller scharf')}
                            </>
                        )}
                        {p.meldung ? <div style={{ marginTop: 4, fontWeight: 600 }}>{p.meldung}</div> : null}
                    </div>
                    {hinweise.length ? (
                        <div
                            role="status"
                            style={{
                                padding: '9px 12px',
                                borderRadius: 12,
                                background: v('warn-bg'),
                                border: `1px solid ${v('warn-bd')}`,
                                color: v('warn-fg'),
                                fontSize: 13.5,
                                lineHeight: 1.4,
                            }}
                        >
                            {hinweise.map(h => (
                                <div key={h}>{h}</div>
                            ))}
                        </div>
                    ) : null}
                    <div style={{ display: 'flex', gap: 8 }}>
                        {aus ? (
                            <Knopf
                                text={p.pending ? 'Einschalten …' : 'Einschalten'}
                                art="gelb"
                                disabled={!!fehler || p.pending}
                                onClick={() => p.onEin(start, rueckkehr)}
                                style={{ flex: 1, height: 50 }}
                            />
                        ) : null}
                        {geaendert ? (
                            <Knopf
                                text="Übernehmen"
                                art="gelb"
                                disabled={!!fehler || p.pending}
                                onClick={() => p.onAendern(start, rueckkehr)}
                                style={{ flex: 1, height: 50 }}
                            />
                        ) : null}
                        {!aus ? (
                            <Knopf
                                text={(an ? 'Wir sind zurück' : 'Absagen') + (ohnePin() ? '' : ' (PIN)')}
                                art={an && !geaendert ? 'gelb' : 'grau'}
                                disabled={p.pending}
                                onClick={p.onBeenden}
                                style={{ flex: 1, height: 50 }}
                            />
                        ) : null}
                    </div>
                    {p.beobachtung ? (
                        <span style={{ fontSize: 12, color: v('text-2') }}>
                            Beobachtungsmodus: Es wird noch nichts geschaltet, nur protokolliert.
                        </span>
                    ) : null}
                </div>
            </div>
        </Frame>
    );
}
