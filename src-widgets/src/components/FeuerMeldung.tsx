/*
 * Fire alarm over everything on the wall tablet: room, since when, one large button that mutes all sirens.
 * Muted: only a strip at the bottom, the page can be used again.
 */
import React from 'react';
import { createPortal } from 'react-dom';

import { FEUER_BASIS, FEUER_DPS, feuerBild } from '../lib/feuer';
import { fonts } from '../lib/theme';
import { StateWatcher, type Socket } from '../lib/watch';

/** above the catch layer of the dimmed screen */
const EBENE = 2147483001;
const ANTWORT_MS = 6_000;

interface Props {
    socket: Socket & { setState(id: string, val: ioBroker.SettableState): Promise<void> };
    /** the alarm window came up or went away (wakes a dimmed screen) */
    onLaut: (laut: boolean) => void;
}
interface State {
    stand: number;
    knopf: 'bereit' | 'gesendet' | 'fehler';
}

const rauch = (groesse: number): React.JSX.Element => (
    <svg
        aria-hidden="true"
        width={groesse}
        height={groesse}
        viewBox="0 0 48 48"
        fill="none"
        stroke="#ff8b8e"
        strokeWidth={2.6}
        strokeLinecap="round"
        style={{ flex: 'none' }}
    >
        <path d="M8 10h32v5a6 6 0 0 1-6 6H14a6 6 0 0 1-6-6z" />
        <path
            className="zh-a-drift"
            d="M17 27c-3 4 3 6 0 11M31 27c-3 4 3 6 0 11"
        />
        <path
            className="zh-a-drift zh-d-r2"
            d="M24 27c-3 4 3 6 0 14"
        />
    </svg>
);

export class FeuerMeldung extends React.Component<Props, State> {
    private watcher?: StateWatcher;
    private timer?: ReturnType<typeof setTimeout>;
    private laut = false;

    constructor(props: Props) {
        super(props);
        this.state = { stand: 0, knopf: 'bereit' };
    }

    componentDidMount(): void {
        this.watcher = new StateWatcher(this.props.socket, this.neu);
        void this.watcher.watch(FEUER_DPS.map(dp => `${FEUER_BASIS}.${dp}`));
    }

    componentWillUnmount(): void {
        clearTimeout(this.timer);
        this.watcher?.stop();
    }

    private bild(): ReturnType<typeof feuerBild> {
        return feuerBild(dp => this.watcher?.val(`${FEUER_BASIS}.${dp}`));
    }

    private neu = (): void => {
        const laut = this.bild()?.art === 'fenster';
        if (laut !== this.laut) {
            this.laut = laut;
            clearTimeout(this.timer);
            this.setState({ knopf: 'bereit' });
            this.props.onLaut(laut);
        }
        this.setState(s => ({ stand: s.stand + 1 }));
    };

    private stumm = (): void => {
        clearTimeout(this.timer);
        this.setState({ knopf: 'gesendet' });
        this.timer = setTimeout(() => this.setState({ knopf: 'fehler' }), ANTWORT_MS);
        this.props.socket.setState(`${FEUER_BASIS}.stumm`, { val: true, ack: false }).catch(() => {
            clearTimeout(this.timer);
            this.setState({ knopf: 'fehler' });
        });
    };

    render(): React.ReactNode {
        const b = this.bild();
        if (!b) {
            return null;
        }
        const rahmen: React.CSSProperties = {
            boxSizing: 'border-box',
            background: '#2a1719',
            border: '2px solid #e5484d',
            color: '#ece9e1',
            fontFamily: fonts.text,
        };
        if (b.art === 'streifen') {
            return createPortal(
                <div
                    role="status"
                    style={{
                        ...rahmen,
                        position: 'fixed',
                        zIndex: EBENE,
                        left: 12,
                        right: 12,
                        bottom: 12,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 12,
                        padding: '10px 16px',
                        borderRadius: 14,
                        pointerEvents: 'none',
                    }}
                >
                    {rauch(32)}
                    <span>
                        <b style={{ display: 'block', fontSize: 17 }}>{b.titel}</b>
                        <span style={{ color: '#ffb3b5', fontSize: 14 }}>{b.text}</span>
                    </span>
                </div>,
                document.body,
            );
        }
        return createPortal(
            <div
                role="alertdialog"
                aria-modal="true"
                aria-label={b.titel}
                style={{
                    position: 'fixed',
                    inset: 0,
                    zIndex: EBENE,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: 'rgba(14,10,11,.8)',
                }}
            >
                <div
                    style={{
                        ...rahmen,
                        width: 'min(600px, calc(100vw - 40px))',
                        padding: 26,
                        borderRadius: 22,
                        textAlign: 'center',
                    }}
                >
                    {rauch(76)}
                    <div style={{ fontSize: 34, fontWeight: 600, lineHeight: 1.15, margin: '6px 0' }}>{b.titel}</div>
                    <div style={{ color: '#ffb3b5', fontSize: 17, marginBottom: 20 }}>{b.text}</div>
                    <button
                        type="button"
                        className="zh-btn"
                        onClick={this.stumm}
                        style={{
                            width: '100%',
                            minHeight: 88,
                            border: 0,
                            borderRadius: 16,
                            background: '#f2c14e',
                            color: '#1d1d20',
                            fontSize: 26,
                            fontWeight: 600,
                        }}
                    >
                        {this.state.knopf === 'gesendet' ? 'Wird stumm geschaltet …' : 'Sirenen stumm'}
                    </button>
                    <div style={{ fontSize: 14, color: '#cfccc3', marginTop: 14 }}>
                        {this.state.knopf === 'fehler'
                            ? 'Keine Antwort. Bitte noch einmal drücken oder den Knopf am Rauchmelder nehmen.'
                            : 'Rollos bleiben oben, Licht bleibt an. Meldet ein weiterer Melder Rauch, wird es wieder laut.'}
                    </div>
                </div>
            </div>,
            document.body,
        );
    }
}
