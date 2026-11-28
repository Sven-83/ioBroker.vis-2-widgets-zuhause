/*
 * Jump from a tile to a menu entry of the Jäger frame and a tab inside it (e.g. tile "Fenster" ->
 * menu "Sicherheit", tab "Keller" or "Wohnung"). The tile stores the wanted tab, then changes the hash; the
 * Jäger layout follows the hash and mounts the container view, whose ZuhauseSeiten widget picks the wish up.
 * Pure helpers first, then the small window store (one VIS page = one window).
 */

/** Which tab to open: the alternative only when it has something and the tile itself does not */
export function sprungSeite(eigenAktiv: boolean, altAktiv: boolean, seite: string, seiteAlt: string): string {
    return !eigenAktiv && altAktiv && seiteAlt ? seiteAlt : seite;
}

function teileVon(hash: string): string[] {
    return hash
        .replace(/^#/, '')
        .split('/')
        .filter(p => p !== '')
        .map(p => {
            try {
                return decodeURIComponent(p);
            } catch {
                return p;
            }
        });
}

/**
 * Hash that shows a menu entry: view and Jäger widget from the current hash when it has them (the tablet's own
 * path), otherwise from the settings. '' = not possible (no widget id known).
 */
export function sprungHash(hash: string, menu: string, ansicht: string, widget: string): string {
    const m = menu.trim();
    if (!m) {
        return '';
    }
    const [v, w] = teileVon(hash);
    const view = (v && w ? v : ansicht).trim();
    const wid = (v && w ? w : widget).trim();
    if (!view || !wid) {
        return '';
    }
    return `#${[view, wid, m].map(p => encodeURIComponent(p)).join('/')}`;
}

// ---------------------------------------------------------------- wish store

/** Event to a mounted ZuhauseSeiten widget; it answers with preventDefault() when `start` is its start view */
export const SEITE_EVENT = 'zuhause-seite';

export interface SeiteWunsch {
    /** start view of the ZuhauseSeiten widget the wish is for */
    start: string;
    /** view to show */
    nach: string;
}

/** A wish older than this is dropped (the menu entry was never opened) */
export const WUNSCH_MS = 10_000;

interface Gespeichert extends SeiteWunsch {
    bis: number;
}

type WunschFenster = { __zuhauseSeiteWunsch?: Gespeichert };

/** Wish for the widget with this start view, if still fresh; it is used up */
export function nimmWunsch(store: WunschFenster, start: string, now: number): string | null {
    const w = store.__zuhauseSeiteWunsch;
    if (!w || w.start !== start) {
        return null;
    }
    delete store.__zuhauseSeiteWunsch;
    return w.bis >= now ? w.nach : null;
}

/** Sends the wish to a mounted widget, otherwise keeps it for the one the menu entry mounts next */
export function wuenscheSeite(wunsch: SeiteWunsch): void {
    const store = window as unknown as WunschFenster;
    store.__zuhauseSeiteWunsch = { ...wunsch, bis: Date.now() + WUNSCH_MS };
    const ev = new CustomEvent<SeiteWunsch>(SEITE_EVENT, { detail: wunsch, cancelable: true });
    if (!window.dispatchEvent(ev)) {
        delete store.__zuhauseSeiteWunsch;
    }
}

/** For ZuhauseSeiten: the wish left for this start view */
export function offenerWunsch(start: string): string | null {
    return nimmWunsch(window as unknown as WunschFenster, start, Date.now());
}
