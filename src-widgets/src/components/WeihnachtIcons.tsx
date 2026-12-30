/*
 * Icons of the Christmas lights: reindeer, fairy lights (with the star since 28.11.2026), tree (34 x 30, line style of the other tiles).
 * "on" fills them and starts the animations (twinkle, nod, blinking bulbs).
 */
import React from 'react';

import type { KreisKey } from '../lib/weihnacht';

const BULBS: [number, number][] = [
    [5, 9.6],
    [10.5, 11.2],
    [16, 9],
    [21.5, 6.6],
    [27, 7.6],
];
const BULB_FILL = ['#fff4c2', '#ffffff', '#ffe08a', '#fff4c2', '#ffffff'];
const BRAUN = { dunkel: '#8a6140' };

export const WEIHNACHT_CSS = `
@keyframes zh-wn-twinkle{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.2;transform:scale(.55)}}
@keyframes zh-wn-bulb{0%,100%{opacity:1}50%{opacity:.35}}
@keyframes zh-wn-nod{0%,100%{transform:rotate(0)}50%{transform:rotate(-5deg)}}
@keyframes zh-wn-pop{0%{transform:scale(0)}70%{transform:scale(1.25)}100%{transform:scale(1)}}
@keyframes zh-wn-dot{0%,100%{opacity:1}50%{opacity:.25}}
@keyframes zh-wn-in{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
@keyframes zh-wn-grow{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@keyframes zh-wn-press{0%{opacity:0;clip-path:inset(0 100% 0 0)}100%{opacity:1;clip-path:inset(0 0 0 0)}}
.zh-wn-on .zh-wn-tw{transform-box:fill-box;transform-origin:center;animation:zh-wn-twinkle 2.2s ease-in-out infinite}
.zh-wn-on .zh-wn-tw2{animation-delay:.7s}.zh-wn-on .zh-wn-tw3{animation-delay:1.4s}
.zh-wn-on .zh-wn-bulb{animation:zh-wn-bulb 1.8s ease-in-out infinite}
.zh-wn-on .zh-wn-bulb:nth-of-type(2n){animation-delay:.6s}.zh-wn-on .zh-wn-bulb:nth-of-type(3n){animation-delay:1.2s}
.zh-wn-on .zh-wn-head{transform-box:view-box;transform-origin:22px 15px;animation:zh-wn-nod 3.2s ease-in-out infinite}
.zh-wn-on .zh-wn-nose{animation:zh-wn-bulb 1.6s ease-in-out infinite}
.zh-wn-on .zh-wn-ball{animation:zh-wn-bulb 1.5s ease-in-out infinite}.zh-wn-on .zh-wn-ball2{animation-delay:.5s}.zh-wn-on .zh-wn-ball3{animation-delay:1s}
.zh-wn-on .zh-wn-top{transform-box:fill-box;transform-origin:center;animation:zh-wn-twinkle 2.4s ease-in-out infinite}
.zh-wn-layer{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;
 opacity:0;transform:translateY(8px) scale(.94);transition:opacity .55s ease,transform .55s ease;pointer-events:none}
.zh-wn-layer.zh-wn-show{opacity:1;transform:none}
.zh-wn-badge{animation:zh-wn-pop .35s ease}
.zh-wn-pause .zh-wn-dot-a{animation:zh-wn-dot 1s infinite}
.zh-wn-in{animation:zh-wn-in .3s ease}
.zh-wn-grow{transform-origin:left;animation:zh-wn-grow .6s ease}
.zh-wn-still .zh-wn-tw,.zh-wn-still .zh-wn-bulb,.zh-wn-still .zh-wn-head,.zh-wn-still .zh-wn-nose,.zh-wn-still .zh-wn-ball,.zh-wn-still .zh-wn-top{animation:none!important}
.zh-wn-still .zh-wn-layer{transition:none}
@media (prefers-reduced-motion:reduce){.zh-wn-tw,.zh-wn-bulb,.zh-wn-head,.zh-wn-nose,.zh-wn-ball,.zh-wn-top{animation:none!important}.zh-wn-layer{transition:none}}
`;

const STYLE_ID = 'zh-weihnacht-styles';

export function ensureWeihnachtStyles(): void {
    if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) {
        return;
    }
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = WEIHNACHT_CSS;
    document.head.appendChild(style);
}

