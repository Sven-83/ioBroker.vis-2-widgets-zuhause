/*
 * Temperature and humidity of the rooms (pure logic, testable): rating of the humidity for the ring on the card,
 * and the history popup (series from the history adapter, axis, on-times of the humidifier).
 */

export type Stufe = 'trocken' | 'gut' | 'feucht';

export const TROCKEN_UNTER = 40;
export const FEUCHT_AB = 60;

/** Below 40 % dry, above the limit of the room humid; judged by the rounded value that is shown */
export function feuchteStufe(rh: number, feuchtAb = FEUCHT_AB): Stufe {
    const r = Math.round(rh);
    return r < TROCKEN_UNTER ? 'trocken' : r > feuchtAb ? 'feucht' : 'gut';
}

/** One point of a series */
export interface VPunkt {
    ts: number;
    val: number;
}

/** What to ask the history adapter for: one value per step, or every single change */
export type Abfrage = { aggregate: 'average' | 'minmax'; step: number } | 'alle';

export type Groesse = 'feuchte' | 'temperatur';
export type Zeitraum = '24h' | '7t' | '1m' | '3m' | '6m' | '9m' | '1j';

const STUNDE = 3_600_000;
const TAG = 24 * STUNDE;

export interface ZeitraumInfo {
    text: string;
    /** button on the folded phone */
    kurz: string;
    tage: number;
    /** days per point of the line; 0 = the values themselves */
    gruppe: 0 | 1 | 7;
    /** width of one averaged step in the history request; the adapter answers with at most 2000 steps */
    schritt: number;
}

export const ZEITRAEUME: Record<Zeitraum, ZeitraumInfo> = {
    '24h': { text: '24 Std.', kurz: '24 h', tage: 1, gruppe: 0, schritt: STUNDE / 6 },
    '7t': { text: '7 Tage', kurz: '7 T', tage: 7, gruppe: 0, schritt: STUNDE },
    '1m': { text: '1 Monat', kurz: '1 M', tage: 30, gruppe: 1, schritt: STUNDE },
    '3m': { text: '3 Monate', kurz: '3 M', tage: 91, gruppe: 1, schritt: 2 * STUNDE },
    '6m': { text: '6 Monate', kurz: '6 M', tage: 182, gruppe: 7, schritt: 3 * STUNDE },
    '9m': { text: '9 Monate', kurz: '9 M', tage: 273, gruppe: 7, schritt: 4 * STUNDE },
    '1j': { text: '1 Jahr', kurz: '1 J', tage: 364, gruppe: 7, schritt: 6 * STUNDE },
};

/** Local midnight `tage` days after the day of ts (days may have 23 or 25 hours) */
export function mitternacht(ts: number, tage = 0): number {
    const d = new Date(ts);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + tage).getTime();
}

/** Start of a range: exactly 24 h or 7 days back, longer ranges begin at midnight */
export function beginn(z: Zeitraum, ende: number): number {
    const { tage, gruppe } = ZEITRAEUME[z];
    return gruppe ? mitternacht(ende, 1 - tage) : ende - tage * TAG;
}

/** One day or week: mean of the day means, lowest and highest value */
export interface Gruppe {
    von: number;
    bis: number;
    mittel: number;
    min: number;
    max: number;
}

/** Bounds of the days or weeks; the last one ends with today */
export function grenzen(z: Zeitraum, ende: number): [number, number][] {
    const { tage, gruppe } = ZEITRAEUME[z];
    const out: [number, number][] = [];
    for (let i = 1 - tage; gruppe && i <= 0; i += gruppe) {
        out.push([mitternacht(ende, i), Math.min(ende, mitternacht(ende, i + gruppe))]);
    }
    return out;
}

/**
 * Averages and extremes → one entry per day or week with data. Every day counts the same, so a day with many
 * reports (showering) does not outweigh the others.
 */
export function gruppiere(mittel: VPunkt[], extreme: VPunkt[], bereiche: [number, number][]): Gruppe[] {
    const out: Gruppe[] = [];
    for (const [von, bis] of bereiche) {
        const tage = new Map<number, number[]>();
        for (const p of mittel) {
            if (p.ts >= von && p.ts < bis) {
                const t = mitternacht(p.ts);
                tage.set(t, [...(tage.get(t) ?? []), p.val]);
            }
        }
        if (!tage.size) {
            continue;
        }
        const schnitt = (w: number[]): number => w.reduce((a, b) => a + b, 0) / w.length;
        const alle = [...tage.values()].flat();
        for (const p of extreme) {
            if (p.ts >= von && p.ts < bis) {
                alle.push(p.val);
            }
        }
        out.push({
            von,
            bis,
            mittel: schnitt([...tage.values()].map(schnitt)),
            min: Math.min(...alle),
            max: Math.max(...alle),
        });
    }
    return out;
}

/** Hours per day the humidifier ran, for every day or week since the recording began */
export function stundenProTag(
    lauf: [number, number][],
    bereiche: [number, number][],
    seit: number,
): { von: number; bis: number; stunden: number }[] {
    return bereiche
        .filter(([, bis]) => bis > seit)
        .map(([von, bis]) => {
            const ms = lauf.reduce((s, [a, b]) => s + Math.max(0, Math.min(b, bis) - Math.max(a, von)), 0);
            // days that count: from the first recorded day on
            const tage = Math.max(1, Math.round((mitternacht(bis - 1, 1) - Math.max(von, mitternacht(seit))) / TAG));
            return { von, bis, stunden: ms / STUNDE / tage };
        });
}

/** A longer pause than this means no data: the line is interrupted */
export const LUECKE_MS = 3 * 3_600_000;

