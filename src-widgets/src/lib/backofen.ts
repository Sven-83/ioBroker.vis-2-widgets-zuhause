/*
 * Oven with microwave (Home Connect, adapter homeconnect): pure helpers for the widget ZuhauseBackofen.
 * The widget never starts the oven itself: it writes a start wish (JSON) to <basis>.start and the
 * ioBroker script "backofen" starts with a read-back check (Spec homeconnect-backofen, tests 28.11.2026).
 */
import { enumTail, fmtClock, secondsLeft } from './spuelmaschine';

export { enumTail, fmtClock, secondsLeft };

/** data points below the device (homeconnect.0.<haId>) */
export const DP = {
    connected: 'general.connected',
    power: 'settings.BSH_Common_Setting_PowerState',
    operation: 'status.BSH_Common_Status_OperationState',
    door: 'status.BSH_Common_Status_DoorState',
    remoteStart: 'status.BSH_Common_Status_RemoteControlStartAllowed',
    cavity: 'status.Cooking_Oven_Status_CurrentCavityTemperature',
    active: 'programs.active.BSH_Common_Root_ActiveProgram',
    setpoint: 'programs.active.options.Cooking_Oven_Option_SetpointTemperature',
    duration: 'programs.active.options.BSH_Common_Option_Duration',
    remaining: 'programs.active.options.BSH_Common_Option_RemainingProgramTime',
    fast: 'programs.active.options.Cooking_Oven_Option_FastPreHeat',
    preheat: 'events.Cooking_Oven_Event_PreheatFinished',
    preheatRegular: 'events.Cooking_Oven_Event_RegularPreheatFinished',
} as const;

/** heating modes: [key, button text, full name, min °C, max °C, fast preheat] – same table as the script */
export const OFEN: [string, string, string, number, number, boolean][] = [
    ['HotAir', 'Heißluft', 'Heißluft', 30, 275, true],
    ['TopBottomHeating', 'Ober-/Unterh.', 'Ober-/Unterhitze', 30, 300, true],
    ['TopBottomHeatingEco', 'O/U Eco', 'Ober-/Unterhitze Eco', 30, 300, false],
    ['HotAirGrilling', 'Heißluftgrill', 'Heißluftgrill', 30, 300, false],
    ['PizzaSetting', 'Pizza', 'Pizzastufe', 30, 275, false],
    ['BottomHeating', 'Unterhitze', 'Unterhitze', 30, 250, false],
    ['SlowCook', 'Niedertemp.', 'Niedertemperatur', 70, 120, false],
    ['KeepWarm', 'Warmhalten', 'Warmhalten', 50, 100, false],
    ['Defrost', 'Auftauen', 'Auftauen', 30, 60, false],
    ['PreHeating', 'Vorheizen', 'Vorheizen', 30, 275, false],
    ['PreheatOvenware', 'Geschirr', 'Geschirr vorwärmen', 30, 70, false],
];
export const MIKRO: [string, string][] = [
    ['90Watt', '90 W'],
    ['180Watt', '180 W'],
    ['360Watt', '360 W'],
    ['600Watt', '600 W'],
    ['Max', 'Max'],
];
/** "no end" is sent as the longest duration (the oven needs a duration for a remote start, test 28.11.) */
export const NO_END_S = 23 * 3600 + 59 * 60;
export const MAX_OVEN_S = 6 * 3600;
export const MAX_MICRO_S = 5400;
/** the check mark "preheating done" stays this long on the tile */
export const PREHEAT_BADGE_MS = 10 * 60 * 1000;
/** while choosing, the popup closes only after 60 s without a touch */
export const POPUP_IDLE_MS = 60_000;

export interface Wish {
    art: 'ofen' | 'mikro';
    key: string;
    soll: number;
    dauer: number;
    fast: boolean;
}

export function modeOf(key: string): (typeof OFEN)[number] | undefined {
    return OFEN.find(m => m[0] === key);
}

export function clampTemp(key: string, t: number): number {
    const m = modeOf(key);
    return m ? Math.min(m[4], Math.max(m[3], Math.round(t))) : Math.round(t);
}

/** program key of the appliance -> name for people */
export function programName(v: unknown): string {
    const s = typeof v === 'string' ? v : '';
    const key = enumTail(s);
    if (s.includes('.Microwave.')) {
        const m = MIKRO.find(x => x[0] === key);
        return `Mikrowelle ${m ? m[1] : key}`;
    }
    return modeOf(key)?.[2] ?? key;
}

export function isMicrowave(v: unknown): boolean {
    return typeof v === 'string' && v.includes('.Microwave.');
}

/** a duration of (almost) 23:59 h is our "no end" */
export function isNoEnd(duration: unknown): boolean {
    return typeof duration === 'number' && duration >= NO_END_S - 60;
}

export type Phase = 'offline' | 'aus' | 'an' | 'heizt' | 'laeuft' | 'fertig' | 'fehler' | 'startet';

/**
 * phase of the tile. scriptStatus = <basis>.status of the script (fehler/startet win while they last)
 * heating up: running oven program and the cavity more than 3 °C below the set point
 */
