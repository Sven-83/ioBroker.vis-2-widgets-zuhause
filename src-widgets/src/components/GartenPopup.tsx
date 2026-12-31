/*
 * Popup of the garden lights (long press on the tile): every lamp, the groups and one list of run times.
 * Every run time names its lamps; groups are a shortcut for switching and for choosing lamps. Own groups:
 * "＋ Gruppe", changing or deleting by a long press on the group. Closes after 60 s without input.
 */
import React from 'react';

import {
    cleanLamps,
    festeGruppen,
    gartenDays,
    lampenText,
    lampWindows,
    MAX_GRUPPEN,
    neuerName,
    removeGarten,
    runsNow,
    saveGarten,
    type GartenEntry,
    type GartenPlan,
    type Gruppe,
    type LampeConfig,
} from '../lib/gartenlicht';
import { v } from '../lib/theme';
import {
    DAYS,
    daysText,
    endMin,
    fmtHm,
    MAX_SUN_OFFSET,
    minuteOfDay,
    signed,
    startMin,
    SUN_STEP,
    toDraft,
    validOn,
    weekdayIndex,
    type Draft,
} from '../lib/weihnacht';
import { Frame, useAutoClose } from './ControlPopups';
import { LampeIcon } from './GartenIcons';
import { useSchmal } from './Schmal';
import { ScrollPfeile } from './ScrollPfeile';
import { SunsetIcon } from './WeihnachtIcons';
import { btn, Hold, Segment, TimeWheel, WEIHNACHT_CLOSE_MS } from './WeihnachtPopup';

const LONG_PRESS_MS = 500;

export interface GartenLampe extends LampeConfig {
    on: boolean;
    online: boolean;
    pending: boolean;
    unconfirmed: boolean;
    status: string;
}

export interface GartenPopupProps {
    lampen: GartenLampe[];
    plan: GartenPlan;
    gruppen: Gruppe[];
    /** saved run times or groups wait for the confirmation of the script */
    saving: boolean;
    /** the last saving was not confirmed */
    failed: boolean;
    sunsets: (number | null)[];
    now: Date;
    onSwitch: (keys: string[], on: boolean) => void;
    onSave: (plan: GartenPlan) => void;
    onGroups: (gruppen: Gruppe[]) => void;
    onClose: () => void;
}

interface Edit {
    idx: number;
    orig: GartenEntry | null;
    draft: Draft;
    lamps: Set<string>;
    days: Set<number>;
}
interface GroupEdit {
    /** index in the own groups, -1 = new */
    idx: number;
    lamps: Set<string>;
}

function toggled<T>(set: Set<T>, x: T): Set<T> {
    const next = new Set(set);
    if (!next.delete(x)) {
        next.add(x);
    }
    return next;
}
const caption: React.CSSProperties = { fontSize: 11, color: v('text-2'), letterSpacing: '0.08em', fontWeight: 600 };
const small: React.CSSProperties = { fontSize: 11, fontWeight: 500, color: v('text-2') };
const row: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 4 };
const cover: React.CSSProperties = {
    position: 'absolute',
    inset: 0,
    background: v('card'),
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    zIndex: 5,
};
const dashed = (extra?: React.CSSProperties): React.CSSProperties =>
    btn(false, {
        height: 34,
        padding: '0 9px',
        borderRadius: 9,
        border: '1px dashed #55555c',
        background: 'transparent',
        color: v('text-2'),
        fontSize: 12,
        ...extra,
    });

function LampChips({
    lampen,
    value,
    onToggle,
    big,
}: {
    lampen: LampeConfig[];
    value: Set<string>;
    onToggle: (key: string) => void;
    big?: boolean;
}): React.JSX.Element {
    return (
        <>
            {lampen.map(l => (
                <button
                    key={l.key}
                    type="button"
                    className="zh-btn"
                    aria-label={l.name}
                    aria-pressed={value.has(l.key)}
                    onClick={() => onToggle(l.key)}
                    style={btn(value.has(l.key), {
                        height: big ? 50 : 34,
                        fontSize: 13,
                        borderRadius: 9,
                        ...(big ? { flex: 1, minWidth: 0 } : { width: l.kugel ? 82 : 40 }),
                    })}
                >
                    {big || l.kugel ? l.name : l.kurz}
                </button>
            ))}
        </>
    );
}

