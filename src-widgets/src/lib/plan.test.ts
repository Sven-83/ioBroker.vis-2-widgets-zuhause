import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { ICONS } from './icons';
import {
    DEVICE_TYPES,
    blindMoving,
    blindPosition,
    blindScript,
    blindSummary,
    blindWrite,
    curveToRaw,
    curveToVisible,
    curveValid,
    deviceGlow,
    deviceOids,
    deviceOn,
    fensterZustand,
    kontaktText,
    diagnosis,
    longPressPopup,
    maintenanceText,
    parseCurve,
    parseDevices,
    parseViewBox,
    parseZones,
    pinState,
    pointsBox,
    roomName,
    roomRows,
    securityGroups,
    securityText,
    isSilent,
    tapAction,
    zoneOf,
    type PlanDevice,
    type Room,
} from './plan';

const values = (v: Record<string, unknown>) => (oid: string | undefined) => (oid ? v[oid] : undefined);
const dev = (d: Partial<PlanDevice>): PlanDevice => ({
    typ: 'lampe',
    name: '',
    raum: 'bad',
    x: 10,
    y: 20,
    oid: 'a',
    ...d,
});
const rooms: Room[] = [
    { id: 'bad', name: 'Bad', points: '0,0 230,0 230,147 0,147' },
    { id: 'flur', name: 'Flur', points: '230,125 299,125 299,330 266,330 266,574 230,574' },
];

describe('device list', () => {
    it('parses and skips wrong entries', () => {
        const r = parseDevices(
            JSON.stringify([
                { typ: 'lampe', raum: 'bad', x: 168, y: 37, oid: 'l1' },
                { typ: 'kaffee', x: 1, y: 1 },
                { typ: 'lampe', raum: 'bad' },
                'text',
            ]),
        );
        assert.equal(r.devices.length, 1);
        assert.equal(r.errors.length, 3);
        assert.deepEqual(parseDevices('').devices, []);
        assert.match(parseDevices('{kaputt').errors[0], /^JSON/);
        assert.match(parseDevices('{"a":1}').errors[0], /Liste/);
    });
    it('collects all data points', () => {
        assert.deepEqual(deviceOids(dev({ oid: 'a', oidEmpfang: 'e', oidBatterie: '' })), ['a', 'e']);
    });
});

