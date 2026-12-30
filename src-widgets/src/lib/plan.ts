/*
 * Pure logic of the floor plan widgets (hand-over section 11): device list, pin states, taps,
 * glow/tint per zone, summaries of the side panel. No React, no VIS; covered by plan.test.ts.
 *
 * Coordinates are in the units of the SVG viewBox, so the values of the drafts (LAMPS, SOCK, DEV ...)
 * can be taken over unchanged.
 */
import type { ScheibeZustand } from './melderform';
import { formatValue, isOn, lowBattery, noReception } from './model';
import type { SymbolBild } from './symbole';

export const DEVICE_TYPES = [
    'lampe',
    'dimmer',
    'steckdose',
    'rollo',
    'fenster',
    'tuer',
    'tor',
    'glasbruch',
    'rauchmelder',
    'sirene',
    'bewegung',
    'wasser',
    'thermometer',
    'geraet',
] as const;
export type DeviceType = (typeof DEVICE_TYPES)[number];

export interface PlanDevice {
    typ: DeviceType;
    /** shown in lists and popups; empty = room name */
    name: string;
    /** room id = id of the room polygon in the SVG */
    raum: string;
    x: number;
    y: number;
    /** main data point: on/off, open/closed, triggered, value */
    oid: string;
    /** write target if it differs from oid */
    oidSchreiben?: string;
    /** dimmer level 0-100 */
    oidHelligkeit?: string;
    /** blind position 0-100 (100 = open, see invertieren) */
    oidPosition?: string;
    /** blind is moving (slats animation) */
    oidFaehrt?: string;
    /**
     * blind: base of the rollo script (e.g. 0_userdata.0.rollo.r1); then position, moving, target and the
     * calibration come from its data points and oidPosition/oidFaehrt/invertieren are not needed
     */
    rollo?: string;
    /** smoke detector: own detection (has priority) */
    oidRauch?: string;
    /** smoke detector: driven as siren by the alarm adapter */
    oidSirene?: string;
    /** window: contact at the bottom of the same sash (oid = top); only the top open = tilted */
    oidUnten?: string;
    oidEmpfangUnten?: string;
    oidBatterieUnten?: string;
    oidEmpfang?: string;
    empfangGrenze?: number;
    oidBatterie?: string;
    batterieGrenze?: number;
    /** contacts: true = closed; blinds: 0 = open */
    invertieren?: boolean;
    /** icon of the register instead of the type icon (geraet: washing machine ...) */
    icon?: string;
    einheit?: string;
    nachkomma?: number;
}

export type ValueOf = (oid: string | undefined) => unknown;

/** Reads the JSON list of the editor; tolerant: wrong entries are skipped and reported */
export function parseDevices(json: unknown): { devices: PlanDevice[]; errors: string[] } {
    const errors: string[] = [];
    let raw: unknown = json;
    if (typeof json === 'string') {
        if (!json.trim()) {
            return { devices: [], errors };
        }
        try {
            raw = JSON.parse(json);
        } catch (e) {
            return { devices: [], errors: [`JSON: ${(e as Error).message}`] };
        }
    }
    if (!Array.isArray(raw)) {
        return { devices: [], errors: ['JSON: Liste [ … ] erwartet'] };
    }
    const devices: PlanDevice[] = [];
    raw.forEach((item: unknown, i) => {
        const d = item as Partial<PlanDevice> | null;
        if (!d || typeof d !== 'object') {
            errors.push(`#${i + 1}: kein Objekt`);
            return;
        }
        if (!DEVICE_TYPES.includes(d.typ as DeviceType)) {
            errors.push(`#${i + 1}: unbekannter typ "${String(d.typ)}"`);
            return;
        }
        const x = Number(d.x);
        const y = Number(d.y);
        if (!Number.isFinite(x) || !Number.isFinite(y)) {
            errors.push(`#${i + 1}: x/y fehlen`);
            return;
        }
        devices.push({
            ...d,
            typ: d.typ as DeviceType,
            name: d.name || '',
            raum: d.raum || '',
            x,
            y,
            oid: d.oid || '',
        });
    });
    return { devices, errors };
}

