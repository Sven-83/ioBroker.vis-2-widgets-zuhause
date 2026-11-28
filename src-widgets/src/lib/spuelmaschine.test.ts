import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
    activeHints,
    activeOptions,
    enumTail,
    fmtDuration,
    fmtWhen,
    plannedEnd,
    phase,
    phaseActive,
    phaseDot,
    programName,
    progressPct,
    secondsLeft,
    shownHint,
    tileSub,
} from './spuelmaschine';

const OP = (s: string): string => `BSH.Common.EnumType.OperationState.${s}`;
const PW = (s: string): string => `BSH.Common.EnumType.PowerState.${s}`;

describe('spuelmaschine', () => {
    describe('phase', () => {
        it('real state 28.11.: Ready but power off -> aus', () =>
            assert.equal(phase({ connected: true, power: PW('Off'), operation: OP('Ready') }), 'aus'));
        it('power on without program -> an', () =>
            assert.equal(phase({ connected: true, power: PW('On'), operation: OP('Ready') }), 'an'));
        it('run and pause -> laeuft', () => {
            assert.equal(phase({ connected: true, power: PW('On'), operation: OP('Run') }), 'laeuft');
            assert.equal(phase({ connected: true, power: PW('On'), operation: OP('Pause') }), 'laeuft');
        });
        it('delayed start -> geplant', () =>
            assert.equal(phase({ connected: true, power: PW('On'), operation: OP('DelayedStart') }), 'geplant'));
        it('finished -> fertig', () =>
            assert.equal(phase({ connected: true, power: PW('On'), operation: OP('Finished') }), 'fertig'));
        it('error -> fehler', () =>
            assert.equal(phase({ connected: true, power: PW('On'), operation: OP('Error') }), 'fehler'));
        it('no connection wins', () =>
            assert.equal(phase({ connected: false, power: PW('On'), operation: OP('Run') }), 'offline'));
        it('connection not yet known is no warning', () =>
            assert.equal(phase({ connected: undefined, power: PW('Off'), operation: OP('Ready') }), 'aus'));
    });

    it('colours', () => {
        assert.equal(phaseActive('laeuft'), true);
        assert.equal(phaseActive('fertig'), true);
        assert.equal(phaseActive('an'), false);
        assert.equal(phaseDot('an'), 'ok');
        assert.equal(phaseDot('laeuft'), 'ok');
        assert.equal(phaseDot('aus'), 'bad');
        assert.equal(phaseDot('offline'), 'bad');
    });

    it('enumTail and program names', () => {
        assert.equal(enumTail(OP('Run')), 'Run');
        assert.equal(enumTail(null), '');
        assert.equal(programName('Dishcare.Dishwasher.Program.Kurz60'), 'Kurz 60°');
        assert.equal(programName('Dishcare.Dishwasher.Program.Eco50'), 'Eco 50°');
        assert.equal(programName('Dishcare.Dishwasher.Program.Neu99'), 'Neu99');
    });

    describe('secondsLeft', () => {
        it('counts down from the last report', () => assert.equal(secondsLeft(6000, 1000, 1000 + 60_000), 5940));
        it('never below 0', () => assert.equal(secondsLeft(30, 0 + 1, 100_000), 0));
        it('missing value', () => assert.equal(secondsLeft(null, 1, 2), undefined));
        it('negative value', () => assert.equal(secondsLeft(-5, 1, 2), undefined));
    });

    it('durations', () => {
        assert.equal(fmtDuration(6000), '1:40');
        assert.equal(fmtDuration(3600), '1:00');
        assert.equal(fmtDuration(300), '5 min');
        assert.equal(fmtDuration(10), '1 min');
        assert.equal(fmtDuration(0), '1 min');
    });

    it('progress', () => {
        assert.equal(progressPct(37.4), 37);
        assert.equal(progressPct(140), 100);
        assert.equal(progressPct('x'), 0);
    });

    describe('hints', () => {
        it('only true counts, fixed order', () =>
            assert.deepEqual(activeHints({ pflege: true, salz: true, filter: false, klarspueler: 'true' }), [
                'salz',
                'pflege',
            ]));
        it('change every 3 s', () => {
            assert.equal(shownHint(['salz', 'pflege'], 0), 'salz');
            assert.equal(shownHint(['salz', 'pflege'], 3000), 'pflege');
            assert.equal(shownHint(['salz', 'pflege'], 6000), 'salz');
            assert.equal(shownHint([], 0), null);
        });
    });

    it('options', () =>
        assert.deepEqual(
            activeOptions({
                Dishcare_Dishwasher_Option_ExtraDry: true,
                Dishcare_Dishwasher_Option_VarioSpeedPlus: true,
                Dishcare_Dishwasher_Option_HygienePlus: false,
            }),
            ['VarioSpeed+', 'Extra trocken'],
        ));

    describe('tileSub', () => {
        it('running', () => assert.deepEqual(tileSub('laeuft', { left: 6000 }), { pre: 'noch', value: '1:40' }));
        it('running without time', () => assert.deepEqual(tileSub('laeuft', {}), { pre: '', value: 'läuft' }));
        it('delayed', () =>
            assert.deepEqual(tileSub('geplant', { startIn: 3 * 3600 }), { pre: 'Start in', value: '3:00' }));
        it('finished', () => {
            const at = new Date(2026, 10, 28, 12, 19).getTime();
            assert.deepEqual(tileSub('fertig', { finishedAt: at }), { pre: 'fertig', value: '12:19' });
        });
        it('off', () => assert.deepEqual(tileSub('aus', {}), { pre: '', value: 'aus' }));
        it('offline: nothing (the wlan badge says it)', () => assert.equal(tileSub('offline', {}), null));
    });

    describe('fmtWhen', () => {
        const now = new Date(2026, 10, 28, 20, 35).getTime();
        it('today', () => assert.equal(fmtWhen(new Date(2026, 10, 28, 13, 19).getTime(), now), '13:19'));
        it('yesterday', () => assert.equal(fmtWhen(new Date(2026, 10, 27, 22, 5).getTime(), now), 'gestern 22:05'));
        it('this week', () => assert.equal(fmtWhen(new Date(2026, 10, 23, 9, 0).getTime(), now), 'Mo 09:00'));
        it('older', () => assert.equal(fmtWhen(new Date(2026, 10, 14, 9, 0).getTime(), now), '14.11. 09:00'));
    });

    describe('plannedEnd', () => {
        it('real 28.11.: on at 20:33, Kurz 60° 6000 s -> 22:13', () => {
            const now = new Date(2026, 10, 28, 20, 33).getTime();
            const end = plannedEnd(6000, now);
            assert.equal(end !== undefined ? new Date(end).toTimeString().slice(0, 5) : '', '22:13');
        });
        it('no duration', () => {
            assert.equal(plannedEnd(0, 1), undefined);
            assert.equal(plannedEnd(null, 1), undefined);
        });
    });
});
