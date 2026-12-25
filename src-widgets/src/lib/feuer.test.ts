import assert from 'node:assert/strict';
import { test } from 'node:test';

import { feuerBild } from './feuer';

const bild = (w: Record<string, unknown>): ReturnType<typeof feuerBild> => feuerBild(dp => w[dp]);

void test('no alarm or no value: nothing', () => {
    assert.equal(bild({}), null);
    assert.equal(bild({ aktiv: false, raeume: 'Bad', sirenen: 'an' }), null);
});

void test('window while loud, strip when muted or paused', () => {
    const w = { aktiv: true, raeume: 'Bad, Flur', seit: '12:23', stummSeit: '12:24' };
    assert.deepEqual(bild({ ...w, sirenen: 'an' }), {
        art: 'fenster',
        titel: 'Rauch: Bad, Flur',
        text: 'seit 12:23 Uhr · alle Sirenen an',
    });
    assert.match(bild({ ...w, sirenen: 'beobachtung' })!.text, /Beobachtung/);
    assert.deepEqual(bild({ ...w, sirenen: 'stumm' }), {
        art: 'streifen',
        titel: 'Rauch: Bad, Flur',
        text: 'Sirenen stumm seit 12:24 Uhr',
    });
    assert.equal(bild({ ...w, sirenen: 'pause' })!.art, 'streifen');
});

void test('missing details never hide the alarm', () => {
    assert.deepEqual(bild({ aktiv: true }), { art: 'fenster', titel: 'Rauch gemeldet', text: 'alle Sirenen an' });
});