/** Every data point of a device (for subscriptions) */
export function deviceOids(d: PlanDevice): string[] {
    return [
        d.oid,
        d.oidSchreiben,
        d.oidHelligkeit,
        d.oidPosition,
        d.oidFaehrt,
        d.oidRauch,
        d.oidSirene,
        d.oidUnten,
        d.oidEmpfangUnten,
        d.oidBatterieUnten,
        d.oidEmpfang,
        d.oidBatterie,
        ...scriptOids(d),
    ].filter((id): id is string => !!id);
}

// ---------------------------------------------------------------- rollo script (calibration, live position)

/** Data points of the rollo script for one blind */
export interface BlindScript {
    /** visible % 0 (closed) - 100 (open), live; writing (ack false) drives */
    position: string;
    faehrt: string;
    /** visible target while moving */
    ziel: string;
    /** Shelly position 0-100 */
    roh: string;
    /** JSON { "25": x, "50": y, "75": z }, "" = linear */
    kurve: string;
    /** drive in Shelly % (calibration) */
    kalibrieren: string;
}

export function blindScript(d: PlanDevice): BlindScript | null {
    const base = (d.rollo || '').trim().replace(/\.+$/, '');
    if (d.typ !== 'rollo' || !base) {
        return null;
    }
    return {
        position: `${base}.position`,
        faehrt: `${base}.faehrt`,
        ziel: `${base}.ziel`,
        roh: `${base}.roh`,
        kurve: `${base}.kurve`,
        kalibrieren: `${base}.kalibrieren.ziel`,
    };
}

function scriptOids(d: PlanDevice): string[] {
    const s = blindScript(d);
    return s ? [s.position, s.faehrt, s.ziel, s.roh, s.kurve] : [];
}

export const CURVE_POINTS = [25, 50, 75] as const;
export type CurvePoint = (typeof CURVE_POINTS)[number];
/** calibration: Shelly % for the visible points 25/50/75 (missing = not calibrated) */
export type Curve = Partial<Record<CurvePoint, number>>;

/** Reads the curve of the script; anything invalid gives an empty (linear) curve, like the script does */
export function parseCurve(raw: unknown): Curve {
    let obj: unknown = raw;
    if (typeof raw === 'string') {
        if (!raw.trim()) {
            return {};
        }
        try {
            obj = JSON.parse(raw);
        } catch {
            return {};
        }
    }
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
        return {};
    }
    const c: Curve = {};
    for (const p of CURVE_POINTS) {
        const n = (obj as Record<string, unknown>)[String(p)];
        if (typeof n === 'number' && Number.isFinite(n) && n > 0 && n < 100) {
            c[p] = Math.round(n);
        }
    }
    return curveValid(c) ? c : {};
}

/** Knots incl. 0/0 and 100/100: [visible, Shelly] */
export function curveKnots(c: Curve): [number, number][] {
    const k: [number, number][] = [[0, 0]];
    for (const p of CURVE_POINTS) {
        if (c[p] !== undefined) {
            k.push([p, c[p]]);
        }
    }
    k.push([100, 100]);
    return k;
}

/** Shelly values must rise from point to point (and lie between 0 and 100) */
export function curveValid(c: Curve): boolean {
    const k = curveKnots(c);
    return k.every((x, i) => i === 0 || (x[1] > k[i - 1][1] && x[1] <= 100));
}

function interpolate(c: Curve, x: number, from: 0 | 1, to: 0 | 1): number {
    const k = curveKnots(c);
    const v = Math.max(0, Math.min(100, x));
    for (let i = 1; i < k.length; i++) {
        if (v <= k[i][from]) {
            const a = k[i - 1];
            const b = k[i];
            return a[to] + ((v - a[from]) / (b[from] - a[from])) * (b[to] - a[to]);
        }
    }
    return 100;
}

/** visible % -> Shelly % */
export function curveToRaw(c: Curve, visible: number): number {
    return Math.round(interpolate(c, visible, 0, 1));
}

/** Shelly % -> visible % */
export function curveToVisible(c: Curve, raw: number): number {
    return Math.round(interpolate(c, raw, 1, 0));
}

