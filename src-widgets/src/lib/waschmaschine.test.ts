import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
    folderChanged,
    folderToWatch,
    remoteStartHint,
    careItems,
    DAY_MS,
    effectiveEnd,
    endOf,
    extrasOn,
    extraText,
    EXTRAS,
    nextAt,
    phase,
    presetTarget,
    progKey,
    progOf,
    programName,
    progressOf,
    shownOp,
    finishedAtOf,
    PROGS,
    selFromDevice,
    selFor,
    shownCare,
    spinsOf,
    spinText,
    startBlocked,
    stepIn,
    stepTarget,
    targetRange,
    tempText,
    washPhase,
    wishOf,
} from './waschmaschine';

// local time 11.12.2026 18:00
const NOW = new Date(2026, 11, 11, 18, 0, 0).getTime();
const H = 3_600_000;

describe('waschmaschine: programs', () => {
    it('20 programs, five only at the device (11.12.: 409 UnsupportedProgram)', () => {
        assert.equal(PROGS.length, 20);
        assert.deepEqual(
            PROGS.filter(p => !p.api).map(p => p.k),
            [
                'Steaming.Steaming',
                'Rinse',
                'Spin.SpinDrain',
                'DownDuvet.Down',
                'DelicatesSilk.DelicatesSilk.DelicatesSilkMP',
            ],
        );
    });
    it('keys and names', () => {
        assert.equal(progKey('LaundryCare.Washer.Program.Cotton.Eco4060'), 'Cotton.Eco4060');
        assert.equal(progKey('Dishcare.Dishwasher.Program.Eco50'), '');
        assert.equal(programName('LaundryCare.Washer.Program.DrumClean'), 'Trommelreinigung');
        assert.equal(programName('LaundryCare.Washer.Program.Foo'), 'Foo');
    });
    it('values: temperature and spin texts, spins up to the highest of the program', () => {
        assert.equal(tempText('Cold'), 'Kalt');
        assert.equal(tempText('GC40'), '40 °C');
        assert.equal(tempText(null), '–');
        assert.equal(spinText('Off'), 'Aus');
        assert.equal(spinText('RPM1400'), '1400');
        assert.deepEqual(spinsOf(progOf('Wool')!), ['Off', 'RPM400', 'RPM600', 'RPM800']);
        assert.deepEqual(spinsOf(progOf('Steaming.Steaming')!), []);
    });
    it('stepIn clamps at both ends', () => {
        const t = progOf('Cotton')!.t;
        assert.equal(stepIn(t, 'GC40', 1), 'GC60');
        assert.equal(stepIn(t, 'GC90', 1), 'GC90');
        assert.equal(stepIn(t, 'Cold', -1), 'Cold');
        assert.equal(stepIn([], null, 1), null);
    });
});

describe('waschmaschine: extras (Weg A, shown only)', () => {
    it('booleans and lists, off values hidden', () => {
        const stains = EXTRAS.find(e => e.k === 'stains')!;
        assert.equal(extraText(stains, 'LaundryCare.Washer.EnumType.Stains.Off'), null);
        assert.equal(extraText(stains, 'LaundryCare.Washer.EnumType.Stains.Grass'), 'Flecken Gras');
        assert.equal(extraText(stains, 'LaundryCare.Washer.EnumType.Stains.Coffee'), 'Flecken Coffee');
        assert.deepEqual(
            extrasOn({
                LaundryCare_Washer_Option_Prewash: true,
                LaundryCare_Washer_Option_RinsePlus: 'LaundryCare.Washer.EnumType.RinsePlus.Plus2',
                LaundryCare_Common_Option_SilentMode: false,
            }),
            ['Vorwäsche', 'Spülen + 2'],
        );
    });
});

describe('waschmaschine: phase + progress', () => {
    const ph = (operation: string, scriptStatus = 'bereit', connected: unknown = true): string =>
        phase({ connected, operation: `BSH.Common.EnumType.OperationState.${operation}`, scriptStatus });
    it('like oven / dishwasher', () => {
        assert.equal(ph('Ready'), 'an');
        assert.equal(ph('Inactive'), 'aus');
        assert.equal(ph('Run'), 'laeuft');
        assert.equal(ph('Pause'), 'laeuft');
        assert.equal(ph('DelayedStart'), 'geplant');
        assert.equal(ph('Finished'), 'fertig');
        assert.equal(ph('ActionRequired'), 'fehler');
        assert.equal(ph('Ready', 'fehler'), 'gestoppt');
        assert.equal(ph('Ready', 'startet'), 'startet');
        assert.equal(ph('Run', 'bereit', false), 'offline');
    });
    it('progress ignores the short 100 % at start/stop (11.12.)', () => {
        assert.equal(progressOf('Run', undefined, undefined, 100), 0);
        assert.equal(progressOf('Aborting', 0, 12780, 100), 0);
        assert.equal(progressOf('Run', 6390, 12780, undefined), 50);
        assert.equal(progressOf('Run', undefined, undefined, 37), 37);
        assert.equal(progressOf('Finished', undefined, undefined, 0), 100);
        assert.equal(progressOf('Run', 1, 1, 100), 99);
        assert.equal(washPhase(10), 0);
        assert.equal(washPhase(75), 1);
        assert.equal(washPhase(95), 2);
    });
});

