import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
    clampTemp,
    fmtDauer,
    fmtLeft,
    heatProgress,
    holdDelay,
    holdStep,
    isNoEnd,
    NO_END_S,
    phase,
    preheatBadge,
    programName,
    startBlocked,
    wish,
} from './backofen';

const OP = (s: string): string => `BSH.Common.EnumType.OperationState.${s}`;
const HOT = 'Cooking.Oven.Program.HeatingMode.HotAir';
const base = {
    connected: true,
    power: 'BSH.Common.EnumType.PowerState.On',
    operation: OP('Run'),
    program: HOT,
    cavity: 180,
    setpoint: 180,
    scriptStatus: 'laeuft',
};

describe('backofen', () => {
    describe('phase', () => {
        it('real state 28.11.: standby', () =>
            assert.equal(
                phase({
                    ...base,
                    power: 'BSH.Common.EnumType.PowerState.Standby',
                    operation: OP('Inactive'),
                    scriptStatus: 'bereit',
                }),
                'aus',
            ));
        it('heating up while 3 °C below the set point', () => {
            assert.equal(phase({ ...base, cavity: 148, setpoint: 200 }), 'heizt');
            assert.equal(phase({ ...base, cavity: 198, setpoint: 200 }), 'laeuft');
        });
        it('microwave never "heats up"', () =>
            assert.equal(
                phase({ ...base, program: 'Cooking.Oven.Program.Microwave.Max', cavity: 30, setpoint: 160 }),
                'laeuft',
            ));
        it('pause counts as running', () => assert.equal(phase({ ...base, operation: OP('Pause') }), 'laeuft'));
        it('finished', () => assert.equal(phase({ ...base, operation: OP('Finished') }), 'fertig'));
        it('script error and start win', () => {
            assert.equal(phase({ ...base, operation: OP('Ready'), scriptStatus: 'fehler' }), 'fehler');
            assert.equal(phase({ ...base, operation: OP('Ready'), scriptStatus: 'startet' }), 'startet');
        });
        it('no connection wins over everything', () =>
            assert.equal(phase({ ...base, connected: false, scriptStatus: 'fehler' }), 'offline'));
    });

    it('program names', () => {
        assert.equal(programName(HOT), 'Heißluft');
        assert.equal(programName('Cooking.Oven.Program.HeatingMode.TopBottomHeating'), 'Ober-/Unterhitze');
        assert.equal(programName('Cooking.Oven.Program.Microwave.90Watt'), 'Mikrowelle 90 W');
    });

    it('temperature limits per heating mode', () => {
        assert.equal(clampTemp('HotAir', 300), 275);
        assert.equal(clampTemp('SlowCook', 40), 70);
        assert.equal(clampTemp('HotAir', 182.4), 182);
    });

    it('no end = 23:59 h', () => {
        assert.equal(isNoEnd(NO_END_S), true);
        assert.equal(isNoEnd(86340), true);
        assert.equal(isNoEnd(2700), false);
        assert.equal(isNoEnd(undefined), false);
    });

    it('times', () => {
        assert.equal(fmtLeft(237, true), '3:57');
        assert.equal(fmtLeft(2520, false), '42 min');
        assert.equal(fmtLeft(5400, false), '1:30 h');
        assert.equal(fmtDauer(0), 'ohne Ende');
        assert.equal(fmtDauer(2700), '45 min');
        assert.equal(fmtDauer(5400), '1:30 h');
    });

    it('heat progress', () => {
        assert.equal(heatProgress(20, 200), 0);
        assert.equal(heatProgress(110, 200), 50);
        assert.equal(heatProgress(250, 200), 100);
    });

    it('preheat check mark for 10 min', () => {
        const now = 1_000_000_000;
        const p = 'BSH.Common.EnumType.EventPresentState.Present';
        assert.equal(preheatBadge([{ val: p, ts: now - 60_000 }], now), true);
        assert.equal(preheatBadge([{ val: p, ts: now - 11 * 60_000 }], now), false);
        assert.equal(preheatBadge([{ val: 'BSH.Common.EnumType.EventPresentState.Off', ts: now }], now), false);
    });

    it('hold: faster and bigger steps (measured in the preview: 180 -> 275 °C in 2.5 s)', () => {
        assert.equal(holdDelay(0), 500);
        assert.equal(holdDelay(500), 250);
        assert.equal(holdDelay(2100), 60);
        assert.equal(holdStep(5, 1000), 5);
        assert.equal(holdStep(5, 2500), 10);
    });

    describe('wish', () => {
        const sel = {
            art: 'ofen' as const,
            key: 'PizzaSetting',
            mKey: 'Max',
            soll: 400,
            dauer: 0,
            mDauer: 255,
            fast: true,
        };
        it('oven: clamps, no fast preheat where not allowed', () =>
            assert.deepEqual(wish(sel), { art: 'ofen', key: 'PizzaSetting', soll: 275, dauer: 0, fast: false }));
        it('microwave: duration, no temperature', () =>
            assert.deepEqual(wish({ ...sel, art: 'mikro' }), {
                art: 'mikro',
                key: 'Max',
                soll: 0,
                dauer: 255,
                fast: false,
            }));
    });

    it('start blocked', () => {
        assert.equal(
            startBlocked({ phase: 'aus', remoteStart: true, door: 'BSH.Common.EnumType.DoorState.Closed' }),
            '',
        );
        assert.match(startBlocked({ phase: 'aus', remoteStart: false, door: '' }), /Fernstart/);
        assert.match(
            startBlocked({ phase: 'an', remoteStart: true, door: 'BSH.Common.EnumType.DoorState.Open' }),
            /Tür/,
        );
        assert.match(startBlocked({ phase: 'laeuft', remoteStart: true, door: '' }), /läuft schon/);
    });
});
