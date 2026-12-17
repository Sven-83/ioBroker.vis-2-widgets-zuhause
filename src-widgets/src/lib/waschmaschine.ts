/*
 * Washing machine (Home Connect, adapter homeconnect): pure helpers for the widget ZuhauseWaschmaschine.
 * The widget never writes to the appliance: it writes a start wish (JSON) to <basis>.start and the
 * ioBroker script "waschmaschine" selects, sets, starts and reads back (Spec homeconnect-waschmaschine v3).
 * Weg A (Sven 10.12.2026): extras are chosen at the device; the tablet shows them and takes over the
 * device's choice. Programs outside the API list can only be started at the device (test 11.12.2026).
 */
import { enumTail, fmtClock, secondsLeft } from './spuelmaschine';

export { enumTail, fmtClock, secondsLeft };

export const PROGRAM_PREFIX = 'LaundryCare.Washer.Program.';
const OPT = 'programs.active.options.';

/** data points below the device (homeconnect.0.<haId>) */
export const DP = {
    connected: 'general.connected',
    operation: 'status.BSH_Common_Status_OperationState',
    door: 'status.BSH_Common_Status_DoorState',
    remoteStart: 'status.BSH_Common_Status_RemoteControlStartAllowed',
    selected: 'programs.selected.BSH_Common_Root_SelectedProgram',
    active: 'programs.active.BSH_Common_Root_ActiveProgram',
    remaining: `${OPT}BSH_Common_Option_RemainingProgramTime`,
    progress: `${OPT}BSH_Common_Option_ProgramProgress`,
    finishIn: `${OPT}BSH_Common_Option_FinishInRelative`,
} as const;

export const TEMP = 'LaundryCare_Washer_Option_Temperature';
export const SPIN = 'LaundryCare_Washer_Option_SpinSpeed';
export const EST = 'BSH_Common_Option_EstimatedTotalProgramTime';

/** extras (shown only, chosen at the device): key, button text, option name, values of a list option */
export interface Extra {
    k: string;
    n: string;
    api: string;
    list?: Record<string, string>;
}
export const EXTRAS: Extra[] = [
    { k: 'speed', n: 'SpeedPerfect', api: 'LaundryCare_Common_Option_SpeedPerfect' },
    { k: 'silent', n: 'Leise', api: 'LaundryCare_Common_Option_SilentMode' },
    { k: 'prewash', n: 'Vorwäsche', api: 'LaundryCare_Washer_Option_Prewash' },
    {
        k: 'stains',
        n: 'Flecken',
        api: 'LaundryCare_Washer_Option_Stains',
        // enum names not read yet (no stain chosen so far) – unknown ones show their own name
        list: {
            Blood: 'Blut',
            Grass: 'Gras',
            RedWine: 'Rotwein',
            Sweat: 'Schweiß',
            Butter: 'Butter/Öl',
            Tomato: 'Tomate',
        },
    },
    { k: 'soak', n: 'Einweichen', api: 'LaundryCare_Washer_Option_Soak' },
    {
        k: 'rinse',
        n: 'Spülen +',
        api: 'LaundryCare_Washer_Option_RinsePlus',
        list: { Plus1: '1', Plus2: '2', Plus3: '3' },
    },
    { k: 'water', n: 'Wasser +', api: 'LaundryCare_Washer_Option_WaterPlus' },
    { k: 'intens', n: 'Intensiv +', api: 'LaundryCare_Washer_Option_IntensivePlus' },
    { k: 'iron', n: 'Bügelleicht', api: 'LaundryCare_Washer_Option_LessIroning' },
    { k: 'hold', n: 'Spülstopp', api: 'LaundryCare_Washer_Option_RinseHold' },
    { k: 'mini', n: 'Kleine Menge', api: 'LaundryCare_Washer_Option_MiniLoad' },
];

export interface Prog {
    /** program key after LaundryCare.Washer.Program. */
    k: string;
    /** button text */
    n: string;
    /** startable from the tablet (in /programs/available) */
    api: boolean;
    /** temperatures (enum tails), [] = none */
    t: string[];
    tDef: string | null;
    /** default spin (enum tail), highest spin in rpm (0 = none) */
    s: string;
    sMax: number;
    /** duration in s (EstimatedTotalProgramTime, read 08.12.) */
    d: number;
    /** extras the device offers for this program */
    only: string[];
}

