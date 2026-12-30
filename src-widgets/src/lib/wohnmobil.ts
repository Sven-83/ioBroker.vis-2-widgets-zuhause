/*
 * Camper (adapter ioBroker.vrm-monitor): data points and pure helpers for the tile in ZuhauseFahrzeuge and its popup.
 * Stages decided 27.12.2026: yellow from 20 %, red from 10 %, neither while the battery is charging.
 */
import { num, stamp, text } from './fahrzeuge';
import { formatNumber } from './model';

export const LOW_SOC = 20;
export const CRITICAL_SOC = 10;
/** charging power (W) from which the battery counts as charging (same as in the adapter) */
export const CHARGING_W = 10;
/** nothing new for this long = offline, even if the adapter itself has stopped and cannot say so */
export const STALE_MS = 2 * 3600_000;

/** Data points below vrm-monitor.0 */
export const CAMPER_DP = [
    'online',
    'lastUpdate',
    'sensors',
    'battery.soc',
    'battery.voltage',
    'battery.current',
    'battery.power',
    'battery.timeToGo',
    'starter.voltage',
    'solar.power',
    'load.dc',
    'load.ac',
    'inverter.state',
    'inverter.mode',
    'control.enabled',
    'control.error',
    'shore.connected',
    'live.active',
] as const;

const TANK_DP = ['name', 'level', 'remaining', 'type'] as const;
const TEMPERATURE_DP = ['name', 'temperature', 'humidity'] as const;

export interface Sensors {
    tanks: string[];
    temperatures: string[];
}

/** Sensor channels from the state "sensors"; null = not known (keep the old list) */
export function parseSensors(value: unknown): Sensors | null {
    if (typeof value !== 'string') {
        return null;
    }
    try {
        const o = JSON.parse(value) as Partial<Record<keyof Sensors, unknown>> | null;
        const list = (key: keyof Sensors): string[] =>
            (Array.isArray(o?.[key]) ? (o[key] as unknown[]) : []).filter(
                (id): id is string => typeof id === 'string' && new RegExp(`^${key}\\.\\d+$`).test(id),
            );
        return { tanks: list('tanks'), temperatures: list('temperatures') };
    } catch {
        return null;
    }
}

/** All data points to subscribe */
export function camperIds(inst: string, sensors: Sensors): string[] {
    return [
        ...CAMPER_DP,
        ...sensors.tanks.flatMap(id => TANK_DP.map(dp => `${id}.${dp}`)),
        ...sensors.temperatures.flatMap(id => TEMPERATURE_DP.map(dp => `${id}.${dp}`)),
    ].map(id => `${inst}.${id}`);
}

/** Switch position of the MultiPlus: 1 charger only, 2 inverter only, 3 on, 4 off */
export type CamperMode = 1 | 2 | 3 | 4;
export const MODE_NAME: Record<CamperMode, string> = {
    1: 'Nur Ladegerät',
    2: 'Nur Wechselrichter',
    3: 'Ein',
    4: 'Aus',
};

/** What happens after the change; warnung = could cut off the 230 V and with it the internet access */
export function modeFrage(mode: CamperMode, shore: boolean | null): { text: string; warnung: boolean } {
    const weg = 'Hängt der Router an 230 V, geht es danach nur noch vor Ort wieder an.';
    switch (mode) {
        case 1:
            return shore === true
                ? { text: 'Fällt der Landstrom aus, gibt es keine 230 V mehr.', warnung: false }
                : { text: `Kein Landstrom: Die 230 V gehen sofort aus. ${weg}`, warnung: true };
        case 2:
            return { text: 'Der Akku wird dann nicht geladen, auch nicht am Landstrom.', warnung: false };
        case 3:
            return { text: 'Lädt am Landstrom, sonst kommen die 230 V aus dem Akku.', warnung: false };
        default:
            return { text: `Keine 230 V und kein Laden. ${weg}`, warnung: true };
    }
}

/** Longest time from the tap to the answer of the adapter (it waits up to 45 s itself) */
export const COMMAND_MS = 75_000;

/** Running command; seen = the command has arrived in ioBroker (ack false) */
export interface CamperCommand {
    mode: CamperMode;
    at: number;
    seen: boolean;
}

