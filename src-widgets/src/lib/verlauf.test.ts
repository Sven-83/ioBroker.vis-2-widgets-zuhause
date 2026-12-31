import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
    achse,
    beginn,
    feuchteStufe,
    fmtWert,
    grenzen,
    gruppiere,
    laufzeiten,
    naechster,
    ohneRand,
    reihe,
    seitText,
    stuecke,
    stundenProTag,
    zeitmarken,
    ZEITRAEUME,
    type Zeitraum,
} from './verlauf';

process.env.TZ = 'Europe/Berlin';
const H = 3_600_000;
const T = new Date(2026, 11, 31, 21, 0).getTime();

void test('humidity rating follows the shown (rounded) value, own limit per room', () => {
    assert.deepEqual(
        [36.6, 39.4, 39.6, 41.2, 60.4, 60.6, 75.6].map(x => feuchteStufe(x)),
        ['trocken', 'trocken', 'gut', 'gut', 'gut', 'feucht', 'feucht'],
    );
    assert.deepEqual([feuchteStufe(68, 70), feuchteStufe(71, 70)], ['gut', 'feucht']);
});

void test('history answer: null, text and points outside are dropped, sorted', () => {
    const r = reihe(
        [
            { ts: T - H, val: '41.5' },
            { ts: T - 2 * H, val: 40 },
            { ts: T - H, val: null },
            { ts: T - 30 * H, val: 1 },
            null,
        ],
        T - 24 * H,
        T,
    );
    assert.deepEqual(r, [
        { ts: T - 2 * H, val: 40 },
        { ts: T - H, val: 41.5 },
    ]);
    assert.deepEqual(reihe('error', 0, T), []);
});

void test('a pause of more than 3 h interrupts the line', () => {
    const p = [0, 1, 2, 6, 7].map(h => ({ ts: h * H, val: 1 }));
    assert.deepEqual(
        stuecke(p).map(s => s.length),
        [3, 2],
    );
    assert.deepEqual(stuecke([]), []);
});

void test('made-up point at the start of the range is dropped', () => {
    const p = [0, 23, 23.5].map(h => ({ ts: h * H, val: 40 }));
    assert.equal(ohneRand(p)[0].ts, 23 * H);
    assert.equal(ohneRand([0, 1, 2].map(h => ({ ts: h * H, val: 40 }))).length, 3);
    assert.equal(ohneRand([{ ts: 0, val: 1 }]).length, 1);
    assert.match(seitText([ohneRand(p)], 0), /^Aufzeichnung seit/);
});

void test('on-times of the humidifier, still running at the end', () => {
    const p = [0, 1, 1, 0, 1].map((val, i) => ({ ts: i * H, val }));
    assert.deepEqual(laufzeiten(p, 6 * H), [
        [H, 3 * H],
        [4 * H, 6 * H],
    ]);
    assert.deepEqual(laufzeiten([], H), []);
});

void test('axis: round steps, humidity always shows the good range', () => {
    assert.deepEqual(achse([41, 44], 'feuchte'), { von: 30, bis: 70, schritt: 10 });
    assert.deepEqual(achse([36, 85], 'feuchte'), { von: 30, bis: 90, schritt: 10 });
    assert.deepEqual(achse([22.7, 4.7, -1], 'temperatur'), { von: -5, bis: 25, schritt: 5 });
    assert.deepEqual(achse([-12, 22], 'temperatur'), { von: -20, bis: 30, schritt: 10 });
    assert.deepEqual(achse([], 'temperatur'), { von: 15, bis: 25, schritt: 5 });
    assert.ok(achse([20, 20], 'temperatur').bis > achse([20, 20], 'temperatur').von);
});

void test('time marks: every 4 or 6 h, noon for 7 days', () => {
    const std = (m: number[]): number[] => m.map(t => new Date(t).getHours());
    assert.deepEqual(std(zeitmarken(T - 24 * H, T, '24h', false)), [0, 4, 8, 12, 16, 20]);
    assert.deepEqual(std(zeitmarken(T - 24 * H, T, '24h', true)), [0, 6, 12, 18]);
    assert.equal(zeitmarken(T - 168 * H, T, '7t', true).length, 7);
});

