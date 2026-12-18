/*
 * A whole tablet page in phone size (iPhone app, folded; lib/schmal.ts): one scrolling column over the page with
 * a fixed head. The "✕" belongs to the page itself: a button of the app above the embedded page was not visible
 * on the real phone (Sven 18.12.2026).
 */
import React from 'react';
import { createPortal } from 'react-dom';

import { ansichtVon, schmalRahmen, type SchmalLage } from '../lib/schmal';
import { fonts } from '../lib/theme';

const STYLE_ID = 'zh-schmalseite-styles';
const CSS = `
.zss{position:fixed;z-index:1500;overflow:hidden;background:var(--bg,#232325);border-radius:18px;transform-origin:0 0;font-family:${fonts.text};color:var(--text,#ece9e1);user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}
.zss *{box-sizing:border-box}
.zss-roll{position:absolute;inset:0;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;scrollbar-width:none;display:flex;flex-direction:column;gap:10px;padding:0 4px 22px}
.zss-roll>*{flex:none}
.zss-kopf{position:sticky;top:0;z-index:6;display:flex;align-items:center;gap:10px;background:var(--bg,#232325);padding:4px 4px 8px 8px}
.zss-titel{flex:1;min-width:0}
.zss-titel h1{margin:0;font-size:22px;font-weight:700;line-height:1.2;display:flex;align-items:center;gap:8px}
.zss-titel small{display:block;font-size:12.5px;line-height:1.3;color:var(--text-2,#a3a19a)}
.zss-titel small.warn{color:var(--warn-fg,#ffb3b3);font-weight:600}
.zss-x{flex:none;width:46px;height:46px;padding:0;border-radius:13px;border:1px solid #5a5a62;background:#3b3b42;color:#f4f1ea;font-size:19px;line-height:1;cursor:pointer;touch-action:manipulation}
.zss-x:active{transform:scale(.94)}
`;

function ensure(): void {
    if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) {
        return;
    }
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CSS;
    document.head.appendChild(style);
}

/** The app also sends the visible part while another page is shown: only the page on screen reacts */
export function schmalAktiv(lage: SchmalLage | null, view: string, editMode: boolean): SchmalLage | null {
    return !editMode && ansichtVon(window.location.hash) === view ? lage : null;
}

/** Usable width of a card (screen px) whose padding left + right is `polster` */
export function schmalBreite(lage: SchmalLage, polster = 30): number {
    return Math.max(200, Math.round(schmalRahmen(lage, [window.innerWidth, window.innerHeight]).width - 8 - polster));
}

export function SchmalSeite({
    lage,
    className = '',
    titel,
    unter,
    warn,
    onZurueck,
    onTouch,
    children,
}: {
    lage: SchmalLage;
    className?: string;
    titel: React.ReactNode;
    unter?: React.ReactNode;
    /** second line in warning colour */
    warn?: boolean;
    onZurueck: () => void;
    onTouch?: () => void;
    children: React.ReactNode;
}): React.JSX.Element {
    ensure();
    const r = schmalRahmen(lage, [window.innerWidth, window.innerHeight]);
    return createPortal(
        <div
            className={`zss ${className}`}
            style={{ left: r.left, top: r.top, width: r.width, height: r.maxHeight, transform: `scale(${r.zoom})` }}
            onPointerDownCapture={onTouch}
            onPointerUpCapture={onTouch}
        >
            <div className="zss-roll">
                <header className="zss-kopf">
                    <div className="zss-titel">
                        <h1>{titel}</h1>
                        {unter ? <small className={warn ? 'warn' : undefined}>{unter}</small> : null}
                    </div>
                    <button
                        type="button"
                        className="zss-x"
                        aria-label="Zurück zur Startseite"
                        onClick={onZurueck}
                    >
                        ✕
                    </button>
                </header>
                {children}
            </div>
        </div>,
        document.body,
    );
}