describe('waschmaschine: recording 16.12.2026', () => {
    it('ring follows ProgramProgress, not time left / EstimatedTotalProgramTime (both count down)', () => {
        // 05:32:21: RemainingProgramTime 4440, EstimatedTotalProgramTime 4440, ProgramProgress 50
        assert.equal(progressOf('Run', 4440, 4440, 50), 50);
        assert.equal(progressOf('Run', 8880, 8880, 0), 0);
        // start 07:10:10: 100 for one second with 10740 s left
        assert.equal(progressOf('Run', 10740, 10740, 100), 0);
    });
    it('Knitterschutz (Run again after the end) is shown as finished', () => {
        assert.equal(shownOp('Run', 'knitterschutz'), 'Finished');
        assert.equal(shownOp('Pause', 'knitterschutz'), 'Finished');
        assert.equal(shownOp('Run', 'laeuft'), 'Run');
        assert.equal(shownOp('Ready', 'knitterschutz'), 'Ready');
        assert.equal(
            phase({ connected: true, operation: shownOp('Run', 'knitterschutz'), scriptStatus: 'knitterschutz' }),
            'fertig',
        );
    });
    it('finish time: first end from the script, also at the second Finished after the Knitterschutz', () => {
        const first = Date.UTC(2026, 11, 16, 8, 38, 25);
        assert.equal(finishedAtOf(first + 15 * 60_000, first), first); // Run of the Knitterschutz
        assert.equal(finishedAtOf(first + 45 * 60_000, first), first); // second Finished
        assert.equal(finishedAtOf(first + 5 * 3_600_000, first), first + 5 * 3_600_000); // old value: ignored
        assert.equal(finishedAtOf(first, undefined), first);
        assert.equal(finishedAtOf(undefined, first), undefined);
    });
});

describe('waschmaschine: time of the start', () => {
    const d = 3 * H;
    it('nextAt: today when ahead, else tomorrow', () => {
        assert.equal(nextAt(20, NOW), NOW + 2 * H);
        assert.equal(nextAt(17, NOW), NOW + 23 * H);
    });
    it('range: end at least now + duration, at most 24 h', () => {
        assert.deepEqual(targetRange('end', d, NOW), [NOW + d, NOW + 24 * H]);
        assert.deepEqual(targetRange('start', d, NOW), [NOW, NOW + 21 * H]);
        assert.equal(endOf('start', NOW + H, d), NOW + 4 * H);
    });
    it('presets: 20 Uhr end is too early for 3 h (grey), 20 Uhr start fits', () => {
        assert.equal(presetTarget(20, 'end', d, NOW), null);
        assert.equal(presetTarget(20, 'start', d, NOW), NOW + 2 * H);
        assert.equal(presetTarget(7, 'end', d, NOW), NOW + 13 * H);
        // 17 Uhr start tomorrow ends 20 Uhr = 26 h ahead -> grey
        assert.equal(presetTarget(17, 'start', d, NOW), null);
    });
    it('±15 min snaps to the quarter hour, below the range back to "sofort"', () => {
        assert.equal(stepTarget(null, 1, 'end', d, NOW + 5 * 60_000), NOW + d + 15 * 60_000);
        assert.equal(stepTarget(NOW + 4 * H, 1, 'end', d, NOW), NOW + 4 * H + 15 * 60_000);
        assert.equal(stepTarget(NOW + d, -1, 'end', d, NOW), null);
        assert.equal(stepTarget(null, -1, 'end', d, NOW), null);
        assert.equal(stepTarget(NOW + 24 * H, 1, 'end', d, NOW), NOW + 24 * H);
    });
    it('a passed end means start now', () => {
        assert.equal(effectiveEnd(NOW + 2 * H, d, NOW), 0);
        assert.equal(effectiveEnd(NOW + 4 * H, d, NOW), NOW + 4 * H);
    });
});