/** 24 h bar with one thin line per lamp */
function LampBar({
    lampen,
    plan,
    day,
    sunset,
    nowMin,
}: {
    lampen: LampeConfig[];
    plan: GartenPlan;
    day: number;
    sunset: number | null;
    nowMin: number | null;
}): React.JSX.Element {
    const step = 23 / lampen.length;
    return (
        <div style={{ position: 'relative', height: 40, marginTop: 9 }}>
            <div
                style={{
                    position: 'absolute',
                    inset: '2px 0 auto',
                    height: 25,
                    boxSizing: 'border-box',
                    borderRadius: 6,
                    background: '#1d1d20',
                    border: `1px solid ${v('border')}`,
                    overflow: 'hidden',
                }}
            >
                {lampen.map((l, i) =>
                    lampWindows(plan, l.key, day, sunset).map(w => (
                        <div
                            key={`${l.key}-${w.start}`}
                            style={{
                                position: 'absolute',
                                top: 0.4 + i * step,
                                height: Math.max(1.5, step - 0.8),
                                left: `${w.start / 14.4}%`,
                                width: `${(w.end - w.start) / 14.4}%`,
                                background: v('sw-on'),
                                borderRadius: 1.5,
                            }}
                        />
                    )),
                )}
            </div>
            {nowMin !== null ? (
                <div
                    style={{
                        position: 'absolute',
                        top: 0,
                        left: `calc(${nowMin / 14.4}% - 1px)`,
                        width: 2,
                        height: 29,
                        background: '#fff',
                    }}
                />
            ) : null}
            <div
                style={{
                    position: 'absolute',
                    inset: '28px 0 auto',
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: 9,
                    color: '#77756e',
                }}
            >
                {[0, 6, 12, 18, 24].map(h => (
                    <span key={h}>{h}</span>
                ))}
            </div>
        </div>
    );
}