void test('nearest point only when close enough', () => {
    const p = [
        { ts: 0, val: 1 },
        { ts: 10, val: 2 },
    ];
    assert.equal(naechster(p, 7, 5)?.val, 2);
    assert.equal(naechster(p, 40, 5), null);
    assert.equal(naechster([], 0, 5), null);
});

void test('note while the recording does not fill the range yet', () => {
    const seit = new Date(2026, 11, 31, 21, 5).getTime();
    assert.equal(seitText([[], [{ ts: seit, val: 1 }]], seit - 20 * H), 'Aufzeichnung seit 31.12., 21:05 Uhr');
    assert.equal(seitText([[{ ts: seit, val: 1 }]], seit - H), '');
    assert.equal(seitText([[]], 0), 'Noch keine Werte aufgezeichnet.');
});

void test('values as text', () => {
    assert.deepEqual(
        [
            fmtWert(36.6, 'feuchte'),
            fmtWert(4.66, 'temperatur'),
            fmtWert(-2.31, 'temperatur'),
            fmtWert(-0.01, 'temperatur'),
            fmtWert(null, 'feuchte'),
        ],
        ['37 %', '4,7°', '−2,3°', '0,0°', '–'],
    );
});

void test('ranges: never more than 2000 steps, long ones start at midnight and split without rest', () => {
    for (const [z, i] of Object.entries(ZEITRAEUME) as [Zeitraum, (typeof ZEITRAEUME)[Zeitraum]][]) {
        assert.ok((i.tage * 24 * H) / i.schritt <= 1700, z);
        if (i.gruppe) {
            const g = grenzen(z, T);
            assert.equal(g.length, i.tage / i.gruppe, z);
            assert.equal(g[0][0], beginn(z, T), z);
            assert.equal(g[g.length - 1][1], T, z);
            assert.ok(
                g.every((x, j) => new Date(x[0]).getHours() === 0 && (!j || g[j - 1][1] === x[0])),
                z,
            );
        } else {
            assert.equal(T - beginn(z, T), i.tage * 24 * H);
            assert.deepEqual(grenzen(z, T), []);
        }
    }
});

void test('day and week values: every day counts the same, days without data are missing', () => {
    const tag = (d: number, h: number): number => new Date(2026, 11, d, h).getTime();
    const mittel = [
        { ts: tag(30, 1), val: 40 },
        { ts: tag(31, 7), val: 60 },
        { ts: tag(31, 8), val: 60 },
        { ts: tag(31, 9), val: 60 },
    ];
    const extreme = [{ ts: tag(31, 7), val: 85 }];
    const tage = gruppiere(mittel, extreme, grenzen('1m', T));
    assert.deepEqual(
        tage.map(g => [new Date(g.von).getDate(), g.mittel, g.min, g.max]),
        [
            [30, 40, 40, 40],
            [31, 60, 60, 85],
        ],
    );
    const woche = gruppiere(mittel, extreme, grenzen('1j', T));
    assert.deepEqual(
        woche.map(g => [g.mittel, g.min, g.max]),
        [[50, 40, 85]],
    );
    assert.deepEqual(gruppiere([], extreme, grenzen('1m', T)), []);
});

void test('humidifier hours per day: over midnight, week average only over recorded days', () => {
    const tag = (d: number, h: number): number => new Date(2026, 11, d, h).getTime();
    const lauf: [number, number][] = [[tag(30, 22), tag(31, 1)]];
    const seit = tag(30, 12);
    assert.deepEqual(
        stundenProTag(lauf, grenzen('1m', T), seit).map(x => x.stunden),
        [2, 1],
    );
    assert.deepEqual(
        stundenProTag(lauf, grenzen('1j', T), seit).map(x => x.stunden),
        [1.5],
    );
    assert.deepEqual(stundenProTag(lauf, grenzen('1m', T), Infinity), []);
});

void test('time marks of the long ranges, note with the year', () => {
    const marken = (z: Zeitraum, schmal: boolean): number => zeitmarken(beginn(z, T), T, z, schmal).length;
    assert.deepEqual([marken('1m', false), marken('1m', true)], [6, 5]);
    assert.deepEqual([marken('3m', true), marken('1j', false), marken('1j', true)], [2, 11, 6]);
    const seit = new Date(2026, 11, 31, 21, 5).getTime();
    assert.equal(seitText([[{ ts: seit, val: 1 }]], beginn('1j', T), true), 'Aufzeichnung seit 31.12.2026, 21:05 Uhr');
});