describe('pin states', () => {
    it('lamp and socket', () => {
        assert.equal(pinState(dev({}), values({ a: true }), 'de').look, 'on');
        assert.equal(pinState(dev({}), values({ a: false }), 'de').look, 'off');
        assert.equal(pinState(dev({ typ: 'steckdose' }), values({ a: true }), 'de').animate, true);
    });
    it('dimmer shows the level', () => {
        const d = dev({ typ: 'dimmer', oidHelligkeit: 'h' });
        assert.equal(pinState(d, values({ a: true, h: 30 }), 'de').label, '30 %');
        assert.equal(pinState(d, values({ a: false, h: 30 }), 'de').label, '');
        // dimmer with level only
        const lvl = dev({ typ: 'dimmer', oid: '', oidHelligkeit: 'h' });
        assert.equal(deviceOn(lvl, values({ h: 0 })), false);
        assert.equal(deviceOn(lvl, values({ h: 40 })), true);
    });
    it('blind: open / part / closed, inverted', () => {
        const d = dev({ typ: 'rollo', oid: '', oidPosition: 'p' });
        assert.equal(pinState(d, values({ p: 100 }), 'de').look, 'open');
        assert.equal(pinState(d, values({ p: 40 }), 'de').look, 'part');
        assert.equal(pinState(d, values({ p: 40 }), 'de').shade, 60);
        assert.equal(pinState(d, values({ p: 0 }), 'de').label, 'zu');
        assert.equal(
            blindPosition(dev({ typ: 'rollo', oid: '', oidPosition: 'p', invertieren: true }), values({ p: 0 })),
            100,
        );
        assert.equal(
            pinState(dev({ typ: 'rollo', oidPosition: 'p', oidFaehrt: 'f' }), values({ p: 50, f: true }), 'de').animate,
            true,
        );
    });
    it('contacts: open = warning, inverted contacts', () => {
        assert.equal(pinState(dev({ typ: 'fenster' }), values({ a: true }), 'de').look, 'warn');
        assert.equal(pinState(dev({ typ: 'fenster' }), values({ a: false }), 'de').look, 'ok');
        assert.equal(pinState(dev({ typ: 'fenster' }), values({ a: true }), 'de').icon, 'fenster-offen');
        assert.equal(pinState(dev({ typ: 'tuer', invertieren: true }), values({ a: true }), 'de').look, 'ok');
    });
    it('smoke detector: smoke has priority over siren', () => {
        const d = dev({ typ: 'rauchmelder', oid: '', oidRauch: 'r', oidSirene: 's' });
        assert.equal(pinState(d, values({ r: true, s: true }), 'de').alarmText, 'RAUCH');
        assert.equal(pinState(d, values({ r: false, s: true }), 'de').alarmText, 'ALARM');
        assert.equal(pinState(d, values({ r: false, s: false }), 'de').led, true);
        assert.equal(pinState(d, values({ r: false, s: false }), 'de').look, 'neutral');
    });
    it('detectors and values', () => {
        assert.equal(pinState(dev({ typ: 'glasbruch' }), values({ a: true }), 'de').look, 'alarm');
        assert.equal(pinState(dev({ typ: 'glasbruch' }), values({ a: true }), 'de').scheibe, 'riss');
        assert.equal(pinState(dev({ typ: 'glasbruch' }), values({ a: true }), 'de').alarmText, 'ERSCHÜTTERT');
        assert.equal(pinState(dev({ typ: 'glasbruch' }), values({ a: false }), 'de').scheibe, 'ruhig');
        assert.equal(pinState(dev({ typ: 'glasbruch' }), values({ a: false }), 'de').look, 'neutral');
        assert.equal(pinState(dev({ typ: 'bewegung' }), values({ a: true }), 'de').look, 'active');
        assert.equal(pinState(dev({ typ: 'wasser' }), values({ a: true }), 'de').look, 'water');
        assert.equal(pinState(dev({ typ: 'thermometer' }), values({ a: 21.94 }), 'de').label, '21,9°');
        assert.equal(
            pinState(dev({ typ: 'geraet', icon: 'waschmaschine' }), values({ a: true }), 'de').icon,
            'waschmaschine',
        );
    });
    it('every type icon exists', () => {
        for (const typ of DEVICE_TYPES) {
            for (const on of [true, false]) {
                const s = pinState(dev({ typ, oidPosition: 'a' }), values({ a: on ? 100 : 0 }), 'de');
                assert.ok(ICONS[s.icon], `${typ} ${on} -> ${s.icon}`);
            }
        }
    });
});

describe('diagnosis', () => {
    it('battery badge only for battery devices', () => {
        const v = values({ e: 0, b: 5 });
        assert.deepEqual(diagnosis(dev({ typ: 'lampe', oidEmpfang: 'e', oidBatterie: 'b' }), v), {
            noReception: true,
            lowBattery: false,
            funk: ['unten'],
            akku: [],
        });
        assert.deepEqual(diagnosis(dev({ typ: 'fenster', oidBatterie: 'b' }), v), {
            noReception: false,
            lowBattery: true,
            funk: [],
            akku: ['unten'],
        });
    });
    it('maintenance text', () => {
        const v = values({ e: 0, b: 5 });
        const text = maintenanceText(
            [
                dev({ raum: 'flur', oidEmpfang: 'e' }),
                dev({ typ: 'fenster', raum: 'bad', oidBatterie: 'b' }),
                dev({ typ: 'fenster', raum: 'bad', oidBatterie: 'b' }),
            ],
            v,
            rooms,
        );
        assert.equal(text, 'Wartung: 1 ohne Empfang (Flur) · 2 Batterie schwach (Bad)');
        assert.equal(maintenanceText([dev({})], v, rooms), '');
    });
});