/** Next step of a command: still running, done, or failed */
export function commandStep(
    c: CamperCommand,
    state: { val: unknown; ack: boolean } | undefined,
    now: number,
): CamperCommand | 'ok' | 'fehler' | 'keineAntwort' {
    if (state && !state.ack) {
        return now - c.at > COMMAND_MS ? 'keineAntwort' : { ...c, seen: true };
    }
    if (c.seen && state) {
        return num(state.val) === c.mode ? 'ok' : 'fehler';
    }
    return now - c.at > COMMAND_MS ? 'keineAntwort' : c;
}

const ERROR_TEXT: Record<string, string> = {
    busy: 'Es läuft noch ein anderer Schaltbefehl.',
    offline: 'Das Wohnmobil ist offline.',
    login: 'VRM hat die Anmeldung abgelehnt.',
    network: 'VRM ist gerade nicht erreichbar.',
    noDevice: 'Das Wohnmobil antwortet nicht.',
    ambiguous: 'Es gibt mehr als einen MultiPlus.',
    locked: 'Der MultiPlus lässt sich gerade nicht umstellen.',
    timeout: 'Keine Bestätigung bekommen, die Stellung ist unklar.',
};

/** Reason from the state control.error */
export function errorText(code: unknown): string {
    return ERROR_TEXT[text(code)] ?? 'Das Umstellen hat nicht geklappt.';
}

export type CamperStage = 'ok' | 'niedrig' | 'leer';
export type ChipKind = 'ok' | 'aus' | 'gelb' | 'warn';

export interface CamperTank {
    id: string;
    name: string;
    level: number;
    liter: number | null;
    color: string;
}

export interface CamperTemperature {
    id: string;
    name: string;
    text: string;
}

export interface CamperView {
    soc: number;
    online: boolean;
    stage: CamperStage;
    charging: boolean;
    mode: CamperMode | null;
    shore: boolean | null;
    /** switching is allowed in the adapter */
    control: boolean;
    /** values arrive directly from the vehicle right now */
    live: boolean;
    /** time of the newest value as text */
    stand: string;
    volt: string;
    chips: { kind: ChipKind; text: string }[];
    battery: [string, string][];
    power: [string, string][];
    tanks: CamperTank[];
    temperatures: CamperTemperature[];
}

/** Colour of a stage; blue while everything is fine */
export const STAGE_COLOR: Record<CamperStage, string> = { ok: '#6cb8f0', niedrig: '#f2c14e', leer: '#e5484d' };

const INVERTER_TEXT: Record<number, string> = {
    0: 'aus',
    1: 'Sparbetrieb',
    2: 'Fehler',
    3: 'Bulk',
    4: 'Absorption',
    5: 'Float',
    6: 'Lagerung',
    7: 'Ausgleich',
    8: 'Durchleitung',
    9: 'Wechselrichter',
    10: 'Unterstützung',
    11: 'Netzteil',
    252: 'extern gesteuert',
};

/** State as text; VRM reports it minutes after a change of the position, so the position goes first */
function multiplusText(mode: CamperMode | null, state: number | null): string {
    if (mode === 4) {
        return 'aus';
    }
    if (mode === 2 && state !== 2) {
        return 'Wechselrichter';
    }
    return state === null ? '—' : (INVERTER_TEXT[state] ?? `Zustand ${state}`);
}

/** Victron fluid types: fresh water blue, waste water grey, gas amber */
function tankColor(type: number | null): string {
    if (type === 1 || type === 11) {
        return '#6cb8f0';
    }
    if (type === 2 || type === 5) {
        return '#8b8f98';
    }
    return type === 8 || type === 9 ? '#e8a33d' : '#b7a58a';
}

/** "8 T 22 h", "5 h", "—" without a useful value */
export function restText(hours: number | null): string {
    if (hours === null || hours <= 0) {
        return '—';
    }
    const h = Math.round(hours);
    if (h < 1) {
        return 'unter 1 h';
    }
    return h >= 24 ? `${Math.floor(h / 24)} T ${h % 24} h` : `${h} h`;
}

/** Number with a real minus sign and unit, "—" without a value */
function mit(value: number | null, digits: number, unit: string, lang: string, plus = false): string {
    if (value === null) {
        return '—';
    }
    const t = formatNumber(value, digits, lang).replace('-', '−');
    return `${plus && Number(value.toFixed(digits)) > 0 ? '+' : ''}${t} ${unit}`;
}

/**
 * Everything the tile and the popup show; null while there is no state of charge (adapter not installed yet).
 *
 * @param val reads a data point below the instance
 * @param sensors known tanks and sensors
 * @param now current time (ms)
 * @param lang language
 */
