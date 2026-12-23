import assert from 'node:assert/strict';
import test from 'node:test';

import {
    asPhase,
    heizText,
    istSommer,
    kachelZeile,
    mitTag,
    monatsblatt,
    pruefe,
    reihenfolge,
    RUECKKEHR_ZEIT,
    stepUhr,
} from './urlaub';

process.env.TZ = 'Europe/Berlin';
const t = (mo: number, d: number, h = 0, mi = 0, y = 2026): number => new Date(y, mo - 1, d, h, mi).getTime();

void test('tile line per phase', () => {
    const a = t(12, 24, 8);
    const b = t(1, 3, 18, 0, 2027);
    assert.deepEqual(
        (['aus', 'geplant', 'aktiv', 'vorheizen', 'ueberfaellig'] as const).map(p => kachelZeile(p, a, b)),
        ['', 'ab 24.12.', 'bis 03.01.', 'bis 03.01.', 'zurück?'],
    );
    assert.equal(asPhase('quatsch'), 'aus');
    assert.equal(asPhase(undefined), 'aus');
});

void test('summer and winter follow the clock change', () => {
    assert.equal(istSommer(new Date(2027, 2, 28, 1, 59)), false);
    assert.equal(istSommer(new Date(2027, 2, 28, 3, 0)), true);
    assert.equal(istSommer(new Date(2027, 9, 31, 12)), false);
});

void test('check of the times', () => {
    const now = t(12, 23, 9);
    assert.match(pruefe(0, 0, now), /Kalender/);
    assert.match(pruefe(t(12, 23, 8), t(12, 27, 18), now), /Start liegt/);
    assert.match(pruefe(0, t(12, 23, 8), now), /Rückkehr liegt/);
    assert.match(pruefe(t(12, 28, 8), t(12, 27, 18), now), /nach dem Start/);
    assert.equal(pruefe(0, t(12, 27, 18), now), '');
    assert.equal(pruefe(t(12, 24, 8), t(12, 27, 18), now), '');
});

void test('heating: exactly 38 h stays normal, one minute more lowers', () => {
    const s = t(12, 24, 8);
    const now = t(12, 23, 9);
    assert.match(heizText(s, s + 38 * 3_600_000, now), /bleibt normal/);
    assert.match(heizText(s, s + 38 * 3_600_000 + 60_000, now), /17 °C, wieder warm ab Do 24\.12\. 22:01/);
    assert.match(heizText(t(12, 20, 8), t(12, 24, 8), now), /heizt schon/);
});

void test('both times change: the valid one is written first', () => {
    assert.deepEqual(reihenfolge(t(12, 25), t(12, 27)), ['start', 'rueckkehr']);
    assert.deepEqual(reihenfolge(t(12, 28), t(12, 27)), ['rueckkehr', 'start']);
});

void test('day and time', () => {
    assert.equal(mitTag(t(3, 28), 0, RUECKKEHR_ZEIT), t(3, 28, 18));
    assert.equal(mitTag(t(10, 25), t(10, 1, 7, 30), RUECKKEHR_ZEIT), t(10, 25, 7, 30));
    assert.equal(stepUhr(t(12, 24, 18), 1), t(12, 24, 18, 30));
    assert.equal(stepUhr(t(12, 24, 18, 10), -1), t(12, 24, 18));
    assert.equal(stepUhr(t(12, 24, 0), -1), t(12, 24, 0));
    assert.equal(stepUhr(t(12, 24, 23, 30), 1), t(12, 24, 23, 30));
});

void test('calendar starts on Monday and has whole weeks', () => {
    const jan = monatsblatt(2027, 0); // 1 January 2027 is a Friday
    assert.equal(jan.indexOf(t(1, 1, 0, 0, 2027)), 4);
    assert.equal(jan.length % 7, 0);
    assert.equal(monatsblatt(2027, 1).filter(Boolean).length, 28);
    assert.equal(monatsblatt(2026, 9).filter(Boolean).length, 31);
});
