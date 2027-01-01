import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
    asModus,
    fmtDauer,
    fmtRh,
    heuteText,
    kachelZeile,
    restMin,
    startUnter,
    statusText,
    tankText,
    stepLaufzeit,
    stepZiel,
    tippenText,
    type BefStatus,
} from './befeuchter';

process.env.TZ = 'Europe/Berlin';
const T = new Date(2026, 11, 21, 22, 1).getTime();
const base: BefStatus = {
    modus: 'aus',
    laeuft: false,
    rh: 46.66,
    laufzeitMin: 60,
    timerBis: 0,
    ziel: 50,
    grund: '',
    empfangSteckdose: true,
    empfangSensor: true,
    tankLeer: false,
    tankSeit: 0,
    tankPruefung: false,
};

void test('humidity always with comma and one decimal', () => {
    assert.equal(fmtRh(46.66), '46,7');
    assert.equal(fmtRh(50), '50,0');
    assert.equal(fmtRh(null), '–');
});

void test('tile line: off, run time, without end, auto (Sven 20.12.)', () => {
    assert.equal(kachelZeile(base, T), '46,7 %');
    const an = { ...base, modus: 'an' as const, laeuft: true, timerBis: T + 59 * 60000 };
    assert.equal(kachelZeile(an, T), '46,7 % · 59 min');
    assert.equal(kachelZeile({ ...an, timerBis: T + 105 * 60000 }, T), '46,7 % · 1:45 h');
    assert.equal(kachelZeile({ ...an, timerBis: 0 }, T), '46,7 %');
    assert.equal(kachelZeile({ ...base, modus: 'auto' }, T), 'Auto · 46,7 %');
    assert.equal(kachelZeile({ ...base, modus: 'auto', laeuft: true }, T), 'Auto · 46,7 %');
    assert.equal(kachelZeile({ ...an, timerBis: T + 10_000 }, T), '46,7 % · 1 min');
    assert.equal(kachelZeile({ ...base, rh: null }, T), '– %');
});

void test('run time steps: 15 min to 8 h, ohne Ende at both ends', () => {
    assert.equal(stepLaufzeit(60, 1), 75);
    assert.equal(stepLaufzeit(15, -1), 15);
    assert.equal(stepLaufzeit(480, 1), 480);
    assert.equal(stepLaufzeit(0, 1), 15);
    assert.equal(stepLaufzeit(0, -1), 480);
    assert.deepEqual([stepZiel(40, -1), stepZiel(60, 1), stepZiel(50, 1)], [40, 60, 51]);
});

void test('durations and remaining time', () => {
    assert.deepEqual(
        [fmtDauer(0), fmtDauer(30), fmtDauer(60), fmtDauer(105)],
        ['ohne Ende', '30 min', '1:00 h', '1:45 h'],
    );
    assert.equal(restMin(T + 61_000, T), 2);
    assert.equal(restMin(0, T), 0);
    assert.equal(restMin(T - 1000, T), 0);
});

void test('status box texts', () => {
    assert.equal(
        statusText({ ...base, modus: 'an', laeuft: true, timerBis: T + 59 * 60000 }, T),
        'Läuft bis 50 %, höchstens noch 59 min (23:00 Uhr).',
    );
    assert.equal(statusText({ ...base, modus: 'an', laeuft: true }, T), 'Läuft ohne Zeitlimit bis 50 %.');
    assert.equal(
        statusText({ ...base, grund: 'Ausgeschaltet: Ziel 50 % erreicht' }, T),
        'Ausgeschaltet: Ziel 50 % erreicht.',
    );
    assert.equal(statusText({ ...base, grund: 'aus' }, T), 'Aus.');
    assert.deepEqual([60, 50, 45, 40].map(startUnter), [40, 40, 40, 35]);
    assert.equal(
        statusText({ ...base, modus: 'auto', grund: 'Nachtruhe bis 7 Uhr' }, T),
        'Auto: aus – Nachtruhe bis 7 Uhr.',
    );
    assert.match(statusText({ ...base, empfangSteckdose: false }, T), /antwortet nicht/);
    assert.equal(tippenText('auto', 60), 'Antippen der Kachel startet wieder Auto.');
    assert.equal(tippenText('an', 0), 'Antippen der Kachel: läuft ohne Ende.');
    assert.equal(heuteText(80 * 60), 'Heute gelaufen: 1:20 h');
    assert.equal(asModus('x'), 'aus');
});

test('empty tank: tile line in every mode, text with time, day and check', () => {
    for (const modus of ['aus', 'an', 'auto'] as const) {
        assert.equal(kachelZeile({ ...base, modus, tankLeer: true }, T), 'Tank leer');
    }
    const s = { ...base, tankLeer: true, tankSeit: new Date(2026, 11, 21, 14, 3).getTime() };
    assert.equal(tankText(s, T), 'seit 14:03 Uhr · bitte Wasser nachfüllen');
    assert.equal(tankText(s, T + 864e5), 'seit 21.12., 14:03 Uhr · bitte Wasser nachfüllen');
    assert.equal(tankText({ ...s, tankSeit: 0 }, T), 'Bitte Wasser nachfüllen');
    assert.equal(tankText({ ...s, tankPruefung: true }, T), 'Wird geprüft …');
});
