import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
    achse,
    feuchteStufe,
    fmtWert,
    laufzeiten,
    naechster,
    ohneRand,
    reihe,
    schritt,
    seitText,
    stuecke,
    zeitmarken,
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
    assert.deepEqual([schritt(24), schritt(168)], [600_000, H]);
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
    assert.deepEqual(std(zeitmarken(T - 24 * H, T, 24, false)), [0, 4, 8, 12, 16, 20]);
    assert.deepEqual(std(zeitmarken(T - 24 * H, T, 24, true)), [0, 6, 12, 18]);
    assert.equal(zeitmarken(T - 168 * H, T, 168, true).length, 7);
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
