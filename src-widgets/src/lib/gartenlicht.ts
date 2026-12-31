/*
 * Garden lights: pure helpers for the widget ZuhauseGartenlicht. One list of run times for all lamps, every
 * run time names its lamps (<basis>.laufzeiten), own groups in <basis>.gruppen. The ioBroker script
 * "gartenlicht" switches the lamps and confirms both. Time rules are those of the Christmas lights.
 */
import {
    DAYS,
    endMin,
    fmtHm,
    fromDraft,
    minuteOfDay,
    parsePlan,
    sameEntry,
    startMin,
    weekdayIndex,
    windowsOf,
    type Draft,
    type Entry,
    type Window,
} from './weihnacht';

export interface LampeConfig {
    /** folder of the lamp below the base, also its name in run times and groups */
    key: string;
    name: string;
    /** one character for the small signs */
    kurz: string;
    oid: string;
    kugel: boolean;
}

export interface GartenEntry extends Entry {
    l: string[];
}
export interface GartenPlan {
    v: 1;
    tage: GartenEntry[][];
}
export interface Gruppe {
    name: string;
    l: string[];
}

export const MAX_LAMPEN = 8;
export const MAX_GRUPPEN = 3;

function json(raw: unknown): unknown {
    if (typeof raw !== 'string') {
        return raw;
    }
    try {
        return JSON.parse(raw);
    } catch {
        return null;
    }
}

export function parseLampen(raw: unknown): LampeConfig[] {
    const list = json(raw);
    const text = (x: unknown): string => (typeof x === 'string' ? x.trim() : '');
    const out: LampeConfig[] = [];
    for (const item of Array.isArray(list) ? (list as unknown[]) : []) {
        const o = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
        const key = text(o.key);
        const oid = text(o.oid);
        if (!/^[\w-]+$/.test(key) || !oid || out.length >= MAX_LAMPEN || out.some(x => x.key === key)) {
            continue;
        }
        const name = text(o.name) || key;
        const kurz = /(\d)\D*$/.exec(name)?.[1] ?? name.charAt(0).toUpperCase();
        out.push({ key, name, kurz, oid, kugel: o.form === 'kugel' });
    }
    return out;
}

/** known lamps only, in the order of the configuration */
export function cleanLamps(list: unknown, keys: string[]): string[] {
    return Array.isArray(list) ? keys.filter(k => list.includes(k)) : [];
}

export function parseGartenPlan(raw: unknown, keys: string[]): GartenPlan {
    const tage = (json(raw) as { tage?: unknown } | null | undefined)?.tage;
    const plan: GartenPlan = { v: 1, tage: Array.from({ length: 7 }, () => []) };
    if (!Array.isArray(tage) || tage.length !== 7) {
        return plan;
    }
    tage.forEach((list: unknown, d) => {
        for (const e of Array.isArray(list) ? (list as unknown[]) : []) {
            const l = cleanLamps((e as { l?: unknown } | null)?.l, keys);
            // the time part is checked by the parser of the Christmas lights
            const [time] = parsePlan({ tage: [[e], [], [], [], [], [], []] }).tage[0];
            if (l.length && time) {
                plan.tage[d].push({ ...time, l });
            }
        }
    });
    return plan;
}

export function parseGruppen(raw: unknown, keys: string[]): Gruppe[] {
    const list = (json(raw) as { gruppen?: unknown } | null | undefined)?.gruppen;
    const out: Gruppe[] = [];
    for (const g of Array.isArray(list) ? (list as (Partial<Gruppe> | null)[]) : []) {
        const l = cleanLamps(g?.l, keys);
        if (typeof g?.name === 'string' && g.name && l.length > 1 && out.length < MAX_GRUPPEN) {
            out.push({ name: g.name, l });
        }
    }
    return out;
}

export const serializeGruppen = (gruppen: Gruppe[]): string => JSON.stringify({ v: 1, gruppen });

