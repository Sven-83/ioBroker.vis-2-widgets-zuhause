import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { WUNSCH_MS, nimmWunsch, sprungHash, sprungSeite } from './sprung';

describe('sprungSeite', () => {
    it('opens the main tab when the tile itself warns, also if the other one has something', () => {
        assert.equal(sprungSeite(true, true, 'Sicherheit-Wohnung', 'Sicherheit-Keller'), 'Sicherheit-Wohnung');
        assert.equal(sprungSeite(true, false, 'Sicherheit-Wohnung', 'Sicherheit-Keller'), 'Sicherheit-Wohnung');
    });
    it('opens the alternative only when only it has something', () => {
        assert.equal(sprungSeite(false, true, 'Sicherheit-Wohnung', 'Sicherheit-Keller'), 'Sicherheit-Keller');
    });
    it('opens the main tab when nothing is going on or no alternative is set', () => {
        assert.equal(sprungSeite(false, false, 'Sicherheit-Wohnung', 'Sicherheit-Keller'), 'Sicherheit-Wohnung');
        assert.equal(sprungSeite(false, true, 'Sicherheit-Wohnung', ''), 'Sicherheit-Wohnung');
    });
});

describe('sprungHash', () => {
    it('keeps view and Jäger widget of the current hash', () => {
        assert.equal(
            sprungHash('#Hauptseite/w000001/Startseite', 'Sicherheit', 'X', 'w9'),
            '#Hauptseite/w000001/Sicherheit',
        );
        assert.equal(
            sprungHash('#Hauptseite/w000001/Startseite/', 'Sicherheit', '', ''),
            '#Hauptseite/w000001/Sicherheit',
        );
    });
    it('uses the settings without a path', () => {
        assert.equal(sprungHash('', 'Sicherheit', 'Hauptseite', 'w000001'), '#Hauptseite/w000001/Sicherheit');
        assert.equal(
            sprungHash('#Hauptseite', 'Sicherheit', 'Hauptseite', 'w000001'),
            '#Hauptseite/w000001/Sicherheit',
        );
    });
    it('encodes names and gives up without menu or widget', () => {
        assert.equal(sprungHash('', 'Licht & Co', 'Hauptseite', 'w1'), '#Hauptseite/w1/Licht%20%26%20Co');
        assert.equal(sprungHash('', '', 'Hauptseite', 'w1'), '');
        assert.equal(sprungHash('', 'Sicherheit', 'Hauptseite', ''), '');
    });
});

describe('nimmWunsch', () => {
    it('gives a fresh wish once, only to the widget with its start view', () => {
        const store = {
            __zuhauseSeiteWunsch: { start: 'Sicherheit-Wohnung', nach: 'Sicherheit-Keller', bis: 1000 + WUNSCH_MS },
        };
        assert.equal(nimmWunsch(store, 'Licht-Wohnung', 1000), null);
        assert.equal(nimmWunsch(store, 'Sicherheit-Wohnung', 1000), 'Sicherheit-Keller');
        assert.equal(nimmWunsch(store, 'Sicherheit-Wohnung', 1000), null);
    });
    it('drops an old wish', () => {
        const store = { __zuhauseSeiteWunsch: { start: 'S', nach: 'K', bis: 500 } };
        assert.equal(nimmWunsch(store, 'S', 1000), null);
        assert.equal(store.__zuhauseSeiteWunsch, undefined);
    });
});
