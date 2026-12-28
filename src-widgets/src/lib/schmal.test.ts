import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
    ANSICHT_TYP,
    ansichtMeldung,
    ansichtVon,
    ECKE_ZEILE,
    eckePlatz,
    eckeZeile,
    FRAGE_TYP,
    leseSchmal,
    SCHMAL_RAND,
    SCHMAL_TYP,
    schmalFrage,
    schmalRahmen,
} from './schmal';

describe('narrow mode message', () => {
    it('asks the app with its own type, never taken for an answer (15.12.)', () => {
        assert.deepEqual(schmalFrage(), { typ: FRAGE_TYP });
        assert.notEqual(FRAGE_TYP, SCHMAL_TYP);
        assert.equal(leseSchmal(schmalFrage()), undefined);
    });

    it('ignores other messages', () => {
        assert.equal(leseSchmal(null), undefined);
        assert.equal(leseSchmal('x'), undefined);
        assert.equal(leseSchmal({ typ: 'other', an: true }), undefined);
    });

    it('reads the visible part', () => {
        assert.deepEqual(leseSchmal({ typ: SCHMAL_TYP, an: true, sicht: [348, 100, 640, 800], massstab: 0.72 }), {
            sicht: [348, 100, 640, 800],
            massstab: 0.72,
        });
    });

    it('switches off on an = false and on broken values', () => {
        assert.equal(leseSchmal({ typ: SCHMAL_TYP, an: false }), null);
        assert.equal(leseSchmal({ typ: SCHMAL_TYP, an: true, sicht: [0, 0, 10], massstab: 1 }), null);
        assert.equal(leseSchmal({ typ: SCHMAL_TYP, an: true, sicht: [0, 0, 0, 10], massstab: 1 }), null);
        assert.equal(leseSchmal({ typ: SCHMAL_TYP, an: true, sicht: [0, 0, 10, 10], massstab: 9 }), null);
        assert.equal(leseSchmal({ typ: SCHMAL_TYP, an: true, sicht: [0, 0, 10, 'x'], massstab: 1 }), null);
        assert.equal(leseSchmal({ typ: SCHMAL_TYP, an: true, sicht: [0, 0, 10, 10], massstab: Number.NaN }), null);
    });
});

describe('narrow mode view report', () => {
    it('reads the view of a plain hash and of a jump hash (15.12.)', () => {
        assert.equal(ansichtVon('#Startseite'), 'Startseite');
        assert.equal(ansichtVon('#Frame/w000001/Sicherheit'), 'Frame');
        assert.equal(ansichtVon('#Licht%20Wohnung/w1/x'), 'Licht Wohnung');
        assert.equal(ansichtVon(''), '');
        assert.equal(ansichtVon('#%E0%A4%A'), '%E0%A4%A');
    });

    it('sends its own type', () => {
        assert.deepEqual(ansichtMeldung('#Energie'), { typ: ANSICHT_TYP, ansicht: 'Energie' });
        assert.equal(leseSchmal(ansichtMeldung('#Energie')), undefined);
    });
});

describe('corner with the clock (28.12.)', () => {
    const msg = { typ: SCHMAL_TYP, an: true, sicht: [0, 0, 466, 640], massstab: 1 };
    const rahmen = (ecke?: unknown): ReturnType<typeof schmalRahmen> =>
        schmalRahmen(leseSchmal({ ...msg, ecke })!, [1357, 900]);

    it('is optional, broken values are ignored', () => {
        assert.deepEqual(rahmen([80, 154]).ecke, [70, 144]);
        for (const e of [undefined, null, [80], [80, 0], [80, 'x'], [8, 100]]) {
            assert.equal(rahmen(e).ecke, null);
        }
        assert.equal(rahmen([80, 154]).width, 446);
    });

    it('small rows beside it, high ones below, the rest untouched', () => {
        assert.equal(eckeZeile(70, 40, 144), 'schmal');
        assert.equal(eckeZeile(70, ECKE_ZEILE + 1, 144), 'runter');
        assert.equal(eckeZeile(144, 400, 144), 'frei');
    });

    it('a dialog of fixed size goes where it stays larger', () => {
        const neben = eckePlatz(rahmen([80, 154]), 320, 480);
        assert.deepEqual([neben.width, neben.maxHeight, neben.top], [376, 620, 10]);
        const drunter = eckePlatz(rahmen([80, 154]), 900, 500);
        assert.deepEqual([drunter.width, drunter.maxHeight, drunter.top], [446, 476, 154]);
        assert.deepEqual(eckePlatz(rahmen(), 900, 500), rahmen());
    });
});

describe('narrow mode position', () => {
    it('fills the screen width minus the margin, in phone size', () => {
        const r = schmalRahmen({ sicht: [300, 100, 650, 800], massstab: 0.72 }, [1357, 900]);
        assert.equal(r.zoom, 1 / 0.72);
        assert.ok(Math.abs(r.width - (650 * 0.72 - 2 * SCHMAL_RAND)) < 1e-9);
        assert.ok(Math.abs(r.maxHeight - (800 * 0.72 - 2 * SCHMAL_RAND)) < 1e-9);
        assert.ok(Math.abs(r.left - (300 + SCHMAL_RAND / 0.72)) < 1e-9);
        // occupied on the page = width * zoom + 2 margins = the visible width
        assert.ok(Math.abs(r.width * r.zoom + 2 * (SCHMAL_RAND / 0.72) - 650) < 1e-9);
    });

    it('cuts the visible part to the page', () => {
        const r = schmalRahmen({ sicht: [-50, -20, 400, 1000], massstab: 1 }, [1357, 900]);
        assert.equal(r.left, SCHMAL_RAND);
        assert.equal(r.top, SCHMAL_RAND);
        assert.equal(r.width, 350 - 2 * SCHMAL_RAND);
        assert.equal(r.maxHeight, 900 - 2 * SCHMAL_RAND);
    });
});
