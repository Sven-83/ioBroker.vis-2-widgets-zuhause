/* Drawn symbols and warning signs (lib/symbole.ts) for the pins. The markup is built from fixed parts only. */
import React from 'react';

import { type SymbolBild as Bild, symbolSvg, zeichenSvg } from '../lib/symbole';

export function SymbolBild(p: { bild: Bild; size: number; animate: boolean; stumm?: boolean }): React.JSX.Element {
    const id = React.useId();
    return (
        <svg
            viewBox="0 0 100 100"
            width={p.size}
            height={p.size}
            className={`zh-sym zh-sym-${p.bild.name}${p.stumm ? ' zh-sym-stumm' : ''}${p.animate ? '' : ' zh-sym-still'}`}
            aria-hidden
            dangerouslySetInnerHTML={{ __html: symbolSvg(p.bild, id) }}
        />
    );
}

/** left = battery, right = reception; top/bottom = which contact of the window */
export function Zeichen(p: { art: 'akku' | 'funk'; oben: boolean }): React.JSX.Element {
    const id = React.useId();
    return (
        <svg
            viewBox="0 0 40 40"
            width={20}
            height={20}
            className={`zh-zeichen zh-zeichen-${p.art}-${p.oben ? 'oben' : 'unten'}`}
            style={{ [p.art === 'akku' ? 'left' : 'right']: -10, [p.oben ? 'top' : 'bottom']: -10 }}
            aria-hidden
            dangerouslySetInnerHTML={{ __html: zeichenSvg(p.art, id) }}
        />
    );
}
