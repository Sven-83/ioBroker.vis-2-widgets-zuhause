/*
 * Model of the tablets tile: wall tablets on a switched charging plug (Shelly, Fully Kiosk, charging script).
 * Pure functions, no VIS. The device list comes from the widget settings, so no names are in the code.
 */

export interface TabletConfig {
    name: string;
    /** short sign in the ring */
    kurz: string;
    /** data points of the charging script (akku, warnung, grund, ziel) */
    basis: string;
    /** device of the Fully adapter, e.g. fullybrowser.0.Tablet */
    fully: string;
    /** channel of the plug, e.g. shelly.0.SHPLG-S#AABBCC#1 */
    dose: string;
    /** the plug measures power */
    messung: boolean;
}

/** red = problem, gold = charging, green = on battery, grey = no value yet */
export type TabletArt = 'problem' | 'laedt' | 'akku' | 'leer';

export interface TabletView {
    name: string;
    kurz: string;
    art: TabletArt;
    /** 0…100, null = unknown */
    akku: number | null;
    /** true = plug reachable, false = no reception, null = unknown */
    empfang: boolean | null;
    rssi: number | null;
    dose: boolean | null;
    watt: number | null;
    messung: boolean;
    grad: number | null;
    ziel: number;
    text: string;
}

export const MAX_TABLETS = 3;
export const ZIEL_STANDARD = 80;
const MIN_WATT = 1;

export function parseTablets(raw: unknown): TabletConfig[] {
    let list: unknown = raw;
    if (typeof raw === 'string') {
        try {
            list = JSON.parse(raw);
        } catch {
            return [];
        }
    }
    if (!Array.isArray(list)) {
        return [];
    }
    const text = (x: unknown): string => (typeof x === 'string' ? x.trim().replace(/\.$/, '') : '');
    const out: TabletConfig[] = [];
    for (const item of list as unknown[]) {
        if (!item || typeof item !== 'object') {
            continue;
        }
        const o = item as Record<string, unknown>;
        const name = text(o.name);
        const basis = text(o.basis);
        if (!name || !basis) {
            continue;
        }
        out.push({
            name,
            kurz: (text(o.kurz) || name.charAt(0)).slice(0, 2).toUpperCase(),
            basis,
            fully: text(o.fully),
            dose: text(o.dose),
            messung: o.messung !== false,
        });
    }
    return out.slice(0, MAX_TABLETS);
}

export interface TabletIds {
    akku: string;
    warnung: string;
    grund: string;
    ziel: string;
    steckt: string;
    grad: string;
    online: string;
    rssi: string;
    schalter: string;
    watt: string;
}

/** Data points of one tablet; '' = not configured */
export function tabletIds(c: TabletConfig): TabletIds {
    const f = (x: string): string => (c.fully ? `${c.fully}.Info.${x}` : '');
    const d = (x: string): string => (c.dose ? `${c.dose}.${x}` : '');
    return {
        akku: `${c.basis}.akku`,
        warnung: `${c.basis}.warnung`,
        grund: `${c.basis}.grund`,
        ziel: `${c.basis}.ziel`,
        steckt: f('isPlugged'),
        grad: f('batteryTemperature'),
        online: d('online'),
        rssi: d('rssi'),
        schalter: d('Relay0.Switch'),
        watt: c.messung ? d('Relay0.Power') : '',
    };
}

function zahl(x: unknown): number | null {
    if (x === null || x === undefined || x === '' || typeof x === 'boolean') {
        return null;
    }
    const n = Number(x);
    return Number.isFinite(n) ? n : null;
}

function wahr(x: unknown): boolean | null {
    return typeof x === 'boolean' ? x : null;
}

export function tabletView(c: TabletConfig, val: (id: string) => unknown): TabletView {
    const ids = tabletIds(c);
    const lies = (id: string): unknown => (id ? val(id) : undefined);
    const akkuRoh = zahl(lies(ids.akku));
    const akku = akkuRoh === null ? null : Math.max(0, Math.min(100, Math.round(akkuRoh)));
    const empfang = wahr(lies(ids.online));
    const watt = zahl(lies(ids.watt));
    const strom = lies(ids.steckt) === true || (watt !== null && watt > MIN_WATT);
    const grundRoh = lies(ids.grund);
    const grund = typeof grundRoh === 'string' ? grundRoh.trim() : '';
    const base = {
        name: c.name,
        kurz: c.kurz,
        akku,
        empfang,
        rssi: zahl(lies(ids.rssi)),
        dose: wahr(lies(ids.schalter)),
        watt,
        messung: c.messung,
        grad: zahl(lies(ids.grad)),
        ziel: zahl(lies(ids.ziel)) ?? ZIEL_STANDARD,
    };
    if (empfang === false) {
        // the script can no longer switch this plug, that counts more than any other reason
        return { ...base, art: 'problem', text: 'Steckdose ohne Empfang' };
    }
    if (lies(ids.warnung) === true) {
        return { ...base, art: 'problem', text: grund || 'Bitte prüfen' };
    }
    if (akku === null) {
        return { ...base, art: 'leer', text: 'Keine Daten' };
    }
    return strom ? { ...base, art: 'laedt', text: 'Lädt' } : { ...base, art: 'akku', text: 'Läuft auf Akku' };
}

/** Lit segments of a ring; a tablet that is not empty shows at least one */
export function segmente(akku: number | null, n: number): number {
    return akku === null || akku <= 0 ? 0 : Math.max(1, Math.round((akku / 100) * n));
}

/** 0…4 bars and a word for the signal of the plug */
export function signal(rssi: number | null): { balken: number; text: string } {
    if (rssi === null || rssi >= 0) {
        return { balken: 0, text: '–' };
    }
    if (rssi >= -60) {
        return { balken: 4, text: 'sehr gut' };
    }
    if (rssi >= -70) {
        return { balken: 3, text: 'gut' };
    }
    return rssi >= -80 ? { balken: 2, text: 'schwach' } : { balken: 1, text: 'sehr schwach' };
}

/** Line for screen readers */
export function zusammenfassung(list: TabletView[]): string {
    return list.map(t => `${t.name} ${t.akku === null ? 'unbekannt' : `${t.akku} %`}, ${t.text}`).join('; ');
}
