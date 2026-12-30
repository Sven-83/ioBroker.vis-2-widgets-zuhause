/*
 * Tile 88 x 88 (hand-over sections 2 and 4), drawn at the base size and scaled to the widget box.
 * Pure presentation: the widget decides the look, the badges and what a tap does.
 */
import React from 'react';

import type { TileLook } from '../lib/model';
import { fonts, v } from '../lib/theme';

export const TILE_BASE = 88;

/* Fixed places, so pictures and names of a row stand on one line, no matter how much text a tile has. */
export const BILD_TOP = 7;
export const BILD_HOEHE = 44;
export const NAME_TOP = 53;

const LOOK_STYLE: Record<TileLook, React.CSSProperties> = {
    'switch-off': { background: v('sw-off-bg'), border: `1px solid ${v('sw-off-bd')}`, color: v('sw-off-fg') },
    'switch-on': { background: v('sw-on'), border: `1px solid ${v('sw-on')}`, color: v('sw-on-fg') },
    'status-on': { background: v('st-on-bg'), border: `1.5px solid ${v('st-on-bd')}`, color: v('st-on-fg') },
    'status-off': { background: 'transparent', border: `1.5px dashed ${v('st-off-bd')}`, color: v('text-2') },
    'offable-on': { background: v('st-on-bg'), border: `1.5px solid ${v('st-on-bd')}`, color: v('st-on-fg') },
    warn: { background: v('warn-bg'), border: `1.5px solid ${v('warn-bd')}`, color: v('warn-fg') },
};

export interface TileProps {
    look: TileLook;
    label: string;
    /** font size of the label, default 13 */
    labelSize?: number;
    icon: React.ReactNode;
    /** the tile reacts to taps (cursor, role button) */
    clickable: boolean;
    /** LED dot top right (status types) */
    led?: boolean;
    /** toggle top right (switch types) */
    toggle?: boolean;
    /** power symbol top right (status-aus while on) */
    power?: boolean;
    /** "PIN" top left */
    pin?: boolean;
    /** lock badge top left: true = locked (green), false = open (red) */
    lock?: boolean;
    /** coloured dots top left (aquarium: CO2 blue, light yellow) */
    dots?: string[];
    /** diagnosis badges bottom right */
    noReception?: boolean;
    lowBattery?: boolean;
    /** short notice on red instead of the label, e.g. a camera that is off; empty = none */
    notice?: string;
    /** a command waits for ack */
    pending?: boolean;
    /** no ack within the timeout: red frame */
    unconfirmed?: boolean;
    /** value too old: dimmed + "?" */
    stale?: boolean;
    /** alarm state (e.g. burglary): red flashing layer, text instead of the label */
    alarm?: boolean;
    /** pulsing frame for warnings */
    warnPulse?: boolean;
    /** pulse of the open lock badge */
    lockPulse?: boolean;
    /** class for the animation level (zh-dezent / zh-still) */
    levelClass?: string;
    /** name for screen readers, when it differs from the visible label */
    ariaLabel?: string;
    /** small line at the bottom edge (e.g. humidity); icon and label keep their place */
    sub?: string;
    /** the icon brings its own layout (Stapel, camera rings) and is only centred */
    frei?: boolean;
    /** leaves out an empty label, so the icon sits in the middle */
    hideEmptyLabel?: boolean;
    /** drawn on top of the tile, e.g. a timer ring */
    overlay?: React.ReactNode;
    /** own surface instead of the look (background, border, colour), e.g. the star tile */
    surface?: React.CSSProperties;
    scale: number;
    title?: string;
    onPointerDown?: (e: React.PointerEvent) => void;
    onPointerUp?: (e: React.PointerEvent) => void;
    onPointerLeave?: (e: React.PointerEvent) => void;
    onPointerCancel?: (e: React.PointerEvent) => void;
    onKeyDown?: (e: React.KeyboardEvent) => void;
}

export const WLAN_OFF = 'M2 8.5a15 15 0 0 1 20 0 M5 12a10 10 0 0 1 14 0 M8.5 15.5a5 5 0 0 1 7 0 M12 19h.01 M3 3l18 18';
const BATTERY_LOW = 'M3 7h15v10H3z M18 10h2.5v4H18 M6 10v4';
const POWER = 'M12 3v8 M6.5 6.5a8 8 0 1 0 11 0';
const LOCK = 'M5 11h14v11H5z M8 11V8a4 4 0 0 1 8 0v3h-2V8a2 2 0 0 0-4 0v3z';

export function DiagBadge({ d, right, title }: { d: string; right: number; title: string }): React.JSX.Element {
    return (
        <span
            title={title}
            style={{
                position: 'absolute',
                right,
                bottom: 4,
                width: 17,
                height: 17,
                borderRadius: '50%',
                background: v('warn-bd'),
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
            }}
        >
            <svg
                viewBox="0 0 24 24"
                width={11}
                height={11}
                fill="none"
                stroke="#fff"
                strokeWidth={2.6}
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
            >
                <path d={d} />
            </svg>
        </span>
    );
}

