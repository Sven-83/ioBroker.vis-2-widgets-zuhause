/*
 * Humidifier tile (pure logic, testable): texts for the tile and the popup from the confirmed states of the
 * ioBroker script "luftbefeuchter". The script decides; the widget only shows and writes wishes (ack:false).
 */

export type BefModus = 'aus' | 'an' | 'auto';

export interface BefStatus {
    modus: BefModus;
    /** plug is on (confirmed by the device) */
    laeuft: boolean;
    /** humidity in %, null = no value */
    rh: number | null;
    laufzeitMin: number;
    timerBis: number;
    ziel: number;
    grund: string;
    empfangSteckdose: boolean;
    empfangSensor: boolean;
    /** the device stands still although the plug is on: no water */
    tankLeer: boolean;
    /** empty since (ms), 0 = not empty */
    tankSeit: number;
    /** the script checks after "Ist aufgefüllt" */
    tankPruefung: boolean;
}

export const LAUFZEIT_MAX = 8 * 60;
export const LAUFZEIT_SCHRITT = 15;
export const SCHNELLWAHL = [30, 60, 120, 240, 0] as const;
export const ZIEL_MIN = 40;
export const ZIEL_MAX = 60;
export const HYSTERESE = 5;
export const START_UNTER = 40;

/** auto starts below this humidity (same rule as the script) */
export function startUnter(ziel: number): number {
    return Math.min(START_UNTER, ziel - HYSTERESE);
}

export function asModus(v: unknown): BefModus {
    return v === 'an' || v === 'auto' ? v : 'aus';
}

/** 46.66 -> "46,7" */
export function fmtRh(rh: number | null): string {
    if (rh === null || !Number.isFinite(rh)) {
        return '–';
    }
    return (Math.round(rh * 10) / 10).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

/** remaining or chosen duration: "59 min", "1:45 h"; 0 = "ohne Ende" */
export function fmtDauer(min: number): string {
    if (!min) {
        return 'ohne Ende';
    }
    return min < 60 ? `${min} min` : `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')} h`;
}

/** remaining minutes of a running timer, rounded up; 0 = no timer */
export function restMin(timerBis: number, now: number): number {
    return timerBis > 0 ? Math.max(0, Math.ceil((timerBis - now) / 60000)) : 0;
}

/** second line of the tile (Sven 20.12.: always the humidity with comma; run time short; "Auto · …") */
export function kachelZeile(s: BefStatus, now: number): string {
    if (s.tankLeer) {
        return 'Tank leer';
    }
    const rh = `${fmtRh(s.rh)} %`;
    if (s.modus === 'auto') {
        return `Auto · ${rh}`;
    }
    if (s.modus === 'an' && s.laeuft && s.timerBis > 0) {
        return `${rh} · ${fmtDauer(Math.max(1, restMin(s.timerBis, now)))}`;
    }
    return rh;
}

/** step the run time with − / +: 15 min … 8 h; from "ohne Ende" − gives 8 h, + gives 15 min */
export function stepLaufzeit(min: number, dir: -1 | 1): number {
    if (!min) {
        return dir > 0 ? LAUFZEIT_SCHRITT : LAUFZEIT_MAX;
    }
    return Math.max(LAUFZEIT_SCHRITT, Math.min(LAUFZEIT_MAX, min + dir * LAUFZEIT_SCHRITT));
}

export function stepZiel(ziel: number, dir: -1 | 1): number {
    return Math.max(ZIEL_MIN, Math.min(ZIEL_MAX, Math.round(ziel) + dir));
}

const hm = (ms: number): string => {
    const d = new Date(ms);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

/** line below "Wassertank leer" in the popup; the day is named when it is not today */
export function tankText(s: BefStatus, now: number): string {
    if (s.tankPruefung) {
        return 'Wird geprüft …';
    }
    if (!s.tankSeit) {
        return 'Bitte Wasser nachfüllen';
    }
    const d = new Date(s.tankSeit);
    const heute = d.toDateString() === new Date(now).toDateString();
    const tag = heute ? '' : `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}., `;
    return `seit ${tag}${hm(s.tankSeit)} Uhr · bitte Wasser nachfüllen`;
}

/** status box in the popup */
export function statusText(s: BefStatus, now: number): string {
    if (!s.empfangSteckdose) {
        return 'Steckdose antwortet nicht. Schalten geht erst wieder, wenn sie Empfang hat.';
    }
    if (s.modus === 'aus') {
        // the script keeps the reason when it ended the run at the target
        return s.grund.startsWith('Ausgeschaltet') ? `${s.grund}.` : 'Aus.';
    }
    if (s.modus === 'an') {
        if (s.timerBis > 0) {
            return `Läuft bis ${s.ziel} %, höchstens noch ${fmtDauer(Math.max(1, restMin(s.timerBis, now)))} (${hm(s.timerBis)} Uhr).`;
        }
        return `Läuft ohne Zeitlimit bis ${s.ziel} %.`;
    }
    return `Auto: ${s.laeuft ? 'läuft' : 'aus'} – ${s.grund || '…'}.`;
}

/** hint what a tap on the tile will do (shown in the popup when off) */
export function tippenText(letzte: unknown, laufzeitMin: number): string {
    return letzte === 'auto'
        ? 'Antippen der Kachel startet wieder Auto.'
        : `Antippen der Kachel: läuft ${fmtDauer(laufzeitMin)}.`;
}

/** "läuft 1:20 h heute" */
export function heuteText(sek: number): string {
    const min = Math.round(Math.max(0, sek) / 60);
    return `Heute gelaufen: ${min < 60 ? `${min} min` : `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')} h`}`;
}
