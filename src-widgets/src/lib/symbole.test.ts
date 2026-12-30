import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { saeule, symbolSvg, type SymbolName, zeichenSvg } from './symbole';

const NAMEN: SymbolName[] = ['tor', 'rauchmelder', 'bewegung', 'sirene', 'thermometer', 'waschmaschine', 'trockner'];

describe('drawn symbols', () => {
    it('state changes the picture, not only a colour outside', () => {
        for (const name of NAMEN.filter(n => n !== 'thermometer')) {
            assert.notEqual(symbolSvg({ name, an: true }, 'a'), symbolSvg({ name, an: false }, 'a'), name);
        }
    });
    it('markup is balanced and every used id is defined', () => {
        for (const name of NAMEN) {
            for (const an of [true, false]) {
                const s = symbolSvg({ name, an, wert: 20 }, ':r1:');
                assert.equal((s.match(/<g[ >]/g) || []).length, (s.match(/<\/g>/g) || []).length, name);
                for (const m of s.matchAll(/url\(#([^)]+)\)/g)) {
                    assert.ok(s.includes(`id="${m[1]}"`), `${name} ${m[1]}`);
                }
                assert.ok(!s.includes('NaN') && !s.includes('undefined'));
            }
        }
    });
    it('thermometer: column within the glass, cold is blue, no value is grey', () => {
        assert.deepEqual([saeule(-30), saeule(60), saeule(undefined), saeule(NaN)], [8, 48, 8, 8]);
        assert.ok(symbolSvg({ name: 'thermometer', an: false, wert: 3 }, 'a').includes('#4aa3ff'));
        assert.ok(symbolSvg({ name: 'thermometer', an: false, wert: 22 }, 'a').includes('#ef5a4c'));
        assert.ok(!/#4aa3ff|#ef5a4c/.test(symbolSvg({ name: 'thermometer', an: false }, 'a')));
    });
    it('warning signs differ in shape', () => {
        assert.ok(zeichenSvg('akku', 'a').includes('<rect'));
        assert.ok(!zeichenSvg('funk', 'a').includes('<rect'));
    });
});