// ---------------------------------------------------------------- state of a device

/** Dimmer level 0-100 (from oidHelligkeit; without it 100 while on) */
export function dimLevel(d: PlanDevice, val: ValueOf): number {
    if (d.oidHelligkeit) {
        const n = Number(val(d.oidHelligkeit));
        return Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : 0;
    }
    return isOn(val(d.oid)) ? 100 : 0;
}

/** Blind position 0 (closed) - 100 (open) */
export function blindPosition(d: PlanDevice, val: ValueOf): number {
    const s = blindScript(d);
    const n = Number(val(s ? s.position : d.oidPosition || d.oid));
    if (!Number.isFinite(n)) {
        return 0;
    }
    const p = Math.max(0, Math.min(100, n));
    // the script always counts 0 = closed
    return d.invertieren && !s ? 100 - p : p;
}

/** Blind is moving (from the script or oidFaehrt) */
export function blindMoving(d: PlanDevice, val: ValueOf): boolean {
    const id = blindScript(d)?.faehrt || d.oidFaehrt;
    return !!id && isOn(val(id));
}

export type FensterZustand = 'zu' | 'gekippt' | 'offen';

/**
 * Window with a contact at the top and one at the bottom: only the top open = tilted. Without a bottom contact,
 * or while that one is unknown or silent, an open window counts as open (never play it down).
 */
export function fensterZustand(d: PlanDevice, val: ValueOf): FensterZustand {
    const open = (oid: string | undefined): boolean => {
        const x = val(oid);
        return d.invertieren ? !isOn(x) : isOn(x);
    };
    const oben = open(d.oid);
    if (d.typ !== 'fenster' || !d.oidUnten) {
        return oben ? 'offen' : 'zu';
    }
    const roh = val(d.oidUnten);
    const unbekannt = roh === undefined || roh === null || roh === '';
    if (!unbekannt && open(d.oidUnten)) {
        return 'offen';
    }
    if (!oben) {
        return 'zu';
    }
    return unbekannt || untenStumm(d, val) ? 'offen' : 'gekippt';
}

function untenStumm(d: PlanDevice, val: ValueOf): boolean {
    return !!d.oidEmpfangUnten && noReception(val(d.oidEmpfangUnten), Number(d.empfangGrenze) || 0);
}

/** Light, socket, device: on; contact: open; detector: triggered */
export function deviceOn(d: PlanDevice, val: ValueOf): boolean {
    switch (d.typ) {
        case 'dimmer':
            return d.oid ? isOn(val(d.oid)) : dimLevel(d, val) > 0;
        case 'rollo':
            return blindPosition(d, val) > 0;
        case 'fenster':
            return fensterZustand(d, val) !== 'zu';
        case 'tuer':
        case 'tor':
            return d.invertieren ? !isOn(val(d.oid)) : isOn(val(d.oid));
        case 'rauchmelder':
            return isOn(val(d.oidRauch || d.oid)) || (!!d.oidSirene && isOn(val(d.oidSirene)));
        default:
            return isOn(val(d.oid));
    }
}

export type PinLook =
    'on' | 'off' | 'ok' | 'neutral' | 'warn' | 'alarm' | 'active' | 'water' | 'open' | 'part' | 'closed';

export interface PinState {
    look: PinLook;
    /** icon name of the register (state variant already chosen) */
    icon: string;
    /** small label at the pin: dimmer %, value, blind position */
    label: string;
    /** blind: closed part 0-100 for the shade inside the pin */
    shade?: number;
    /** animation runs (on, warning, alarm, moving) */
    animate: boolean;
    /** smoke detector: green LED flashes every 4 s while ok */
    led?: boolean;
    /** window: closed, tilted or open */
    fenster?: FensterZustand;
    /** vibration detector: pane whole or cracked */
    scheibe?: ScheibeZustand;
    /** drawn symbol instead of the line icon */
    symbol?: SymbolBild;
    /** text of the alarm state (RAUCH / ALARM / ERSCHÜTTERT / WASSER) */
    alarmText?: string;
}