export function camperView(
    val: (id: string) => unknown,
    sensors: Sensors,
    now: number,
    lang = 'de',
): CamperView | null {
    const n = (id: string): number | null => num(val(id));
    const soc = n('battery.soc');
    if (soc === null) {
        return null;
    }
    const last = n('lastUpdate');
    const online = val('online') === true && last !== null && now - last < STALE_MS;
    const watt = n('battery.power');
    const charging = online && watt !== null && watt >= CHARGING_W;
    const stage: CamperStage = charging || soc > LOW_SOC ? 'ok' : soc > CRITICAL_SOC ? 'niedrig' : 'leer';
    const stand = last === null ? 'unbekannt' : stamp(last, now);
    const shore = val('shore.connected');
    const solar = n('solar.power');
    const position = n('inverter.mode');
    const mode = position === 1 || position === 2 || position === 3 || position === 4 ? position : null;
    // a position that keeps the battery from being charged must be visible on the tile
    const hinweis = mode === 4 ? 'MultiPlus aus' : mode === 2 && shore === true ? 'lädt nicht' : '';

    const chips: CamperView['chips'] = [];
    if (!online) {
        chips.push({ kind: 'aus', text: `Stand ${stand}` });
    } else {
        if (stage !== 'ok') {
            chips.push(
                stage === 'leer' ? { kind: 'warn', text: 'Akku fast leer' } : { kind: 'gelb', text: 'Akku niedrig' },
            );
        } else if (charging) {
            chips.push({ kind: 'ok', text: `lädt ${mit(watt, 0, 'W', lang)}` });
        } else if (hinweis) {
            chips.push({ kind: 'gelb', text: hinweis });
        } else if (shore === true) {
            chips.push({ kind: 'ok', text: 'Landstrom' });
        } else {
            chips.push({ kind: 'aus', text: watt === null ? 'vom Akku' : `vom Akku ${mit(watt, 0, 'W', lang)}` });
        }
        if (hinweis && chips[0].text !== hinweis) {
            chips.push({ kind: 'gelb', text: hinweis });
        } else if (solar !== null) {
            chips.push({ kind: solar >= 1 ? 'gelb' : 'aus', text: `Solar ${mit(solar, 0, 'W', lang)}` });
        }
    }

    const state = n('inverter.state');
    const starter = n('starter.voltage');
    const volt = mit(n('battery.voltage'), 2, 'V', lang);
    return {
        soc,
        online,
        stage,
        charging,
        mode,
        shore: typeof shore === 'boolean' ? shore : null,
        control: val('control.enabled') === true,
        live: online && val('live.active') === true,
        stand,
        volt,
        chips,
        battery: [
            ['Spannung', volt],
            ['Strom', mit(n('battery.current'), 1, 'A', lang, true)],
            ['Leistung', mit(watt, 0, 'W', lang, true)],
            ['Reicht noch', charging ? '—' : restText(n('battery.timeToGo'))],
            ...(starter === null ? [] : [['Starterbatterie', mit(starter, 2, 'V', lang)] as [string, string]]),
        ],
        power: [
            ['Landstrom', shore === true ? 'angeschlossen' : shore === false ? 'getrennt' : '—'],
            ['MultiPlus', multiplusText(mode, state)],
            ['Solar jetzt', mit(solar, 0, 'W', lang)],
            ['Verbrauch 12 V', mit(n('load.dc'), 0, 'W', lang)],
            ['Verbrauch 230 V', mit(n('load.ac'), 0, 'W', lang)],
        ],
        tanks: sensors.tanks.flatMap(id => {
            const level = n(`${id}.level`);
            return level === null
                ? []
                : [
                      {
                          id,
                          name: text(val(`${id}.name`)) || 'Tank',
                          level: Math.max(0, Math.min(100, level)),
                          liter: n(`${id}.remaining`),
                          color: tankColor(n(`${id}.type`)),
                      },
                  ];
        }),
        temperatures: sensors.temperatures.flatMap(id => {
            const grad = n(`${id}.temperature`);
            const feuchte = n(`${id}.humidity`);
            return grad === null
                ? []
                : [
                      {
                          id,
                          name: text(val(`${id}.name`)) || 'Fühler',
                          text: `${mit(grad, 1, '°C', lang)}${feuchte === null ? '' : ` · ${mit(feuchte, 0, '%', lang)}`}`,
                      },
                  ];
        }),
    };
}
