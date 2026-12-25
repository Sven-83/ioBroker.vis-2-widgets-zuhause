/*
 * Fire alarm display (script "feueralarm"): what tablet and phone show while smoke is reported.
 * Pure logic, shared with the phone app.
 */
export const FEUER_BASIS = '0_userdata.0.vis.feueralarm';
export const FEUER_DPS = ['aktiv', 'raeume', 'seit', 'sirenen', 'stummSeit'] as const;

export interface FeuerBild {
    /** window with the mute button, or a small strip that leaves the page usable */
    art: 'fenster' | 'streifen';
    titel: string;
    text: string;
}

const str = (x: unknown): string => (typeof x === 'string' ? x.trim() : '');

/** null = no alarm, or no value yet */
export function feuerBild(val: (dp: (typeof FEUER_DPS)[number]) => unknown): FeuerBild | null {
    if (val('aktiv') !== true) {
        return null;
    }
    const raeume = str(val('raeume'));
    const seit = str(val('seit'));
    const stummSeit = str(val('stummSeit'));
    const titel = raeume ? `Rauch: ${raeume}` : 'Rauch gemeldet';
    switch (val('sirenen')) {
        case 'stumm':
            return { art: 'streifen', titel, text: `Sirenen stumm${stummSeit ? ` seit ${stummSeit} Uhr` : ''}` };
        case 'pause':
            return { art: 'streifen', titel, text: 'Gerade kein Rauch mehr gemeldet, Sirenen aus' };
        default: {
            const sirenen = val('sirenen') === 'beobachtung' ? 'Beobachtung, Sirenen bleiben aus' : 'alle Sirenen an';
            return { art: 'fenster', titel, text: seit ? `seit ${seit} Uhr · ${sirenen}` : sirenen };
        }
    }
}
