/*
 * Vacation mode (ioBroker script "urlaub"): phases, text of the tile, calendar and checks of the popup.
 * The script decides and confirms; these functions only prepare the wish and explain it.
 */
export type UrlaubPhase = 'aus' | 'geplant' | 'aktiv' | 'vorheizen' | 'ueberfaellig';

const PHASEN: readonly UrlaubPhase[] = ['aus', 'geplant', 'aktiv', 'vorheizen', 'ueberfaellig'];
const H = 3_600_000;
/** heating is lowered only when away longer than this, and warm again this long before the return (as in the script) */
export const ABSENKEN_AB_H = 38;
export const VORLAUF_H = 24;
export const START_ZEIT: readonly [number, number] = [8, 0];
export const RUECKKEHR_ZEIT: readonly [number, number] = [18, 0];
export const SCHRITT_MIN = 30;

export function asPhase(x: unknown): UrlaubPhase {
    return PHASEN.includes(x as UrlaubPhase) ? (x as UrlaubPhase) : 'aus';
}

/** the vacation runs (yellow tile) */
export function laeuft(p: UrlaubPhase): boolean {
    return p === 'aktiv' || p === 'vorheizen' || p === 'ueberfaellig';
}

const p2 = (n: number): string => String(n).padStart(2, '0');
const WT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

export function fmtTag(ms: number): string {
    const d = new Date(ms);
    return `${p2(d.getDate())}.${p2(d.getMonth() + 1)}.`;
}
export function fmtUhr(ms: number): string {
    const d = new Date(ms);
    return `${p2(d.getHours())}:${p2(d.getMinutes())}`;
}
export function fmtZeit(ms: number): string {
    return `${WT[new Date(ms).getDay()]} ${fmtTag(ms)} ${fmtUhr(ms)}`;
}

/** small line under "Urlaub" on the tile */
export function kachelZeile(p: UrlaubPhase, start: number, rueckkehr: number): string {
    switch (p) {
        case 'geplant':
            return `ab ${fmtTag(start)}`;
        case 'aktiv':
        case 'vorheizen':
            return `bis ${fmtTag(rueckkehr)}`;
        case 'ueberfaellig':
            return 'zurück?';
        default:
            return '';
    }
}

/** Europe/Berlin: +2 h = summer time; the globe changes with the clocks like the blinds do */
export function istSommer(d: Date): boolean {
    return d.getTimezoneOffset() === -120;
}

/** '' = the script will accept it; start 0 = at once */
export function pruefe(start: number, rueckkehr: number, now: number): string {
    if (!rueckkehr) {
        return 'Bitte die Rückkehr im Kalender antippen.';
    }
    if (start && start < now) {
        return 'Der Start liegt in der Vergangenheit.';
    }
    if (rueckkehr <= now) {
        return 'Die Rückkehr liegt in der Vergangenheit.';
    }
    if (rueckkehr <= start) {
        return 'Die Rückkehr muss nach dem Start liegen.';
    }
    return '';
}

/** what the heating will do for these times */
export function heizText(start: number, rueckkehr: number, now: number): string {
    const ab = start || now;
    if (rueckkehr - ab <= ABSENKEN_AB_H * H) {
        return `bleibt normal (höchstens ${ABSENKEN_AB_H} h weg)`;
    }
    const warm = rueckkehr - VORLAUF_H * H;
    return warm <= now ? 'heizt schon wieder' : `17 °C, wieder warm ab ${fmtZeit(warm)}`;
}

/**
 * Order of the two writes when both times change: the script checks each one against the other, so the one
 * that is valid with the old partner goes first.
 */
export function reihenfolge(neuStart: number, altRueckkehr: number): ('start' | 'rueckkehr')[] {
    return neuStart < altRueckkehr ? ['start', 'rueckkehr'] : ['rueckkehr', 'start'];
}

/** other day, same time */
export function mitTag(tag: number, zeit: number, vorgabe: readonly [number, number]): number {
    const d = new Date(tag);
    const z = zeit ? new Date(zeit) : null;
    return new Date(
        d.getFullYear(),
        d.getMonth(),
        d.getDate(),
        z ? z.getHours() : vorgabe[0],
        z ? z.getMinutes() : vorgabe[1],
    ).getTime();
}

/** time of day in steps of 30 min, stays on the same day */
export function stepUhr(ms: number, dir: 1 | -1): number {
    const d = new Date(ms);
    const min = d.getHours() * 60 + d.getMinutes();
    const next = dir > 0 ? Math.floor(min / SCHRITT_MIN) + 1 : Math.ceil(min / SCHRITT_MIN) - 1;
    const m = Math.max(0, Math.min(24 * 60 - SCHRITT_MIN, next * SCHRITT_MIN));
    return new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(m / 60), m % 60).getTime();
}

export function tagesbeginn(ms: number): number {
    const d = new Date(ms);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/** days of one month as weeks starting on Monday; null = belongs to another month */
export function monatsblatt(jahr: number, monat: number): (number | null)[] {
    const leer = (new Date(jahr, monat, 1).getDay() + 6) % 7;
    const tage = new Date(jahr, monat + 1, 0).getDate();
    const out: (number | null)[] = Array.from({ length: leer }, () => null);
    for (let t = 1; t <= tage; t++) {
        out.push(new Date(jahr, monat, t).getTime());
    }
    while (out.length % 7) {
        out.push(null);
    }
    return out;
}

/** one sentence about the state for the popup */
export function phaseText(p: UrlaubPhase, start: number, rueckkehr: number): string {
    switch (p) {
        case 'geplant':
            return `Geplant ab ${fmtZeit(start)}`;
        case 'aktiv':
            return `Läuft bis ${fmtZeit(rueckkehr)}`;
        case 'vorheizen':
            return `Die Heizung läuft wieder, Rückkehr ${fmtZeit(rueckkehr)}`;
        case 'ueberfaellig':
            return `Rückkehr war ${fmtZeit(rueckkehr)}. Seid ihr zurück?`;
        default:
            return 'Der Urlaubsmodus ist aus';
    }
}