export function GartenPopup(p: GartenPopupProps): React.JSX.Element {
    const restart = useAutoClose(p.onClose, 'gartenlicht');
    // iPhone app, folded (lib/schmal.ts): no scroll arrows (the popup scrolls itself), editors take the
    // whole area below the lamps, Fertig/Abbrechen below the time fields (Sven 17.12.2026)
    const schmal = !!useSchmal();
    const coverStyle: React.CSSProperties = schmal ? { ...cover, position: 'relative', inset: undefined } : cover;
    const touch = (): void => restart(WEIHNACHT_CLOSE_MS);
    React.useEffect(() => restart(WEIHNACHT_CLOSE_MS), [restart]);
    const today = weekdayIndex(p.now);
    const [day, setDay] = React.useState(today);
    const [edit, setEdit] = React.useState<Edit | null>(null);
    const [group, setGroup] = React.useState<GroupEdit | null>(null);
    const listRef = React.useRef<HTMLDivElement>(null);
    const timer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const long = React.useRef(false);
    const stopPress = (): void => clearTimeout(timer.current);
    React.useEffect(() => () => clearTimeout(timer.current), []);

    const keys = p.lampen.map(l => l.key);
    const fest = festeGruppen(p.lampen);
    const groups = [...fest, ...p.gruppen];
    const list = p.plan.tage[day];
    const sun = p.sunsets[day];
    const lit = p.lampen.filter(l => l.on).length;
    const title = !lit ? 'Alles aus' : lit === p.lampen.length ? 'Alle an' : `${lit} von ${p.lampen.length} an`;

    const openEdit = (idx: number): void => {
        const orig = list[idx];
        setEdit({ idx, orig, draft: toDraft(orig), lamps: new Set(orig.l), days: gartenDays(p.plan, orig) });
    };

    // ---------------------------------------------------------------- lamps and groups
    const lamps = (
        <div
            style={{
                display: 'grid',
                gridTemplateColumns: `repeat(${schmal ? 3 : p.lampen.length}, minmax(0, 1fr))`,
                gap: 8,
            }}
        >
            {p.lampen.map(l => (
                <button
                    key={l.key}
                    type="button"
                    className="zh-btn"
                    aria-pressed={l.on}
                    aria-label={`${l.name} ${l.on ? 'aus' : 'ein'}schalten`}
                    disabled={!l.online || l.pending}
                    onClick={() => p.onSwitch([l.key], !l.on)}
                    style={btn(l.on, {
                        height: schmal ? 76 : 84,
                        borderRadius: 13,
                        fontSize: 12.5,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 2,
                        transition: 'background .35s, border-color .35s, color .35s',
                        ...(l.unconfirmed ? { border: `2px solid ${v('warn-bd')}` } : null),
                        ...(l.online
                            ? null
                            : {
                                  background: v('warn-bg'),
                                  border: `1.5px solid ${v('warn-bd')}`,
                                  color: v('warn-fg'),
                              }),
                    })}
                >
                    <LampeIcon
                        kugel={l.kugel}
                        on={l.on}
                    />
                    {l.name}
                    <small style={{ fontSize: 10.5, fontWeight: 500, opacity: 0.85, whiteSpace: 'nowrap' }}>
                        {l.pending ? 'schaltet …' : l.unconfirmed ? 'nicht bestätigt' : l.status}
                    </small>
                </button>
            ))}
        </div>
    );
    const groupRow = (
        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            {groups.map((g, i) => {
                const members = p.lampen.filter(l => g.l.includes(l.key));
                const n = members.filter(l => l.on).length;
                const full = n === members.length;
                const own = i - fest.length;
                return (
                    <button
                        key={g.name}
                        type="button"
                        className="zh-btn"
                        aria-pressed={full}
                        onPointerDown={() => {
                            long.current = false;
                            stopPress();
                            if (own >= 0) {
                                timer.current = setTimeout(() => {
                                    long.current = true;
                                    setEdit(null);
                                    setGroup({ idx: own, lamps: new Set(g.l) });
                                }, LONG_PRESS_MS);
                            }
                        }}
                        onPointerUp={stopPress}
                        onPointerLeave={stopPress}
                        onPointerCancel={stopPress}
                        onClick={() => {
                            if (!long.current) {
                                p.onSwitch(g.l, !full);
                            }
                            long.current = false;
                        }}
                        style={btn(full, {
                            flex: 1,
                            minWidth: 0,
                            fontSize: 13.5,
                            lineHeight: 1.1,
                            ...(n && !full ? { border: `1px solid ${v('sw-on')}`, color: v('text') } : null),
                        })}
                    >
                        {g.name}
                        <small style={{ display: 'block', fontSize: 10, fontWeight: 500, opacity: 0.85, marginTop: 2 }}>
                            {own >= 0 ? `${members.map(l => l.kurz).join(' · ')} · ` : ''}
                            {full ? 'an' : n ? `${n} von ${members.length} an` : 'aus'}
                        </small>
                    </button>
                );
            })}
            {p.gruppen.length < MAX_GRUPPEN ? (
                <button
                    type="button"
                    className="zh-btn"
                    onClick={() => {
                        setEdit(null);
                        setGroup({ idx: -1, lamps: new Set() });
                    }}
                    style={dashed({ height: 44, width: 82, borderRadius: 12, fontSize: 13, padding: 0 })}
                >
                    ＋ Gruppe
                </button>
            ) : null}
        </div>
    );

    // ---------------------------------------------------------------- run times of the day
    const entry = (e: GartenEntry, i: number): React.JSX.Element => {
        const s = startMin(e, sun);
        return (
            <div
                key={`${i}-${JSON.stringify(e)}`}
                style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 44px 44px', gap: 8, marginBottom: 6 }}
            >
                <button
                    type="button"
                    className="zh-btn"
                    onClick={() => openEdit(i)}
                    style={btn(false, {
                        background: '#303035',
                        color: v('text'),
                        display: 'flex',
                        alignItems: 'center',
                        gap: 7,
                        padding: '0 10px',
                        fontSize: 16,
                        whiteSpace: 'nowrap',
                    })}
                >
                    {e.sonne !== undefined ? (
                        <span style={{ color: '#ffb35c', display: 'flex' }}>
                            <SunsetIcon />
                        </span>
                    ) : null}
                    {s !== null ? fmtHm(s) : 'Sonne'} – {fmtHm(endMin(e))}
                    {e.sonne !== undefined ? <small style={small}>Sonne {signed(e.sonne)}</small> : null}
                    {day === today && runsNow(e, sun, p.now) ? (
                        <small style={{ ...small, color: v('st-led'), fontWeight: 600 }}>● läuft</small>
                    ) : null}
                    <span style={{ marginLeft: 'auto', display: 'flex', gap: 3 }}>
                        {p.lampen.map(l => {
                            const on = e.l.includes(l.key);
                            return (
                                <span
                                    key={l.key}
                                    style={{
                                        width: 19,
                                        height: 19,
                                        boxSizing: 'border-box',
                                        borderRadius: '50%',
                                        fontSize: 11,
                                        lineHeight: '17px',
                                        textAlign: 'center',
                                        border: `1px solid ${on ? v('sw-on') : '#4a4a50'}`,
                                        background: on ? v('sw-on') : 'transparent',
                                        color: on ? v('sw-on-fg') : '#77756e',
                                    }}
                                >
                                    {l.kurz}
                                </span>
                            );
                        })}
                    </span>
                </button>
                <button
                    type="button"
                    className="zh-btn"
                    aria-label="Bearbeiten"
                    onClick={() => openEdit(i)}
                    style={btn(false, { fontSize: 17 })}
                >
                    ✎
                </button>
                <button
                    type="button"
                    className="zh-btn"
                    aria-label="Löschen"
                    disabled={p.saving}
                    onClick={() => p.onSave(removeGarten(p.plan, day, i))}
                    style={btn(false, { fontSize: 17, color: '#ff9b9b' })}
                >
                    🗑
                </button>
            </div>
        );
    };
    const runList = (
        <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
            <div
                ref={listRef}
                style={{
                    flex: 1,
                    minWidth: 0,
                    // phone: as high as the runs, the popup itself scrolls
                    height: schmal ? undefined : 160,
                    overflowY: 'auto',
                    overscrollBehavior: 'contain',
                    scrollbarWidth: 'thin',
                }}
            >
                {list.length ? (
                    list.map(entry)
                ) : (
                    <div style={{ color: v('text-2'), fontSize: 13, padding: '12px 2px' }}>
                        Keine Laufzeit an diesem Tag.
                    </div>
                )}
                <button
                    type="button"
                    className="zh-btn"
                    onClick={() =>
                        setEdit({
                            idx: -1,
                            orig: null,
                            draft: { su: true, von: 17 * 60, off: 0, frei: false, bis: 22 * 60 },
                            lamps: new Set(keys),
                            days: new Set([day]),
                        })
                    }
                    style={btn(false, { width: '100%', height: 36, fontSize: 13 })}
                >
                    ＋ Laufzeit hinzufügen
                </button>
            </div>
            {schmal ? null : (
                <ScrollPfeile
                    target={listRef}
                    onUse={touch}
                />
            )}
        </div>
    );

    // ---------------------------------------------------------------- editors
    const groupEditor = (g: GroupEdit): React.JSX.Element => {
        const old = g.idx >= 0 ? p.gruppen[g.idx] : undefined;
        const name = old?.name ?? neuerName(p.gruppen);
        const valid = g.lamps.size >= 2 && !p.saving;
        return (
            <div style={{ ...coverStyle, gap: 14, paddingTop: 8 }}>
                <b style={{ fontSize: 15, fontWeight: 600 }}>{old ? `${name} ändern` : `${name} anlegen`}</b>
                <div style={{ display: 'flex', gap: 8 }}>
                    <LampChips
                        big
                        lampen={p.lampen}
                        value={g.lamps}
                        onToggle={key => setGroup({ ...g, lamps: toggled(g.lamps, key) })}
                    />
                </div>
                <span style={{ fontSize: 11.5, color: v('text-2') }}>
                    Mindestens zwei Lampen. Die Gruppe schaltet sie gemeinsam und steht bei den Laufzeiten zur Auswahl.
                    Später ändern: Gruppe lang drücken.
                </span>
                <div style={{ display: 'flex', gap: 8 }}>
                    <button
                        type="button"
                        className="zh-btn"
                        disabled={!valid}
                        onClick={() => {
                            const next = { name, l: cleanLamps([...g.lamps], keys) };
                            p.onGroups(old ? p.gruppen.map(x => (x === old ? next : x)) : [...p.gruppen, next]);
                            setGroup(null);
                        }}
                        style={btn(true, { flex: 1, opacity: valid ? 1 : 0.35 })}
                    >
                        Speichern
                    </button>
                    {old ? (
                        <button
                            type="button"
                            className="zh-btn"
                            onClick={() => {
                                p.onGroups(p.gruppen.filter(x => x !== old));
                                setGroup(null);
                            }}
                            style={btn(false, { flex: 1, color: '#ff9b9b' })}
                        >
                            Gruppe löschen
                        </button>
                    ) : null}
                    <button
                        type="button"
                        className="zh-btn"
                        onClick={() => setGroup(null)}
                        style={btn(false, { flex: 1 })}
                    >
                        Abbrechen
                    </button>
                </div>
            </div>
        );
    };

    const runEditor = (ed: Edit): React.JSX.Element => {
        const d = ed.draft;
        const s = startMin(d, sun);
        const setDraft = (x: Partial<Draft>): void => setEdit(e => (e ? { ...e, draft: { ...e.draft, ...x } } : e));
        const chosen = cleanLamps([...ed.lamps], keys);
        const invalid = [...ed.days].sort((a, b) => a - b).filter(x => !validOn(d, p.sunsets[x]));
        let problem = '';
        if (!chosen.length) {
            problem = 'Mindestens eine Lampe wählen.';
        } else if (invalid.length) {
            problem = `${invalid.map(x => DAYS[x]).join(', ')}: Ende muss nach dem Start liegen, nie über Mitternacht.`;
        }
        const ok = !problem && !p.saving;
        const box = (cap: string, seg: React.ReactNode, body: React.ReactNode): React.JSX.Element => (
            <div
                style={{
                    height: 144,
                    boxSizing: 'border-box',
                    border: `1px solid ${v('sw-off-bd')}`,
                    borderRadius: 14,
                    padding: '6px 8px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                }}
            >
                <span style={{ ...row, justifyContent: 'space-between', width: '100%', height: 26 }}>
                    <span style={caption}>{cap}</span>
                    {seg}
                </span>
                {body}
            </div>
        );
        const presets: [string, number[]][] = [
            ['Mo–Fr', [0, 1, 2, 3, 4]],
            ['Sa+So', [5, 6]],
            ['Alle', [0, 1, 2, 3, 4, 5, 6]],
        ];
        const round = btn(false, { width: 50, height: 50, fontSize: 22 });
        return (
            <div style={coverStyle}>
                <div style={row}>
                    <span style={{ ...caption, width: 52 }}>LAMPEN</span>
                    <LampChips
                        lampen={p.lampen}
                        value={ed.lamps}
                        onToggle={key => setEdit({ ...ed, lamps: toggled(ed.lamps, key) })}
                    />
                    {groups.map((g, i) => (
                        <button
                            key={g.name}
                            type="button"
                            className="zh-btn"
                            aria-label={`${g.name} wählen`}
                            onClick={() => setEdit({ ...ed, lamps: new Set(g.l) })}
                            style={dashed({ marginLeft: i ? 0 : 'auto', padding: '0 7px' })}
                        >
                            {g.name.replace(/^(Lampen|Gruppe) /, '')}
                        </button>
                    ))}
                </div>
                <div style={row}>
                    <span style={{ ...caption, width: 52 }}>TAGE</span>
                    {DAYS.map((name, i) => (
                        <button
                            key={name}
                            type="button"
                            className="zh-btn"
                            aria-pressed={ed.days.has(i)}
                            onClick={() => {
                                const days = toggled(ed.days, i);
                                if (days.size) {
                                    setEdit({ ...ed, days });
                                }
                            }}
                            style={btn(ed.days.has(i), { width: 40, height: 34, fontSize: 13, borderRadius: 9 })}
                        >
                            {name}
                        </button>
                    ))}
                    {presets.map(([name, days], i) => (
                        <button
                            key={name}
                            type="button"
                            className="zh-btn"
                            onClick={() => setEdit({ ...ed, days: new Set(days) })}
                            style={dashed({ marginLeft: i ? 0 : 'auto' })}
                        >
                            {name}
                        </button>
                    ))}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: schmal ? '1fr 1fr' : '1fr 1fr 96px', gap: 10 }}>
                    {box(
                        'VON',
                        <Segment
                            options={[
                                { value: 'uhr', label: 'Uhrzeit' },
                                { value: 'su', label: 'Sonnenuntergang' },
                            ]}
                            value={d.su ? 'su' : 'uhr'}
                            onPick={m => setDraft(m === 'su' ? { su: true } : { su: false, von: s ?? d.von })}
                        />,
                        d.su ? (
                            <span style={{ display: 'flex', alignItems: 'center', gap: 7, marginTop: 14 }}>
                                <Hold
                                    label="früher"
                                    onStep={() => setDraft({ off: Math.max(-MAX_SUN_OFFSET, d.off - SUN_STEP) })}
                                    style={round}
                                >
                                    −
                                </Hold>
                                <span style={{ width: 82, textAlign: 'center' }}>
                                    <span style={{ color: '#ffb35c', display: 'flex', justifyContent: 'center' }}>
                                        <SunsetIcon size={26} />
                                    </span>
                                    <b
                                        style={{
                                            display: 'block',
                                            fontSize: 20,
                                            fontWeight: 600,
                                            whiteSpace: 'nowrap',
                                        }}
                                    >
                                        {signed(d.off)} min
                                    </b>
                                    <small style={small}>
                                        {DAYS[day]} {s !== null ? fmtHm(s) : '–'}
                                    </small>
                                </span>
                                <Hold
                                    label="später"
                                    onStep={() => setDraft({ off: Math.min(MAX_SUN_OFFSET, d.off + SUN_STEP) })}
                                    style={round}
                                >
                                    +
                                </Hold>
                            </span>
                        ) : (
                            <TimeWheel
                                label="Von"
                                value={d.von}
                                onChange={von => setDraft({ von })}
                            />
                        ),
                    )}
                    {box(
                        'BIS',
                        <Segment
                            options={[
                                { value: 'frei', label: 'Standard' },
                                { value: 'uhr', label: 'Uhrzeit' },
                            ]}
                            value={d.frei ? 'frei' : 'uhr'}
                            onPick={m => setDraft({ frei: m === 'frei' })}
                        />,
                        d.frei ? (
                            <span style={{ textAlign: 'center', marginTop: 22 }}>
                                <b style={{ display: 'block', fontSize: 28, fontWeight: 600 }}>23:00</b>
                                <small style={small}>wenn kein Ende eingestellt ist</small>
                            </span>
                        ) : (
                            <TimeWheel
                                label="Bis"
                                value={d.bis}
                                onChange={bis => setDraft({ bis })}
                            />
                        ),
                    )}
                    <div
                        style={{
                            display: 'flex',
                            flexDirection: schmal ? 'row-reverse' : 'column',
                            gap: 8,
                            gridColumn: schmal ? '1 / -1' : undefined,
                        }}
                    >
                        <button
                            type="button"
                            className="zh-btn"
                            disabled={!ok}
                            onClick={() => {
                                p.onSave(saveGarten(p.plan, day, ed.idx, ed.orig, d, chosen, ed.days, p.sunsets));
                                setEdit(null);
                            }}
                            style={btn(true, {
                                height: schmal ? 54 : 68,
                                flex: schmal ? 1 : undefined,
                                opacity: ok ? 1 : 0.35,
                            })}
                        >
                            Fertig
                        </button>
                        <button
                            type="button"
                            className="zh-btn"
                            onClick={() => setEdit(null)}
                            style={btn(false, { height: schmal ? 54 : 68, flex: schmal ? 1 : undefined })}
                        >
                            Abbrechen
                        </button>
                    </div>
                </div>
                <span style={{ fontSize: 11.5, fontWeight: 600, color: problem ? v('warn-fg') : v('text') }}>
                    {problem || `${lampenText(chosen, p.lampen)} · ${daysText(ed.days)}`}
                </span>
            </div>
        );
    };

    let kind = 'GARTENBELEUCHTUNG';
    if (p.saving) {
        kind += ' · WIRD GESPEICHERT …';
    } else if (p.failed) {
        kind += ' · NICHT GESPEICHERT';
    }
    return (
        <Frame
            kind={kind}
            title={title}
            label="Gartenbeleuchtung"
            onClose={p.onClose}
            width={590}
            hint="Hand gilt bis zum nächsten Ausschaltpunkt, sonst bis 23:00 · danach wieder an: bis zum nächsten Tag · schließt nach 60 s"
        >
            <div
                onPointerDownCapture={touch}
                onKeyDownCapture={touch}
                style={{ display: 'flex', flexDirection: 'column', marginTop: -4 }}
            >
                {lamps}
                {groupRow}
                <div style={{ height: 1, background: v('border'), margin: '8px 0 7px' }} />
                <div style={{ position: 'relative', height: schmal ? undefined : 262 }}>
                    <div
                        style={{
                            display: schmal && (group || edit) ? 'none' : 'grid',
                            gridTemplateColumns: 'repeat(7, 1fr)',
                            gap: 6,
                        }}
                    >
                        {DAYS.map((name, i) => (
                            <button
                                key={name}
                                type="button"
                                className="zh-btn"
                                aria-pressed={i === day}
                                onClick={() => setDay(i)}
                                style={btn(false, {
                                    height: 38,
                                    borderRadius: 10,
                                    fontSize: 14,
                                    position: 'relative',
                                    ...(i === day
                                        ? {
                                              border: `1px solid ${v('sw-on')}`,
                                              color: v('text'),
                                              background: '#3b382f',
                                          }
                                        : null),
                                })}
                            >
                                {name}
                                {i === today ? (
                                    <span style={{ ...small, position: 'absolute', top: 0, right: 3, fontSize: 8 }}>
                                        heute
                                    </span>
                                ) : null}
                                {p.plan.tage[i].length ? (
                                    <span
                                        style={{
                                            position: 'absolute',
                                            left: '50%',
                                            bottom: 4,
                                            width: 4,
                                            height: 4,
                                            marginLeft: -2,
                                            borderRadius: '50%',
                                            background: v('sw-on'),
                                        }}
                                    />
                                ) : null}
                            </button>
                        ))}
                    </div>
                    {schmal && (group || edit) ? null : (
                        <>
                            <LampBar
                                lampen={p.lampen}
                                plan={p.plan}
                                day={day}
                                sunset={sun}
                                nowMin={day === today ? minuteOfDay(p.now) : null}
                            />
                            {runList}
                        </>
                    )}
                    {group ? groupEditor(group) : edit ? runEditor(edit) : null}
                </div>
            </div>
        </Frame>
    );
}