const svgProps = (size: number): React.SVGProps<SVGSVGElement> => ({
    viewBox: '0 0 34 30',
    width: size,
    height: (size * 30) / 34,
    fill: 'none',
    stroke: 'currentColor',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
    style: { overflow: 'visible' },
});

export function KreisIcon({
    kreis,
    on,
    size = 44,
}: {
    kreis: KreisKey;
    on: boolean;
    size?: number;
}): React.JSX.Element {
    if (kreis === 'rentier') {
        return (
            <svg
                {...svgProps(size)}
                strokeWidth={1.8}
                // looks to the left: the small symbols top right stay free
                style={{ overflow: 'visible', transform: 'scaleX(-1)' }}
            >
                <path
                    d="M9 20v7M12.5 20v7M17.5 20v7M21 20v7M6 14l-2.5-1.5"
                    stroke={BRAUN.dunkel}
                    strokeWidth={2.2}
                />
                <path
                    d="M6 15c0-1.6 1.4-2.6 3-2.6h11c1.8 0 3 1.2 3 3v2.4c0 1.4-1 2.4-2.4 2.4H8.4C7 20.2 6 19 6 17.6z"
                    fill={on ? '#d09a63' : '#c0a68c'}
                    stroke={BRAUN.dunkel}
                    strokeWidth={1}
                />
                {on ? (
                    <path
                        d="M8.500 14.600h.1M12 17.200h.1M15.500 14.600h.1M19 17.200h.1"
                        stroke="#fff4c2"
                        strokeWidth={2}
                    />
                ) : null}
                <g className="zh-wn-head">
                    <path
                        d="M21 13l3-5.5"
                        stroke={on ? '#d09a63' : '#c0a68c'}
                        strokeWidth={3.6}
                    />
                    <path
                        d="M23 7.5c0-1.3 1.2-2.2 2.6-2.2 1.2 0 2 .6 2.6 1.4l1.6 1.9c.4.5 0 1.2-.6 1.2h-3.600c-1.5 0-2.6-.9-2.6-2.3z"
                        fill={on ? '#d09a63' : '#c0a68c'}
                        stroke={BRAUN.dunkel}
                        strokeWidth={0.9}
                    />
                    <path
                        d="M24 5.3L22 1.5M23 3.3l-2.6-.4M26.5 5.3L28.5 1.5M27.6 3.2l2.7-.6"
                        stroke={BRAUN.dunkel}
                        strokeWidth={1.5}
                    />
                    <circle
                        className="zh-wn-nose"
                        cx={30.4}
                        cy={8.4}
                        r={1.3}
                        fill={on ? '#e5342a' : '#5b4634'}
                        stroke="none"
                    />
                </g>
            </svg>
        );
    }
    if (kreis === 'baum') {
        const balls: [number, number, string, string][] = [
            [14.6, 14.6, '#d8432f', ''],
            [20.4, 19.8, '#ffe08a', ' zh-wn-ball2'],
            [12.2, 21.6, '#fff4c2', ' zh-wn-ball3'],
        ];
        return (
            <svg
                {...svgProps(size)}
                strokeWidth={1.8}
            >
                <path
                    d="M17 4.5l-6 7h3.2l-5.6 6.5h3.6L6 25h22l-6.2-7h3.6l-5.6-6.5H23z"
                    fill={on ? '#3f9a5c' : '#4b6b56'}
                    stroke="#245c38"
                    strokeWidth={1}
                />
                <path
                    d="M15 25v3.2h4V25"
                    fill="#8a5f3a"
                    stroke="#5d4430"
                    strokeWidth={0.8}
                />
                <path
                    className="zh-wn-top"
                    d="M17 .6l.9 1.9 2 .3-1.5 1.4.4 2L17 5.2l-1.8 1 .4-2-1.5-1.4 2-.3z"
                    fill={on ? '#ffd34d' : '#8d8a78'}
                    stroke={on ? '#b97f12' : '#55534a'}
                    strokeWidth={0.7}
                />
                {balls.map(([cx, cy, color, cls]) => (
                    <circle
                        key={cx}
                        className={`zh-wn-ball${cls}`}
                        cx={cx}
                        cy={cy}
                        r={1.4}
                        fill={on ? color : '#2c4234'}
                        stroke="none"
                    />
                ))}
            </svg>
        );
    }
    return (
        <svg
            {...svgProps(size)}
            strokeWidth={1.6}
        >
            {/* the star hangs on the fairy lights circuit since 28.11.2026 */}
            <path
                className="zh-wn-tw"
                // left of the middle: the small symbols top right stay free
                d="M10.4 1.4l1.5 3 3.3.5-2.4 2.3.6 3.3-3-1.6-3 1.6.6-3.3-2.4-2.3 3.3-.5z"
                fill={on ? '#fffdf0' : '#77818b'}
                stroke={on ? '#a8690c' : '#4b545d'}
                strokeWidth={0.8}
            />
            <g transform="translate(0 8)">
                <path
                    d="M1.5 5c5 7 10 7 15.5 3s10.5-4 15.5 3"
                    stroke="#2f7d4a"
                    strokeWidth={1.8}
                />
                {BULBS.map(([x, y], i) => (
                    <React.Fragment key={x}>
                        <path
                            d={`M${x} ${y}v2.2`}
                            stroke="#2f7d4a"
                            strokeWidth={2.4}
                        />
                        <ellipse
                            className="zh-wn-bulb"
                            cx={x}
                            cy={y + 5.4}
                            rx={2.3}
                            ry={3.2}
                            fill={on ? BULB_FILL[i] : '#77818b'}
                            stroke={on ? '#9a6a10' : '#4b545d'}
                            strokeWidth={0.7}
                        />
                    </React.Fragment>
                ))}
            </g>
        </svg>
    );
}

