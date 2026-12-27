/*
 * Switch position of the MultiPlus in the camper popup: four buttons, every change is confirmed once more.
 * "Aus" goes through the PIN dialog (in the phone app: Face ID or code). The position only changes on screen
 * when the device has reported it.
 */
import React from 'react';

import { v } from '../lib/theme';
import { ohnePin } from '../lib/vis';
import { MODE_NAME, modeFrage, type CamperMode, type CamperView } from '../lib/wohnmobil';

const REIHE: CamperMode[] = [3, 1, 2, 4];

const KNOPF: React.CSSProperties = {
    height: 46,
    borderRadius: 12,
    border: `1px solid ${v('sw-off-bd')}`,
    background: v('sw-off-bg'),
    color: v('sw-off-fg'),
    fontSize: 14,
    fontWeight: 600,
    padding: '0 8px',
};

const TITEL: React.CSSProperties = {
    fontSize: 11,
    letterSpacing: '.09em',
    fontWeight: 600,
    color: v('text-2'),
    whiteSpace: 'nowrap',
};

export function MultiplusKnoepfe(p: {
    view: CamperView;
    schmal: boolean;
    pending: boolean;
    error: string;
    onMode: (mode: CamperMode) => void;
}): React.JSX.Element {
    const { view, schmal, pending } = p;
    const [frage, setFrage] = React.useState<CamperMode | null>(null);
    const gesperrt = pending || !view.online;
    const f = frage !== null && !gesperrt ? modeFrage(frage, view.shore) : null;
    if (f && frage !== null) {
        return (
            <div style={{ display: 'flex', flexDirection: schmal ? 'column' : 'row', gap: 12, alignItems: 'center' }}>
                <div style={{ flex: 1, fontSize: 13, lineHeight: '17px', minHeight: 68 }}>
                    <b style={{ display: 'block', fontWeight: 600 }}>{`Auf „${MODE_NAME[frage]}“ stellen?`}</b>
                    <span style={{ color: f.warnung ? '#ffd98a' : v('text-2') }}>{f.text}</span>
                </div>
                <div style={{ display: 'flex', gap: 8, flex: 'none' }}>
                    <button
                        type="button"
                        className="zh-btn"
                        style={{ ...KNOPF, minWidth: 110 }}
                        onClick={() => setFrage(null)}
                    >
                        Abbrechen
                    </button>
                    <button
                        type="button"
                        className="zh-btn"
                        style={{
                            ...KNOPF,
                            minWidth: 130,
                            ...(f.warnung
                                ? { background: v('warn-bg'), border: `1px solid ${v('warn-bd')}`, color: v('warn-fg') }
                                : { background: v('sw-on'), border: `1px solid ${v('sw-on')}`, color: v('sw-on-fg') }),
                        }}
                        onClick={() => {
                            setFrage(null);
                            p.onMode(frage);
                        }}
                    >
                        {frage === 4 ? `Ausschalten${ohnePin() ? '' : ' (PIN)'}` : 'Umschalten'}
                    </button>
                </div>
            </div>
        );
    }
    return (
        <>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 16, marginBottom: 6 }}>
                <span style={TITEL}>MULTIPLUS SCHALTEN</span>
                <div
                    role="status"
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 7,
                        marginLeft: 'auto',
                        fontSize: 12,
                        color: p.error && !pending ? v('warn-fg') : v('text-2'),
                    }}
                >
                    {pending ? (
                        <>
                            <i
                                className="zh-spinner"
                                style={{
                                    width: 12,
                                    height: 12,
                                    borderRadius: '50%',
                                    border: `2px solid ${v('text-2')}`,
                                    borderTopColor: 'transparent',
                                    boxSizing: 'border-box',
                                }}
                            />
                            Wartet auf die Bestätigung vom Wohnmobil …
                        </>
                    ) : !view.online ? (
                        'Offline: Schalten ist gesperrt.'
                    ) : (
                        p.error || (view.mode === null ? 'Stellung unbekannt' : '')
                    )}
                </div>
            </div>
            <div
                style={{
                    display: 'grid',
                    gridTemplateColumns: `repeat(${schmal ? 2 : 4}, minmax(0, 1fr))`,
                    gap: 8,
                }}
            >
                {REIHE.map(m => {
                    const an = view.mode === m;
                    return (
                        <button
                            key={m}
                            type="button"
                            className="zh-btn"
                            aria-pressed={an}
                            disabled={gesperrt || an}
                            style={{
                                ...KNOPF,
                                ...(an
                                    ? m === 3
                                        ? {
                                              background: v('st-on-bg'),
                                              border: `1px solid ${v('st-on-bd')}`,
                                              color: v('st-on-fg'),
                                          }
                                        : { background: '#3a3014', border: '1px solid #8f7330', color: '#ffd98a' }
                                    : {}),
                                opacity: gesperrt && !an ? 0.45 : 1,
                                cursor: gesperrt || an ? 'default' : 'pointer',
                            }}
                            onClick={() => setFrage(m)}
                        >
                            {MODE_NAME[m]}
                        </button>
                    );
                })}
            </div>
        </>
    );
}