const NAME_PLATZ: React.CSSProperties = {
    position: 'absolute',
    top: NAME_TOP,
    left: '50%',
    transform: 'translateX(-50%)',
    width: 'max-content',
};

/** Picture with its own text lines below (appliances): same places as in the other tiles */
export function Stapel({
    children,
    blass,
}: {
    children: [React.ReactNode, ...React.ReactNode[]];
    blass?: boolean;
}): React.JSX.Element {
    const [bild, ...text] = children;
    return (
        <span
            style={{
                position: 'relative',
                width: TILE_BASE - 3,
                height: TILE_BASE - 3,
                fontFamily: fonts.text,
                opacity: blass ? 0.5 : 1,
            }}
        >
            <span
                style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    top: BILD_TOP,
                    height: BILD_HOEHE,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                }}
            >
                {bild}
            </span>
            <span
                style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    top: NAME_TOP,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 2,
                    lineHeight: 1.1,
                    whiteSpace: 'nowrap',
                }}
            >
                {React.Children.toArray(text)}
            </span>
        </span>
    );
}

export function Tile(p: TileProps): React.JSX.Element {
    const look = LOOK_STYLE[p.look];
    const onLook = p.look === 'switch-on';
    const diag: React.JSX.Element[] = [];
    if (p.noReception) {
        diag.push(
            <DiagBadge
                key="wlan"
                d={WLAN_OFF}
                right={4}
                title="kein Empfang"
            />,
        );
    }
    if (p.lowBattery) {
        diag.push(
            <DiagBadge
                key="bat"
                d={BATTERY_LOW}
                right={p.noReception ? 24 : 4}
                title="Batterie schwach"
            />,
        );
    }
    // the warning signs need the bottom right corner: picture and name move up a little
    const hoch = diag.length ? 6 : 0;
    return (
        <div
            role={p.clickable ? 'button' : undefined}
            tabIndex={p.clickable ? 0 : undefined}
            aria-label={(p.ariaLabel || p.label) + (p.notice ? `, ${p.notice}` : '')}
            title={p.title}
            className={['zh-tile', p.warnPulse ? 'zh-a-warn' : '', p.levelClass || ''].join(' ')}
            onPointerDown={p.onPointerDown}
            onPointerUp={p.onPointerUp}
            onPointerLeave={p.onPointerLeave}
            onPointerCancel={p.onPointerCancel}
            onKeyDown={p.onKeyDown}
            onContextMenu={e => e.preventDefault()}
            style={{
                width: TILE_BASE,
                height: TILE_BASE,
                boxSizing: 'border-box',
                borderRadius: v('radius-tile'),
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 5,
                paddingBottom: diag.length ? 12 : 0,
                fontFamily: fonts.text,
                fontSize: 13,
                fontWeight: 600,
                position: 'relative',
                overflow: 'hidden',
                cursor: p.clickable ? 'pointer' : 'default',
                userSelect: 'none',
                WebkitUserSelect: 'none',
                touchAction: 'manipulation',
                transform: p.scale !== 1 ? `scale(${p.scale})` : undefined,
                transformOrigin: 'top left',
                opacity: p.stale ? 0.45 : 1,
                ...look,
                ...p.surface,
                ...(p.unconfirmed ? { border: `2px solid ${v('warn-bd')}` } : null),
                ...(p.alarm ? { background: '#5a1316', border: `1.5px solid ${v('warn-bd')}`, color: '#fff' } : null),
            }}
        >
            {p.alarm ? (
                <span
                    className="zh-alarm-layer"
                    style={{ position: 'absolute', inset: 0, background: '#a3161d', pointerEvents: 'none' }}
                />
            ) : null}
            {p.overlay}
            <span
                style={
                    p.frei
                        ? { position: 'relative', display: 'flex' }
                        : {
                              position: 'absolute',
                              left: 0,
                              right: 0,
                              top: BILD_TOP - hoch,
                              height: BILD_HOEHE,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                          }
                }
            >
                {p.icon}
            </span>
            {p.notice && !p.alarm ? (
                <span
                    style={{
                        ...(p.frei ? { position: 'relative' } : { ...NAME_PLATZ, top: NAME_TOP - hoch }),
                        maxWidth: TILE_BASE - 6,
                        boxSizing: 'border-box',
                        padding: '1px 4px',
                        borderRadius: 6,
                        background: '#b3262b',
                        color: '#fff',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        fontSize: p.notice.length > 11 ? 10.5 : 12,
                        lineHeight: 1.1,
                    }}
                >
                    {p.notice}
                </span>
            ) : p.label || !p.hideEmptyLabel ? (
                <span
                    style={{
                        ...(p.frei ? { position: 'relative' } : { ...NAME_PLATZ, top: NAME_TOP - hoch }),
                        maxWidth: TILE_BASE - 8,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        lineHeight: 1.1,
                        fontSize: p.labelSize,
                        letterSpacing: p.alarm ? '0.06em' : undefined,
                    }}
                >
                    {p.label}
                </span>
            ) : null}
            {p.sub ? (
                // pinned to the bottom edge: icon and label stay where they are on the other tiles
                <span
                    style={{
                        position: 'absolute',
                        left: 4,
                        right: diag.length ? 22 : 4,
                        bottom: 6,
                        textAlign: 'center',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        fontSize: 10.5,
                        fontWeight: 500,
                        opacity: 0.8,
                        lineHeight: 1.1,
                    }}
                >
                    {p.sub}
                </span>
            ) : null}

            {p.pending ? (
                <span
                    className="zh-spinner"
                    aria-label="wird geschaltet"
                    style={{
                        position: 'absolute',
                        right: 7,
                        top: 6,
                        width: 12,
                        height: 12,
                        boxSizing: 'border-box',
                        borderRadius: '50%',
                        border: '2px solid currentColor',
                        borderRightColor: 'transparent',
                        opacity: 0.8,
                    }}
                />
            ) : (
                <>
                    {p.toggle ? (
                        <span
                            style={{
                                position: 'absolute',
                                right: 7,
                                top: 7,
                                width: 16,
                                height: 9,
                                borderRadius: 5,
                                background: onLook ? v('sw-on-fg') : '#4a4a50',
                            }}
                        >
                            <span
                                style={{
                                    position: 'absolute',
                                    top: 1,
                                    left: onLook ? undefined : 1,
                                    right: onLook ? 1 : undefined,
                                    width: 7,
                                    height: 7,
                                    borderRadius: '50%',
                                    background: onLook ? v('sw-on') : '#9a978e',
                                }}
                            />
                        </span>
                    ) : null}
                    {p.power ? (
                        <span
                            style={{
                                position: 'absolute',
                                right: 5,
                                top: 5,
                                width: 18,
                                height: 18,
                                borderRadius: '50%',
                                background: '#2a4a34',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                        >
                            <svg
                                viewBox="0 0 24 24"
                                width={11}
                                height={11}
                                fill="none"
                                stroke={v('st-on-fg')}
                                strokeWidth={2.6}
                                strokeLinecap="round"
                                aria-hidden
                            >
                                <path d={POWER} />
                            </svg>
                        </span>
                    ) : null}
                    {p.led !== undefined ? (
                        <span
                            style={
                                p.look === 'warn'
                                    ? {
                                          position: 'absolute',
                                          right: 7,
                                          top: 7,
                                          width: 10,
                                          height: 10,
                                          borderRadius: '50%',
                                          background: v('warn-bd'),
                                          boxShadow: `0 0 6px ${v('warn-bd')}`,
                                      }
                                    : p.led
                                      ? {
                                            position: 'absolute',
                                            right: 8,
                                            top: 8,
                                            width: 8,
                                            height: 8,
                                            borderRadius: '50%',
                                            background: v('st-led'),
                                            boxShadow: `0 0 6px ${v('st-led')}`,
                                        }
                                      : {
                                            position: 'absolute',
                                            right: 8,
                                            top: 8,
                                            width: 8,
                                            height: 8,
                                            boxSizing: 'border-box',
                                            borderRadius: '50%',
                                            border: '1.5px solid #6a6a70',
                                        }
                            }
                        />
                    ) : null}
                </>
            )}

            {p.pin ? (
                <span
                    style={{
                        position: 'absolute',
                        left: 6,
                        top: 5,
                        fontSize: 9,
                        fontWeight: 700,
                        letterSpacing: '0.04em',
                        color: onLook ? undefined : v('text-2'),
                    }}
                >
                    PIN
                </span>
            ) : null}
            {p.lock !== undefined ? (
                <svg
                    viewBox="0 0 24 24"
                    width={13}
                    height={13}
                    fill={p.lock ? v('lock-closed') : v('lock-open')}
                    className={p.lockPulse ? 'zh-a-once' : undefined}
                    style={{ position: 'absolute', left: 7, top: 6 }}
                    aria-label={p.lock ? 'abgeschlossen' : 'offen'}
                >
                    <path d={LOCK} />
                </svg>
            ) : null}
            {p.dots?.length ? (
                <span style={{ position: 'absolute', left: 7, top: 7, display: 'flex', gap: 3 }}>
                    {p.dots.map(color => (
                        <span
                            key={color}
                            style={{ width: 8, height: 8, borderRadius: '50%', background: color }}
                        />
                    ))}
                </span>
            ) : null}
            {p.stale ? (
                <span
                    title="Wert veraltet"
                    style={{ position: 'absolute', left: 7, bottom: 5, fontSize: 12, fontWeight: 700 }}
                >
                    ?
                </span>
            ) : null}
            {diag}
        </div>
    );
}
