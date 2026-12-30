/*
 * Pictures of the garden lights: small path lamps and a globe lamp. Lit ones are filled and have a calm
 * glow (no pulsing); changes fade.
 */
import React from 'react';

import type { LampeConfig } from '../lib/gartenlicht';

const fade: React.CSSProperties = { transition: 'fill .4s, opacity .4s' };
const LIT = '#fffbe6';

function Laterne({ x, y, s, on }: { x: number; y: number; s: number; on: boolean }): React.JSX.Element {
    return (
        <g transform={`translate(${x} ${y}) scale(${s})`}>
            <ellipse
                cy={13}
                rx={8}
                ry={2.6}
                fill="#fff3c0"
                opacity={on ? 0.8 : 0}
                style={fade}
            />
            <rect
                x={-3}
                y={12.2}
                width={6}
                height={1.8}
                rx={0.9}
                fill="#59636d"
            />
            <rect
                x={-0.9}
                y={4}
                width={1.8}
                height={9}
                fill="#98a3ad"
            />
            <path
                d="M-3.700 4.200l.9-6.400h5.600l.9 6.400z"
                fill={on ? LIT : '#5b6672'}
                stroke={on ? '#e08a1c' : '#39424b'}
                strokeWidth={0.8}
                strokeLinejoin="round"
                style={fade}
            />
            <path
                d="M-5.200-1.800L0-6 5.200-1.800z"
                fill={on ? '#46515c' : '#eef1f3'}
                stroke={on ? '#2c343c' : '#59636d'}
                strokeWidth={0.6}
                strokeLinejoin="round"
            />
        </g>
    );
}

function Kugel({ x, y, r, on }: { x: number; y: number; r: number; on: boolean }): React.JSX.Element {
    const id = React.useId().replace(/[^\w-]/g, '');
    return (
        <g>
            <defs>
                <radialGradient
                    id={id}
                    cx=".36"
                    cy=".3"
                    r=".8"
                >
                    <stop
                        offset="0"
                        stopColor={on ? '#ffffff' : '#9aa4ae'}
                    />
                    <stop
                        offset=".6"
                        stopColor={on ? '#fff1bd' : '#66717c'}
                    />
                    <stop
                        offset="1"
                        stopColor={on ? '#e9bf5c' : '#3b444d'}
                    />
                </radialGradient>
            </defs>
            <circle
                cx={x}
                cy={y}
                r={r * 1.4}
                fill="#fffbe6"
                opacity={on ? 0.5 : 0}
                style={fade}
            />
            <circle
                cx={x}
                cy={y}
                r={r}
                fill={`url(#${id})`}
                stroke={on ? '#b9862a' : '#2f373f'}
                strokeWidth={0.7}
            />
            <g
                fill={on ? '#b98f45' : '#20272e'}
                opacity={0.4}
            >
                <circle
                    cx={x - r * 0.35}
                    cy={y - r * 0.25}
                    r={r * 0.2}
                />
                <circle
                    cx={x + r * 0.35}
                    cy={y + r * 0.1}
                    r={r * 0.26}
                />
                <circle
                    cx={x - r * 0.15}
                    cy={y + r * 0.5}
                    r={r * 0.15}
                />
            </g>
        </g>
    );
}

/** one lamp on its button */
export function LampeIcon({ kugel, on }: { kugel: boolean; on: boolean }): React.JSX.Element {
    return (
        <svg
            viewBox="-16 -10 32 32"
            width={32}
            height={32}
            fill="none"
            aria-hidden
        >
            {kugel ? (
                <Kugel
                    x={0}
                    y={5}
                    r={10}
                    on={on}
                />
            ) : (
                <Laterne
                    x={0}
                    y={4}
                    s={1.15}
                    on={on}
                />
            )}
        </svg>
    );
}

/** picture of the tile: the globe in the middle, the small lamps in an arc before it */
export function GartenBild({ lampen, on }: { lampen: LampeConfig[]; on: boolean[] }): React.JSX.Element {
    const all = lampen.map((l, i) => ({ ...l, on: on[i] }));
    const klein = all.filter(l => !l.kugel);
    const kugeln = all.filter(l => l.kugel);
    const pos = (i: number, n: number, rand: number): number => (n > 1 ? rand + (i * (64 - 2 * rand)) / (n - 1) : 32);
    return (
        <svg
            viewBox="0 0 64 42"
            width={64}
            height={42}
            fill="none"
            aria-hidden
        >
            {kugeln.map((l, i) => (
                <Kugel
                    key={l.key}
                    x={pos(i, kugeln.length, 16)}
                    y={12}
                    r={9}
                    on={l.on}
                />
            ))}
            {klein.map((l, i) => {
                const x = pos(i, klein.length, 6);
                return (
                    <Laterne
                        key={l.key}
                        x={x}
                        y={29 - 3 * ((x - 32) / 26) ** 2}
                        s={0.85}
                        on={l.on}
                    />
                );
            })}
        </svg>
    );
}