describe('taps', () => {
    it('toggles lights and sockets, write target', () => {
        assert.deepEqual(tapAction(dev({}), values({ a: false })), { kind: 'write', oid: 'a', value: true });
        assert.deepEqual(tapAction(dev({ oidSchreiben: 'w' }), values({ a: true })), {
            kind: 'write',
            oid: 'w',
            value: false,
        });
    });
    it('dimmer without switch data point writes the level', () => {
        assert.deepEqual(tapAction(dev({ typ: 'dimmer', oid: '', oidHelligkeit: 'h' }), values({ h: 30 })), {
            kind: 'write',
            oid: 'h',
            value: 0,
        });
        assert.deepEqual(tapAction(dev({ typ: 'dimmer', oid: '', oidHelligkeit: 'h' }), values({ h: 0 })), {
            kind: 'write',
            oid: 'h',
            value: 100,
        });
    });
    it('blind: open <-> closed, inverted', () => {
        assert.deepEqual(tapAction(dev({ typ: 'rollo', oid: '', oidPosition: 'p' }), values({ p: 40 })), {
            kind: 'write',
            oid: 'p',
            value: 0,
        });
        assert.deepEqual(tapAction(dev({ typ: 'rollo', oid: '', oidPosition: 'p' }), values({ p: 0 })), {
            kind: 'write',
            oid: 'p',
            value: 100,
        });
        assert.deepEqual(
            tapAction(dev({ typ: 'rollo', oid: '', oidPosition: 'p', invertieren: true }), values({ p: 100 })),
            {
                kind: 'write',
                oid: 'p',
                value: 0,
            },
        );
        assert.deepEqual(blindWrite(dev({ typ: 'rollo', oidPosition: 'p', invertieren: true }), 25), {
            oid: 'p',
            value: 75,
        });
    });
    it('garage gate only shows its state unless a write data point is set, sensors do nothing', () => {
        // oid = end switch (sensor): a tap must never write to it
        assert.deepEqual(tapAction(dev({ typ: 'tor' }), values({ a: false })), { kind: 'none' });
        assert.deepEqual(tapAction(dev({ typ: 'tor' }), values({ a: true })), { kind: 'none' });
        assert.deepEqual(tapAction(dev({ typ: 'tor', oidSchreiben: 'w' }), values({ a: false })), {
            kind: 'write',
            oid: 'w',
            value: true,
        });
        assert.deepEqual(tapAction(dev({ typ: 'tor', oidSchreiben: 'w', invertieren: true }), values({ a: true })), {
            kind: 'write',
            oid: 'w',
            value: false,
        });
        assert.deepEqual(tapAction(dev({ typ: 'fenster' }), values({ a: true })), { kind: 'none' });
        assert.deepEqual(tapAction(dev({ typ: 'rauchmelder' }), values({})), { kind: 'none' });
    });
    it('long press only for dimmers with level and blinds', () => {
        assert.equal(longPressPopup(dev({ typ: 'dimmer', oidHelligkeit: 'h' })), 'dimmer');
        assert.equal(longPressPopup(dev({ typ: 'dimmer' })), null);
        assert.equal(longPressPopup(dev({ typ: 'rollo' })), 'rollo');
        assert.equal(longPressPopup(dev({ typ: 'lampe' })), null);
    });
});

describe('glow and zones', () => {
    it('light glow grows with brightness', () => {
        const d = dev({ typ: 'dimmer', oidHelligkeit: 'h' });
        const low = deviceGlow(d, values({ a: true, h: 10 }), 717);
        const high = deviceGlow(d, values({ a: true, h: 100 }), 717);
        assert.ok(low && high && high.r > low.r && high.stops[0][1] > low.stops[0][1]);
        assert.equal(deviceGlow(d, values({ a: false, h: 100 }), 717), null);
        // radius of a full lamp: 280 px of 884 -> about 227 units of 717
        assert.equal(Math.round(deviceGlow(dev({}), values({ a: true }), 717)!.r), 227);
    });
    it('open window tints red, closed blind gives no daylight', () => {
        assert.equal(deviceGlow(dev({ typ: 'fenster' }), values({ a: true }), 717)?.rgb, '229,72,77');
        assert.equal(deviceGlow(dev({ typ: 'rollo', oidPosition: 'p' }), values({ p: 0 }), 717), null);
        assert.equal(deviceGlow(dev({ typ: 'steckdose' }), values({ a: true }), 717), null);
    });
    it('zones', () => {
        const zones = parseZones('[{"id":"offen","raeume":["eingang","flur"]},{"id":"x"}]');
        assert.equal(zones.length, 1);
        assert.equal(zoneOf('flur', zones), 'offen');
        assert.equal(zoneOf('bad', zones), 'bad');
        assert.deepEqual(parseZones('kaputt'), []);
    });
    it('svg helpers', () => {
        assert.deepEqual(parseViewBox('-6 -6 717 594'), { x: -6, y: -6, w: 717, h: 594 });
        assert.equal(parseViewBox('0 0 0 10'), null);
        assert.deepEqual(pointsBox(rooms[1].points), { x: 230, y: 125, w: 69, h: 449 });
        assert.equal(roomName('flur', rooms), 'Flur');
        assert.equal(roomName('garage', rooms), 'Garage');
    });
});