const TYPE_ICON: Record<DeviceType, { on: string; off: string }> = {
    lampe: { on: 'licht-an', off: 'licht' },
    dimmer: { on: 'licht-an', off: 'licht' },
    steckdose: { on: 'steckdose', off: 'steckdose' },
    rollo: { on: 'jalousie-offen', off: 'jalousie' },
    fenster: { on: 'fenster-offen', off: 'fenster' },
    tuer: { on: 'haustuer-offen', off: 'haustuer' },
    tor: { on: 'garage-offen', off: 'garage' },
    glasbruch: { on: 'glasbruch-alarm', off: 'glasbruch' },
    rauchmelder: { on: 'rauchmelder-alarm', off: 'rauchmelder' },
    sirene: { on: 'sirene-an', off: 'sirene' },
    bewegung: { on: 'bewegung-aktiv', off: 'bewegung' },
    wasser: { on: 'wasser-alarm', off: 'wasser' },
    thermometer: { on: 'thermometer', off: 'thermometer' },
    geraet: { on: 'energie', off: 'energie' },
};

/** Sensors that only report: without reception their last "all fine" value proves nothing */
const SENSOR_TYPES = new Set<DeviceType>(['fenster', 'tuer', 'tor', 'glasbruch', 'rauchmelder', 'bewegung', 'wasser']);

/** A sensor without reception whose last value was harmless: its state is unknown, never "ok" */
export function isSilent(d: PlanDevice, val: ValueOf): boolean {
    return SENSOR_TYPES.has(d.typ) && diagnosis(d, val).noReception && !deviceOn(d, val);
}

/** State of a pin; a silent sensor is grey and still (plus the reception badge), the last warning or alarm stays visible */
export function pinState(d: PlanDevice, val: ValueOf, lang: string): PinState {
    const state = reportedState(d, val, lang);
    state.symbol = symbolOf(d, val, state);
    return isSilent(d, val) && !state.alarmText ? { ...state, look: 'off', animate: false, led: false } : state;
}

function symbolOf(d: PlanDevice, val: ValueOf, s: PinState): SymbolBild | undefined {
    const an = deviceOn(d, val);
    switch (d.typ) {
        case 'tor':
        case 'bewegung':
        case 'sirene':
            return { name: d.typ, an };
        case 'rauchmelder':
            // driven as siren by the alarm: siren picture instead of smoke
            return s.alarmText === 'ALARM'
                ? { name: 'sirene', an: true }
                : { name: 'rauchmelder', an: s.alarmText === 'RAUCH' };
        case 'thermometer': {
            const x = val(d.oid);
            return {
                name: 'thermometer',
                an: false,
                wert: x === null || x === undefined || x === '' ? undefined : Number(x),
            };
        }
        case 'geraet':
            return d.icon === 'waschmaschine' || d.icon === 'trockner' ? { name: d.icon, an } : undefined;
        default:
            return undefined;
    }
}