/** fixed groups: all lamps and, when there is a globe, all others ("Lampen 1–5") */
export function festeGruppen(lampen: LampeConfig[]): Gruppe[] {
    const out: Gruppe[] = [{ name: 'Alle', l: lampen.map(x => x.key) }];
    const klein = lampen.filter(x => !x.kugel);
    if (klein.length > 1 && klein.length < lampen.length) {
        out.push({ name: `Lampen ${klein[0].kurz}–${klein[klein.length - 1].kurz}`, l: klein.map(x => x.key) });
    }
    return out;
}

/** first free name Gruppe A … C */
export function neuerName(gruppen: Gruppe[]): string {
    return ['A', 'B', 'C'].map(c => `Gruppe ${c}`).find(n => !gruppen.some(g => g.name === n)) ?? 'Gruppe';
}

/** merged run times of one lamp on one weekday */
export function lampWindows(plan: GartenPlan, key: string, day: number, sunset: number | null): Window[] {
    return windowsOf(
        plan.tage[day].filter(e => e.l.includes(key)),
        sunset,
    );
}

export function sameGarten(a: GartenEntry, b: GartenEntry): boolean {
    return sameEntry(a, b) && a.l.join() === b.l.join();
}

/** days that have exactly this run time with these lamps (preselection when editing) */
export function gartenDays(plan: GartenPlan, e: GartenEntry): Set<number> {
    return new Set(plan.tage.flatMap((l, d) => (l.some(x => sameGarten(x, e)) ? [d] : [])));
}

/** saves a draft for several days: replaces the original where it exists, otherwise adds the run time */
export function saveGarten(
    plan: GartenPlan,
    day: number,
    idx: number,
    orig: GartenEntry | null,
    draft: Draft,
    lamps: string[],
    days: Set<number>,
    sunsets: (number | null)[],
): GartenPlan {
    const entry: GartenEntry = { ...fromDraft(draft), l: lamps };
    return {
        v: 1,
        tage: plan.tage.map((list, d) => {
            if (!days.has(d)) {
                return list;
            }
            const next = [...list];
            const j = d === day && idx >= 0 ? idx : orig ? next.findIndex(x => sameGarten(x, orig)) : -1;
            if (j >= 0) {
                next[j] = entry;
            } else if (!next.some(x => sameGarten(x, entry))) {
                next.push(entry);
            }
            return next.sort((a, b) => (startMin(a, sunsets[d]) ?? 0) - (startMin(b, sunsets[d]) ?? 0));
        }),
    };
}

export function removeGarten(plan: GartenPlan, day: number, idx: number): GartenPlan {
    return { v: 1, tage: plan.tage.map((l, d) => (d === day ? l.filter((_, i) => i !== idx) : l)) };
}

export function runsNow(e: GartenEntry, sunset: number | null, now: Date): boolean {
    const s = startMin(e, sunset);
    const m = minuteOfDay(now);
    return s !== null && s <= m && m < endMin(e);
}

export function lampenText(l: string[], lampen: LampeConfig[]): string {
    const g = festeGruppen(lampen).find(x => x.l.join() === l.join());
    if (g) {
        return g.name === 'Alle' ? 'alle Lampen' : g.name;
    }
    return lampen
        .filter(x => l.includes(x.key))
        .map(x => x.name)
        .join(', ');
}

export interface LampeStatus {
    on: boolean;
    online: boolean;
    hand: boolean;
    handBis: number;
    naechsterStart: number;
}

/** short line on the lamp button */
export function lampeText(s: LampeStatus, windows: Window[], now: Date): string {
    if (!s.online) {
        return 'kein Empfang';
    }
    if (s.hand && s.handBis > now.getTime()) {
        const bis = new Date(s.handBis);
        return `${bis.getDate() === now.getDate() ? 'Hand bis' : 'bis morgen'} ${fmtHm(minuteOfDay(bis))}`;
    }
    if (s.on) {
        const m = minuteOfDay(now);
        const w = windows.find(x => x.start <= m && m < x.end);
        return w ? `bis ${fmtHm(w.end)}` : 'an';
    }
    if (s.naechsterStart <= now.getTime()) {
        return 'aus';
    }
    const d = new Date(s.naechsterStart);
    const today = d.toDateString() === now.toDateString();
    return `ab ${today ? '' : `${DAYS[weekdayIndex(d)]} `}${fmtHm(minuteOfDay(d))}`;
}
