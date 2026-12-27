import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { camperIds, camperView, parseSensors, restText, STALE_MS, type CamperView } from './wohnmobil';

const NOW = new Date(2026, 11, 27, 21, 5).getTime();
const BASE: Record<string, unknown> = {
    online: true,
    lastUpdate: NOW - 5 * 60_000,
    'battery.soc': 100,
    'battery.voltage': 13.62,
    'battery.current': -0.9,
    'battery.power': -12,
    'battery.timeToGo': 214,
    'solar.power': 0,
    'load.dc': 12,
    'load.ac': 0,
    'inverter.state': 5,
    'shore.connected': true,
    'tanks.3.name': 'Frisch',
    'tanks.3.level': 130,
    'tanks.3.type': 1,
    'temperatures.21.name': 'Innen',
    'temperatures.21.temperature': -7.25,
    'temperatures.21.humidity': 78,
};
const SENSORS = { tanks: ['tanks.3', 'tanks.4'], temperatures: ['temperatures.21'] };
const view = (change: Record<string, unknown> = {}): CamperView => {
    const data = { ...BASE, ...change };
    const v = camperView(id => data[id], SENSORS, NOW);
    assert.ok(v);
    return v;
};
const chips = (change: Record<string, unknown>): string[] => view(change).chips.map(c => c.text);

describe('wohnmobil', () => {
    it('full on shore power', () => {
        const v = view();
        assert.equal(v.stage, 'ok');
        assert.equal(v.volt, '13,62 V');
        assert.equal(v.stand, '21:00');
        assert.deepEqual(chips({}), ['Landstrom', 'Solar 0 W']);
        assert.deepEqual(v.battery[3], ['Reicht noch', '8 T 22 h']);
        assert.deepEqual(v.battery[1], ['Strom', '−0,9 A']);
        assert.deepEqual(v.power[1], ['MultiPlus', 'Float']);
    });

    it('stages at 20 % and 10 %', () => {
        const at = (soc: number): string => view({ 'battery.soc': soc }).stage;
        assert.deepEqual([21, 20, 11, 10, 0].map(at), ['ok', 'niedrig', 'niedrig', 'leer', 'leer']);
        assert.equal(chips({ 'battery.soc': 20 })[0], 'Akku niedrig');
        assert.equal(chips({ 'battery.soc': 10 })[0], 'Akku fast leer');
    });

    it('no warning while charging', () => {
        const v = view({ 'battery.soc': 8, 'battery.power': 688 });
        assert.equal(v.stage, 'ok');
        assert.equal(v.charging, true);
        assert.equal(v.chips[0].text, 'lädt 688 W');
        assert.equal(v.battery[3][1], '—');
    });

    it('from the battery', () => {
        assert.deepEqual(chips({ 'shore.connected': false, 'battery.power': -21, 'solar.power': 85 }), [
            'vom Akku −21 W',
            'Solar 85 W',
        ]);
    });

    it('offline by the adapter, by age and without a time', () => {
        for (const change of [{ online: false }, { lastUpdate: NOW - STALE_MS }, { lastUpdate: null }]) {
            assert.equal(view(change).online, false);
            assert.equal(view({ ...change, 'battery.power': 688 }).charging, false);
            assert.equal(view(change).chips.length, 1);
        }
        assert.deepEqual(chips({ online: false }), ['Stand 21:00']);
    });

    it('tanks and temperatures: only with a value', () => {
        const v = view();
        assert.deepEqual(v.tanks, [{ id: 'tanks.3', name: 'Frisch', level: 100, liter: null, color: '#6cb8f0' }]);
        assert.equal(v.temperatures[0].text, '−7,3 °C · 78 %');
    });

    it('nothing without the adapter, dashes for missing values', () => {
        assert.equal(
            camperView(() => undefined, SENSORS, NOW),
            null,
        );
        const v = camperView(id => (id === 'battery.soc' ? 50 : null), SENSORS, NOW);
        assert.ok(v);
        assert.ok([...v.battery, ...v.power].every(([, t]) => t === '—'));
    });

    it('sensor list', () => {
        assert.deepEqual(parseSensors('{"tanks":["tanks.3","x.1",5],"temperatures":["temperatures.21"]}'), {
            tanks: ['tanks.3'],
            temperatures: ['temperatures.21'],
        });
        assert.deepEqual(parseSensors('null'), { tanks: [], temperatures: [] });
        assert.equal(parseSensors('{'), null);
        assert.equal(parseSensors(undefined), null);
        assert.ok(camperIds('vrm-monitor.0', SENSORS).includes('vrm-monitor.0.tanks.3.level'));
    });

    it('remaining time', () => {
        assert.deepEqual([null, 0, 0.3, 5.4, 23.8, 214].map(restText), [
            '—',
            '—',
            'unter 1 h',
            '5 h',
            '1 T 0 h',
            '8 T 22 h',
        ]);
    });
});
