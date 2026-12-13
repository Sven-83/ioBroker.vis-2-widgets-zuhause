import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
    festeGruppen,
    gartenDays,
    lampenText,
    lampeText,
    lampWindows,
    neuerName,
    parseGartenPlan,
    parseGruppen,
    parseLampen,
    removeGarten,
    saveGarten,
    serializeGruppen,
} from './gartenlicht';
import { toDraft } from './weihnacht';

const LAMPEN = parseLampen([
    { key: 'lampe1', name: 'Lampe 1', oid: 'a' },
    { key: 'lampe2', name: 'Lampe 2', oid: 'b' },
    { key: 'lampe3', name: 'Lampe 3', oid: 'c' },
    { key: 'moon', name: 'Moonlight', oid: 'd', form: 'kugel' },
]);
const KEYS = LAMPEN.map(x => x.key);
const SUN = Array.from({ length: 7 }, () => 987); // 16:27
const E1 = { sonne: 0, ende: '22:00', l: ['lampe1', 'lampe2', 'lampe3'] };
const plan = (...e: unknown[]): ReturnType<typeof parseGartenPlan> =>
    parseGartenPlan(JSON.stringify({ v: 1, tage: Array.from({ length: 7 }, () => e) }), KEYS);

describe('gartenlicht', () => {
    it('reads the lamps, drops broken and double ones', () => {
        assert.equal(LAMPEN.map(x => x.kurz + (x.kugel ? '*' : '')).join(), '1,2,3,M*');
        assert.deepEqual(parseLampen('kaputt'), []);
        const broken = [{ key: 'a', oid: 'x' }, { key: 'a', oid: 'y' }, { key: 'b.c', oid: 'z' }, null];
        assert.equal(parseLampen(broken).length, 1);
    });

    it('fixed groups and names', () => {
        assert.equal(
            festeGruppen(LAMPEN)
                .map(g => g.name)
                .join(),
            'Alle,Lampen 1–3',
        );
        assert.equal(lampenText(KEYS, LAMPEN), 'alle Lampen');
        assert.equal(lampenText(['lampe1', 'moon'], LAMPEN), 'Lampe 1, Moonlight');
        assert.equal(neuerName([{ name: 'Gruppe A', l: [] }]), 'Gruppe B');
    });

    it('own groups survive writing and reading', () => {
        const g = [{ name: 'Gruppe A', l: ['lampe1', 'moon'] }];
        assert.deepEqual(parseGruppen(serializeGruppen(g), KEYS), g);
        assert.deepEqual(parseGruppen('', KEYS), []);
    });

    it('run times: unknown lamps are dropped, windows per lamp are merged', () => {
        const p = plan(E1, { start: '21:00', ende: '22:30', l: ['lampe1', 'weg'] }, { start: '17:00', l: ['weg'] });
        assert.equal(p.tage[0].length, 2);
        assert.deepEqual(lampWindows(p, 'lampe1', 0, 987), [{ start: 987, end: 1350 }]);
        assert.deepEqual(lampWindows(p, 'lampe2', 0, 987), [{ start: 987, end: 1320 }]);
        assert.deepEqual(lampWindows(p, 'moon', 0, 987), []);
        assert.equal(parseGartenPlan(undefined, KEYS).tage.length, 7);
    });

    it('editing changes all days with the same run time and lamps', () => {
        const p = plan(E1);
        const orig = p.tage[0][0];
        const days = gartenDays(p, orig);
        assert.equal(days.size, 7);
        const n = saveGarten(p, 0, 0, orig, { ...toDraft(orig), bis: 1260 }, ['moon'], days, SUN);
        assert.deepEqual(n.tage[6], [{ sonne: 0, ende: '21:00', l: ['moon'] }]);
        assert.equal(p.tage[0][0].ende, '22:00');
        assert.equal(removeGarten(n, 0, 0).tage[0].length, 0);
        assert.equal(removeGarten(n, 0, 0).tage[1].length, 1);
    });

    it('a new run time is sorted in and not added twice', () => {
        const d = { su: false, von: 900, off: 0, frei: true, bis: 1380 };
        const a = saveGarten(plan(E1), 0, -1, null, d, ['moon'], new Set([0, 1]), SUN);
        assert.equal(a.tage[0][0].start, '15:00');
        assert.equal(a.tage[2].length, 1);
        assert.equal(saveGarten(a, 0, -1, null, d, ['moon'], new Set([0]), SUN).tage[0].length, 2);
    });

    it('status line of a lamp', () => {
        const now = new Date(2026, 11, 14, 18, 0);
        const s = { on: true, online: true, hand: false, handBis: 0, nachtTimer: false, naechsterStart: 0 };
        const w = [{ start: 987, end: 1320 }];
        const until = new Date(2026, 11, 14, 23, 0).getTime();
        const next = new Date(2026, 11, 15, 16, 27).getTime();
        assert.equal(lampeText(s, w, now), 'bis 22:00');
        assert.equal(lampeText(s, [], now), 'an');
        assert.equal(lampeText({ ...s, online: false }, w, now), 'kein Empfang');
        assert.equal(lampeText({ ...s, hand: true, handBis: until }, w, now), 'Hand bis 23:00');
        assert.equal(lampeText({ ...s, hand: true, handBis: until, nachtTimer: true }, w, now), 'Timer bis 23:00');
        assert.equal(lampeText({ ...s, on: false }, w, now), 'aus');
        assert.equal(lampeText({ ...s, on: false, naechsterStart: until }, w, now), 'ab 23:00');
        assert.equal(lampeText({ ...s, on: false, naechsterStart: next }, w, now), 'ab Di 16:27');
    });
});
