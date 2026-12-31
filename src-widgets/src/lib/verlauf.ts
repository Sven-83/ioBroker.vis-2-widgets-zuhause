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

export type Groesse = 'feuchte' | 'temperatur';
export type Zeitraum = 24 | 168;

/** Width of one averaged step in the history request */
export function schritt(stunden: Zeitraum): number {
    return stunden === 24 ? 10 * 60_000 : 60 * 60_000;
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

/** Parts of a series without a pause longer than LUECKE_MS */
export function stuecke(punkte: VPunkt[]): VPunkt[][] {
    const out: VPunkt[][] = [];
    punkte.forEach((p, i) => {
        if (!i || p.ts - punkte[i - 1].ts > LUECKE_MS) {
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

/** Time marks: every 4 h (every 6 h when narrow), or noon of every day */
export function zeitmarken(start: number, ende: number, stunden: Zeitraum, schmal: boolean): number[] {
    const out: number[] = [];
    const d = new Date(start);
    d.setMinutes(0, 0, 0);
    const alle = schmal ? 6 : 4;
    for (; d.getTime() <= ende; d.setHours(d.getHours() + 1)) {
        const h = d.getHours();
        if (d.getTime() >= start && (stunden === 24 ? h % alle === 0 : h === 12)) {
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
export function seitText(reihen: VPunkt[][], start: number): string {
    const erste = Math.min(...reihen.filter(r => r.length).map(r => r[0].ts));
    if (!Number.isFinite(erste)) {
        return 'Noch keine Werte aufgezeichnet.';
    }
    if (erste - start < LUECKE_MS) {
        return '';
    }
    const d = new Date(erste);
    const z = (n: number): string => String(n).padStart(2, '0');
    return `Aufzeichnung seit ${z(d.getDate())}.${z(d.getMonth() + 1)}., ${z(d.getHours())}:${z(d.getMinutes())} Uhr`;
}

export function fmtWert(val: number | null, groesse: Groesse): string {
    if (val === null || !Number.isFinite(val)) {
        return '–';
    }
    return groesse === 'feuchte'
        ? `${Math.round(val)} %`
        : `${val.toFixed(1).replace('.', ',').replace(/^-/, '−').replace('−0,0', '0,0')}°`;
}
