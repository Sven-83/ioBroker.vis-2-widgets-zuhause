import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { fensterForm } from './fensterform';

describe('window outlines for plain SVG', () => {
    const breite = (p: [number, number][]): number => Math.max(...p.map(x => x[0])) - Math.min(...p.map(x => x[0]));
    it('closed: sash lies in the frame', () => {
        const f = fensterForm('zu');
        assert.ok(breite(f.fluegel) < breite(f.rahmen));
        assert.equal(f.rahmen[0][0], -f.rahmen[1][0]);
    });
    it('open: hinge stays at the left, sash is narrow and taller at its free edge', () => {
        const f = fensterForm('offen');
        const zu = fensterForm('zu');
        assert.ok(Math.abs(f.fluegel[0][0] - zu.fluegel[0][0]) < 0.05);
        assert.ok(breite(f.fluegel) < breite(zu.fluegel) * 0.75);
        assert.ok(f.fluegel[2][1] - f.fluegel[1][1] > f.fluegel[3][1] - f.fluegel[0][1]);
    });
    it('tilted: the bottom edges meet, the top edge stands off', () => {
        const f = fensterForm('gekippt');
        const abstand = (i: number): number =>
            Math.hypot(f.rahmen[i][0] - f.fluegel[i][0], f.rahmen[i][1] - f.fluegel[i][1]);
        assert.ok(abstand(0) > 0.2 && abstand(1) > 0.2);
        assert.ok(abstand(2) < 0.08 && abstand(3) < 0.08);
    });
    it('fits into a pin (picture 0.77 of its size)', () => {
        for (const z of ['zu', 'gekippt', 'offen'] as const) {
            const f = fensterForm(z);
            for (const [x, y] of [...f.rahmen, ...f.fluegel]) {
                assert.ok(Math.abs(x) < 0.62 && Math.abs(y) < 0.64, `${z} ${x} ${y}`);
            }
        }
    });
});
