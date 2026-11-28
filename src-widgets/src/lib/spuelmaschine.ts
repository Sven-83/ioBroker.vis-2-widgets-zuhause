/*
 * Dishwasher (Home Connect, adapter homeconnect): pure helpers for the widget ZuhauseSpuelmaschine.
 * Display only, no control (Sven 27.11.2026). The maintenance hints come from the ioBroker script
 * "spuelmaschine" as four booleans <basis>.wartung.{salz,klarspueler,pflege,filter}.
 */

/** data points below the device (homeconnect.0.<haId>) */
export const DP = {
    connected: 'general.connected',
    power: 'settings.BSH_Common_Setting_PowerState',
    operation: 'status.BSH_Common_Status_OperationState',
    door: 'status.BSH_Common_Status_DoorState',
    active: 'programs.active.BSH_Common_Root_ActiveProgram',
    selected: 'programs.selected.BSH_Common_Root_SelectedProgram',
    remaining: 'programs.active.options.BSH_Common_Option_RemainingProgramTime',
    progress: 'programs.active.options.BSH_Common_Option_ProgramProgress',
    startIn: 'programs.active.options.BSH_Common_Option_StartInRelative',
    finished: 'events.BSH_Common_Event_ProgramFinished',
} as const;

/** program options that can be shown as "Extras" (key below programs.active.options) */
export const OPTIONS: [string, string][] = [
    ['Dishcare_Dishwasher_Option_VarioSpeedPlus', 'VarioSpeed+'],
    ['Dishcare_Dishwasher_Option_IntensivZone', 'Intensivzone'],
    ['Dishcare_Dishwasher_Option_HygienePlus', 'Hygiene+'],
    ['Dishcare_Dishwasher_Option_ExtraDry', 'Extra trocken'],
    ['Dishcare_Dishwasher_Option_SilenceOnDemand', 'Leise'],
];

export const HINTS = ['salz', 'klarspueler', 'pflege', 'filter'] as const;
export type Hint = (typeof HINTS)[number];
export const HINT_NAME: Record<Hint, string> = {
    salz: 'Salz',
    klarspueler: 'Klarspüler',
    pflege: 'Maschinenpflege',
    filter: 'Filter',
};
export const HINT_TODO: Record<Hint, string> = {
    salz: 'nachfüllen',
    klarspueler: 'nachfüllen',
    pflege: 'fällig',
    filter: 'reinigen',
};
/** several hints on the tile change every … ms (like the Christmas tile) */
export const HINT_CHANGE_MS = 3000;
/** the popup only shows values: it may stay open longer than the 5 s of the control popups */
export const POPUP_IDLE_MS = 30_000;

const PROGRAMS: Record<string, string> = {
    Auto2: 'Auto 45–65°',
    Eco50: 'Eco 50°',
    Glas40: 'Glas 40°',
    Intensiv70: 'Intensiv 70°',
    Kurz60: 'Kurz 60°',
    MachineCare: 'Maschinenpflege',
    NightWash: 'Nacht',
    PreRinse: 'Vorspülen',
    Quick45: 'Speed 45°',
    LearningDishwasher: 'Lernprogramm',
};

/** "BSH.Common.EnumType.OperationState.Run" -> "Run" */
export function enumTail(v: unknown): string {
    return typeof v === 'string' ? (v.split('.').pop() ?? '') : '';
}

/** "Dishcare.Dishwasher.Program.Eco50" -> "Eco 50°"; unknown keys keep their last part */
export function programName(v: unknown): string {
    const key = enumTail(v);
    return PROGRAMS[key] ?? key;
}

export type Phase = 'offline' | 'aus' | 'an' | 'geplant' | 'laeuft' | 'fertig' | 'fehler';

/**
 * What the tile shows. The appliance reports OperationState "Ready" also while it is switched off
 * (28.11.2026), so on/off comes from PowerState.
 */
export function phase(p: { connected: unknown; power: unknown; operation: unknown }): Phase {
    if (p.connected === false) {
        return 'offline';
    }
    const op = enumTail(p.operation);
    if (op === 'Run' || op === 'Pause' || op === 'Aborting') {
        return 'laeuft';
    }
    if (op === 'DelayedStart') {
        return 'geplant';
    }
    if (op === 'Finished') {
        return 'fertig';
    }
    if (op === 'Error' || op === 'ActionRequired') {
        return 'fehler';
    }
    return enumTail(p.power) === 'On' ? 'an' : 'aus';
}