describe('side panel', () => {
    it('rooms with lamps on', () => {
        const rows = roomRows(
            [
                dev({ raum: 'flur', oid: 'x' }),
                dev({ raum: 'bad', oid: 'y' }),
                dev({ raum: 'bad', oid: 'z' }),
                dev({ typ: 'steckdose', raum: 'bad' }),
            ],
            values({ y: true }),
            rooms,
            ['lampe', 'dimmer'],
        );
        assert.deepEqual(
            rows.map(r => [r.name, r.on, r.total]),
            [
                ['Bad', 1, 2],
                ['Flur', 0, 1],
            ],
        );
    });
    it('blind summary', () => {
        const ds = [10, 0, 100, 100].map((_, i) => dev({ typ: 'rollo', oid: '', oidPosition: `p${i}` }));
        assert.deepEqual(blindSummary(ds, values({ p0: 10, p1: 0, p2: 100, p3: 100 })), {
            open: 2,
            part: 1,
            closed: 1,
        });
    });
    it('security groups', () => {
        const g = securityGroups(
            [dev({ typ: 'fenster', oid: 'f' }), dev({ typ: 'tuer', oid: 't' }), dev({ typ: 'rauchmelder', oid: 'r' })],
            values({ f: true }),
        );
        assert.deepEqual(
            g.map(x => [x.key, x.total, x.active.length]),
            [
                ['kontakte', 2, 1],
                ['rauch', 1, 0],
            ],
        );
    });
});

describe('sensor without reception', () => {
    const fenster = dev({ typ: 'fenster', oid: 'f', oidEmpfang: 'e' });
    it('closed but silent: grey with its own icon, never green', () => {
        const val = values({ f: false, e: false });
        assert.equal(isSilent(fenster, val), true);
        assert.equal(pinState(fenster, val, 'de').look, 'off');
        assert.equal(pinState(fenster, val, 'de').icon, 'fenster');
        assert.equal(pinState(fenster, values({ f: false, e: true }), 'de').look, 'ok');
    });
    it('the last warning or alarm stays visible', () => {
        assert.equal(pinState(fenster, values({ f: true, e: false }), 'de').look, 'warn');
        const rauch = dev({ typ: 'rauchmelder', oid: '', oidRauch: 'r', oidEmpfang: 'e' });
        assert.equal(pinState(rauch, values({ r: true, e: false }), 'de').alarmText, 'RAUCH');
        const still = pinState(rauch, values({ r: false, e: false }), 'de');
        assert.deepEqual([still.look, still.animate, still.led], ['off', false, false]);
    });
    it('only sensors, a lamp keeps its state', () => {
        const lampe = dev({ typ: 'lampe', oid: 'f', oidEmpfang: 'e' });
        assert.equal(isSilent(lampe, values({ f: false, e: false })), false);
    });
    it('text of the groups', () => {
        const ds = [1, 2, 3].map(i => dev({ typ: 'fenster', oid: `f${i}`, oidEmpfang: `e${i}` }));
        const text = (v: Record<string, unknown>): string => securityText(securityGroups(ds, values(v))[0]);
        assert.equal(text({ e1: true }), 'alle zu');
        assert.equal(text({ e1: false }), '1 meldet sich nicht');
        assert.equal(text({ e1: false, e2: false }), '2 melden sich nicht');
        assert.equal(text({ f3: true, e1: false }), '1 offen · 1 meldet sich nicht');
    });
});

