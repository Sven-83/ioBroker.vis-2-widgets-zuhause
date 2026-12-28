/*
 * Narrow mode store (see lib/schmal.ts): listens once for messages of the iPhone app and hands the
 * visible part to the popups. Only layout hints arrive this way; nothing is written or switched.
 */
import React from 'react';

import {
    ansichtMeldung,
    ECKE_ZEILE,
    eckeZeile,
    FENSTER_TYP,
    leseSchmal,
    schmalFrage,
    type SchmalLage,
} from '../lib/schmal';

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

/** Gap between the content and the corner (phone px) */
const ECKE_LUFT = 8;

/**
 * Keeps the rows of a popup clear of the corner with clock and signal (folded Duo): small rows beside it get
 * shorter, higher ones start below it, everything further down uses the full width. Measured, not fixed per popup.
 *
 * @param dialog the popup, positioned; its first child is the head
 * @param ecke width and height of the corner from the top right of the popup
 */
export function eckeAussparen(dialog: HTMLElement, ecke: [number, number] | null): void {
    dialog.querySelectorAll<HTMLElement>('[data-ecke]').forEach(e => {
        e.style.maxWidth = '';
        e.style.marginTop = '';
        delete e.dataset.ecke;
    });
    if (!ecke) {
        return;
    }
    const D = dialog.getBoundingClientRect();
    const k = D.width / dialog.offsetWidth || 1;
    const y = (e: Element): number => (e.getBoundingClientRect().top - D.top) / k + dialog.scrollTop;
    const rechts = dialog.offsetWidth - ecke[0] - ECKE_LUFT;
    const lauf = (eltern: Element): void => {
        for (const e of Array.from(eltern.children)) {
            if (!(e instanceof HTMLElement) || !e.offsetHeight) {
                continue;
            }
            const c = getComputedStyle(e);
            if (/absolute|fixed|sticky/.test(c.position)) {
                continue;
            }
            const art = eckeZeile(y(e), e.offsetHeight, ecke[1]);
            if (art === 'frei') {
                return;
            }
            const stapel = c.display === 'block' || (c.display === 'flex' && c.flexDirection === 'column');
            const karte = c.borderTopWidth !== '0px' || c.backgroundColor !== 'rgba(0, 0, 0, 0)';
            if (art === 'runter' && stapel && !karte && e.children.length > 1) {
                lauf(e);
                continue;
            }
            e.dataset.ecke = art;
            if (art === 'schmal') {
                // without border-box the padding comes on top
                const mehr =
                    c.boxSizing === 'border-box'
                        ? 0
                        : [c.paddingLeft, c.paddingRight, c.borderLeftWidth, c.borderRightWidth].reduce(
                              (sum, x) => sum + (parseFloat(x) || 0),
                              0,
                          );
                e.style.maxWidth = `${Math.floor(rechts - (e.getBoundingClientRect().left - D.left) / k - mehr)}px`;
                // narrower may mean higher: then it is better off below
                if (e.offsetHeight <= ECKE_ZEILE + 30) {
                    continue;
                }
                e.style.maxWidth = '';
            }
            e.style.marginTop = `${Math.ceil(ecke[1] + ECKE_LUFT - y(e))}px`;
            return;
        }
    };
    lauf(dialog);
}

/** Runs eckeAussparen after every render and whenever the content changes its size */
export function useEcke(ecke: [number, number] | null): React.RefObject<HTMLDivElement | null> {
    const ref = React.useRef<HTMLDivElement | null>(null);
    const [b, h] = ecke ?? [0, 0];
    React.useLayoutEffect(() => {
        if (ref.current) {
            eckeAussparen(ref.current, b ? [b, h] : null);
        }
    });
    React.useEffect(() => {
        const d = ref.current;
        if (!d || !b) {
            return;
        }
        const neu = (): void => eckeAussparen(d, [b, h]);
        const groesse = new ResizeObserver(neu);
        const beobachte = (): void => {
            groesse.disconnect();
            groesse.observe(d);
            Array.from(d.children).forEach(e => groesse.observe(e));
        };
        beobachte();
        const kinder = new MutationObserver(() => {
            neu();
            beobachte();
        });
        kinder.observe(d, { childList: true, subtree: true });
        return () => {
            groesse.disconnect();
            kinder.disconnect();
        };
    }, [b, h]);
    return ref;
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
