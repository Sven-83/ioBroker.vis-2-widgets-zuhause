/*
 * Battery ring of a tablet: length of the smooth ring = charge, gold with a light that runs round = charging.
 * Only the light moves (transform on its own layer), the ring is drawn once.
 */
import React from 'react';

import type { TabletArt } from '../lib/tablets';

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
    laedt: '#ffd766',
    akku: '#5fd68a',
    problem: '#ff8a80',
    leer: '#8c959d',
};

/** numbers: white on the dark middle of the ring */
export const ZAHL: Record<TabletArt, string> = {
    laedt: '#ffffff',
    akku: '#ffffff',
    problem: '#ffffff',
    leer: '#a3a19a',
};

export function LadeRing({
    art,
    akku,
    r,
    dicke,
    versatz = 0,
}: {
    art: TabletArt;
    akku: number | null;
    /** radius of the middle line, px */
    r: number;
    dicke: number;
    /** 0…1 start of the light, so the rings do not run in step */
    versatz?: number;
}): React.JSX.Element {
    const groesse = 2 * r + dicke;
    const m = groesse / 2;
    const umfang = 2 * Math.PI * r;
    const an = Math.max(0, Math.min(100, akku ?? 0));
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
                <circle
                    cx={m}
                    cy={m}
                    r={r}
                    fill="#101a15"
                    stroke="rgba(190,215,200,.2)"
                />
                {an > 0 ? (
                    <circle
                        cx={m}
                        cy={m}
                        r={r}
                        stroke={FARBE[art]}
                        strokeLinecap="round"
                        strokeDasharray={`${((umfang * an) / 100).toFixed(2)} ${umfang.toFixed(2)}`}
                        transform={`rotate(-90 ${m} ${m})`}
                        style={{ transition: 'stroke-dasharray .6s, stroke .4s' }}
                    />
                ) : null}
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
