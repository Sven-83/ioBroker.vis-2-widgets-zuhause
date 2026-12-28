/*
 * Popup of the dishwasher tile (ZuhauseSpuelmaschine): display only, no control.
 * Layout as the approved preview spuelmaschine.html (Sven 28.11.2026): state + door, run with ring,
 * maintenance (salt, rinse aid, machine care, filter). No consumption values (Sven 28.11.).
 */
import React from 'react';

import {
    HINT_NAME,
    HINT_TODO,
    HINTS,
    type Hint,
    type Phase,
    PHASE_TEXT,
    phaseDot,
    POPUP_IDLE_MS,
} from '../lib/spuelmaschine';
import { v } from '../lib/theme';
import { Frame, useAutoClose } from './ControlPopups';
import { useSchmal } from './Schmal';

/** symbols of the four hints (24 x 24, line style); also used on the tile */
export const HINT_ICON: Record<Hint, string> = {
    salz: 'M8 3h8l1 4H7z M7 7h10l-1 14H8z M10 11h4',
    klarspueler: 'M12 3c3 4 5 7 5 10a5 5 0 0 1-10 0c0-3 2-6 5-10z M10 14a2 2 0 0 0 2 2',
    pflege: 'M5 3h14v18H5z M5 7h14 M12 10l1 2.5 2.5.5-2 1.6.6 2.4L12 15.8 9.9 17l.6-2.4-2-1.6 2.5-.5z',
    filter: 'M4 5h16l-6 7v6l-4 2v-8z',
};

const HINT_COLOUR = '#ffb35c';

export interface SpuelPopupProps {
    title: string;
    phase: Phase;
    door: 'offen' | 'zu' | '';
    /** ring 0–100 */
    progress: number;
    /** big text in the ring and the line below */
    ringText: string;
    ringSub: string;
    /** rows label/value right of the ring */
    rows: [string, React.ReactNode][];
    hints: Hint[];
    onClose: () => void;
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

export function SpuelPopup(p: SpuelPopupProps): React.JSX.Element {
    const restart = useAutoClose(p.onClose);
    React.useEffect(() => restart(POPUP_IDLE_MS), [restart]);
    const offline = p.phase === 'offline';
    // iPhone app, folded (lib/schmal.ts): ring above the values, maintenance in two columns
    const schmal = !!useSchmal();
    const R = 62;
    const C = 2 * Math.PI * R;
    const ringColour = p.phase === 'laeuft' || p.phase === 'fertig' ? v('st-led') : 'transparent';

    return (
        <Frame
            kind="GERÄTE"
            title={p.title}
            label={`${p.title}: ${PHASE_TEXT[p.phase]}`}
            onClose={p.onClose}
            width={590}
            hint="Nur Anzeige · Starten und Programmwahl am Gerät oder in der Home-Connect-App"
        >
            <div
                style={{ display: 'flex', gap: 6, marginTop: -8 }}
                onPointerDown={() => restart(POPUP_IDLE_MS)}
            >
                {schmal && p.phase === 'aus' ? null : (
                    <Pill dot={phaseDot(p.phase) === 'ok' ? v('st-led') : v('warn-bd')}>{PHASE_TEXT[p.phase]}</Pill>
                )}
                {!offline && p.door ? <Pill dot="#77756e">Tür {p.door}</Pill> : null}
            </div>

            <div
                style={{
                    display: 'grid',
                    gridTemplateColumns: schmal ? '122px 1fr' : '180px 1fr',
                    gap: schmal ? 14 : 18,
                    alignItems: 'center',
                    background: '#26262a',
                    border: `1px solid ${v('border')}`,
                    borderRadius: 16,
                    padding: '12px 14px',
                }}
            >
                <div style={{ position: 'relative', width: 170, height: 170, zoom: schmal ? 0.72 : undefined }}>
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
                            stroke={ringColour}
                            strokeWidth={9}
                            strokeLinecap="round"
                            strokeDasharray={C}
                            strokeDashoffset={C * (1 - p.progress / 100)}
                            style={{ transition: 'stroke-dashoffset .6s' }}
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
                        <b
                            style={{
                                fontSize: 36,
                                fontWeight: 600,
                                lineHeight: 1,
                                color: schmal && p.phase === 'aus' ? v('text-2') : undefined,
                            }}
                        >
                            {p.ringText}
                        </b>
                        {schmal && p.phase === 'aus' ? null : (
                            <small style={{ fontSize: schmal ? 15 : 11.5, color: v('text-2'), marginTop: 4 }}>
                                {p.ringSub}
                            </small>
                        )}
                    </div>
                </div>
                <div
                    style={{
                        display: 'grid',
                        gridTemplateColumns: 'auto 1fr',
                        gap: '8px 14px',
                        fontSize: 16,
                        minWidth: 0,
                    }}
                >
                    {/* phone: the state is already in the ring or in the pill above */}
                    {(schmal && !offline ? p.rows.filter(([label]) => label !== 'Zustand') : p.rows).map(
                        ([label, value], i) => (
                            <React.Fragment key={label || `row${i}`}>
                                <span style={{ color: v('text-2'), fontSize: 13.5, alignSelf: 'center' }}>{label}</span>
                                <b style={{ fontWeight: 600 }}>{value}</b>
                            </React.Fragment>
                        ),
                    )}
                </div>
            </div>

            <span style={{ fontSize: 11.5, letterSpacing: '0.1em', fontWeight: 600, color: v('text-2') }}>WARTUNG</span>
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${schmal ? 2 : 4}, minmax(0, 1fr))`, gap: 8 }}>
                {HINTS.map(h => {
                    const on = !offline && p.hints.includes(h);
                    return (
                        <div
                            key={h}
                            style={{
                                minWidth: 0,
                                overflow: 'hidden',
                                height: schmal ? 84 : 108,
                                borderRadius: 13,
                                boxSizing: 'border-box',
                                padding: '9px 10px',
                                display: 'flex',
                                flexDirection: 'column',
                                justifyContent: 'space-between',
                                background: on ? 'rgba(255,179,92,.08)' : '#26262a',
                                border: `1px solid ${on ? HINT_COLOUR : v('border')}`,
                                opacity: offline ? 0.5 : 1,
                            }}
                        >
                            <span
                                style={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: 8,
                                    fontSize: 14,
                                    fontWeight: 600,
                                    lineHeight: 1.15,
                                    overflowWrap: 'anywhere',
                                }}
                            >
                                <svg
                                    viewBox="0 0 24 24"
                                    width={26}
                                    height={26}
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth={1.6}
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    aria-hidden
                                >
                                    <path d={HINT_ICON[h]} />
                                </svg>
                                {HINT_NAME[h]}
                            </span>
                            <span
                                style={{
                                    fontSize: 13,
                                    whiteSpace: 'nowrap',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    color: on ? HINT_COLOUR : v('text-2'),
                                    fontWeight: on ? 600 : 400,
                                }}
                            >
                                <span style={{ color: offline ? '#77756e' : on ? HINT_COLOUR : v('st-led') }}>
                                    {offline ? '○' : '●'}{' '}
                                </span>
                                {offline ? 'unbekannt' : on ? HINT_TODO[h] : 'ok'}
                            </span>
                        </div>
                    );
                })}
            </div>
        </Frame>
    );
}
