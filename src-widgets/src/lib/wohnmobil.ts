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
    'shore.connected',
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
        } else if (shore === true) {
            chips.push({ kind: 'ok', text: 'Landstrom' });
        } else {
            chips.push({ kind: 'aus', text: watt === null ? 'vom Akku' : `vom Akku ${mit(watt, 0, 'W', lang)}` });
        }
        if (solar !== null) {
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
            ['MultiPlus', state === null ? '—' : (INVERTER_TEXT[state] ?? `Zustand ${state}`)],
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