const C = ['Cold', 'GC20', 'GC30', 'GC40'];
const ALL = EXTRAS.map(e => e.k);
const FEIN = ['silent', 'prewash', 'stains', 'soak', 'rinse', 'water', 'iron', 'hold', 'mini'];
/** Spec §2 – same table as the script (keys, temperatures, highest spin) */
export const PROGS: Prog[] = [
    {
        k: 'Cotton.Eco4060',
        n: 'Eco 40-60',
        api: true,
        t: ['Auto'],
        tDef: 'Auto',
        s: 'RPM1400',
        sMax: 1400,
        d: 13560,
        only: ['speed', 'hold'],
    },
    {
        k: 'Cotton',
        n: 'Baumwolle',
        api: true,
        t: [...C, 'GC60', 'GC90'],
        tDef: 'GC40',
        s: 'RPM1400',
        sMax: 1400,
        d: 10740,
        only: ALL,
    },
    {
        k: 'EasyCare',
        n: 'Pflegeleicht',
        api: true,
        t: [...C, 'GC60'],
        tDef: 'GC40',
        s: 'RPM1200',
        sMax: 1400,
        d: 8940,
        only: ALL,
    },
    {
        k: 'Mix',
        n: 'Schnell/Mix',
        api: true,
        t: [...C, 'GC60'],
        tDef: 'GC40',
        s: 'RPM1400',
        sMax: 1400,
        d: 3600,
        only: ALL,
    },
    { k: 'DelicatesSilk', n: 'Fein/Seide', api: true, t: C, tDef: 'GC30', s: 'RPM800', sMax: 800, d: 3600, only: FEIN },
    {
        k: 'Wool',
        n: 'Wolle',
        api: true,
        t: C,
        tDef: 'GC30',
        s: 'RPM800',
        sMax: 800,
        d: 2400,
        only: ['silent', 'hold', 'mini'],
    },
    {
        k: 'DarkWash',
        n: 'Pflegeleicht Plus',
        api: true,
        t: C,
        tDef: 'GC30',
        s: 'RPM800',
        sMax: 1200,
        d: 4740,
        only: ALL,
    },
    {
        k: 'SportFitness',
        n: 'Sportswear',
        api: true,
        t: C,
        tDef: 'GC30',
        s: 'RPM800',
        sMax: 800,
        d: 2580,
        only: ALL.filter(x => x !== 'speed'),
    },
    {
        k: 'Super153045.Super1530',
        n: 'Extra Kurz 15/30',
        api: true,
        t: C,
        tDef: 'GC30',
        s: 'RPM800',
        sMax: 1200,
        d: 1800,
        only: ['speed', 'silent', 'rinse', 'hold'],
    },
    {
        k: 'Sensitive',
        n: 'Hygiene Plus',
        api: true,
        t: ['GC30', 'GC40', 'GC60'],
        tDef: 'GC60',
        s: 'RPM1200',
        sMax: 1400,
        d: 9660,
        only: ALL.filter(x => x !== 'mini'),
    },
    {
        k: 'Steaming.Steaming',
        n: 'Dampf',
        api: false,
        t: [],
        tDef: null,
        s: 'Off',
        sMax: 0,
        d: 1380,
        only: ['speed', 'mini'],
    },
    {
        k: 'Rinse',
        n: 'Spülen',
        api: false,
        t: C,
        tDef: 'GC30',
        s: 'RPM1200',
        sMax: 1400,
        d: 1320,
        only: ['silent', 'hold', 'mini'],
    },
    {
        k: 'Spin.SpinDrain',
        n: 'Schleudern',
        api: false,
        t: [],
        tDef: null,
        s: 'RPM1200',
        sMax: 1400,
        d: 780,
        only: ['iron'],
    },
    {
        k: 'DrumClean',
        n: 'Trommel\u00adreinigung',
        api: true,
        t: ['GC70'],
        tDef: 'GC70',
        s: 'RPM1200',
        sMax: 1200,
        d: 4200,
        only: ['silent'],
    },
    {
        k: 'Towels',
        n: 'Handtücher',
        api: true,
        t: ['GC30', 'GC40', 'GC60', 'GC90'],
        tDef: 'GC60',
        s: 'RPM1200',
        sMax: 1400,
        d: 11280,
        only: ALL,
    },
    {
        k: 'Curtains',
        n: 'Gardinen',
        api: true,
        t: C,
        tDef: 'GC30',
        s: 'RPM400',
        sMax: 800,
        d: 5460,
        only: ALL.filter(x => x !== 'iron' && x !== 'mini'),
    },
    {
        k: 'ShirtsBlouses',
        n: 'Hemden/\u200bBlusen',
        api: true,
        t: [...C, 'GC60'],
        tDef: 'GC40',
        s: 'RPM800',
        sMax: 800,
        d: 3960,
        only: ALL.filter(x => x !== 'speed'),
    },
    {
        k: 'Outdoor',
        n: 'Funktions\u00adtextilien',
        api: true,
        t: C,
        tDef: 'GC30',
        s: 'RPM800',
        sMax: 800,
        d: 4320,
        only: ['silent', 'stains', 'rinse', 'water', 'intens', 'hold', 'mini'],
    },
    {
        k: 'DownDuvet.Down',
        n: 'Daunen',
        api: false,
        t: C,
        tDef: 'GC40',
        s: 'RPM1000',
        sMax: 1000,
        d: 5340,
        only: ['rinse', 'water', 'intens', 'hold'],
    },
    {
        k: 'DelicatesSilk.DelicatesSilk.DelicatesSilkMP',
        n: 'Fein/Seide (App)',
        api: false,
        t: C,
        tDef: 'GC30',
        s: 'RPM800',
        sMax: 800,
        d: 2340,
        only: FEIN,
    },
];
export const SPINS = ['Off', 'RPM400', 'RPM600', 'RPM800', 'RPM1000', 'RPM1200', 'RPM1400'];

