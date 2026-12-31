/*
 * History of temperature and humidity (Sven 31.12.2026): opened by a tap on the card. One line per room,
 * 24 hours or 7 days, the good humidity range behind the lines, on-times of the humidifier below.
 * Folded phone: one column, the chart uses the full width up to the right edge (no names beside the lines,
 * the chips above are the legend).
 */
import React from 'react';

import {
    achse,
    FEUCHT_AB,
    fmtWert,
    laufzeiten,
    naechster,
    schritt,
    seitText,
    stuecke,
    TROCKEN_UNTER,
    zeitmarken,
    type Groesse,
    type VPunkt,
    type Zeitraum,
} from '../lib/verlauf';
import { fonts, v } from '../lib/theme';
import { Frame, useAutoClose } from './ControlPopups';
import { SchmalKontext } from './Schmal';

/** line colours, checked for contrast and colour blindness on the card colour; fixed per room */
const FARBEN = ['#3987e5', '#199e70', '#c98500', '#d55181', '#9085e9', '#d95926', '#008300', '#e66767'];
const WASSER = '#6cc4ee';
const STUNDE = 3_600_000;
/** reading a chart takes longer than switching a lamp */
const OFFEN_MS = 60_000;
const NEU_MS = 5 * 60_000;

export interface VerlaufRaum {
    name: string;
    oidTemperatur: string;
    oidFeuchte: string;
    temperatur: number | null;
    feuchte: number | null;
}

export interface VerlaufProps {
    title: string;
    raeume: VerlaufRaum[];
    oidLauf: string;
    laeuft: boolean | null;
    /** points of a data point; step null = every single change */
    lade: (oid: string, start: number, ende: number, step: number | null) => Promise<VPunkt[]>;
    onClose: () => void;
}

interface Daten {
    /** what was asked for: older answers are not drawn on the new axis */
    frage: string;
    start: number;
    ende: number;
    reihen: VPunkt[][];
    lauf: VPunkt[];
}

function Wahl<T extends string | number>({
    werte,
    akt,
    onPick,
}: {
    werte: [T, string][];
    akt: T;
    onPick: (w: T) => void;
}): React.JSX.Element {
    const schmal = React.useContext(SchmalKontext);
    return (
        <div style={{ display: 'flex', gap: 6, flex: schmal ? 1 : undefined }}>
            {werte.map(([w, text]) => (
                <button
                    key={w}
                    type="button"
                    className="zh-btn"
                    aria-pressed={w === akt}
                    onClick={() => onPick(w)}
                    style={{
                        flex: schmal ? 1 : undefined,
                        height: 44,
                        padding: schmal ? '0 4px' : '0 18px',
                        borderRadius: 12,
                        border: `1px solid ${w === akt ? v('sw-on') : v('sw-off-bd')}`,
                        background: w === akt ? v('sw-on') : v('sw-off-bg'),
                        color: w === akt ? v('sw-on-fg') : v('sw-off-fg'),
                        fontSize: schmal ? 14 : 15,
                        fontWeight: 600,
                        whiteSpace: 'nowrap',
                    }}
                >
                    {text}
                </button>
            ))}
        </div>
    );
}