export const PHASE_TEXT: Record<Phase, string> = {
    offline: 'nicht verbunden',
    aus: 'aus',
    an: 'an',
    geplant: 'Start geplant',
    laeuft: 'läuft',
    fertig: 'fertig',
    fehler: 'Fehler',
};

/** green = status-on look */
export function phaseActive(ph: Phase): boolean {
    return ph === 'laeuft' || ph === 'geplant' || ph === 'fertig';
}

/** dot colour in the popup head: green on/active, red off/offline/error */
export function phaseDot(ph: Phase): 'ok' | 'bad' {
    return ph === 'aus' || ph === 'offline' || ph === 'fehler' ? 'bad' : 'ok';
}

/**
 * seconds left, counted down from the last report (the adapter updates the value only now and then);
 * undefined when the value is missing
 */
export function secondsLeft(val: unknown, ts: number | undefined, now: number): number | undefined {
    if (typeof val !== 'number' || !Number.isFinite(val) || val < 0) {
        return undefined;
    }
    const passed = ts ? Math.max(0, (now - ts) / 1000) : 0;
    return Math.max(0, Math.round(val - passed));
}

/** 6000 s -> "1:40", 300 s -> "5 min", under a minute -> "1 min" */
export function fmtDuration(s: number): string {
    const m = Math.max(1, Math.ceil(s / 60));
    return m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}` : `${m} min`;
}

export function fmtClock(ms: number): string {
    const d = new Date(ms);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

const WEEKDAYS = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

/** time of a past event: "13:19" today, "gestern 13:19", within a week "Mo 13:19", else "21.11. 13:19" */
export function fmtWhen(ms: number, now: number): string {
    const d = new Date(ms);
    const day = (t: number): number => {
        const x = new Date(t);
        return new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    };
    const days = Math.round((day(now) - day(ms)) / 86_400_000);
    if (days <= 0) {
        return fmtClock(ms);
    }
    if (days === 1) {
        return `gestern ${fmtClock(ms)}`;
    }
    if (days < 7) {
        return `${WEEKDAYS[d.getDay()]} ${fmtClock(ms)}`;
    }
    return `${d.getDate()}.${d.getMonth() + 1}. ${fmtClock(ms)}`;
}

/**
 * switched on, program chosen, not started: the appliance shows when it would be finished if started
 * now (now + program duration, 28.11.: Kurz 60° = 6000 s -> "fertig um 22:13" on the display)
 */
export function plannedEnd(duration: unknown, now: number): number | undefined {
    return typeof duration === 'number' && Number.isFinite(duration) && duration > 0
        ? now + duration * 1000
        : undefined;
}

/** progress 0–100 for the ring; out-of-range values count as 0 */
export function progressPct(val: unknown): number {
    return typeof val === 'number' && Number.isFinite(val) ? Math.max(0, Math.min(100, Math.round(val))) : 0;
}

/** hints that are present, in fixed order */
export function activeHints(values: Partial<Record<Hint, unknown>>): Hint[] {
    return HINTS.filter(h => values[h] === true);
}

/** hint shown on the tile at time now (several change every HINT_CHANGE_MS) */
export function shownHint(hints: Hint[], now: number): Hint | null {
    return hints.length ? hints[Math.floor(now / HINT_CHANGE_MS) % hints.length] : null;
}

/** names of the switched-on options */
export function activeOptions(values: Record<string, unknown>): string[] {
    return OPTIONS.filter(([k]) => values[k] === true).map(([, n]) => n);
}

/** second line on the tile */
export function tileSub(
    ph: Phase,
    p: { left?: number; startIn?: number; finishedAt?: number },
): { pre: string; value: string } | null {
    switch (ph) {
        case 'laeuft':
            return p.left !== undefined ? { pre: 'noch', value: fmtDuration(p.left) } : { pre: '', value: 'läuft' };
        case 'geplant':
            return p.startIn !== undefined
                ? { pre: 'Start in', value: fmtDuration(p.startIn) }
                : { pre: '', value: 'geplant' };
        case 'fertig':
            return p.finishedAt ? { pre: 'fertig', value: fmtClock(p.finishedAt) } : { pre: '', value: 'fertig' };
        case 'an':
        case 'aus':
        case 'fehler':
            return { pre: '', value: PHASE_TEXT[ph] };
        default:
            return null;
    }
}
