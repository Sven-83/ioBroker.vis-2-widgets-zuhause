/*
 * Humidity of a room as a ring beside its temperature (Sven 31.12.2026, variant C). The colour says dry,
 * good or humid; the word below says the same, so the colour is never alone.
 */
import React from 'react';

import type { Stufe } from '../lib/verlauf';
import { fonts, v } from '../lib/theme';

const FARBE: Record<Stufe, string> = { trocken: v('sw-on'), gut: v('st-led'), feucht: v('co2') };

export function FeuchteRing({ rh, stufe }: { rh: number | null; stufe: Stufe | null }): React.JSX.Element {
    const r = 19;
    const u = 2 * Math.PI * r;
    const teil = rh === null ? 0 : Math.max(0, Math.min(1, rh / 100));
    return (
        <svg
            width={46}
            height={46}
            viewBox="0 0 46 46"
            fill="none"
            role="img"
            aria-label={rh === null ? 'Luftfeuchte unbekannt' : `Luftfeuchte ${Math.round(rh)} Prozent, ${stufe}`}
            style={{ flex: 'none' }}
        >
            <circle
                cx={23}
                cy={23}
                r={r}
                stroke="#3b3b41"
                strokeWidth={4.5}
            />
            {stufe ? (
                <circle
                    cx={23}
                    cy={23}
                    r={r}
                    stroke={FARBE[stufe]}
                    strokeWidth={4.5}
                    strokeLinecap="round"
                    strokeDasharray={u}
                    strokeDashoffset={u * (1 - teil)}
                    transform="rotate(-90 23 23)"
                    style={{ transition: 'stroke-dashoffset 1.2s ease, stroke .8s ease' }}
                />
            ) : null}
            <text
                x={23}
                y={29}
                textAnchor="middle"
                fill={v('text')}
                style={{ fontFamily: fonts.numbers, fontSize: 17, fontWeight: 600 }}
            >
                {rh === null ? '–' : Math.round(rh)}
            </text>
        </svg>
    );
}

export function FeuchteWort({ stufe }: { stufe: Stufe | null }): React.JSX.Element {
    return (
        <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, color: v('text-2') }}>
            <svg
                width={12}
                height={12}
                viewBox="0 0 24 24"
                aria-hidden
            >
                <path
                    d="M12 2.5C12 2.5 5 10.2 5 15a7 7 0 0 0 14 0C19 10.2 12 2.5 12 2.5z"
                    fill={stufe ? FARBE[stufe] : v('text-2')}
                />
            </svg>
            {stufe ?? 'kein Wert'}
        </span>
    );
}
