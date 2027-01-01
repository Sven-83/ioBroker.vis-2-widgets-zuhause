/*
 * Humidifier: picture of the tile (variant C, Sven 20.12.2026: tank with lid grille, wavy air strokes drift
 * up at an angle while it runs) and the popup (Aus / An / Auto, run time or auto settings, humidity ring).
 * Pure presentation: every change goes to the widget, which writes it for the script.
 */
import React from 'react';

import {
    SCHNELLWAHL,
    fmtDauer,
    fmtRh,
    heuteText,
    startUnter,
    statusText,
    tankText,
    stepLaufzeit,
    stepZiel,
    tippenText,
    type BefModus,
    type BefStatus,
} from '../lib/befeuchter';
import { POPUP_CLOSE_MS } from '../lib/plan';
import { v } from '../lib/theme';
import { Frame, useAutoClose } from './ControlPopups';
import { useSchmal } from './Schmal';

/** ring colour: water / humidity (Sven 20.12.: the ring stays blue, nothing else) */
const WASSER = '#6cc4ee';

export const BEFEUCHTER_CSS = `
@keyframes zh-bef-luft{0%{opacity:0;transform:translate(-1.5px,3.5px)}30%{opacity:1}100%{opacity:0;transform:translate(4px,-7px)}}
.zh-bef .zh-a-bef{opacity:0}
.zh-bef-on .zh-a-bef{transform-box:fill-box;animation:zh-bef-luft 3s ease-out infinite}
.zh-bef-on .zh-a-bef.zh-bef-d1{animation-delay:1s}.zh-bef-on .zh-a-bef.zh-bef-d2{animation-delay:2s}
.zh-still .zh-bef-on .zh-a-bef{opacity:.8}
@keyframes zh-bef-strich{0%,10%{stroke-dashoffset:15.2;opacity:0}12%{opacity:1}35%,90%{stroke-dashoffset:0;opacity:1}100%{stroke-dashoffset:0;opacity:0}}
.zh-a-befstrich{animation:zh-bef-strich 7s ease-in-out infinite}
`;

export function ensureBefeuchterStyles(): void {
    if (!document.getElementById('zh-bef-css')) {
        const s = document.createElement('style');
        s.id = 'zh-bef-css';
        s.textContent = BEFEUCHTER_CSS;
        document.head.appendChild(s);
    }
}

const STRICH = 'c1.6-.6.2-2 1.2-2.8s1.6-.6 1-1.6';

/** drop at the corner, struck through slowly (Sven 01.01.2027: empty tank) */
const TROPFEN = 'M0-6.2C0-6.2-4.6-.9-4.6 2.1a4.6 4.6 0 0 0 9.2 0C4.6-.9 0-6.2 0-6.2z';
const DURCH = 'M25 22.4L35.4 33.4';

/** tile picture: white tank with water window, air strokes rise above it while it runs; leer = no water */
export function BefeuchterBild({
    on,
    size = 30,
    leer = false,
}: {
    on: boolean;
    size?: number;
    leer?: boolean;
}): React.JSX.Element {
    const id = React.useId().replace(/[^\w-]/g, '');
    return (
        <svg
            className={on && !leer ? 'zh-bef zh-bef-on' : 'zh-bef'}
            width={size === 30 ? 42 : size}
            height={size === 30 ? 42 : size}
            viewBox="6 7 28 28"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.9}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
            style={{ overflow: 'visible' }}
        >
            <defs>
                <linearGradient
                    id={id}
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                >
                    <stop
                        offset="0"
                        stopColor="#fff"
                    />
                    <stop
                        offset="1"
                        stopColor="#aeb6bd"
                    />
                </linearGradient>
            </defs>
            <g stroke="none">
                <rect
                    x={9}
                    y={13}
                    width={22}
                    height={21.6}
                    rx={4.6}
                    fill={`url(#${id})`}
                />
                <ellipse
                    cx={20}
                    cy={15}
                    rx={8.6}
                    ry={1.9}
                    fill="#4b525b"
                />
                <rect
                    x={12.6}
                    y={20}
                    width={14.8}
                    height={11}
                    rx={2.2}
                    fill="#1b2a3a"
                />
                {leer ? null : (
                    <path
                        d="M12.600 24.600q1.850-1.400 3.700 0t3.700 0 3.700 0 3.700 0V28.800a2.200 2.200 0 0 1-2.200 2.200H14.800a2.200 2.200 0 0 1-2.200-2.200z"
                        fill={on ? '#4aa3ff' : '#5f7890'}
                    />
                )}
            </g>
            <path
                d="M13.3 13.6v2.4M16.7 13.6v2.4M20 13.6v2.4M23.3 13.6v2.4M26.7 13.6v2.4"
                strokeWidth={1}
                stroke="#aab3bb"
            />
            <path
                className="zh-a-bef zh-bef-d0"
                d={`M14.5 10.5${STRICH}`}
            />
            <path
                className="zh-a-bef zh-bef-d1"
                d={`M19 10.5${STRICH}`}
            />
            <path
                className="zh-a-bef zh-bef-d2"
                d={`M23.5 10.5${STRICH}`}
            />
            {leer ? (
                <>
                    <rect
                        x={12.6}
                        y={20}
                        width={14.8}
                        height={11}
                        rx={2.2}
                        stroke="#e5484d"
                        strokeWidth={1.3}
                    />
                    <path
                        d="M14.6 29.4h10.8"
                        stroke="#ff5a5f"
                        strokeWidth={1.6}
                    />
                    <path
                        d={TROPFEN}
                        transform="translate(30.2 27.6) scale(1.08)"
                        fill="#4aa3ff"
                        stroke="#1d1d20"
                        strokeWidth={1.3}
                    />
                    <path
                        className="zh-a-befstrich"
                        d={DURCH}
                        stroke="#1d1d20"
                        strokeWidth={3.8}
                        strokeDasharray={15.2}
                    />
                    <path
                        className="zh-a-befstrich"
                        d={DURCH}
                        stroke="#ff4a50"
                        strokeWidth={2}
                        strokeDasharray={15.2}
                    />
                </>
            ) : null}
        </svg>
    );
}

