/*
 * The window picture of FensterBild.tsx as flat outlines, for places that draw plain SVG (folded phone view:
 * Safari misplaces 3D transforms inside an SVG). Same sizes and angles as the zh-f3 classes in theme.ts,
 * the sash stands in the middle of its movement. Unit: the size of the picture, origin in its centre.
 */
import type { FensterZustand } from './plan';

type P3 = [number, number, number];
export type Punkt = [number, number];

export interface FensterForm {
    rahmen: Punkt[];
    fluegel: Punkt[];
    griff: [Punkt, Punkt];
    /** line width of frame and sash */
    strich: number;
}

const TIEFE = 2.6;
const B = 0.78;
const H = 1.1;
const RAND = 0.075;
const grad = (g: number): number => (g * Math.PI) / 180;

function rotX([x, y, z]: P3, g: number): P3 {
    const [c, s] = [Math.cos(grad(g)), Math.sin(grad(g))];
    return [x, y * c - z * s, y * s + z * c];
}

function rotY([x, y, z]: P3, g: number): P3 {
    const [c, s] = [Math.cos(grad(g)), Math.sin(grad(g))];
    return [x * c + z * s, y, z * c - x * s];
}

export function fensterForm(zustand: FensterZustand): FensterForm {
    const gekippt = zustand === 'gekippt';
    /** view of the whole window, then perspective */
    const bild = (p: P3): Punkt => {
        let q = p;
        if (gekippt) {
            const [x, y, z] = rotX(rotY([p[0] * 0.9, p[1] * 0.9, p[2]], -40), -14);
            q = [x + 0.03, y, z];
        }
        const f = TIEFE / (TIEFE - q[2]);
        const rund = (n: number): number => Math.round(n * 1000) / 1000;
        return [rund(q[0] * f), rund(q[1] * f)];
    };
    const ecken = (b: number, h: number): P3[] => [
        [-b, -h, 0],
        [b, -h, 0],
        [b, h, 0],
        [-b, h, 0],
    ];
    const sb = B / 2 - 0.03;
    const sh = H / 2 - 0.03;
    const drehe = (p: P3): P3 => {
        if (gekippt) {
            const [x, y, z] = rotX([p[0], p[1] - sh, p[2]], -26);
            return [x, y + sh, z + 0.03];
        }
        if (zustand === 'offen') {
            const [x, y, z] = rotY([p[0] + sb, p[1], p[2]], -57);
            return [x - sb, y, z];
        }
        return p;
    };
    const m = RAND / 2;
    const gx = sb - 0.15;
    const griff: [P3, P3] = gekippt
        ? [
              [gx - 0.1, 0, 0],
              [gx + 0.02, 0, 0],
          ]
        : [
              [gx, -0.06, 0],
              [gx, 0.06, 0],
          ];
    return {
        rahmen: ecken(B / 2 - m, H / 2 - m).map(bild),
        fluegel: ecken(sb - m, sh - m).map(p => bild(drehe(p))),
        griff: [bild(drehe(griff[0])), bild(drehe(griff[1]))],
        strich: RAND,
    };
}