describe('waschmaschine: selection + wish', () => {
    it('from the device keeps its values when they fit the program', () => {
        const s = selFromDevice({ key: 'Cotton', temp: 'GC60', spin: 'RPM1200' });
        assert.deepEqual(s, { key: 'Cotton', temp: 'GC60', spin: 'RPM1200', endAt: 0, mode: 'end', fromDev: true });
        assert.equal(selFromDevice({ key: 'Wool', temp: 'GC90', spin: 'RPM1400' }).temp, 'GC30');
        assert.equal(selFromDevice({ key: 'Wool', temp: 'GC90', spin: 'RPM1400' }).spin, 'RPM800');
        assert.equal(selFromDevice({ key: '', temp: null, spin: null }).key, 'Cotton');
    });
    it('program on the tablet: defaults, no extras', () => {
        assert.deepEqual(selFor('Mix'), {
            key: 'Mix',
            temp: 'GC40',
            spin: 'RPM1400',
            endAt: 0,
            mode: 'end',
            fromDev: false,
        });
        assert.equal(selFor('Steaming.Steaming').spin, null);
    });
    it('wish sends the end only when it is later than now + duration', () => {
        const s = { ...selFor('Mix'), endAt: NOW + 5 * H };
        assert.deepEqual(wishOf(s, H, NOW), { key: 'Mix', temp: 'GC40', spin: 'RPM1400', ende: NOW + 5 * H });
        assert.equal(wishOf({ ...s, endAt: NOW + 30 * 60_000 }, H, NOW).ende, 0);
    });
    it('start blockers in order', () => {
        const base = { phase: 'an' as const, op: 'Ready', remoteStart: true, door: 'X.Closed', prog: progOf('Cotton') };
        assert.equal(startBlocked(base), '');
        assert.match(startBlocked({ ...base, remoteStart: false }), /Fernstart/);
        assert.match(startBlocked({ ...base, door: 'X.Open' }), /Tür/);
        assert.match(startBlocked({ ...base, prog: progOf('Rinse') }), /Spülen lässt sich nur am Gerät/);
        assert.match(startBlocked({ ...base, op: 'Inactive' }), /aus/);
        assert.match(startBlocked({ ...base, phase: 'offline' }), /Verbindung/);
    });
});

describe('waschmaschine: Wartung', () => {
    const json = JSON.stringify({
        trommel: { n: 60, max: 60, faellig: true },
        sieb: { letzte: NOW - 20 * DAY_MS, tage: 91, faellig: false },
        pumpe: { letzte: NOW - 91 * DAY_MS, tage: 91, faellig: true },
        schublade: { letzte: NOW - 29 * DAY_MS, tage: 30, faellig: false },
        dichtung: { letzte: NOW, tage: 30, faellig: false },
    });
    it('five cards from the JSON of the script', () => {
        const c = careItems(json, NOW);
        assert.deepEqual(
            c.map(x => [x.k, x.faellig, x.text]),
            [
                ['trommel', true, '60 / 60 Wäschen'],
                ['sieb', false, 'in 71 Tagen'],
                ['pumpe', true, 'fällig'],
                ['schublade', false, 'morgen'],
                ['dichtung', false, 'in 30 Tagen'],
            ],
        );
        assert.equal(c[0].auto, true);
        assert.equal(c[1].auto, false);
    });
    it('broken or missing JSON -> unknown cards, no hint', () => {
        assert.equal(
            careItems('{kaputt', NOW).every(x => !x.known && !x.faellig),
            true,
        );
        assert.equal(shownCare(careItems('', NOW), NOW), null);
    });
    it('due hints change every 3 s', () => {
        const c = careItems(json, NOW);
        assert.equal(shownCare(c, 0)?.k, 'trommel');
        assert.equal(shownCare(c, 3000)?.k, 'pumpe');
    });
});

describe('options folder to watch (re-subscribe loop 11.12.2026)', () => {
    it('an unknown selection keeps the watched folder and is no change', () => {
        assert.equal(folderToWatch('', 'SportFitness'), 'SportFitness');
        assert.equal(folderChanged('', 'SportFitness'), false);
    });
    it('a known other selection is a change', () => {
        assert.equal(folderToWatch('Cotton', 'SportFitness'), 'Cotton');
        assert.equal(folderChanged('Cotton', 'SportFitness'), true);
        assert.equal(folderChanged('Cotton', 'Cotton'), false);
        assert.equal(folderChanged('Cotton', ''), true);
    });
});

describe('remote start hint on the tile', () => {
    const closed = 'BSH.Common.EnumType.DoorState.Closed';
    it('machine on, door closed, remote start off', () => {
        assert.equal(remoteStartHint('an', closed, false), true);
    });
    it('no hint with open door, remote start on, unknown value or another phase', () => {
        assert.equal(remoteStartHint('an', 'BSH.Common.EnumType.DoorState.Open', false), false);
        assert.equal(remoteStartHint('an', closed, true), false);
        assert.equal(remoteStartHint('an', closed, undefined), false);
        assert.equal(remoteStartHint('aus', closed, false), false);
        assert.equal(remoteStartHint('laeuft', 'BSH.Common.EnumType.DoorState.Locked', false), false);
    });
});