function reportedState(d: PlanDevice, val: ValueOf, lang: string): PinState {
    const on = deviceOn(d, val);
    const icon = d.icon && d.typ === 'geraet' ? d.icon : TYPE_ICON[d.typ][on ? 'on' : 'off'];
    switch (d.typ) {
        case 'lampe':
        case 'steckdose':
            return { look: on ? 'on' : 'off', icon, label: '', animate: on };
        case 'dimmer': {
            const level = dimLevel(d, val);
            return {
                look: on ? 'on' : 'off',
                icon,
                label: on && d.oidHelligkeit ? `${Math.round(level)} %` : '',
                animate: on,
            };
        }
        case 'rollo': {
            const p = blindPosition(d, val);
            return {
                look: p >= 100 ? 'open' : p <= 0 ? 'closed' : 'part',
                icon,
                label: p <= 0 ? (lang === 'en' ? 'closed' : 'zu') : `${Math.round(p)} %`,
                shade: 100 - p,
                animate: blindMoving(d, val),
            };
        }
        case 'fenster':
            return { look: on ? 'warn' : 'ok', icon, label: '', animate: on, fenster: fensterZustand(d, val) };
        case 'tuer':
        case 'tor':
            return { look: on ? 'warn' : 'ok', icon, label: '', animate: on };
        case 'glasbruch':
            return {
                look: on ? 'alarm' : 'neutral',
                icon,
                label: '',
                animate: on,
                alarmText: on ? 'ERSCHÜTTERT' : undefined,
                scheibe: on ? 'riss' : 'ruhig',
            };
        case 'sirene':
            return {
                look: on ? 'alarm' : 'neutral',
                icon,
                label: '',
                animate: on,
                alarmText: on ? 'ALARM' : undefined,
            };
        case 'rauchmelder': {
            // two alarm states: own detection (smoke) has priority over the siren of the alarm adapter
            const smoke = isOn(val(d.oidRauch || d.oid));
            const siren = !!d.oidSirene && isOn(val(d.oidSirene));
            if (smoke) {
                return { look: 'alarm', icon: 'rauchmelder-alarm', label: '', animate: true, alarmText: 'RAUCH' };
            }
            if (siren) {
                return { look: 'alarm', icon: 'sirene-an', label: '', animate: true, alarmText: 'ALARM' };
            }
            return { look: 'neutral', icon: 'rauchmelder', label: '', animate: true, led: true };
        }
        case 'bewegung':
            return { look: on ? 'active' : 'neutral', icon, label: '', animate: on };
        case 'wasser':
            return {
                look: on ? 'water' : 'neutral',
                icon,
                label: '',
                animate: on,
                alarmText: on ? 'WASSER' : undefined,
            };
        case 'thermometer':
            return {
                look: 'neutral',
                icon,
                label: formatValue(val(d.oid), d.nachkomma ?? 1, d.einheit ?? '°', lang),
                animate: false,
            };
        case 'geraet':
            return { look: on ? 'ok' : 'off', icon, label: '', animate: on };
    }
}

export interface Diagnosis {
    noReception: boolean;
    lowBattery: boolean;
    /** windows with two contacts: which one it is; everything else reports as 'unten' */
    funk: Kontakt[];
    akku: Kontakt[];
}

export type Kontakt = 'oben' | 'unten';

/** Battery-powered types (hand-over section 4); mains devices only get the reception badge */
const BATTERY_TYPES = new Set<DeviceType>([
    'fenster',
    'tuer',
    'glasbruch',
    'rauchmelder',
    'bewegung',
    'wasser',
    'thermometer',
]);

export function diagnosis(d: PlanDevice, val: ValueOf): Diagnosis {
    const erster: Kontakt = d.oidUnten ? 'oben' : 'unten';
    const leer = (id: string | undefined): boolean =>
        BATTERY_TYPES.has(d.typ) && !!id && lowBattery(val(id), d.batterieGrenze ?? 20);
    const funk: Kontakt[] = [];
    const akku: Kontakt[] = [];
    if (d.oidEmpfang && noReception(val(d.oidEmpfang), Number(d.empfangGrenze) || 0)) {
        funk.push(erster);
    }
    if (untenStumm(d, val) && !funk.includes('unten')) {
        funk.push('unten');
    }
    if (leer(d.oidBatterie)) {
        akku.push(erster);
    }
    if (leer(d.oidBatterieUnten) && !akku.includes('unten')) {
        akku.push('unten');
    }
    return { noReception: funk.length > 0, lowBattery: akku.length > 0, funk, akku };
}

/** " (oben)", " (unten)", " (oben + unten)" for windows with two contacts, otherwise empty */
export function kontaktText(d: PlanDevice, stellen: Kontakt[]): string {
    return d.oidUnten && stellen.length ? ` (${stellen.join(' + ')})` : '';
}

// ---------------------------------------------------------------- taps

export type PinAction =
    | { kind: 'write'; oid: string; value: boolean | number }
    | { kind: 'popup'; popup: 'dimmer' | 'rollo' }
    | { kind: 'none' };