function zahl(x: unknown): number | null {
    if (typeof x === 'boolean') {
        return x ? 1 : 0;
    }
    const n = typeof x === 'string' && x.trim() ? Number(x) : x;
    return typeof n === 'number' && Number.isFinite(n) ? n : null;
}

/** History answer → sorted points inside the range */
export function reihe(antwort: unknown, start: number, ende: number): VPunkt[] {
    if (!Array.isArray(antwort)) {
        return [];
    }
    const out: VPunkt[] = [];
    for (const e of antwort) {
        const r = e as { ts?: unknown; val?: unknown } | null;
        const val = r ? zahl(r.val) : null;
        if (r && typeof r.ts === 'number' && val !== null && r.ts >= start && r.ts <= ende) {
            out.push({ ts: r.ts, val });
        }
    }
    return out.sort((a, b) => a.ts - b.ts);
}

/**
 * The history adapter answers with a point at the start of the range even when the recording began later:
 * a single first point before a long pause is made up.
 */
export function ohneRand(punkte: VPunkt[]): VPunkt[] {
    return punkte.length > 1 && punkte[1].ts - punkte[0].ts > LUECKE_MS ? punkte.slice(1) : punkte;
}

/** Parts of a series without a pause longer than `luecke` */
export function stuecke(punkte: VPunkt[], luecke = LUECKE_MS): VPunkt[][] {
    const out: VPunkt[][] = [];
    punkte.forEach((p, i) => {
        if (!i || p.ts - punkte[i - 1].ts > luecke) {
            out.push([]);
        }
        out[out.length - 1].push(p);
    });
    return out;
}

/** On-times of a switch as [from, to]; the last state holds until the end of the range */
export function laufzeiten(punkte: VPunkt[], ende: number): [number, number][] {
    const out: [number, number][] = [];
    let von: number | null = null;
    for (const p of punkte) {
        if (p.val > 0 && von === null) {
            von = p.ts;
        } else if (p.val <= 0 && von !== null) {
            out.push([von, p.ts]);
            von = null;
        }
    }
    if (von !== null && ende > von) {
        out.push([von, ende]);
    }
    return out;
}

export interface Achse {
    von: number;
    bis: number;
    schritt: number;
}

/** Axis with round steps; humidity always shows the good range */
export function achse(werte: number[], groesse: Groesse): Achse {
    const feuchte = groesse === 'feuchte';
    const alle = feuchte ? [...werte, 35, 65] : werte.length ? werte : [15, 25];
    const min = Math.min(...alle);
    const max = Math.max(...alle);
    const s = feuchte ? 10 : max - min > 25 ? 10 : 5;
    const von = Math.floor(min / s) * s;
    const bis = Math.max(von + s, Math.ceil(max / s) * s);
    return { von, bis, schritt: s };
}

/** Time marks: every 4 h (6 h when narrow), noon of every day, every 5th (7th) day, first of the month (every other) */
export function zeitmarken(start: number, ende: number, z: Zeitraum, schmal: boolean): number[] {
    const out: number[] = [];
    const { tage } = ZEITRAEUME[z];
    if (tage === 30) {
        for (let i = 1; i < tage; i += schmal ? 7 : 5) {
            out.push(mitternacht(start, i));
        }
        return out;
    }
    if (tage > 30) {
        const s = new Date(start);
        const alle = schmal && tage > 200 ? 2 : 1;
        for (let m = 1; ; m += alle) {
            const t = new Date(s.getFullYear(), s.getMonth() + m, 1).getTime();
            if (t > ende) {
                return out;
            }
            out.push(t);
        }
    }
    const d = new Date(start);
    d.setMinutes(0, 0, 0);
    const alle = schmal ? 6 : 4;
    for (; d.getTime() <= ende; d.setHours(d.getHours() + 1)) {
        const h = d.getHours();
        if (d.getTime() >= start && (z === '24h' ? h % alle === 0 : h === 12)) {
            out.push(d.getTime());
        }
    }
    return out;
}

/** Nearest point to a time, null when none is close enough */
export function naechster(punkte: VPunkt[], ts: number, maxAbstand: number): VPunkt | null {
    let best: VPunkt | null = null;
    for (const p of punkte) {
        if (!best || Math.abs(p.ts - ts) < Math.abs(best.ts - ts)) {
            best = p;
        }
    }
    return best && Math.abs(best.ts - ts) <= maxAbstand ? best : null;
}

/** "Aufzeichnung seit ..." while the recording does not fill the range yet, otherwise '' */
export function seitText(reihen: VPunkt[][], start: number, jahr = false): string {
    const erste = Math.min(...reihen.filter(r => r.length).map(r => r[0].ts));
    if (!Number.isFinite(erste)) {
        return 'Noch keine Werte aufgezeichnet.';
    }
    if (erste - start < (jahr ? TAG : LUECKE_MS)) {
        return '';
    }
    const d = new Date(erste);
    const z = (n: number): string => String(n).padStart(2, '0');
    return `Aufzeichnung seit ${z(d.getDate())}.${z(d.getMonth() + 1)}.${jahr ? d.getFullYear() : ''}, ${z(d.getHours())}:${z(d.getMinutes())} Uhr`;
}

export function fmtWert(val: number | null, groesse: Groesse): string {
    if (val === null || !Number.isFinite(val)) {
        return '–';
    }
    return groesse === 'feuchte'
        ? `${Math.round(val)} %`
        : `${val.toFixed(1).replace('.', ',').replace(/^-/, '−').replace('−0,0', '0,0')}°`;
}
