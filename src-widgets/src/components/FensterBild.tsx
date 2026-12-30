/*
 * Window picture for the start-page tile and the pins: a glass sash in its frame.
 * closed = seen from the front, tilted = seen at an angle (the gap is visible), open = sash turned to the side.
 * The moving parts only use transform/opacity; the classes come from theme.ts.
 */
import React from 'react';

import type { FensterZustand } from '../lib/plan';

/** air lines at the opening (only on the large tile): paths in a 24 x 24 box and the way they drift */
const LUFT: Partial<Record<FensterZustand, { d: string[]; x: string; y: string }>> = {
    gekippt: {
        d: [
            'M12 1.5c-1.8 1.8-3.6-1.4-5.4.4s-2.4 1.2-3.4.2',
            'M11 4.5c-1.8 1.8-3.6-1.4-5.4.4s-2.4 1.2-3.4.2',
            'M12.5-1.2c-1.8 1.8-3.6-1.4-5.4.4s-2.4 1.2-3.4.2',
        ],
        x: '-3px',
        y: '1.5px',
    },
    offen: {
        d: [
            'M14 7.5c2-2 4 2 6 0s2.5-1.4 3.5 0',
            'M14 12c2-2 4 2 6 0s2.5-1.4 3.5 0',
            'M14 16.5c2-2 4 2 6 0s2.5-1.4 3.5 0',
        ],
        x: '4px',
        y: '0px',
    },
};

export interface FensterBildProps {
    zustand: FensterZustand;
    size: number;
    animate: boolean;
    /** air lines, for the large picture */
    luft?: boolean;
    /** a little smaller when tilted, so the sash stays inside a pin */
    klein?: boolean;
    /** wooden door instead of glass */
    holz?: boolean;
    /** does not report: grey */
    stumm?: boolean;
}

export function FensterBild(p: FensterBildProps): React.JSX.Element {
    const luft = p.luft ? LUFT[p.zustand] : undefined;
    return (
        <span
            className={`zh-f3 zh-f3-${p.zustand}${p.klein ? ' zh-f3-klein' : ''}${p.holz ? ' zh-f3-holz' : ''}${p.stumm ? ' zh-sym-stumm' : ''}`}
            style={{ fontSize: p.size }}
            aria-hidden
        >
            <span className="zh-f3-raum">
                <span className="zh-f3-dreh">
                    <span className="zh-f3-rahmen" />
                    <span className={`zh-f3-fluegel${p.animate ? ` zh-a-f3-${p.zustand}` : ''}`} />
                </span>
            </span>
            {luft ? (
                <svg
                    viewBox="0 0 24 24"
                    className="zh-f3-luft"
                >
                    {luft.d.map((d, i) => (
                        <path
                            key={d}
                            d={d}
                            className={p.animate ? 'zh-a-f3-luft' : undefined}
                            style={
                                {
                                    '--zh-x': luft.x,
                                    '--zh-y': luft.y,
                                    animationDelay: `${-1.3 * i}s`,
                                } as React.CSSProperties
                            }
                        />
                    ))}
                </svg>
            ) : null}
        </span>
    );
}