export function phase(p: {
    connected: unknown;
    power: unknown;
    operation: unknown;
    program: unknown;
    cavity: unknown;
    setpoint: unknown;
    scriptStatus: unknown;
}): Phase {
    if (p.connected === false) {
        return 'offline';
    }
    if (p.scriptStatus === 'fehler') {
        return 'fehler';
    }
    if (p.scriptStatus === 'startet') {
        return 'startet';
    }
    const op = enumTail(p.operation);
    if (op === 'Run' || op === 'Pause' || op === 'DelayedStart' || op === 'ActionRequired') {
        const heating =
            !isMicrowave(p.program) &&
            typeof p.cavity === 'number' &&
            typeof p.setpoint === 'number' &&
            p.cavity < p.setpoint - 3;
        return heating ? 'heizt' : 'laeuft';
    }
    if (op === 'Finished') {
        return 'fertig';
    }
    return enumTail(p.power) === 'On' ? 'an' : 'aus';
}

export const PHASE_TEXT: Record<Phase, string> = {
    offline: 'nicht verbunden',
    aus: 'Standby',
    an: 'an',
    heizt: 'heizt auf',
    laeuft: 'läuft',
    fertig: 'fertig',
    fehler: 'gestoppt',
    startet: 'startet',
};

export function phaseActive(ph: Phase): boolean {
    return ph === 'heizt' || ph === 'laeuft' || ph === 'fertig' || ph === 'startet';
}

/** a cavity temperature older than this is not shown (outside a running oven program) */
export const CAVITY_MAX_AGE_MS = 15 * 60 * 1000;

/**
 * cavity temperature that may be shown, or undefined.
 * In standby the oven sends no temperature, the adapter keeps the last value (29.11.2026: "55° warm" in the
 * morning from the test run the evening before; the oven sent a new value only 10 min after waking up).
 * A running oven program (not microwave) always counts: the heating ring needs it and the oven reports
 * every change while heating. Otherwise only a value younger than 15 min counts.
 */
export function trustedCavity(
    snap: { val: unknown; ts?: number } | undefined,
    operation: unknown,
    program: unknown,
    now: number,
): number | undefined {
    if (!snap || typeof snap.val !== 'number' || !Number.isFinite(snap.val)) {
        return undefined;
    }
    const op = enumTail(operation);
    const ovenRuns =
        (op === 'Run' || op === 'Pause' || op === 'DelayedStart' || op === 'ActionRequired') && !isMicrowave(program);
    if (ovenRuns) {
        return snap.val;
    }
    return typeof snap.ts === 'number' && now - snap.ts >= 0 && now - snap.ts < CAVITY_MAX_AGE_MS
        ? snap.val
        : undefined;
}

/** ring of the tile while heating up: 0–100 from 20 °C to the set point */
export function heatProgress(cavity: number, setpoint: number): number {
    if (setpoint <= 20) {
        return 100;
    }
    return Math.max(0, Math.min(100, Math.round(((cavity - 20) / (setpoint - 20)) * 100)));
}

/** time left shown on the tile: microwave under 10 min as m:ss, otherwise minutes / h:mm */
export function fmtLeft(s: number, microwave: boolean): string {
    if (microwave && s < 600) {
        return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    }
    const m = Math.max(1, Math.ceil(s / 60));
    return m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} h` : `${m} min`;
}

/** duration in the popup stepper: 0 = "ohne Ende" */
export function fmtDauer(s: number): string {
    if (!s) {
        return 'ohne Ende';
    }
    const m = Math.round(s / 60);
    return m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} h` : `${m} min`;
}

export function fmtMmSs(s: number): string {
    return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
}

/** check mark on the tile: a preheat event became Present within the last 10 min */
export function preheatBadge(events: { val: unknown; ts?: number }[], now: number): boolean {
    return events.some(
        e => typeof e.val === 'string' && e.val.endsWith('.Present') && !!e.ts && now - e.ts < PREHEAT_BADGE_MS,
    );
}

/**
 * press and hold: the first step comes at once, after 500 ms it repeats; it gets faster the longer you
 * hold (250 -> 60 ms) and after 2 s the step doubles (approved preview 28.11.2026)
 */
export function holdDelay(heldMs: number): number {
    return heldMs < 500 ? 500 : Math.max(60, 250 - (heldMs - 500) / 8);
}
export function holdStep(step: number, heldMs: number): number {
    return heldMs > 2000 ? step * 2 : step;
}

/** start wish of the popup, clamped to the limits of the heating mode */
export function wish(sel: {
    art: 'ofen' | 'mikro';
    key: string;
    mKey: string;
    soll: number;
    dauer: number;
    mDauer: number;
    fast: boolean;
}): Wish {
    if (sel.art === 'mikro') {
        return {
            art: 'mikro',
            key: sel.mKey,
            soll: 0,
            dauer: Math.min(MAX_MICRO_S, Math.max(1, sel.mDauer)),
            fast: false,
        };
    }
    const m = modeOf(sel.key);
    return {
        art: 'ofen',
        key: sel.key,
        soll: clampTemp(sel.key, sel.soll),
        dauer: Math.min(MAX_OVEN_S, Math.max(0, sel.dauer)),
        fast: !!m?.[5] && sel.fast,
    };
}

/** why the start button is grey, or '' */
export function startBlocked(p: { phase: Phase; remoteStart: unknown; door: unknown }): string {
    if (p.phase === 'offline') {
        return 'Backofen nicht verbunden';
    }
    if (p.phase === 'heizt' || p.phase === 'laeuft' || p.phase === 'startet') {
        return 'Es läuft schon ein Programm';
    }
    if (p.remoteStart === false) {
        return 'Fernstart ist am Ofen nicht freigegeben – am Ofen Fernstart einschalten';
    }
    if (enumTail(p.door) === 'Open') {
        return 'Tür ist offen';
    }
    return '';
}