/** Short tap: lights/sockets toggle, blind open <-> closed, gate opens/closes; sensors do nothing */
export function tapAction(d: PlanDevice, val: ValueOf): PinAction {
    const on = deviceOn(d, val);
    const target = d.oidSchreiben || d.oid;
    switch (d.typ) {
        case 'lampe':
        case 'steckdose':
            return target ? { kind: 'write', oid: target, value: !on } : { kind: 'none' };
        case 'dimmer':
            if (d.oid || d.oidSchreiben) {
                return { kind: 'write', oid: target, value: !on };
            }
            return d.oidHelligkeit ? { kind: 'write', oid: d.oidHelligkeit, value: on ? 0 : 100 } : { kind: 'none' };
        case 'rollo': {
            const w = blindWrite(d, on ? 0 : 100);
            return w ? { kind: 'write', oid: w.oid, value: w.value } : { kind: 'none' };
        }
        case 'tor':
            // Only with an explicit write data point: the oid of a gate is usually its end switch
            // (a sensor), and a gate must never move by accident. Written value = the wanted state.
            return d.oidSchreiben
                ? { kind: 'write', oid: d.oidSchreiben, value: d.invertieren ? on : !on }
                : { kind: 'none' };
        default:
            return { kind: 'none' };
    }
}

/** Long press (500 ms): only dimmers (brightness) and blinds (height) */
export function longPressPopup(d: PlanDevice): 'dimmer' | 'rollo' | null {
    if (d.typ === 'dimmer' && d.oidHelligkeit) {
        return 'dimmer';
    }
    return d.typ === 'rollo' ? 'rollo' : null;
}

/** Value to write for a blind position (0 closed - 100 open) */
export function blindWrite(d: PlanDevice, pos: number): { oid: string; value: number } | null {
    const p = Math.max(0, Math.min(100, Math.round(pos)));
    const s = blindScript(d);
    if (s) {
        return { oid: s.position, value: p };
    }
    const id = d.oidSchreiben || d.oidPosition || d.oid;
    return id ? { oid: id, value: d.invertieren ? 100 - p : p } : null;
}

// ---------------------------------------------------------------- popups

/** Auto close of the popups (hand-over 11.1): after a quick choice, after the slider, without input */
export const POPUP_CLOSE_MS = { quick: 600, slider: 1200, idle: 5000, kalibrieren: 10 * 60 * 1000 } as const;

// ---------------------------------------------------------------- glow / tint

export interface Glow {
    x: number;
    y: number;
    /** radius in viewBox units */
    r: number;
    /** rgb "242,193,78" */
    rgb: string;
    /** gradient stops: [offset 0-1, alpha] */
    stops: [number, number][];
}

/**
 * Glow of a device inside its zone (hand-over 11.1 "Raum leuchtet", 11.2a tint):
 * light yellow by brightness, open blind daylight, open window / alarm red.
 * Radii follow the drafts (plan 884 px wide), scaled to the viewBox width.
 */
export function deviceGlow(d: PlanDevice, val: ValueOf, viewBoxWidth: number): Glow | null {
    const px = (n: number): number => (n / 884) * viewBoxWidth;
    switch (d.typ) {
        case 'lampe':
        case 'dimmer': {
            if (!deviceOn(d, val)) {
                return null;
            }
            const f = d.typ === 'dimmer' ? dimLevel(d, val) / 100 || 1 : 1;
            const a = 0.16 + 0.36 * f;
            return {
                x: d.x,
                y: d.y,
                r: px(150 + 130 * f),
                rgb: '242,193,78',
                // 5 soft steps 100 / 72 / 42 / 18 / 5 % -> 0
                stops: [
                    [0, a],
                    [0.22, a * 0.72],
                    [0.45, a * 0.42],
                    [0.7, a * 0.18],
                    [0.88, a * 0.05],
                    [1, 0],
                ],
            };
        }
        case 'rollo': {
            const f = blindPosition(d, val) / 100;
            if (f <= 0) {
                return null;
            }
            const r = px(110 + 80 * f);
            return {
                x: d.x,
                y: d.y,
                r,
                rgb: '190,215,245',
                stops: [
                    [0, 0.22 * f],
                    [px(70) / r, 0.1 * f],
                    [1, 0],
                ],
            };
        }
        case 'fenster':
        case 'tuer':
        case 'glasbruch':
        case 'rauchmelder':
        case 'wasser': {
            if (!deviceOn(d, val)) {
                return null;
            }
            const r = px(170);
            return {
                x: d.x,
                y: d.y,
                r,
                rgb: d.typ === 'wasser' ? '74,163,255' : '229,72,77',
                stops: [
                    [0, 0.34],
                    [px(60) / r, 0.16],
                    [px(120) / r, 0.05],
                    [1, 0],
                ],
            };
        }
        default:
            return null;
    }
}