function Ring({ rh, ziel }: { rh: number | null; ziel: number }): React.JSX.Element {
    const r = 78;
    const c = 2 * Math.PI * r;
    const a = (x: number): number => Math.max(0, Math.min(1, x / 100));
    const unten = startUnter(ziel);
    return (
        <svg
            width={200}
            height={200}
            viewBox="0 0 200 200"
            role="img"
            aria-label={`Luftfeuchte ${fmtRh(rh)} Prozent, Ziel ${ziel} Prozent`}
        >
            <circle
                cx={100}
                cy={100}
                r={r}
                fill="none"
                stroke={v('border')}
                strokeWidth={14}
            />
            <circle
                cx={100}
                cy={100}
                r={r}
                fill="none"
                stroke={WASSER}
                strokeOpacity={0.28}
                strokeWidth={14}
                strokeDasharray={`${(c * (ziel - unten)) / 100} ${c}`}
                strokeDashoffset={-c * a(unten)}
                transform="rotate(-90 100 100)"
            />
            {rh !== null ? (
                <circle
                    cx={100}
                    cy={100}
                    r={r}
                    fill="none"
                    stroke={WASSER}
                    strokeWidth={6}
                    strokeLinecap="round"
                    strokeDasharray={`${c * a(rh)} ${c}`}
                    transform="rotate(-90 100 100)"
                    style={{ transition: 'stroke-dasharray .8s' }}
                />
            ) : null}
            <text
                x={100}
                y={104}
                textAnchor="middle"
                fill={v('text')}
                fontWeight={600}
                fontSize={40}
            >
                {fmtRh(rh)}
                <tspan fontSize={20}> %</tspan>
            </text>
            <text
                x={100}
                y={128}
                textAnchor="middle"
                fill={v('text-2')}
                fontSize={12}
            >
                Luftfeuchte · Ziel {ziel} %
            </text>
        </svg>
    );
}

function Knopf({
    text,
    sel,
    onClick,
    disabled,
    height = 44,
    flex,
}: {
    text: string;
    sel?: boolean;
    onClick: () => void;
    disabled?: boolean;
    height?: number;
    flex?: number | string;
}): React.JSX.Element {
    return (
        <button
            type="button"
            className="zh-btn"
            aria-pressed={sel}
            disabled={disabled}
            onClick={onClick}
            style={{
                flex,
                height,
                minWidth: height,
                padding: '0 12px',
                borderRadius: 12,
                border: `1px solid ${sel ? v('sw-on') : v('sw-off-bd')}`,
                background: sel ? v('sw-on') : v('sw-off-bg'),
                color: sel ? v('sw-on-fg') : v('sw-off-fg'),
                fontSize: 14,
                fontWeight: 600,
                opacity: disabled ? 0.45 : 1,
            }}
        >
            {text}
        </button>
    );
}

function Zeile({
    titel,
    klein,
    children,
}: {
    titel: string;
    klein?: string;
    children: React.ReactNode;
}): React.JSX.Element {
    return (
        <div
            style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                minHeight: 46,
                borderBottom: `1px solid ${v('border')}`,
                fontSize: 14,
            }}
        >
            <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span>{titel}</span>
                {klein ? <small style={{ color: v('text-2'), fontSize: 12 }}>{klein}</small> : null}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>{children}</div>
        </div>
    );
}

