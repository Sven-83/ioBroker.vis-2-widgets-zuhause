import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Ruhe, seitenAnimationen, type RuheAnimation } from './ruhe';

function anim(iterations = Infinity, playState = 'running', alarm = false): RuheAnimation {
    const a: RuheAnimation = {
        playState,
        effect: { getTiming: () => ({ iterations }), target: { closest: () => (alarm ? {} : null) } },
        pause: () => {
            a.playState = 'paused';
        },
        play: () => {
            a.playState = 'running';
        },
    };
    return a;
}

describe('Ruhe', () => {
    it('pauses endless animations and continues them', () => {
        const a = anim();
        const r = new Ruhe(() => [a]);
        r.anhalten();
        assert.equal(a.playState, 'paused');
        r.weiter();
        assert.equal(a.playState, 'running');
    });

    it('leaves one-time animations and the alarm layer running', () => {
        const einmal = anim(1);
        const alarm = anim(Infinity, 'running', true);
        new Ruhe(() => [einmal, alarm]).anhalten();
        assert.equal(einmal.playState, 'running');
        assert.equal(alarm.playState, 'running');
    });

    it('does not start what was paused by somebody else', () => {
        const fremd = anim(Infinity, 'paused');
        const r = new Ruhe(() => [fremd]);
        r.anhalten();
        r.weiter();
        assert.equal(fremd.playState, 'paused');
    });

    it('catches animations that start while dimmed', () => {
        const liste = [anim()];
        const r = new Ruhe(() => liste);
        r.anhalten();
        liste.push(anim());
        r.anhalten();
        assert.deepEqual(
            liste.map(a => a.playState),
            ['paused', 'paused'],
        );
        r.weiter();
        assert.deepEqual(
            liste.map(a => a.playState),
            ['running', 'running'],
        );
    });

    it('does not revive animations of removed elements', () => {
        const weg = anim();
        let liste = [weg];
        const r = new Ruhe(() => liste);
        r.anhalten();
        liste = [];
        r.weiter();
        assert.equal(weg.playState, 'paused');
    });

    it('survives a browser without the interface', () => {
        assert.deepEqual(seitenAnimationen(), []);
        const r = new Ruhe(() => {
            throw new Error('no');
        });
        r.anhalten();
        r.weiter();
    });
});
