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
        <g
            transform={`translate(${x} ${y}) scale(${s})`}
            stroke="currentColor"
            strokeWidth={1.6}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={on ? 1 : 0.55}
            style={fade}
        >
            <ellipse
                cy={13}
                rx={8}
                ry={2.6}
                fill="#fff"
                stroke="none"
                opacity={on ? 0.75 : 0}
                style={fade}
            />
            <path d="M0 4v9M-2.5 13h5" />
            <path
                d="M-3.4 4l.8-6h5.2l.8 6z"
                fill={on ? LIT : 'transparent'}
                style={fade}
            />
            <path
                d="M-4.6-2L0-5.4 4.6-2z"
                fill="currentColor"
            />
        </g>
    );
}

function Kugel({ x, y, r, on }: { x: number; y: number; r: number; on: boolean }): React.JSX.Element {
    return (
        <g
            opacity={on ? 1 : 0.55}
            style={fade}
        >
            <circle
                cx={x}
                cy={y}
                r={r * 1.45}
                fill="#fff"
                opacity={on ? 0.55 : 0}
                style={fade}
            />
            <circle
                cx={x}
                cy={y}
                r={r}
                fill={on ? LIT : 'transparent'}
                stroke="currentColor"
                strokeWidth={1.5}
                style={fade}
            />
            <g
                fill="currentColor"
                opacity={0.3}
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
