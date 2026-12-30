import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { MELDER_BOX, MELDER_PUNKT, MELDER_RISS } from './melderform';

describe('vibration detector on the glass', () => {
    const punkte = [...MELDER_RISS.matchAll(/[ML]([\d.]+) ([\d.]+)/g)].map(m => [Number(m[1]), Number(m[2])]);
    it('the crack starts at the detector and stays inside the pane', () => {
        assert.deepEqual(punkte[0], [MELDER_PUNKT.x, MELDER_PUNKT.y]);
        for (const [x, y] of punkte) {
            assert.ok(x >= 11.5 && x <= 66.5 && y >= 11.5 && y <= 98.5, `${x} ${y}`);
        }
    });
    it('the detector lies on the glass', () => {
        const { x, y, r } = MELDER_PUNKT;
        assert.ok(x - r > 11.5 && y + r < 98.5);
        assert.ok(y + r < MELDER_BOX.h && x + r < MELDER_BOX.w);
    });
});