/** Zone of a room: open areas without walls share one zone (e.g. entrance + hall + kitchen + living) */
export function zoneOf(room: string, zones: { id: string; raeume: string[] }[]): string {
    return zones.find(z => z.raeume.includes(room))?.id || room;
}

/** Parses the zone list of the editor: [{ "id": "offen", "raeume": ["eingang", "flur"] }] */
export function parseZones(json: unknown): { id: string; raeume: string[] }[] {
    try {
        const raw: unknown = typeof json === 'string' ? (json.trim() ? JSON.parse(json) : []) : json;
        if (!Array.isArray(raw)) {
            return [];
        }
        return raw
            .filter((z: unknown): z is { id: unknown; raeume: unknown } => !!z && typeof z === 'object')
            .map(z => ({ id: String(z.id), raeume: Array.isArray(z.raeume) ? z.raeume.map(String) : [] }))
            .filter(z => z.id && z.raeume.length);
    } catch {
        return [];
    }
}

// ---------------------------------------------------------------- SVG

export interface Room {
    id: string;
    name: string;
    /** polygon points "x,y x,y ..." */
    points: string;
}

/** viewBox "-6 -6 717 594" -> numbers; fallback width/height */
export function parseViewBox(vb: string | null | undefined): { x: number; y: number; w: number; h: number } | null {
    const n = String(vb ?? '')
        .trim()
        .split(/[\s,]+/)
        .map(Number);
    return n.length === 4 && n.every(Number.isFinite) && n[2] > 0 && n[3] > 0
        ? { x: n[0], y: n[1], w: n[2], h: n[3] }
        : null;
}

