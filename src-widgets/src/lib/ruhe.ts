/*
 * Rest while the tablet is dimmed: endless animations cost battery although nobody sees them. They are paused
 * when the screen goes dark and continue from the same place when it wakes.
 * Animations that run once keep running (a popup that opens on the dark screen has to become visible), and so
 * does the flashing alarm layer.
 */

/** Part of the Web Animations API that is used */
export interface RuheAnimation {
    playState: string;
    effect: { getTiming?: () => { iterations?: number }; target?: RuheZiel | null } | null;
    pause: () => void;
    play: () => void;
}

interface RuheZiel {
    closest?: (selector: string) => unknown;
}

const IMMER_AKTIV = '.zh-alarm-layer';

export class Ruhe {
    private angehalten = new Set<RuheAnimation>();

    constructor(private readonly quelle: () => RuheAnimation[]) {}

    /** Pauses what runs endlessly; call again from time to time, tiles may start new animations while dimmed */
    anhalten(): void {
        const alle = this.lesen();
        const da = new Set(alle);
        // elements that are gone or got another animation: do not hold them in memory
        for (const a of this.angehalten) {
            if (!da.has(a)) {
                this.angehalten.delete(a);
            }
        }
        for (const a of alle) {
            if (
                a.playState === 'running' &&
                a.effect?.getTiming?.().iterations === Infinity &&
                !a.effect.target?.closest?.(IMMER_AKTIV)
            ) {
                a.pause();
                this.angehalten.add(a);
            }
        }
    }

    /** Continues only what was paused here */
    weiter(): void {
        const da = new Set(this.lesen());
        for (const a of this.angehalten) {
            // play() on an animation whose element is gone would bring it back to life
            if (da.has(a) && a.playState === 'paused') {
                a.play();
            }
        }
        this.angehalten.clear();
    }

    private lesen(): RuheAnimation[] {
        try {
            return this.quelle();
        } catch {
            return [];
        }
    }
}

/** All animations of the page; empty in browsers without document.getAnimations */
export function seitenAnimationen(): RuheAnimation[] {
    return typeof document !== 'undefined' && typeof document.getAnimations === 'function'
        ? document.getAnimations()
        : [];
}
