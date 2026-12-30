/* Drawn picture (lib/bilder.ts). The markup is built from fixed parts only. */
import React from 'react';

import { type BildOpt, bildSvg } from '../lib/bilder';

export function Bild({ name, size, ...o }: { name: string; size: number } & BildOpt): React.JSX.Element {
    const id = React.useId();
    return (
        <svg
            viewBox="0 0 100 100"
            width={size}
            height={size}
            className={`zh-sym zh-bild-${name}`}
            aria-hidden
            style={{ flexShrink: 0, overflow: 'visible' }}
            dangerouslySetInnerHTML={{ __html: bildSvg(name, o, id) }}
        />
    );
}
