/*
 * Narrow mode for popups (iPhone web app, folded Duo; Claude-Specs/iphone-oberflaeche.md):
 * the app shows the tablet start page zoomed in on one area. It tells the page by postMessage which part
 * of the page is on screen and how strongly it is zoomed. Popups then sit inside that part, in phone size
 * and one column, instead of being centred on the whole tablet page. Without a message nothing changes.
 * Pure logic without React, so it can be tested.
 */

/** Message type sent by the app to the VIS page */
export const SCHMAL_TYP = 'zuhause-schmal';

/** Message type sent back to the app while a popup is open in narrow mode */
export const FENSTER_TYP = 'zuhause-fenster';

/**
 * Message type the page sends to the app once it listens: the app sends the visible part only when it moves,
 * so a page (or widget set) that loads later would otherwise not know it and centre popups off screen (15.12.)
 */
export const FRAGE_TYP = 'zuhause-schmal-frage';

/**
 * Message type the page sends to the app when its view changes (hash): a tile may jump to another tablet page,
 * which the app must then show whole instead of keeping the zoom on a part of the start page (15.12.)
 */
export const ANSICHT_TYP = 'zuhause-ansicht';

/**
 * VIS view of a location hash: `#View` or `#View/widget/menu` (lib/sprung.ts), '' without a view.
 *
 * @param hash location.hash of the page
 */
export function ansichtVon(hash: string): string {
    const teil = hash.replace(/^#/, '').split('/')[0] ?? '';
    try {
        return decodeURIComponent(teil).trim();
    } catch {
        return teil.trim();
    }
}

/**
 * The message about the current view.
 *
 * @param hash location.hash of the page
 */
export function ansichtMeldung(hash: string): { typ: string; ansicht: string } {
    return { typ: ANSICHT_TYP, ansicht: ansichtVon(hash) };
}

/** The question of the page to the app */
export function schmalFrage(): { typ: string } {
    return { typ: FRAGE_TYP };
}

/** Visible part of the page (page px) and the zoom of the app (screen px per page px) */
export interface SchmalLage {
    sicht: [number, number, number, number];
    massstab: number;
    /** corner at the top right of the visible part taken by clock and signal (folded Duo): width, height in screen px */
    ecke?: [number, number];
}

/** Position of a popup in narrow mode: left/top in page px, width/maxHeight in phone px, then scaled by zoom from the top left corner */
export interface SchmalRahmen {
    left: number;
    top: number;
    width: number;
    maxHeight: number;
    zoom: number;
    /** the same corner seen from the top right of the popup, null = nothing in the way */
    ecke: [number, number] | null;
}

/** Margin around the popup on the phone screen (screen px) */
export const SCHMAL_RAND = 10;
const MASSSTAB_MIN = 0.2;
const MASSSTAB_MAX = 4;

function zahl(x: unknown): x is number {
    return typeof x === 'number' && Number.isFinite(x);
}

/**
 * Reads a message of the app.
 *
 * @param data event data of the message
 * @returns the visible part when narrow mode is on, null when it is off, undefined for other messages
 */
export function leseSchmal(data: unknown): SchmalLage | null | undefined {
    if (!data || typeof data !== 'object') {
        return undefined;
    }
    const d = data as Record<string, unknown>;
    if (d.typ !== SCHMAL_TYP) {
        return undefined;
    }
    if (d.an !== true) {
        return null;
    }
    const s = d.sicht;
    if (!Array.isArray(s) || s.length !== 4 || !s.every(zahl) || s[2] <= 0 || s[3] <= 0) {
        return null;
    }
    if (!zahl(d.massstab) || d.massstab < MASSSTAB_MIN || d.massstab > MASSSTAB_MAX) {
        return null;
    }
    const lage: SchmalLage = { sicht: [s[0], s[1], s[2], s[3]], massstab: d.massstab };
    const e = d.ecke;
    if (Array.isArray(e) && e.length === 2 && e.every(zahl) && e[0] > 0 && e[1] > 0) {
        lage.ecke = [e[0], e[1]];
    }
    return lage;
}

/**
 * Where a popup goes in narrow mode: inside the visible part (cut to the page), zoomed back so that it appears
 * in normal size on the phone; it gets the full width of the screen minus the margin.
 *
 * @param lage visible part and zoom from the app
 * @param seite size of the page (innerWidth, innerHeight)
 */
export function schmalRahmen(lage: SchmalLage, seite: [number, number]): SchmalRahmen {
    const s = lage.massstab;
    const x0 = Math.max(0, lage.sicht[0]);
    const y0 = Math.max(0, lage.sicht[1]);
    const x1 = Math.min(seite[0], lage.sicht[0] + lage.sicht[2]);
    const y1 = Math.min(seite[1], lage.sicht[1] + lage.sicht[3]);
    const rand = SCHMAL_RAND / s;
    return {
        left: x0 + rand,
        top: y0 + rand,
        width: Math.max(0, (x1 - x0) * s - 2 * SCHMAL_RAND),
        maxHeight: Math.max(0, (y1 - y0) * s - 2 * SCHMAL_RAND),
        zoom: 1 / s,
        ecke:
            lage.ecke && lage.ecke[0] > SCHMAL_RAND && lage.ecke[1] > SCHMAL_RAND
                ? [lage.ecke[0] - SCHMAL_RAND, lage.ecke[1] - SCHMAL_RAND]
                : null,
    };
}

/** Rows up to this height sit beside the corner, higher ones move below it (phone px) */
export const ECKE_ZEILE = 90;

/**
 * What a row of the popup does about the corner: 'frei' = below it, 'schmal' = shorter, beside it,
 * 'runter' = full width below it.
 *
 * @param oben top of the row, from the top of the popup
 * @param hoehe height of the row
 * @param ecke height of the corner
 */
export function eckeZeile(oben: number, hoehe: number, ecke: number): 'frei' | 'schmal' | 'runter' {
    if (oben >= ecke) {
        return 'frei';
    }
    return hoehe <= ECKE_ZEILE ? 'schmal' : 'runter';
}

/**
 * Best place for a dialog of fixed size that cannot flow around the corner: beside it (full height) or
 * below it (full width), whichever shows it larger.
 *
 * @param r position from schmalRahmen
 * @param breite width of the dialog
 * @param hoehe height of the dialog
 */
export function eckePlatz(r: SchmalRahmen, breite: number, hoehe: number): SchmalRahmen {
    if (!r.ecke) {
        return r;
    }
    const [b, h] = r.ecke;
    const passt = (w: number, m: number): number => Math.min(1, w / breite, m / hoehe);
    return passt(r.width, r.maxHeight - h) > passt(r.width - b, r.maxHeight)
        ? { ...r, top: r.top + h * r.zoom, maxHeight: r.maxHeight - h, ecke: null }
        : { ...r, width: r.width - b, ecke: null };
}
