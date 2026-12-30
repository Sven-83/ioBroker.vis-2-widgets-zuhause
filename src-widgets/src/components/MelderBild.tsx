/*
 * Vibration detector for the pins: the closed window picture with the detector on its glass,
 * a crack while it is triggered. The pane shivers shortly every 5 s (transform only).
 */
import React from 'react';

import { MELDER_BOX, MELDER_GLAS, MELDER_PUNKT, MELDER_RISS, type ScheibeZustand } from '../lib/melderform';

export interface MelderBildProps {
    zustand: ScheibeZustand;
    size: number;
    animate: boolean;
    /** does not report: grey glass */
    stumm?: boolean;
    /** detector in the right corner while the battery sign covers the left one (only while quiet) */
    rechts?: boolean;
}

export function MelderBild(p: MelderBildProps): React.JSX.Element {
    const id = React.useId();
    const riss = p.zustand === 'riss';
    const { y, r } = MELDER_PUNKT;
    const x = p.rechts && !riss ? MELDER_BOX.w - MELDER_PUNKT.x : MELDER_PUNKT.x;
    return (
        <span
            className={`zh-f3 zh-m3 zh-m3-${p.zustand}${p.stumm ? ' zh-sym-stumm' : ''}${riss && p.animate ? ' zh-a-m3' : ''}`}
            style={{ fontSize: p.size }}
            aria-hidden
        >
            <span className="zh-f3-raum">
                <span className="zh-f3-rahmen" />
                <span className="zh-f3-fluegel" />
                <svg
                    viewBox={`0 0 ${MELDER_BOX.w} ${MELDER_BOX.h}`}
                    className="zh-m3-glas"
                >
                    {riss ? (
                        <>
                            <clipPath id={id}>
                                <path d={MELDER_GLAS} />
                            </clipPath>
                            <g clipPath={`url(#${id})`}>
                                <path
                                    d={MELDER_RISS}
                                    stroke="rgba(26,3,5,.55)"
                                    strokeWidth={9}
                                />
                                <path
                                    d={MELDER_RISS}
                                    stroke="#fff"
                                    strokeWidth={5}
                                />
                            </g>
                        </>
                    ) : null}
                    <circle
                        cx={x}
                        cy={y}
                        r={r}
                        fill="#f4f6f5"
                        stroke="rgba(16,26,38,.6)"
                        strokeWidth={2}
                    />
                    <circle
                        cx={x}
                        cy={y}
                        r={4}
                        fill={riss ? '#e5484d' : '#77777c'}
                    />
                </svg>
            </span>
        </span>
    );
}
