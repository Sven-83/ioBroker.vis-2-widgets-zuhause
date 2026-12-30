/*
 * Popup of the camper tile (sketch of 27.12.2026): battery with ring, power, temperatures, tanks and gas.
 * Switching the MultiPlus only appears when the adapter allows it. The cell voltages have their place already, the values come with the battery driver later.
 */
import React from 'react';

import { fonts, v } from '../lib/theme';
import { STAGE_COLOR, type CamperMode, type CamperTank, type CamperView } from '../lib/wohnmobil';
import { Frame, useAutoClose } from './ControlPopups';
import { MultiplusKnoepfe } from './MultiplusKnoepfe';
import { useSchmal } from './Schmal';

const IDLE_MS = 60_000;
/** the adapter reads live for 3 minutes after each request */
const LIVE_MS = 60_000;
const RING = 146;
const R = 62;
const UMFANG = 2 * Math.PI * R;
const EASE = 'cubic-bezier(.2,.8,.2,1)';
const KARTE: React.CSSProperties = {
    background: '#2f2f34',
    border: `1px solid ${v('border')}`,
    borderRadius: 14,
    padding: '12px 14px',
    minWidth: 0,
};

function Karte({
    titel,
    style,
    children,
}: {
    titel: string;
    style?: React.CSSProperties;
    children: React.ReactNode;
}): React.JSX.Element {
    return (
        <div style={{ ...KARTE, ...style }}>
            <div style={{ fontSize: 11, letterSpacing: '.09em', fontWeight: 600, color: v('text-2'), marginBottom: 6 }}>
                {titel}
            </div>
            {children}
        </div>
    );
}

function Zeilen({ list, hoehe = 29 }: { list: [string, string][]; hoehe?: number }): React.JSX.Element {
    return (
        <>
            {list.map(([name, wert], i) => (
                <div
                    key={`${i}-${name}`}
                    style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 10,
                        height: hoehe,
                        fontSize: 14,
                        whiteSpace: 'nowrap',
                        borderTop: i ? '1px solid #38383d' : undefined,
                    }}
                >
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</span>
                    <b style={{ fontFamily: fonts.numbers, fontWeight: 600, fontSize: 17 }}>{wert}</b>
                </div>
            ))}
        </>
    );
}

function Tank({
    t,
    gross,
    bewegt,
    flach,
}: {
    t: CamperTank;
    gross: boolean;
    bewegt: boolean;
    /** low tubes, so the popup with the switch still fits on the tablet (575 px) */
    flach: boolean;
}): React.JSX.Element {
    return (
        <div style={{ textAlign: 'center', fontSize: 12, color: v('text-2'), minWidth: 0 }}>
            <div
                style={{
                    position: 'relative',
                    width: 46,
                    height: flach ? 56 : 104,
                    margin: flach ? '0 auto 3px' : '0 auto 6px',
                    borderRadius: 10,
                    border: '1px solid #4a4a51',
                    background: '#26262a',
                    overflow: 'hidden',
                }}
            >
                <i
                    style={{
                        position: 'absolute',
                        inset: 0,
                        background: t.color,
                        // an empty tank keeps a thin line, so it does not look like a missing value
                        transform: `scaleY(${gross ? Math.max(0.02, t.level / 100) : 0})`,
                        transformOrigin: '50% 100%',
                        transition: bewegt ? `transform 1.4s ${EASE}` : undefined,
                    }}
                />
            </div>
            <b
                style={{
                    display: 'block',
                    fontFamily: fonts.numbers,
                    fontWeight: 600,
                    fontSize: 17,
                    color: v('text'),
                }}
            >
                {Math.round(t.level)} %{flach && t.liter !== null ? ` · ${Math.round(t.liter)} l` : ''}
            </b>
            <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.name}</div>
            {flach || t.liter === null ? null : <div>{Math.round(t.liter)} l</div>}
        </div>
    );
}

function Zellen(): React.JSX.Element {
    return (
        <div style={{ fontSize: 11, color: v('text-2'), marginTop: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ letterSpacing: '.09em', fontWeight: 600 }}>ZELLEN</span>
                <span>kommt später</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6, marginTop: 6 }}>
                {[1, 2, 3, 4].map(i => (
                    <div
                        key={i}
                        style={{
                            border: '1px dashed #55555c',
                            borderRadius: 8,
                            textAlign: 'center',
                            fontSize: 10,
                            padding: '3px 0 4px',
                        }}
                    >
                        {i}
                        <b style={{ display: 'block', fontFamily: fonts.numbers, fontWeight: 600, fontSize: 15 }}>
                            – V
                        </b>
                    </div>
                ))}
            </div>
        </div>
    );
}

