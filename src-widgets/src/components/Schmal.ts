/*
 * Narrow mode store (see lib/schmal.ts): listens once for messages of the iPhone app and hands the
 * visible part to the popups. Only layout hints arrive this way; nothing is written or switched.
 */
import React from 'react';

import { ansichtMeldung, FENSTER_TYP, leseSchmal, schmalFrage, type SchmalLage } from '../lib/schmal';

let aktuell: SchmalLage | null = null;
const hoerer = new Set<() => void>();
let installiert = false;

function installieren(): void {
    if (installiert || typeof window === 'undefined') {
        return;
    }
    installiert = true;
    window.addEventListener('message', e => {
        // only the page that embeds this one (the app) may switch the mode
        if (e.source !== window.parent || window.parent === window) {
            return;
        }
        const neu = leseSchmal(e.data);
        if (neu === undefined) {
            return;
        }
        aktuell = neu;
        hoerer.forEach(h => h());
    });
    // ask the app for the visible part: its last message may have come before this code was loaded
    if (window.parent !== window) {
        window.parent.postMessage(schmalFrage(), '*');
        // tell the app which view is shown, now and after every jump
        const melde = (): void => window.parent.postMessage(ansichtMeldung(window.location.hash), '*');
        window.addEventListener('hashchange', melde);
        melde();
    }
}

function abonnieren(h: () => void): () => void {
    installieren();
    hoerer.add(h);
    return () => hoerer.delete(h);
}

/** Visible part while the app shows this page zoomed in, otherwise null */
export function useSchmal(): SchmalLage | null {
    return React.useSyncExternalStore(
        abonnieren,
        () => aktuell,
        () => null,
    );
}

// listen from the start: the app sends the visible part before any popup opens
installieren();

/** Tells the app that a popup is open in narrow mode, so it can give it the whole screen */
export function useFensterMeldung(aktiv: boolean): void {
    React.useEffect(() => {
        if (!aktiv || window.parent === window) {
            return;
        }
        window.parent.postMessage({ typ: FENSTER_TYP, offen: true }, '*');
        return () => window.parent.postMessage({ typ: FENSTER_TYP, offen: false }, '*');
    }, [aktiv]);
}

/** Set by the popup frame for its content: true = lay out in one column */
export const SchmalKontext = React.createContext(false);

/**
 * For class widgets (no hooks): renders nothing, calls onChange with the visible part whenever the app
 * switches the narrow mode (null = normal page).
 */
export function SchmalMelder({ onChange }: { onChange: (lage: SchmalLage | null) => void }): null {
    const lage = useSchmal();
    React.useEffect(() => onChange(lage), [lage, onChange]);
    return null;
}