export function rpm(s: string): number {
    return s === 'Off' ? 0 : Number(s.replace('RPM', '')) || 0;
}

/** "LaundryCare.Washer.Program.Cotton.Eco4060" -> "Cotton.Eco4060" */
export function progKey(full: unknown): string {
    const s = typeof full === 'string' ? full : '';
    return s.startsWith(PROGRAM_PREFIX) ? s.slice(PROGRAM_PREFIX.length) : '';
}

export function progOf(key: string): Prog | undefined {
    return PROGS.find(p => p.k === key);
}

/** name for people, without soft hyphens */
export function programName(full: unknown): string {
    const key = progKey(full);
    const p = progOf(key);
    return p ? p.n.replace(/[\u00ad\u200b]/g, '') : enumTail(full) || '–';
}

/** adapter folder of the selected options: last part of the key */
export function folderOf(key: string): string {
    return key.split('.').pop() ?? key;
}

export function tempText(t: string | null | undefined): string {
    if (!t) {
        return '–';
    }
    if (t === 'Cold') {
        return 'Kalt';
    }
    if (t === 'Auto') {
        return 'Auto';
    }
    const m = /^GC(\d+)$/.exec(t);
    return m ? `${m[1]} °C` : t;
}

export function spinText(s: string | null | undefined): string {
    if (!s) {
        return '–';
    }
    return s === 'Off' ? 'Aus' : String(rpm(s));
}

/** spins of a program, up to its highest */
export function spinsOf(p: Prog): string[] {
    return p.sMax ? SPINS.filter(s => rpm(s) <= p.sMax) : [];
}

/** one step in a list, clamped; unknown current value starts at the default / first */
export function stepIn(list: string[], cur: string | null, dir: 1 | -1): string | null {
    if (!list.length) {
        return null;
    }
    const i = cur === null ? -1 : list.indexOf(cur);
    if (i < 0) {
        return list[0];
    }
    return list[Math.max(0, Math.min(list.length - 1, i + dir))];
}

/** extra value -> text on the chip, or null when off */
export function extraText(e: Extra, val: unknown): string | null {
    if (val === undefined || val === null || val === false || val === '') {
        return null;
    }
    if (val === true) {
        return e.n;
    }
    const t = enumTail(val);
    if (!t || t === 'Off' || t === 'None') {
        return null;
    }
    return `${e.n} ${e.list?.[t] ?? t}`;
}

/** switched-on extras of the device as texts (for the start button note and the run view) */
export function extrasOn(values: Record<string, unknown>): string[] {
    return EXTRAS.map(e => extraText(e, values[e.api])).filter((x): x is string => !!x);
}

