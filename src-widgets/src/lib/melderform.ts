/*
 * Vibration detector on the glass (type "glasbruch"): lies over the closed window picture.
 * Quiet = detector in the lower left corner, triggered = crack from the detector through the pane.
 * Shared by the floor plan pin and the folded phone view. Unit: hundredths of the picture size, box = frame.
 */
export type ScheibeZustand = 'ruhig' | 'riss';

export const MELDER_BOX = { w: 78, h: 110 };
/** visible glass: inside of frame and sash */
export const MELDER_GLAS = 'M11.5 11.5H66.5V98.5H11.5Z';
export const MELDER_RISS = 'M25 85L36 68L28 55L49 42L43 27L55 12M36 68L52 72L66 62';
export const MELDER_PUNKT = { x: 25, y: 85, r: 10.5 };