/** Bounding box of polygon points */
export function pointsBox(points: string): { x: number; y: number; w: number; h: number } {
    const nums = points
        .trim()
        .split(/[\s,]+/)
        .map(Number)
        .filter(Number.isFinite);
    const xs = nums.filter((_, i) => i % 2 === 0);
    const ys = nums.filter((_, i) => i % 2 === 1);
    if (!xs.length || !ys.length) {
        return { x: 0, y: 0, w: 0, h: 0 };
    }
    const x = Math.min(...xs);
    const y = Math.min(...ys);
    return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

/** Room name for lists: data-name of the SVG, else the id with a capital letter */
export function roomName(id: string, rooms: Room[]): string {
    const r = rooms.find(room => room.id === id);
    return r?.name || (id ? id.charAt(0).toUpperCase() + id.slice(1) : '');
}

// ---------------------------------------------------------------- side panel

export type PanelFunction = 'licht' | 'steckdose' | 'rollo' | 'sicherheit';

export interface RoomRow {
    raum: string;
    name: string;
    on: number;
    total: number;
}

/** Light: per room "n von m an" */
export function roomRows(devices: PlanDevice[], val: ValueOf, rooms: Room[], types: DeviceType[]): RoomRow[] {
    const rows: RoomRow[] = [];
    for (const d of devices) {
        if (!types.includes(d.typ)) {
            continue;
        }
        let row = rows.find(r => r.raum === d.raum);
        if (!row) {
            row = { raum: d.raum, name: roomName(d.raum, rooms), on: 0, total: 0 };
            rows.push(row);
        }
        row.total++;
        if (deviceOn(d, val)) {
            row.on++;
        }
    }
    // order of the rooms in the SVG, rooms unknown to the SVG at the end
    const order = (id: string): number => {
        const i = rooms.findIndex(r => r.id === id);
        return i < 0 ? 999 : i;
    };
    return rows.sort((a, b) => order(a.raum) - order(b.raum));
}

/** "Wartung: 1 ohne Empfang (Flur) · 2 Batterie schwach (Bad, Küche)" or "" */
export function maintenanceText(devices: PlanDevice[], val: ValueOf, rooms: Room[]): string {
    const wifi: string[] = [];
    const batt: string[] = [];
    for (const d of devices) {
        const g = diagnosis(d, val);
        if (g.noReception) {
            wifi.push(roomName(d.raum, rooms));
        }
        if (g.lowBattery) {
            batt.push(roomName(d.raum, rooms));
        }
    }
    const uniq = (a: string[]): string => [...new Set(a)].join(', ');
    const parts: string[] = [];
    if (wifi.length) {
        parts.push(`${wifi.length} ohne Empfang (${uniq(wifi)})`);
    }
    if (batt.length) {
        parts.push(`${batt.length} Batterie schwach (${uniq(batt)})`);
    }
    return parts.length ? `Wartung: ${parts.join(' · ')}` : '';
}

/** Blinds: "3 offen · 1 teilweise · 6 zu" */
export function blindSummary(devices: PlanDevice[], val: ValueOf): { open: number; part: number; closed: number } {
    const s = { open: 0, part: 0, closed: 0 };
    for (const d of devices) {
        if (d.typ !== 'rollo') {
            continue;
        }
        const p = blindPosition(d, val);
        if (p >= 100) {
            s.open++;
        } else if (p <= 0) {
            s.closed++;
        } else {
            s.part++;
        }
    }
    return s;
}

export interface SecurityGroup {
    key: 'kontakte' | 'rauch' | 'glas' | 'bewegung' | 'sirene' | 'wasser';
    label: string;
    total: number;
    active: PlanDevice[];
    /** the active windows that are only tilted */
    tilted: PlanDevice[];
    /** without reception, last value harmless: state unknown */
    silent: PlanDevice[];
}

/** Security summary: windows & doors / smoke / glass / motion / siren / water */
export function securityGroups(devices: PlanDevice[], val: ValueOf): SecurityGroup[] {
    const defs: { key: SecurityGroup['key']; label: string; types: DeviceType[] }[] = [
        { key: 'kontakte', label: 'Fenster & Türen', types: ['fenster', 'tuer', 'tor'] },
        { key: 'rauch', label: 'Rauchmelder', types: ['rauchmelder'] },
        { key: 'glas', label: 'Glasbruch', types: ['glasbruch'] },
        { key: 'bewegung', label: 'Bewegung', types: ['bewegung'] },
        { key: 'wasser', label: 'Wasser', types: ['wasser'] },
        { key: 'sirene', label: 'Sirene', types: ['sirene'] },
    ];
    return defs
        .map(def => {
            const all = devices.filter(d => def.types.includes(d.typ));
            return {
                key: def.key,
                label: def.label,
                total: all.length,
                active: all.filter(d => deviceOn(d, val)),
                tilted: all.filter(d => fensterZustand(d, val) === 'gekippt'),
                silent: all.filter(d => isSilent(d, val)),
            };
        })
        .filter(g => g.total > 0);
}

/** "2 offen, 1 gekippt" */
function contactsText(open: number, tilted: number): string {
    return [open ? `${open} offen` : '', tilted ? `${tilted} gekippt` : ''].filter(Boolean).join(', ');
}

/** Text of a security group: "alle zu", "1 offen", "1 meldet sich nicht", "1 offen · 2 melden sich nicht" */
export function securityText(g: SecurityGroup): string {
    const silent = g.silent.length
        ? `${g.silent.length} ${g.silent.length === 1 ? 'meldet' : 'melden'} sich nicht`
        : '';
    if (!g.active.length) {
        return silent || (g.key === 'kontakte' ? 'alle zu' : 'ok');
    }
    const active =
        g.key === 'kontakte'
            ? contactsText(g.active.length - g.tilted.length, g.tilted.length)
            : g.key === 'bewegung'
              ? `${g.active.length} aktiv`
              : 'AUSGELÖST';
    return silent ? `${active} · ${silent}` : active;
}
