import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { parseTablets, segmente, signal, tabletIds, tabletView, zusammenfassung, type TabletConfig } from './tablets';

const RAW = { name: 'Tablet 1', basis: 'b.t1.', fully: 'fullybrowser.0.T1', dose: 'shelly.0.X#1' };
const C = parseTablets([RAW])[0];
const GUT: Record<string, unknown> = {
    'b.t1.akku': 66,
    'b.t1.warnung': false,
    'b.t1.grund': '',
    'b.t1.ziel': 80,
    'fullybrowser.0.T1.Info.isPlugged': false,
    'shelly.0.X#1.online': true,
    'shelly.0.X#1.rssi': -50,
    'shelly.0.X#1.Relay0.Switch': false,
    'shelly.0.X#1.Relay0.Power': 0,
};
const view = (over: Record<string, unknown> = {}, c: TabletConfig = C): ReturnType<typeof tabletView> => {
    const s: Record<string, unknown> = { ...GUT, ...over };
    return tabletView(c, id => s[id]);
};

describe('parseTablets', () => {
    it('reads JSON text, fills the short sign and drops the dot at the end', () => {
        const l = parseTablets(JSON.stringify([RAW]));
        assert.equal(l[0].kurz, 'T');
        assert.equal(l[0].basis, 'b.t1');
        assert.equal(l[0].messung, true);
    });

    it('ignores broken input, incomplete entries and more than three', () => {
        assert.deepEqual(parseTablets('[{'), []);
        assert.deepEqual(parseTablets(undefined), []);
        assert.deepEqual(parseTablets([null, 3, { name: 'x' }]), []);
        assert.equal(parseTablets([RAW, RAW, RAW, RAW]).length, 3);
    });

    it('asks for no power without a meter', () => {
        assert.equal(tabletIds({ ...C, messung: false }).watt, '');
    });
});

describe('tabletView', () => {
    it('on battery', () => {
        assert.equal(view().art, 'akku');
    });

    it('charges: tablet reports the cable or the plug measures power', () => {
        assert.equal(view({ 'fullybrowser.0.T1.Info.isPlugged': true }).art, 'laedt');
        assert.equal(view({ 'shelly.0.X#1.Relay0.Power': 7.6 }).art, 'laedt');
    });

    it('switched on without power is not charging', () => {
        assert.equal(view({ 'shelly.0.X#1.Relay0.Switch': true }).art, 'akku');
    });

    it('no reception wins, also while charging', () => {
        const t = view({ 'shelly.0.X#1.online': false, 'fullybrowser.0.T1.Info.isPlugged': true });
        assert.equal(t.art, 'problem');
        assert.match(t.text, /ohne Empfang/);
    });

    it('shows the reason of the script', () => {
        const t = view({ 'b.t1.warnung': true, 'b.t1.grund': 'Steckdose an, Tablet lädt nicht' });
        assert.equal(t.art, 'problem');
        assert.equal(t.text, 'Steckdose an, Tablet lädt nicht');
        assert.equal(view({ 'b.t1.warnung': true }).text, 'Bitte prüfen');
    });

    it('no values yet', () => {
        const t = tabletView(C, () => undefined);
        assert.equal(t.art, 'leer');
        assert.equal(t.empfang, null);
        assert.equal(t.ziel, 80);
    });

    it('limits the battery to 0…100', () => {
        assert.equal(view({ 'b.t1.akku': 104 }).akku, 100);
        assert.equal(view({ 'b.t1.akku': null }).akku, null);
    });

    it('summary', () => {
        assert.equal(zusammenfassung([view()]), 'Tablet 1 66 %, Läuft auf Akku');
    });
});

describe('ring and signal', () => {
    it('segments', () => {
        assert.equal(segmente(null, 16), 0);
        assert.equal(segmente(0, 16), 0);
        assert.equal(segmente(1, 16), 1);
        assert.equal(segmente(50, 16), 8);
        assert.equal(segmente(100, 16), 16);
    });

    it('signal', () => {
        assert.equal(signal(-50).balken, 4);
        assert.equal(signal(-69).text, 'gut');
        assert.equal(signal(-76).text, 'schwach');
        assert.equal(signal(-85).balken, 1);
        assert.equal(signal(null).balken, 0);
    });
});