/** small coloured symbols top right for the other circuits that are on */
export function MiniIcon({ kreis, size = 13 }: { kreis: KreisKey; size?: number }): React.JSX.Element {
    const common = {
        viewBox: '0 0 16 16',
        width: size,
        height: size,
        fill: 'none',
        strokeLinecap: 'round' as const,
        strokeLinejoin: 'round' as const,
        'aria-hidden': true as const,
    };
    if (kreis === 'baum') {
        return (
            <svg {...common}>
                <path
                    d="M8 12.500v2.700"
                    stroke="#8a5f3a"
                    strokeWidth={2.4}
                />
                <path
                    d="M8 .9L3.800 6.200h1.700L2 12.900h12L10.500 6.200h1.700z"
                    fill="#3f9a5c"
                    stroke="#1d4a2d"
                    strokeWidth={0.9}
                />
            </svg>
        );
    }
    if (kreis === 'rentier') {
        return (
            <svg {...common}>
                <path
                    d="M6 6.500L3.600 1.200M4.700 3.700L1.800 3.400M10 6.500L12.400 1.200M11.300 3.700L14.200 3.400"
                    stroke="#6b4527"
                    strokeWidth={1.5}
                />
                <path
                    d="M4.200 7.400C4.200 5.600 6 5.200 8 5.200s3.800.4 3.800 2.200c0 3-1.500 7.400-3.800 7.400S4.200 10.400 4.200 7.400z"
                    fill="#d09a63"
                    stroke="#6b4527"
                    strokeWidth={0.9}
                />
                <circle
                    cx={8}
                    cy={12.6}
                    r={1.7}
                    fill="#e5342a"
                />
            </svg>
        );
    }
    return (
        <svg {...common}>
            <path
                d="M8 1l2.100 4.500 4.900.6-3.600 3.400.9 4.900L8 12l-4.300 2.400.9-4.900L1 6.100l4.900-.6z"
                fill="#fffdf0"
                stroke="#a8690c"
                strokeWidth={1.1}
            />
        </svg>
    );
}

export function SunsetIcon({ size = 18 }: { size?: number }): React.JSX.Element {
    return (
        <svg
            viewBox="0 0 24 18"
            width={size}
            height={(size * 18) / 24}
            fill="none"
            stroke="currentColor"
            strokeWidth={1.7}
            strokeLinecap="round"
            aria-hidden
        >
            <path d="M5 13a7 7 0 0 1 14 0M1.5 13h21M12 2v2.5M4.6 5.6l1.6 1.6M19.4 5.6l-1.6 1.6M9.5 16.5l2.5 1.5 2.5-1.5" />
        </svg>
    );
}