export type Phase = 'offline' | 'aus' | 'an' | 'startet' | 'geplant' | 'laeuft' | 'fertig' | 'fehler' | 'gestoppt';

/** tile phase, like oven/dishwasher; scriptStatus fehler/startet win while they last */
export function phase(p: { connected: unknown; operation: unknown; scriptStatus: unknown }): Phase {
    if (p.connected === false) {
        return 'offline';
    }
    if (p.scriptStatus === 'fehler') {
        return 'gestoppt';
    }
    if (p.scriptStatus === 'startet') {
        return 'startet';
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
    return op === 'Inactive' || op === '' ? 'aus' : 'an';
}

export const PHASE_TEXT: Record<Phase, string> = {
    offline: 'nicht verbunden',
    aus: 'aus',
    an: 'an',
    startet: 'startet',
    geplant: 'Start geplant',
    laeuft: 'läuft',
    fertig: 'fertig',
    fehler: 'Fehler',
    gestoppt: 'gestoppt',
};

export const OP_TEXT: Record<string, string> = {
    Inactive: 'aus',
    Ready: 'bereit',
    DelayedStart: 'Startvorwahl',
    Run: 'läuft',
    Pause: 'pausiert',
    Finished: 'fertig',
    Error: 'Fehler',
    ActionRequired: 'Aktion nötig',
    Aborting: 'bricht ab',
};

export function phaseActive(ph: Phase): boolean {
    return ph === 'laeuft' || ph === 'geplant' || ph === 'fertig' || ph === 'startet';
}

/**
 * progress 0–100 for the rings. The washer's own ProgramProgress counts cleanly 0 → 100 (recording 16.12.2026);
 * EstimatedTotalProgramTime is NOT the whole duration while running (it counts down like the time left), so
 * time left / total gave ~1 %. The adapter reports 100 for a moment at the start and at the stop (11.12.)
 * -> 100 only counts in the last minute, otherwise the ring falls back to time left / total.
 */
export function progressOf(op: string, left: number | undefined, total: number | undefined, reported: unknown): number {
    if (op === 'Finished') {
        return 100;
    }
    if (op !== 'Run' && op !== 'Pause' && op !== 'ActionRequired') {
        return 0;
    }
    if (typeof reported === 'number' && reported >= 0 && reported < 100) {
        return Math.round(reported);
    }
    if (reported === 100 && left !== undefined && left <= 60) {
        return 99;
    }
    if (left !== undefined && total && total > left) {
        return Math.max(0, Math.min(99, Math.round((1 - left / total) * 100)));
    }
    return 0;
}

/**
 * Knitterschutz (recording 16.12.2026): 15 min after "Finished" the washer reports Run again for 30 min and then
 * Finished a second time, without a new program and without the door being opened. The script marks it with
 * status "knitterschutz"; the widget shows the wash as finished meanwhile.
 */
export function shownOp(op: string, scriptStatus: unknown): string {
    return scriptStatus === 'knitterschutz' && (op === 'Run' || op === 'Pause') ? 'Finished' : op;
}

/** time the wash finished: the script's fertigUm (first Finished) when it belongs to this end (≤ 3 h before) */
export function finishedAtOf(opTs: number | undefined, fertigUm: unknown): number | undefined {
    if (opTs === undefined) {
        return undefined;
    }
    const f = typeof fertigUm === 'number' ? fertigUm : NaN;
    return f > 0 && f <= opTs + 5_000 && opTs - f < 3 * 3_600_000 ? f : opTs;
}

/** estimated phase of the wash from the progress (the washer's ProcessPhase is not reliable, 07.12.) */
export const WASH_PHASES = ['Waschen', 'Spülen', 'Schleudern'];
export function washPhase(pct: number): number {
    return pct < 70 ? 0 : pct < 88 ? 1 : 2;
}

/** time left on the tile: minutes / h:mm */
export function fmtLeft(s: number): string {
    const m = Math.max(1, Math.ceil(s / 60));
    return m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} h` : `${m} min`;
}

// ---------------------------------------------------------------- time of the start ("Zeitpunkt")

export const PRESET_HOURS = [6, 7, 8, 12, 17, 18, 20];
export const STEP_MIN = 15;
export const DAY_MS = 86_400_000;
const MIN = 60_000;

/** next time the clock shows h:00 (today when still ahead, else tomorrow) */
export function nextAt(hour: number, now: number): number {
    const d = new Date(now);
    d.setHours(hour, 0, 0, 0);
    return d.getTime() > now ? d.getTime() : d.getTime() + DAY_MS;
}

export function dayLabel(ms: number, now: number): 'heute' | 'morgen' {
    return new Date(ms).toDateString() === new Date(now).toDateString() ? 'heute' : 'morgen';
}

/** allowed target times: end at least now + duration, at most 24 h ahead (FinishInRelative ≤ 86400 s) */
export function targetRange(mode: 'end' | 'start', durMs: number, now: number): [number, number] {
    return mode === 'end' ? [now + durMs, now + DAY_MS] : [now, now + DAY_MS - durMs];
}

/** the end for a chosen target (end time or start time) */
export function endOf(mode: 'end' | 'start', target: number, durMs: number): number {
    return mode === 'end' ? target : target + durMs;
}

/** preset hour -> target time that fits, or null (grey) */
export function presetTarget(hour: number, mode: 'end' | 'start', durMs: number, now: number): number | null {
    const [lo, hi] = targetRange(mode, durMs, now);
    for (const t of [nextAt(hour, now), nextAt(hour, now) + DAY_MS]) {
        if (t >= lo && t <= hi) {
            return t;
        }
    }
    return null;
}

/** ±15 min on the target, snapped to the quarter hour; below the range = back to "sofort" (null) */
export function stepTarget(
    target: number | null,
    dir: 1 | -1,
    mode: 'end' | 'start',
    durMs: number,
    now: number,
): number | null {
    const [lo, hi] = targetRange(mode, durMs, now);
    const q = STEP_MIN * MIN;
    let t: number;
    if (target === null) {
        if (dir < 0) {
            return null;
        }
        t = Math.ceil(lo / q) * q;
    } else {
        t = dir > 0 ? Math.floor(target / q) * q + q : Math.ceil(target / q) * q - q;
    }
    if (t < lo) {
        return null;
    }
    return Math.min(hi, t);
}

/** a wished end that has passed (or comes before now + duration) means "start now" */
export function effectiveEnd(endAt: number, durMs: number, now: number): number {
    return endAt && endAt >= now + durMs ? endAt : 0;
}

// ---------------------------------------------------------------- wish / blockers

export interface Sel {
    key: string;
    temp: string | null;
    spin: string | null;
    /** wished end (ms), 0 = now */
    endAt: number;
    mode: 'end' | 'start';
    /** values taken over from the device (extras stay) */
    fromDev: boolean;
}

export interface Wish {
    key: string;
    temp: string | null;
    spin: string | null;
    ende: number;
}

/** selection for a program chosen on the tablet: its defaults */
export function selFor(key: string, mode: 'end' | 'start' = 'end'): Sel {
    const p = progOf(key);
    return { key, temp: p?.tDef ?? null, spin: p && p.sMax ? p.s : null, endAt: 0, mode, fromDev: false };
}

/** selection taken over from the device: program, temperature and spin as chosen there */
export function selFromDevice(
    dev: { key: string; temp: string | null; spin: string | null },
    mode: 'end' | 'start' = 'end',
): Sel {
    const p = progOf(dev.key);
    if (!p) {
        return selFor(PROGS[1].k, mode);
    }
    const temp = dev.temp && p.t.includes(dev.temp) ? dev.temp : p.tDef;
    const spin = p.sMax ? (dev.spin && spinsOf(p).includes(dev.spin) ? dev.spin : p.s) : null;
    return { key: p.k, temp, spin, endAt: 0, mode, fromDev: true };
}

export function wishOf(sel: Sel, durMs: number, now: number): Wish {
    return { key: sel.key, temp: sel.temp, spin: sel.spin, ende: effectiveEnd(sel.endAt, durMs, now) };
}

/** why the start button is grey, or '' */
export function startBlocked(p: {
    phase: Phase;
    op: string;
    remoteStart: unknown;
    door: unknown;
    prog?: Prog;
}): string {
    if (p.phase === 'offline') {
        return 'Keine Verbindung zur Waschmaschine';
    }
    if (p.phase === 'startet') {
        return 'Ein Start wird gerade geprüft';
    }
    if (p.op === 'Inactive') {
        return 'Waschmaschine ist aus – am Gerät einschalten';
    }
    if (p.prog && !p.prog.api) {
        return `${p.prog.n.replace(/[\u00ad\u200b]/g, '')} lässt sich nur am Gerät starten (Home Connect erlaubt es nicht)`;
    }
    if (enumTail(p.door) === 'Open') {
        return 'Tür ist offen – erst schließen';
    }
    if (p.remoteStart !== true) {
        return 'Fernstart nicht freigegeben: an der Maschine die Fernstart-Taste drücken';
    }
    return '';
}

// ---------------------------------------------------------------- Wartung (script "waschmaschine")

export const CARE = [
    { k: 'trommel', n: 'Trommel\u00adreinigung' },
    { k: 'sieb', n: 'Flusensieb' },
    { k: 'pumpe', n: 'Laugen\u00adpumpe' },
    { k: 'schublade', n: 'Waschmittel\u00adschublade' },
    { k: 'dichtung', n: 'Tür\u00addichtung' },
] as const;
export type CareKey = (typeof CARE)[number]['k'];

export interface CareItem {
    k: CareKey;
    n: string;
    faellig: boolean;
    /** auto: drum clean (no "Erledigt", resets when the program finishes) */
    auto: boolean;
    text: string;
    /** 0–1 for the bar */
    frac: number;
    known: boolean;
}

/** <basis>.wartung (JSON of the script) -> five cards; missing or broken JSON -> unknown cards */
export function careItems(json: unknown, now: number): CareItem[] {
    let w: Record<string, { n?: number; max?: number; letzte?: number; tage?: number; faellig?: boolean }> = {};
    try {
        w = typeof json === 'string' && json ? JSON.parse(json) : {};
    } catch {
        w = {};
    }
    return CARE.map(({ k, n }) => {
        const x = w[k];
        if (!x) {
            return { k, n, faellig: false, auto: k === 'trommel', text: '–', frac: 0, known: false };
        }
        if (k === 'trommel') {
            const max = x.max || 60;
            const cnt = x.n ?? 0;
            return {
                k,
                n,
                faellig: !!x.faellig,
                auto: true,
                text: `${cnt} / ${max} Wäschen`,
                frac: Math.min(1, cnt / max),
                known: true,
            };
        }
        const span = (x.tage || 30) * DAY_MS;
        const age = now - (x.letzte || now);
        const left = Math.ceil((span - age) / DAY_MS);
        return {
            k,
            n,
            faellig: !!x.faellig,
            auto: false,
            text: left <= 0 ? 'fällig' : left === 1 ? 'morgen' : `in ${left} Tagen`,
            frac: Math.max(0, Math.min(1, age / span)),
            known: true,
        };
    });
}

/** due hints shown on the tile; several change every 3 s (like the dishwasher) */
export const HINT_CHANGE_MS = 3000;
export function shownCare(items: CareItem[], now: number): CareItem | null {
    const due = items.filter(i => i.faellig);
    return due.length ? due[Math.floor(now / HINT_CHANGE_MS) % due.length] : null;
}

/** the planned tile changes every 4 s between "Start HH:MM" and "fertig HH:MM" (Sven 07.12.) */
export const PLANNED_CHANGE_MS = 4000;

/** while choosing, the popup closes only after 60 s without a touch (like the oven) */
export const POPUP_IDLE_MS = 60_000;
/** "Abbrechen" has to be pressed twice within this time */
export const ABORT_ARM_MS = 4000;

/**
 * Options folder to watch: an unknown selection ("" right after a re-subscribe, when the watcher has
 * cleared its values) keeps the folder, otherwise every re-subscribe would count as a change (loop 11.12.2026).
 */
export function folderToWatch(selected: string, watched: string): string {
    return selected || watched;
}

/** true only for a known selection that differs from the watched folder */
export function folderChanged(selected: string, watched: string): boolean {
    return selected !== '' && selected !== watched;
}

/**
 * Tile hint "Fernstart drücken": the machine is on, the door is closed, but remote start is off.
 * Bosch switches remote start off whenever the door is opened (seen 11.12.2026), so after loading it
 * has to be pressed at the device again. Only an explicit false counts (unknown = no hint).
 */
export function remoteStartHint(ph: Phase, door: unknown, remoteStart: unknown): boolean {
    return ph === 'an' && enumTail(door) === 'Closed' && remoteStart === false;
}