describe('window with a contact at the top and at the bottom', () => {
    const f = dev({ typ: 'fenster', oid: 'o', oidUnten: 'u', oidEmpfangUnten: 'eu', oidBatterieUnten: 'bu' });
    const z = (v: Record<string, unknown>, d = f): string => fensterZustand(d, values({ eu: true, ...v }));
    it('closed, tilted, open', () => {
        assert.equal(z({ o: false, u: false }), 'zu');
        assert.equal(z({ o: true, u: false }), 'gekippt');
        assert.equal(z({ o: true, u: true }), 'offen');
    });
    it('is never played down: bottom unknown, silent or open alone counts as open', () => {
        assert.equal(z({ o: true }), 'offen');
        assert.equal(z({ o: true, u: null }), 'offen');
        assert.equal(z({ o: true, u: false, eu: false }), 'offen');
        assert.equal(z({ o: false, u: true }), 'offen');
        assert.equal(z({ o: false }), 'zu');
    });
    it('without a second contact only closed or open', () => {
        const alt = dev({ typ: 'fenster', oid: 'o' });
        assert.equal(z({ o: true, u: false }, alt), 'offen');
        assert.equal(z({ o: false }, alt), 'zu');
    });
    it('inverted contacts', () => {
        const inv = { ...f, invertieren: true };
        assert.equal(z({ o: false, u: true }, inv), 'gekippt');
        assert.equal(z({ o: true, u: true }, inv), 'zu');
        assert.equal(z({ o: false, u: false }, inv), 'offen');
    });
    it('pin warns when tilted and carries the state, doors do not', () => {
        const p = pinState(f, values({ o: true, u: false, eu: true }), 'de');
        assert.deepEqual([p.look, p.fenster, p.animate], ['warn', 'gekippt', true]);
        assert.equal(pinState(dev({ typ: 'tuer', oid: 'o' }), values({ o: true }), 'de').fenster, undefined);
    });
    it('subscribes and diagnoses the bottom contact', () => {
        assert.deepEqual(deviceOids(f).sort(), ['bu', 'eu', 'o', 'u']);
        assert.deepEqual(diagnosis(f, values({ eu: false, bu: 5 })), {
            noReception: true,
            lowBattery: true,
            funk: ['unten'],
            akku: ['unten'],
        });
    });
    it('tells which contact is silent or weak', () => {
        const g = { ...f, oidEmpfang: 'eo', oidBatterie: 'bo' };
        const t = (v: Record<string, unknown>, d: PlanDevice = g): string[] => {
            const x = diagnosis(d, values({ eo: true, eu: true, bo: 90, bu: 90, ...v }));
            return [kontaktText(d, x.funk), kontaktText(d, x.akku)];
        };
        assert.deepEqual(t({}), ['', '']);
        assert.deepEqual(t({ eo: false }), [' (oben)', '']);
        assert.deepEqual(t({ eu: false, bo: 5 }), [' (unten)', ' (oben)']);
        assert.deepEqual(t({ eo: false, eu: false }), [' (oben + unten)', '']);
        const einer = dev({ typ: 'fenster', oid: 'o', oidEmpfang: 'eo', oidBatterie: 'bo' });
        assert.deepEqual(t({ eo: false, bo: 5 }, einer), ['', '']);
        assert.deepEqual(diagnosis(einer, values({ eo: false })).funk, ['unten']);
    });
    it('drawn symbols follow the state', () => {
        const s = (d: Partial<PlanDevice>, v: Record<string, unknown>): unknown =>
            pinState(dev(d), values(v), 'de').symbol;
        assert.deepEqual(s({ typ: 'tor', oid: 'a' }, { a: true }), { name: 'tor', an: true });
        assert.deepEqual(s({ typ: 'rauchmelder', oid: '', oidRauch: 'r', oidSirene: 's' }, { r: false, s: true }), {
            name: 'sirene',
            an: true,
        });
        assert.deepEqual(s({ typ: 'rauchmelder', oid: '', oidRauch: 'r', oidSirene: 's' }, { r: true, s: true }), {
            name: 'rauchmelder',
            an: true,
        });
        assert.deepEqual(s({ typ: 'thermometer', oid: 'a' }, { a: 7.3 }), {
            name: 'thermometer',
            an: false,
            wert: 7.3,
        });
        assert.deepEqual(s({ typ: 'thermometer', oid: 'a' }, {}), { name: 'thermometer', an: false, wert: undefined });
        assert.equal(s({ typ: 'geraet', oid: 'a', icon: 'energie' }, { a: true }), undefined);
        assert.deepEqual(diagnosis(f, values({ eu: true, bu: 80 })), {
            noReception: false,
            lowBattery: false,
            funk: [],
            akku: [],
        });
        assert.equal(isSilent(f, values({ o: false, u: false, eu: false })), true);
    });
    it('text of the group', () => {
        const ds = [1, 2, 3].map(i => dev({ typ: 'fenster', oid: `o${i}`, oidUnten: `u${i}` }));
        const text = (v: Record<string, unknown>): string =>
            securityText(securityGroups(ds, values({ u1: false, u2: false, u3: false, ...v }))[0]);
        assert.equal(text({}), 'alle zu');
        assert.equal(text({ o1: true }), '1 gekippt');
        assert.equal(text({ o1: true, u1: true }), '1 offen');
        assert.equal(text({ o1: true, u1: true, o2: true, o3: true }), '1 offen, 2 gekippt');
    });
});

