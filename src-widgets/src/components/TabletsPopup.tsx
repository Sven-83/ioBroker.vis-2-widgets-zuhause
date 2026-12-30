/*
 * Popup of the tablets tile: per tablet the ring, what happens right now and the details of the plug
 * (switch, power, reception with signal strength) and of the battery. It only shows, the script switches.
 */
import React from 'react';

import { signal, type TabletView } from '../lib/tablets';
import { fonts, v } from '../lib/theme';
import { Frame, useAutoClose } from './ControlPopups';
import { Empfang, LadeRing, ZAHL } from './LadeRing';
import { useSchmal } from './Schmal';

const IDLE_MS = 60_000;
const RING = 124;
/** ring in the narrow mode of the iPhone app (one tablet per row, ring left) */
const RING_S = 104;
const DICKE = 11;
const GOLD = '#f2c14e';

function Zeile({ name, children }: { name: string; children: React.ReactNode }): React.JSX.Element {
    return (
        <div
            style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                minHeight: 31,
                borderTop: `1px solid ${v('border')}`,
                fontSize: 13,
                whiteSpace: 'nowrap',
            }}
        >
            <span style={{ color: v('text-2') }}>{name}</span>
            <b style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 7 }}>{children}</b>
        </div>
    );
}

function Balken({ n }: { n: number }): React.JSX.Element {
    return (
        <span
            aria-hidden
            style={{ display: 'inline-flex', gap: 2, alignItems: 'flex-end', height: 13 }}
        >
            {[1, 2, 3, 4].map(i => (
                <i
                    key={i}
                    style={{
                        width: 4,
                        height: 1 + i * 3,
                        borderRadius: 1,
                        background: i > n ? '#4a4a50' : n <= 2 ? GOLD : v('st-led'),
                    }}
                />
            ))}
        </span>
    );
}

function leistung(t: TabletView): React.ReactNode {
    if (!t.messung) {
        return <span style={{ color: v('text-2') }}>nicht messbar</span>;
    }
    if (t.watt === null || t.empfang === false) {
        return '–';
    }
    return `${t.watt.toLocaleString('de-DE', { maximumFractionDigits: 1 })} W`;
}

function Karte({ t, i, schmal }: { t: TabletView; i: number; schmal: boolean }): React.JSX.Element {
    const s = signal(t.rssi);
    const rot = t.art === 'problem';
    const ring = schmal ? RING_S : RING;
    return (
        <div
            style={{
                background: v('bg'),
                border: `1px solid ${rot ? v('warn-bd') : v('border')}`,
                borderRadius: 14,
                padding: '12px 14px 8px',
                minWidth: 0,
            }}
        >
            <div
                style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    fontSize: 15,
                    fontWeight: 600,
                }}
            >
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.name}</span>
                <Empfang
                    da={t.empfang}
                    size={19}
                />
            </div>
            <div
                style={
                    schmal
                        ? {
                              display: 'grid',
                              gridTemplateColumns: `${RING_S + 8}px minmax(0, 1fr)`,
                              gap: 12,
                              marginTop: 6,
                          }
                        : undefined
                }
            >
                <div>
                    <div
                        style={{
                            position: 'relative',
                            width: ring,
                            height: ring,
                            margin: schmal ? '4px auto 6px' : '12px auto 10px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                    >
                        <LadeRing
                            art={t.art}
                            akku={t.akku}
                            r={(ring - DICKE) / 2}
                            dicke={DICKE}
                            versatz={i / 3}
                        />
                        <span
                            style={{
                                fontFamily: fonts.numbers,
                                fontWeight: 600,
                                fontSize: schmal ? 36 : 44,
                                lineHeight: 1,
                                // above the dark middle of the ring
                                position: 'relative',
                                color: ZAHL[t.art],
                            }}
                        >
                            {t.akku ?? '–'}
                            <small style={{ fontSize: 20, marginLeft: 2 }}>%</small>
                        </span>
                    </div>
                    <div
                        style={{
                            minHeight: 36,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            textAlign: 'center',
                            fontSize: schmal ? 13 : 14,
                            lineHeight: 1.25,
                            fontWeight: 600,
                            color: rot ? v('warn-fg') : t.art === 'laedt' ? GOLD : v('text'),
                            marginBottom: 6,
                        }}
                    >
                        {t.text}
                    </div>
                </div>
                <div>
                    <Zeile name="Steckdose">{t.dose === null ? '–' : t.dose ? 'an' : 'aus'}</Zeile>
                    <Zeile name="Leistung">{leistung(t)}</Zeile>
                    <Zeile name="Empfang">
                        {t.empfang === false ? (
                            <span style={{ color: v('warn-fg') }}>keiner</span>
                        ) : (
                            <>
                                <Balken n={s.balken} />
                                {s.text}
                                {s.balken ? (
                                    <small style={{ color: v('text-2'), fontWeight: 500 }}>{t.rssi} dBm</small>
                                ) : null}
                            </>
                        )}
                    </Zeile>
                    <Zeile name="Akku-Temperatur">{t.grad === null ? '–' : `${Math.round(t.grad)} °C`}</Zeile>
                    <Zeile name="Lädt bis">{t.ziel} %</Zeile>
                </div>
            </div>
        </div>
    );
}

export function TabletsPopup(p: {
    liste: TabletView[];
    title: string;
    levelClass: string;
    onClose: () => void;
}): React.JSX.Element {
    const restart = useAutoClose(p.onClose, 'tablets');
    // iPhone app, folded (lib/schmal.ts): one tablet per row (Sven 17.12.2026)
    const schmal = !!useSchmal();
    React.useEffect(() => restart(IDLE_MS), [restart]);
    return (
        <Frame
            kind="AKKU UND LADEN"
            title={p.title}
            label="Tablets"
            width={Math.max(360, 260 * p.liste.length)}
            hint=""
            onClose={p.onClose}
        >
            <div
                className={p.levelClass}
                onPointerDown={() => restart(IDLE_MS)}
                style={{
                    display: 'grid',
                    gridTemplateColumns: schmal ? '1fr' : `repeat(${p.liste.length}, minmax(0, 1fr))`,
                    gap: schmal ? 10 : 12,
                }}
            >
                {p.liste.map((t, i) => (
                    <Karte
                        key={`${i}-${t.name}`}
                        t={t}
                        i={i}
                        schmal={schmal}
                    />
                ))}
            </div>
        </Frame>
    );
}
