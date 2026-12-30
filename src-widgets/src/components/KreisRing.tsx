/*
 * Ring around the camera of a tile: one segment per circle, its letter on a disc in the middle of the segment.
 * Not selected = faint, selected = light, armed = red disc and calm red segment, waiting = running dashes.
 */
import React from 'react';

import { type Kreis, type KreisLook, kreisGeometrie, kreisLook } from '../lib/kreise';

const SIZE = 52;
const RADIUS = 19;
const DISC = 6.4;
const ARMED = '#c42b31';

/** Colours of segment, disc and letter on a dark (off) and on a yellow (on) tile */
const COLOURS: Record<'dark' | 'light', Record<KreisLook, [string, string, string]>> = {
    dark: {
        aus: ['#4a4a50', '#3b3b41', '#7d7d84'],
        gewaehlt: ['#8f8d87', '#5a5a61', '#f1eee6'],
        scharf: [ARMED, ARMED, '#ffffff'],
        wartet: ['#cfccc3', '#5a5a61', '#f1eee6'],
    },
    light: {
        aus: ['rgba(42,33,8,.22)', '#dcb24a', 'rgba(42,33,8,.5)'],
        gewaehlt: ['rgba(42,33,8,.5)', '#fff3cf', '#2a2108'],
        scharf: [ARMED, ARMED, '#ffffff'],
        wartet: ['#2a2108', '#fff3cf', '#2a2108'],
    },
};

export interface KreisRingProps {
    kreise: Kreis[];
    /** the tile is on (yellow) */
    on: boolean;
    /** the tile waits for its command */
    pending: boolean;
    /** animations allowed */
    animate: boolean;
}

export function KreisRing(p: KreisRingProps): React.JSX.Element {
    const ring = kreisGeometrie(p.kreise.length, SIZE, RADIUS, 0);
    const palette = COLOURS[p.on ? 'light' : 'dark'];
    const anyArmed = p.kreise.some(k => k.scharf === true);
    return (
        <svg
            width={SIZE}
            height={SIZE}
            viewBox={`0 0 ${SIZE} ${SIZE}`}
            aria-hidden
            style={{ flexShrink: 0, overflow: 'visible' }}
        >
            {p.kreise.map((kreis, i) => {
                const look = kreisLook(kreis, p.pending);
                const [segment, disc, letter] = palette[look];
                const cls =
                    p.animate && look === 'scharf' ? 'zh-a-ring' : p.animate && look === 'wartet' ? 'zh-a-dash' : '';
                return (
                    <g key={i}>
                        <path
                            d={ring[i].d}
                            fill="none"
                            stroke={segment}
                            strokeWidth={2.8}
                            strokeLinecap="round"
                            strokeDasharray={look === 'wartet' ? '3 4' : undefined}
                            className={cls || undefined}
                        />
                        <circle
                            cx={ring[i].letter[0].toFixed(1)}
                            cy={ring[i].letter[1].toFixed(1)}
                            r={DISC}
                            fill={disc}
                        />
                        <text
                            x={ring[i].letter[0].toFixed(1)}
                            y={ring[i].letter[1].toFixed(1)}
                            fill={letter}
                            fontSize={9}
                            fontWeight={700}
                            textAnchor="middle"
                            dominantBaseline="central"
                        >
                            {kreis.buchstabe}
                        </text>
                    </g>
                );
            })}
            {/* camcorder like the old line icon, filled; the small light is red while a circle is armed */}
            {/* centred by eye: the housing weighs more than the lens, and the lower discs need some air */}
            <g transform={`translate(${SIZE / 2 + 1},${SIZE / 2 - 0.6}) scale(0.9)`}>
                <path
                    d="M4.600-1.700L9.400-4.700Q10.400-5.200 10.400-4V4Q10.400 5.200 9.400 4.700L4.600 1.700z"
                    fill={anyArmed ? '#2f7fd6' : '#6b7680'}
                    stroke="#2b333b"
                    strokeWidth={0.8}
                    strokeLinejoin="round"
                />
                <rect
                    x={-10.4}
                    y={-6.2}
                    width={15.6}
                    height={12.4}
                    rx={3.2}
                    fill={anyArmed ? '#ffffff' : '#c9ced3'}
                    stroke="#2b333b"
                    strokeWidth={0.8}
                />
                <circle
                    cx={-6.6}
                    cy={-2.4}
                    r={1.7}
                    className={anyArmed && p.animate ? 'zh-a-rec' : undefined}
                    fill={anyArmed ? '#e5242b' : '#7b858e'}
                />
            </g>
        </svg>
    );
}