function Inhalt(p: VerlaufProps & { restart: () => void }): React.JSX.Element {
    const schmal = React.useContext(SchmalKontext);
    const [groesse, setGroesse] = React.useState<Groesse>('feuchte');
    const [stunden, setStunden] = React.useState<Zeitraum>(24);
    const [aus, setAus] = React.useState<number[]>([]);
    const [geladen, setDaten] = React.useState<Daten | null>(null);
    const [breite, setBreite] = React.useState(0);
    const [zeiger, setZeiger] = React.useState<number | null>(null);
    const kasten = React.useRef<HTMLDivElement>(null);

    React.useLayoutEffect(() => {
        const el = kasten.current;
        if (!el) {
            return undefined;
        }
        const messen = (): void => setBreite(el.clientWidth);
        messen();
        const ro = new ResizeObserver(messen);
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    const oids = p.raeume.map(r => (groesse === 'feuchte' ? r.oidFeuchte : r.oidTemperatur)).join('|');
    const { lade, oidLauf } = p;
    React.useEffect(() => {
        let weg = false;
        const hole = async (): Promise<void> => {
            const ende = Date.now();
            const start = ende - stunden * STUNDE;
            const [lauf, ...reihen] = await Promise.all([
                oidLauf ? lade(oidLauf, start, ende, null) : Promise.resolve([]),
                ...oids.split('|').map(o => (o ? lade(o, start, ende, schritt(stunden)) : Promise.resolve([]))),
            ]);
            if (!weg) {
                setDaten({ frage: `${oids}/${stunden}`, start, ende, reihen, lauf });
            }
        };
        void hole();
        const t = setInterval(() => void hole(), NEU_MS);
        return () => {
            weg = true;
            clearInterval(t);
        };
    }, [oids, oidLauf, stunden, lade]);

    const daten = geladen?.frage === `${oids}/${stunden}` ? geladen : null;
    const jetzt = p.raeume.map(r => (groesse === 'feuchte' ? r.feuchte : r.temperatur));
    const an = (i: number): boolean => !aus.includes(i);
    // the line ends at the value shown on the card
    const reihen = p.raeume.map((_, i) => {
        const r = daten?.reihen[i] ?? [];
        const w = jetzt[i];
        return daten && r.length && w !== null ? [...r.filter(q => q.ts < daten.ende), { ts: daten.ende, val: w }] : r;
    });

    const H = schmal ? 250 : 320;
    const links = schmal ? 32 : 42;
    const rechts = Math.max(links + 50, breite - (schmal ? 8 : 104));
    const oben = 10;
    const a = achse(
        reihen.flatMap((r, i) => (an(i) ? r.map(q => q.val) : [])),
        groesse,
    );
    const start = daten?.start ?? 0;
    const ende = daten?.ende ?? 1;
    const X = (ts: number): number => links + ((ts - start) / (ende - start)) * (rechts - links);
    const Y = (val: number): number => H - ((val - a.von) / (a.bis - a.von)) * (H - oben);
    const linien: number[] = [];
    for (let w = a.von; w <= a.bis + 1e-6; w += a.schritt) {
        linien.push(w);
    }
    const streifen = H + 34;
    const lauf = daten ? laufzeiten([...daten.lauf], ende) : [];
    const hinweis = daten ? seitText(reihen, start) : 'Werte werden geladen …';

    // names at the line ends, moved apart
    const enden = reihen
        .map((r, i) => ({ i, y: r.length ? Y(r[r.length - 1].val) : NaN, text: 0 }))
        .filter(e => an(e.i) && Number.isFinite(e.y))
        .sort((e, f) => e.y - f.y);
    enden.forEach((e, j) => {
        e.text = j ? Math.max(e.y, enden[j - 1].text + 17) : e.y;
    });

    const zeigen = (e: React.PointerEvent<SVGSVGElement>): void => {
        if (!daten) {
            return;
        }
        const b = e.currentTarget.getBoundingClientRect();
        // the popup may be scaled (phone)
        const x = ((e.clientX - b.left) / b.width) * breite;
        const t = start + ((x - links) / (rechts - links)) * (ende - start);
        const raster = schritt(stunden);
        setZeiger(Math.max(start, Math.min(ende, Math.round(t / raster) * raster)));
        p.restart();
    };
    const nah = zeiger === null ? [] : reihen.map(r => naechster(r, zeiger, 1.5 * STUNDE));
    const zeit = (ts: number): string =>
        new Date(ts).toLocaleString('de-DE', { weekday: 'short', hour: '2-digit', minute: '2-digit' });
    const text = { fontSize: schmal ? 12 : 13, fontFamily: fonts.text, fill: v('text-2') };
    const beiLauf = zeiger !== null && lauf.some(([x, y]) => zeiger >= x && zeiger <= y);

    return (
        <>
            <div
                style={{
                    display: 'flex',
                    flexDirection: schmal ? 'column' : 'row',
                    justifyContent: 'space-between',
                    gap: schmal ? 8 : 12,
                }}
            >
                <Wahl
                    werte={[
                        ['feuchte', 'Luftfeuchte'],
                        ['temperatur', 'Temperatur'],
                    ]}
                    akt={groesse}
                    onPick={w => {
                        setGroesse(w);
                        setZeiger(null);
                        p.restart();
                    }}
                />
                <Wahl
                    werte={[
                        [24, '24 Stunden'],
                        [168, '7 Tage'],
                    ]}
                    akt={stunden}
                    onPick={w => {
                        setStunden(w);
                        setZeiger(null);
                        p.restart();
                    }}
                />
            </div>
            <div
                style={{
                    display: 'grid',
                    gridTemplateColumns: `repeat(${Math.min(p.raeume.length, schmal ? 3 : 4)}, minmax(0, 1fr))`,
                    gap: schmal ? 6 : 10,
                }}
            >
                {p.raeume.map((r, i) => {
                    const w = reihen[i].map(q => q.val);
                    return (
                        <button
                            key={r.name + r.oidTemperatur}
                            type="button"
                            className="zh-btn"
                            aria-pressed={an(i)}
                            aria-label={`${r.name} ein- oder ausblenden`}
                            onClick={() => {
                                const neu = an(i) ? [...aus, i] : aus.filter(x => x !== i);
                                if (neu.length < p.raeume.length) {
                                    setAus(neu);
                                }
                                p.restart();
                            }}
                            style={{
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 3,
                                minWidth: 0,
                                padding: schmal ? '8px 9px' : '9px 14px',
                                borderRadius: 14,
                                border: `1px solid ${v('sw-off-bd')}`,
                                background: v('sw-off-bg'),
                                color: v('text'),
                                textAlign: 'left',
                                opacity: an(i) ? 1 : 0.4,
                            }}
                        >
                            <span
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 6,
                                    maxWidth: '100%',
                                    fontSize: schmal ? 13 : 14,
                                }}
                            >
                                <i
                                    style={{
                                        width: 14,
                                        height: 4,
                                        borderRadius: 2,
                                        flex: 'none',
                                        background: FARBEN[i % FARBEN.length],
                                    }}
                                />
                                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                    {r.name}
                                </span>
                            </span>
                            <b style={{ fontFamily: fonts.numbers, fontSize: 26, lineHeight: 1, fontWeight: 600 }}>
                                {fmtWert(jetzt[i], groesse)}
                            </b>
                            <span style={{ fontSize: 12, color: v('text-2'), whiteSpace: 'nowrap' }}>
                                {w.length
                                    ? `${fmtWert(Math.min(...w), groesse).replace(' %', '')} bis ${fmtWert(Math.max(...w), groesse)}`
                                    : 'noch kein Verlauf'}
                            </span>
                        </button>
                    );
                })}
            </div>
            <div
                ref={kasten}
                style={{ position: 'relative', minWidth: 0 }}
            >
                <svg
                    width="100%"
                    height={streifen + (oidLauf ? 36 : 0)}
                    viewBox={`0 0 ${Math.max(1, breite)} ${streifen + (oidLauf ? 36 : 0)}`}
                    role="img"
                    aria-label={`Verlauf ${groesse === 'feuchte' ? 'Luftfeuchte' : 'Temperatur'}, ${stunden === 24 ? '24 Stunden' : '7 Tage'}`}
                    style={{ display: 'block', touchAction: 'pan-y' }}
                    onPointerDown={zeigen}
                    onPointerMove={zeigen}
                    onPointerLeave={e => e.pointerType === 'mouse' && setZeiger(null)}
                >
                    {groesse === 'feuchte' ? (
                        <>
                            <rect
                                x={links}
                                y={Y(FEUCHT_AB)}
                                width={rechts - links}
                                height={Y(TROCKEN_UNTER) - Y(FEUCHT_AB)}
                                fill={v('st-on-bd')}
                                opacity={0.2}
                            />
                            <text
                                x={links + 8}
                                y={Y(FEUCHT_AB) + 16}
                                style={{ ...text, fill: v('st-on-fg') }}
                            >
                                guter Bereich 40–60 %
                            </text>
                        </>
                    ) : null}
                    {linien.map(w => (
                        <g key={w}>
                            <path
                                d={`M${links} ${Y(w)}H${rechts}`}
                                stroke={v('border')}
                            />
                            <text
                                x={links - 7}
                                y={Y(w) + 4}
                                textAnchor="end"
                                style={text}
                            >
                                {String(w).replace('-', '−')}
                                {groesse === 'temperatur' ? '°' : ''}
                            </text>
                        </g>
                    ))}
                    {daten
                        ? zeitmarken(start, ende, stunden, schmal)
                              // a label at the very edge would be cut off
                              .filter(t => X(t) > links + 14 && X(t) < rechts - (schmal ? 14 : 0))
                              .map(t => (
                                  <text
                                      key={t}
                                      x={X(t)}
                                      y={H + 19}
                                      textAnchor="middle"
                                      style={text}
                                  >
                                      {stunden === 24
                                          ? `${new Date(t).getHours()} Uhr`
                                          : new Date(t).toLocaleDateString(
                                                'de-DE',
                                                schmal
                                                    ? { weekday: 'short' }
                                                    : { weekday: 'short', day: 'numeric', month: 'numeric' },
                                            )}
                                  </text>
                              ))
                        : null}
                    {reihen.map((r, i) =>
                        an(i)
                            ? stuecke(r).map((s, j) => (
                                  <path
                                      key={`${groesse}${stunden}${i}-${j}`}
                                      className="zh-vl"
                                      pathLength={1}
                                      d={`M${s.map(q => `${X(q.ts).toFixed(1)} ${Y(q.val).toFixed(1)}`).join('L')}`}
                                      fill="none"
                                      stroke={FARBEN[i % FARBEN.length]}
                                      strokeWidth={2.5}
                                      strokeLinejoin="round"
                                      strokeLinecap="round"
                                  />
                              ))
                            : null,
                    )}
                    {enden.map(e => (
                        <g key={e.i}>
                            <circle
                                cx={rechts}
                                cy={e.y}
                                r={5}
                                fill={FARBEN[e.i % FARBEN.length]}
                                stroke={v('card')}
                                strokeWidth={2}
                            />
                            {schmal ? null : (
                                <text
                                    x={rechts + 11}
                                    y={e.text + 5}
                                    style={{ ...text, fill: v('text') }}
                                >
                                    {p.raeume[e.i].name}
                                </text>
                            )}
                        </g>
                    ))}
                    {oidLauf ? (
                        <>
                            <rect
                                x={links}
                                y={streifen}
                                width={rechts - links}
                                height={13}
                                rx={4}
                                fill={v('sw-off-bg')}
                            />
                            {lauf.map(([x, y]) => (
                                <rect
                                    key={x}
                                    x={X(x)}
                                    y={streifen}
                                    width={Math.max(3, X(y) - X(x))}
                                    height={13}
                                    rx={3}
                                    fill={WASSER}
                                />
                            ))}
                            <text
                                x={links}
                                y={streifen + 30}
                                style={text}
                            >
                                Befeuchter lief{p.laeuft ? ' · läuft gerade' : ''}
                            </text>
                        </>
                    ) : null}
                    {zeiger !== null ? (
                        <g>
                            <path
                                d={`M${X(zeiger)} ${oben}V${streifen + (oidLauf ? 13 : -20)}`}
                                stroke={v('text-2')}
                            />
                            {nah.map((q, i) =>
                                q && an(i) ? (
                                    <circle
                                        key={i}
                                        cx={X(zeiger)}
                                        cy={Y(q.val)}
                                        r={5}
                                        fill={FARBEN[i % FARBEN.length]}
                                        stroke={v('card')}
                                        strokeWidth={2}
                                    />
                                ) : null,
                            )}
                        </g>
                    ) : null}
                </svg>
                {zeiger !== null ? (
                    <div
                        style={{
                            position: 'absolute',
                            top: 12,
                            ...(X(zeiger) > (links + rechts) / 2
                                ? { right: breite - X(zeiger) + 12 }
                                : { left: X(zeiger) + 12 }),
                            pointerEvents: 'none',
                            minWidth: 150,
                            padding: '8px 11px',
                            borderRadius: 12,
                            background: v('nav'),
                            border: `1px solid ${v('sw-off-bd')}`,
                            fontSize: 13,
                            lineHeight: 1.55,
                        }}
                    >
                        <span style={{ color: v('text-2') }}>{zeit(zeiger)} Uhr</span>
                        {p.raeume.map((r, i) =>
                            an(i) ? (
                                <div
                                    key={i}
                                    style={{ display: 'flex', alignItems: 'center', gap: 7 }}
                                >
                                    <i
                                        style={{
                                            width: 13,
                                            height: 3,
                                            borderRadius: 2,
                                            background: FARBEN[i % FARBEN.length],
                                        }}
                                    />
                                    {r.name}
                                    <b style={{ marginLeft: 'auto', paddingLeft: 10, fontWeight: 600 }}>
                                        {fmtWert(nah[i]?.val ?? null, groesse)}
                                    </b>
                                </div>
                            ) : null,
                        )}
                        {beiLauf ? <div style={{ color: WASSER }}>Befeuchter lief</div> : null}
                    </div>
                ) : null}
            </div>
            {hinweis ? <span style={{ fontSize: 13, color: v('text-2') }}>{hinweis}</span> : null}
        </>
    );
}

const CSS = `
.zh-vl{stroke-dasharray:1;animation:zh-vl 1.2s ease-out}
@keyframes zh-vl{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
@media(prefers-reduced-motion:reduce){.zh-vl{animation:none}}`;

export function VerlaufPopup(p: VerlaufProps): React.JSX.Element {
    const auto = useAutoClose(p.onClose, 'verlauf');
    const restart = React.useCallback(() => auto(OFFEN_MS), [auto]);
    React.useEffect(() => restart(), [restart]);
    return (
        <Frame
            kind="VERLAUF"
            title={p.title}
            label={`Verlauf ${p.title}`}
            onClose={p.onClose}
            width={920}
            hint=""
        >
            <style>{CSS}</style>
            <Inhalt
                {...p}
                restart={restart}
            />
        </Frame>
    );
}