function Schalter({ an, onClick, label }: { an: boolean; onClick: () => void; label: string }): React.JSX.Element {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={an}
            aria-label={label}
            onClick={onClick}
            className="zh-btn"
            style={{
                width: 50,
                height: 30,
                borderRadius: 15,
                border: 0,
                padding: 0,
                position: 'relative',
                background: an ? v('sw-on') : v('sw-off-bd'),
                transition: 'background .25s',
            }}
        >
            <span
                style={{
                    position: 'absolute',
                    top: 4,
                    left: an ? 24 : 4,
                    width: 22,
                    height: 22,
                    borderRadius: '50%',
                    background: '#ddd',
                    transition: 'left .25s',
                }}
            />
        </button>
    );
}

function Titel({ children }: { children: React.ReactNode }): React.JSX.Element {
    return (
        <div
            style={{
                fontSize: 12,
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
                color: v('text-2'),
                fontWeight: 600,
                margin: '14px 0 6px',
            }}
        >
            {children}
        </div>
    );
}

export interface BefeuchterPopupProps {
    title: string;
    status: BefStatus;
    letzte: string;
    nachtruhe: boolean;
    fensterPause: boolean;
    /** text for the window line, e.g. "7 Kontakte" */
    fensterText: string;
    temperatur: number | null;
    heuteSek: number;
    /** a wish waits for the script */
    pending: boolean;
    failed: boolean;
    now: number;
    onModus: (m: BefModus) => void;
    onLaufzeit: (min: number) => void;
    onZiel: (ziel: number) => void;
    onNachtruhe: (an: boolean) => void;
    onFensterPause: (an: boolean) => void;
    onAufgefuellt: () => void;
    onClose: () => void;
}