export function WohnmobilPopup(p: {
    view: CamperView;
    motion: boolean;
    pending: boolean;
    error: string;
    onMode: (mode: CamperMode) => void;
    /** asks the adapter for live values, repeated while the popup is open */
    onLive: () => void;
    onClose: () => void;
}): React.JSX.Element {
    const { view } = p;
    const restart = useAutoClose(p.onClose, 'wohnmobil');
    // iPhone app, folded (lib/schmal.ts): one card below the other
    const schmal = !!useSchmal();
    const flach = view.control && !schmal;
    const [gross, setGross] = React.useState(!p.motion);
    React.useEffect(() => restart(IDLE_MS), [restart]);
    const { onLive } = p;
    React.useEffect(() => {
        onLive();
        const id = setInterval(onLive, LIVE_MS);
        return () => clearInterval(id);
    }, [onLive]);
    React.useEffect(() => {
        const id = requestAnimationFrame(() => setGross(true));
        return () => cancelAnimationFrame(id);
    }, []);
    return (
        <Frame
            kind={
                view.live
                    ? `LIVE · ${view.stand}`
                    : view.online
                      ? `STAND ${view.stand}`
                      : `OFFLINE · STAND ${view.stand}`
            }
            title="Wohnmobil"
            label="Wohnmobil"
            width={960}
            hint=""
            onClose={p.onClose}
        >
            <div
                onPointerDown={() => restart(IDLE_MS)}
                style={{
                    display: 'grid',
                    gridTemplateColumns: schmal ? 'minmax(0, 1fr)' : '300px minmax(0, 1fr) minmax(0, 1fr)',
                    gap: schmal ? 10 : 12,
                    // old values are visibly old
                    opacity: view.online ? 1 : 0.55,
                    filter: view.online ? undefined : 'grayscale(1)',
                }}
            >
                <Karte
                    titel="AUFBAUBATTERIE"
                    style={schmal ? undefined : { gridRow: view.control ? '1 / 4' : '1 / 3' }}
                >
                    <div style={schmal ? { display: 'flex', alignItems: 'center', gap: 16 } : { display: 'contents' }}>
                        <div
                            style={{
                                position: 'relative',
                                flex: 'none',
                                width: RING,
                                height: RING,
                                margin: schmal ? 0 : '0 auto 6px',
                                zoom: schmal ? 0.75 : undefined,
                            }}
                        >
                            <svg
                                viewBox={`0 0 ${RING} ${RING}`}
                                width={RING}
                                height={RING}
                                fill="none"
                                strokeWidth={12}
                                aria-hidden
                            >
                                <circle
                                    cx={RING / 2}
                                    cy={RING / 2}
                                    r={R}
                                    stroke="#3a3a40"
                                />
                                {view.soc > 0 ? (
                                    <circle
                                        cx={RING / 2}
                                        cy={RING / 2}
                                        r={R}
                                        stroke={STAGE_COLOR[view.stage]}
                                        strokeLinecap="round"
                                        strokeDasharray={UMFANG}
                                        strokeDashoffset={UMFANG * (gross ? 1 - Math.min(100, view.soc) / 100 : 1)}
                                        transform={`rotate(-90 ${RING / 2} ${RING / 2})`}
                                        style={{ transition: p.motion ? `stroke-dashoffset 1.4s ${EASE}` : undefined }}
                                    />
                                ) : null}
                            </svg>
                            <span
                                style={{
                                    position: 'absolute',
                                    inset: 0,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    fontFamily: fonts.numbers,
                                    fontWeight: 600,
                                    fontSize: 32,
                                }}
                            >
                                {Math.round(view.soc)} %
                            </span>
                        </div>
                        <div style={schmal ? { flex: 1, minWidth: 0 } : { display: 'contents' }}>
                            <Zeilen list={view.battery} />
                        </div>
                    </div>
                    {/* no values yet: on the phone the place is worth more */}
                    {schmal ? null : <Zellen />}
                </Karte>
                <Karte titel="STROM">
                    <Zeilen
                        list={view.power}
                        hoehe={flach ? 27 : 29}
                    />
                </Karte>
                <Karte titel="TEMPERATUREN">
                    {view.temperatures.length ? (
                        <Zeilen
                            list={view.temperatures.map(t => [t.name, t.text])}
                            hoehe={flach ? 27 : 29}
                        />
                    ) : (
                        <span style={{ fontSize: 14, color: v('text-2') }}>keine Werte</span>
                    )}
                </Karte>
                {view.control ? (
                    <div style={{ ...KARTE, ...(schmal ? {} : { gridColumn: '2 / 4' }) }}>
                        <MultiplusKnoepfe
                            view={view}
                            schmal={schmal}
                            pending={p.pending}
                            error={p.error}
                            onMode={p.onMode}
                        />
                    </div>
                ) : null}
                <Karte
                    titel="TANKS UND GAS"
                    style={schmal ? undefined : { gridColumn: '2 / 4' }}
                >
                    {view.tanks.length ? (
                        <div
                            style={{
                                display: 'grid',
                                gridTemplateColumns: `repeat(${Math.max(4, view.tanks.length)}, minmax(0, 1fr))`,
                                gap: schmal ? 6 : 12,
                            }}
                        >
                            {view.tanks.map(t => (
                                <Tank
                                    key={t.id}
                                    t={t}
                                    gross={gross}
                                    bewegt={p.motion}
                                    flach={flach}
                                />
                            ))}
                        </div>
                    ) : (
                        <span style={{ fontSize: 14, color: v('text-2') }}>keine Werte</span>
                    )}
                </Karte>
            </div>
        </Frame>
    );
}
