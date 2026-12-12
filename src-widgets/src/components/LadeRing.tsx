/*
 * Battery ring of a tablet: segments = charge, gold with a light that runs round = charging.
 * Only the light moves (transform on its own layer), segments and glow are drawn once.
 */
import React from 'react';

import { segmente, type TabletArt } from '../lib/tablets';

const STYLE_ID = 'zh-tablets-styles';
const CSS = `
@keyframes zh-tab-lauf{to{transform:rotate(360deg)}}
.zh-tab-lauf{animation:zh-tab-lauf 5s linear infinite;will-change:transform}
.zh-still .zh-tab-lauf,.zh-tab-still .zh-tab-lauf{display:none}
.zh-dezent .zh-tab-lauf{animation-duration:9s;opacity:.7}
@media (prefers-reduced-motion:reduce){.zh-tab-lauf{display:none}}
`;

export function ensureTabletStyles(): void {
    if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) {
        return;
    }
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CSS;
    document.head.appendChild(style);
}

export const FARBE: Record<TabletArt, string> = {
    laedt: '#ffc53d',
    akku: '#4dff94',
    problem: '#ff4d5c',
    leer: '#8a8880',
};

/** numbers are a little lighter than the ring, readable on the dark tile */
export const ZAHL: Record<TabletArt, string> = {
    laedt: '#ffe3a0',
    akku: '#aaffcb',
    problem: '#ffabb3',
    leer: '#a3a19a',
};

export function LadeRing({
    art,
    akku,
    r,
    dicke,
    n = 16,
    versatz = 0,
}: {
    art: TabletArt;
    akku: number | null;
    /** radius of the middle line, px */
    r: number;
    dicke: number;
    n?: number;
    /** 0…1 start of the light, so the rings do not run in step */
    versatz?: number;
}): React.JSX.Element {
    const groesse = 2 * r + dicke;
    const m = groesse / 2;
    const an = segmente(akku, n);
    const schritt = (2 * Math.PI) / n;
    const luecke = schritt * 0.22;
    const punkt = (w: number): string => `${(m + r * Math.cos(w)).toFixed(2)} ${(m + r * Math.sin(w)).toFixed(2)}`;
    const teile = (von: number, bis: number): string => {
        let d = '';
        for (let j = von; j < bis; j++) {
            const a = j * schritt + luecke / 2 - Math.PI / 2;
            d += `M${punkt(a)}A${r} ${r} 0 0 1 ${punkt(a + schritt - luecke)}`;
        }
        return d;
    };
    const maske = `radial-gradient(closest-side, transparent calc(100% - ${dicke}px), #000 calc(100% - ${dicke - 0.4}px))`;
    return (
        <span
            aria-hidden
            style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
        >
            <svg
                viewBox={`0 0 ${groesse} ${groesse}`}
                fill="none"
                strokeWidth={dicke}
                style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible' }}
            >
                <path
                    d={teile(an, n)}
                    stroke="rgba(160,220,185,.14)"
                />
                <path
                    d={teile(0, an)}
                    stroke={FARBE[art]}
                    opacity={0.88}
                    style={{ filter: `drop-shadow(0 0 ${(dicke * 0.6).toFixed(1)}px ${FARBE[art]}99)` }}
                />
            </svg>
            {art === 'laedt' ? (
                <span
                    className="zh-tab-lauf"
                    style={{
                        position: 'absolute',
                        inset: 0,
                        borderRadius: '50%',
                        background:
                            'conic-gradient(transparent 0 290deg, rgba(255,250,225,.25) 325deg, rgba(255,250,225,.9) 360deg)',
                        maskImage: maske,
                        WebkitMaskImage: maske,
                        animationDelay: `${(-5 * versatz).toFixed(2)}s`,
                    }}
                />
            ) : null}
        </span>
    );
}

/** Reception of the plug: green, crossed out in red, or grey while unknown */
export function Empfang({ da, size }: { da: boolean | null; size: number }): React.JSX.Element {
    return (
        <svg
            viewBox="0 0 24 20"
            width={size}
            height={(size * 20) / 24}
            fill="none"
            stroke={da ? '#4dff94' : '#8a8880'}
            strokeWidth={2.8}
            strokeLinecap="round"
            aria-hidden
            style={{ display: 'block', overflow: 'visible' }}
        >
            <path d="M2 7.5a14.5 14.5 0 0 1 20 0M7 12.8a7.4 7.4 0 0 1 10 0M12 18h.01" />
            {da === false ? (
                <path
                    d="M3 1l18 18"
                    stroke="#ff4d5c"
                />
            ) : null}
        </svg>
    );
}