export function BefeuchterPopup(p: BefeuchterPopupProps): React.JSX.Element {
    const restart = useAutoClose(p.onClose, 'befeuchter');
    // not SchmalKontext: the frame that provides it is rendered in here, below this component
    const schmal = !!useSchmal();
    const s = p.status;
    const aus = !s.empfangSteckdose;
    const empf = (ok: boolean, text: string): React.JSX.Element => (
        <b style={{ fontWeight: 600, color: ok ? v('st-led') : v('warn-bd') }}>● {text}</b>
    );
    const temp = p.temperatur !== null ? `${fmtRh(p.temperatur)} °C · ` : '';
    let box = statusText(s, p.now);
    if (s.modus === 'aus' && !aus) {
        box = `${box} ${tippenText(p.letzte, s.laufzeitMin)}`;
    }

    const zielZeile = (
        <Zeile
            titel="Ziel-Feuchte"
            klein={
                s.modus === 'auto'
                    ? `läuft bis ${s.ziel} %, an erst unter ${startUnter(s.ziel)} %`
                    : `läuft bis ${s.ziel} %`
            }
        >
            <Knopf
                text="−"
                height={38}
                onClick={() => p.onZiel(stepZiel(s.ziel, -1))}
            />
            <b style={{ minWidth: 48, textAlign: 'center', fontSize: 16 }}>{s.ziel} %</b>
            <Knopf
                text="+"
                height={38}
                onClick={() => p.onZiel(stepZiel(s.ziel, 1))}
            />
        </Zeile>
    );
    return (
        <Frame
            kind="LUFTBEFEUCHTER"
            title={p.title}
            label={p.title}
            onClose={p.onClose}
            width={640}
            hint=""
        >
            <div
                onClickCapture={() => restart(POPUP_CLOSE_MS.idle * 6)}
                style={{ display: 'flex', flexDirection: 'column' }}
            >
                {s.tankLeer ? (
                    <div
                        role="status"
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            flexWrap: schmal ? 'wrap' : undefined,
                            gap: 14,
                            marginBottom: 12,
                            padding: '10px 12px 10px 14px',
                            borderRadius: 14,
                            background: v('warn-bg'),
                            border: `1.5px solid ${v('warn-bd')}`,
                        }}
                    >
                        <BefeuchterBild
                            on={false}
                            leer
                        />
                        <div style={{ flex: 1, minWidth: 0 }}>
                            <b style={{ display: 'block', fontSize: 17, fontWeight: 600, color: v('warn-fg') }}>
                                Wassertank leer
                            </b>
                            <span style={{ fontSize: 13 }}>{tankText(s, p.now)}</span>
                        </div>
                        <Knopf
                            text={s.tankPruefung ? 'Prüfe …' : 'Ist aufgefüllt'}
                            sel
                            disabled={aus || s.tankPruefung}
                            flex={schmal ? '1 0 100%' : undefined}
                            onClick={p.onAufgefuellt}
                        />
                    </div>
                ) : null}
                <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: 12, color: v('text-2') }}>
                    <span>Steckdose {empf(s.empfangSteckdose, s.empfangSteckdose ? 'Empfang' : 'kein Empfang')}</span>
                    <span>Thermometer {empf(s.empfangSensor, s.empfangSensor ? 'liefert Daten' : 'ohne Daten')}</span>
                </div>
                <div
                    style={{
                        display: 'grid',
                        gridTemplateColumns: schmal ? '1fr' : '200px 1fr',
                        gap: schmal ? 4 : 22,
                        marginTop: 12,
                    }}
                >
                    <div style={{ textAlign: 'center' }}>
                        <Ring
                            rh={s.rh}
                            ziel={s.ziel}
                        />
                        <div style={{ fontSize: 12, color: v('text-2'), marginTop: -4 }}>
                            {temp}
                            {heuteText(p.heuteSek)}
                        </div>
                    </div>
                    <div>
                        <div style={{ display: 'flex', gap: 6 }}>
                            {(['aus', 'an', 'auto'] as const).map(m => (
                                <Knopf
                                    key={m}
                                    text={m === 'aus' ? 'Aus' : m === 'an' ? 'An' : 'Auto'}
                                    sel={s.modus === m}
                                    disabled={aus}
                                    flex={1}
                                    onClick={() => p.onModus(m)}
                                />
                            ))}
                        </div>
                        {s.modus === 'auto' ? (
                            <>
                                <Titel>Automatik</Titel>
                                {zielZeile}
                                <Zeile
                                    titel="Nachtruhe 22–7 Uhr"
                                    klein="dann bleibt er aus (Geräusch)"
                                >
                                    <Schalter
                                        an={p.nachtruhe}
                                        label="Nachtruhe"
                                        onClick={() => p.onNachtruhe(!p.nachtruhe)}
                                    />
                                </Zeile>
                                <Zeile
                                    titel="Fenster offen → Pause"
                                    klein={p.fensterText}
                                >
                                    <Schalter
                                        an={p.fensterPause}
                                        label="Pause bei offenem Fenster"
                                        onClick={() => p.onFensterPause(!p.fensterPause)}
                                    />
                                </Zeile>
                            </>
                        ) : (
                            <>
                                <Titel>Laufzeit bei „An“ und beim Antippen</Titel>
                                <Zeile
                                    titel="Dauer"
                                    klein="15 min bis 8 h"
                                >
                                    <Knopf
                                        text="−"
                                        height={38}
                                        onClick={() => p.onLaufzeit(stepLaufzeit(s.laufzeitMin, -1))}
                                    />
                                    <b style={{ minWidth: 78, textAlign: 'center', fontSize: 16 }}>
                                        {s.laufzeitMin ? fmtDauer(s.laufzeitMin) : 'ohne Ende'}
                                    </b>
                                    <Knopf
                                        text="+"
                                        height={38}
                                        onClick={() => p.onLaufzeit(stepLaufzeit(s.laufzeitMin, 1))}
                                    />
                                </Zeile>
                                <div
                                    style={
                                        schmal
                                            ? {
                                                  display: 'grid',
                                                  gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
                                                  gap: 6,
                                                  marginTop: 10,
                                              }
                                            : { display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 }
                                    }
                                >
                                    {SCHNELLWAHL.map(m => (
                                        <Knopf
                                            key={m}
                                            text={
                                                m ? fmtDauer(m).replace(':00 h', ' h') : schmal ? 'endlos' : 'ohne Ende'
                                            }
                                            sel={s.laufzeitMin === m}
                                            height={40}
                                            onClick={() => p.onLaufzeit(m)}
                                        />
                                    ))}
                                </div>
                                {zielZeile}
                            </>
                        )}
                        <div
                            style={{
                                marginTop: schmal ? 10 : 14,
                                padding: schmal ? '8px 12px' : '10px 12px',
                                borderRadius: 12,
                                background: v('sw-off-bg'),
                                fontSize: 13.5,
                                lineHeight: 1.4,
                                minHeight: schmal ? 0 : 40,
                                color: p.failed ? v('warn-fg') : v('text'),
                            }}
                        >
                            {p.failed ? 'Das Skript hat nicht geantwortet – bitte nochmal versuchen.' : box}
                            {p.pending ? ' …' : ''}
                        </div>
                    </div>
                </div>
            </div>
        </Frame>
    );
}