describe('rollo script (calibration, live position)', () => {
    const B = '0_userdata.0.rollo.r1';
    const r = dev({ typ: 'rollo', oid: '', rollo: `${B}.` });

    it('derives the data points from the base (trailing dot ignored)', () => {
        assert.deepEqual(blindScript(r), {
            position: `${B}.position`,
            faehrt: `${B}.faehrt`,
            ziel: `${B}.ziel`,
            roh: `${B}.roh`,
            kurve: `${B}.kurve`,
            kalibrieren: `${B}.kalibrieren.ziel`,
        });
        assert.equal(blindScript(dev({ typ: 'lampe', rollo: B })), null);
        assert.equal(blindScript(dev({ typ: 'rollo', oidPosition: 'p' })), null);
    });

    it('subscribes the script data points', () => {
        const ids = deviceOids(r);
        for (const k of ['position', 'faehrt', 'ziel', 'roh', 'kurve']) {
            assert.ok(ids.includes(`${B}.${k}`), k);
        }
    });

    it('reads position and moving from the script, ignores invertieren there', () => {
        const v = values({ [`${B}.position`]: 40, [`${B}.faehrt`]: true });
        assert.equal(blindPosition(r, v), 40);
        assert.equal(blindPosition({ ...r, invertieren: true }, v), 40);
        assert.equal(blindMoving(r, v), true);
        assert.equal(pinState(r, v, 'de').animate, true);
    });

    it('writes commands to the script position (visible %)', () => {
        assert.deepEqual(blindWrite({ ...r, invertieren: true }, 25), { oid: `${B}.position`, value: 25 });
        assert.deepEqual(tapAction(r, values({ [`${B}.position`]: 30 })), {
            kind: 'write',
            oid: `${B}.position`,
            value: 0,
        });
    });

    it('parses the curve like the script; invalid means linear', () => {
        assert.deepEqual(parseCurve('{"25":10,"50":32,"75":60}'), { 25: 10, 50: 32, 75: 60 });
        assert.deepEqual(parseCurve({ 50: 32.4 }), { 50: 32 });
        assert.deepEqual(parseCurve(''), {});
        assert.deepEqual(parseCurve('kaputt'), {});
        assert.deepEqual(parseCurve('{"25":40,"50":30}'), {});
        assert.deepEqual(parseCurve('{"50":100}'), {});
    });

    it('converts in both directions (same values as the script tests)', () => {
        const c = { 25: 10, 50: 32, 75: 60 };
        assert.equal(curveToRaw(c, 50), 32);
        assert.equal(curveToVisible(c, 32), 50);
        assert.equal(curveToRaw(c, 0), 0);
        assert.equal(curveToRaw(c, 100), 100);
        assert.equal(curveToRaw({}, 37), 37);
        assert.equal(curveToRaw({ 50: 32 }, 25), 16);
    });

    it('a curve must rise', () => {
        assert.equal(curveValid({ 25: 10, 50: 32, 75: 60 }), true);
        assert.equal(curveValid({ 25: 40, 50: 30 }), false);
        assert.equal(curveValid({ 50: 32, 75: 32 }), false);
    });
});
