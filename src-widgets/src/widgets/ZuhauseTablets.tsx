/*
 * VIS-2 widget "Tablets": battery of up to three wall tablets and the reception of their charging plugs.
 * Look (decided 30.12.2026, "smooth rings"): one ring per tablet, green = on battery, gold with a bolt and a
 * light running round = charging, red = problem. The letter sits on a disc at the ring. Nothing blinks. A red
 * sign appears only when the plug has no reception, the signal strength is in the popup.
 * The widget only reads, the charging script switches.
 */
import React from 'react';

import type { RxRenderWidgetProps, RxWidgetInfo, VisRxWidgetProps, VisRxWidgetState } from '@iobroker/types-vis-2';
import type VisRxWidget from '@iobroker/types-vis-2/visRxWidget';

import { ensureTabletStyles, FARBE, LadeRing, ZAHL } from '../components/LadeRing';
import { Scaled } from '../components/Scaled';
import { TabletsPopup } from '../components/TabletsPopup';
import { TILE_BASE, Tile } from '../components/Tile';
import {
    parseTablets,
    tabletIds,
    tabletView,
    zusammenfassung,
    type TabletConfig,
    type TabletView,
} from '../lib/tablets';
import { ensureStyles, fonts, v } from '../lib/theme';
import { MOTION_FIELDS, motionAllowed, motionClass, PREFIX, SET_INFO } from '../lib/vis';
import { StateWatcher } from '../lib/watch';

const R = 17;
const DICKE = 4;
/** centres of the rings inside the border (85 × 85) for one, two and three tablets */
const MITTEN: Record<number, [number, number][]> = {
    1: [[42.5, 42.5]],
    2: [
        [21.8, 42.5],
        [63.2, 42.5],
    ],
    3: [
        [21.8, 23],
        [63.2, 23],
        [42.5, 61.8],
    ],
};
interface TabletsRxData {
    geraete: string;
    label: string;
    animation: string;
    animationStufe: string;
    nachtAus: boolean;
}

interface TabletsState extends VisRxWidgetState {
    zhPopup: boolean;
    zhNow: number;
}

function Ring({ t, i, mitte }: { t: TabletView; i: number; mitte: [number, number] }): React.JSX.Element {
    const g = 2 * R + DICKE;
    return (
        <span
            style={{
                position: 'absolute',
                left: mitte[0] - g / 2,
                top: mitte[1] - g / 2,
                width: g,
                height: g,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
            }}
        >
            <LadeRing
                art={t.art}
                akku={t.akku}
                r={R}
                dicke={DICKE}
                versatz={i / 3}
            />
            {/* above the ring: number, bolt while charging, letter, missing reception */}
            <svg
                viewBox={`${-g / 2} ${-g / 2} ${g} ${g}`}
                aria-hidden
                style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible' }}
            >
                <text
                    y={t.art === 'laedt' ? 2.6 : 0.6}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill={ZAHL[t.art]}
                    style={{ font: `700 ${t.akku === 100 ? 14 : 17}px ${fonts.numbers}` }}
                >
                    {t.akku ?? '–'}
                </text>
                {t.art === 'laedt' ? (
                    <path
                        transform="translate(0 -9.4) scale(1.25)"
                        d="M.8-3L-1.8.5H-.2L-.8 3L1.8-.5H.2Z"
                        fill={FARBE.laedt}
                    />
                ) : null}
                <circle
                    cx={-13}
                    cy={12}
                    r={5.6}
                    fill={t.art === 'problem' ? '#d8363d' : t.art === 'laedt' ? FARBE.laedt : '#eef1f3'}
                />
                <text
                    x={-13}
                    y={12.3}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill={t.art === 'problem' ? '#fff' : '#1b2027'}
                    style={{ font: `700 ${t.kurz.length > 1 ? 6 : 8}px ${fonts.text}` }}
                >
                    {t.kurz}
                </text>
                {t.empfang === false ? (
                    <g transform="translate(13 -12)">
                        <circle
                            r={5.8}
                            fill="#e5484d"
                            stroke="#fff"
                            strokeWidth={0.7}
                        />
                        <path
                            d="M-3.2-.7Q0-3.400 3.200-.7M-1.500 1.200Q0 0 1.500 1.200M0 3h.01M-3-3.200L3 3.200"
                            fill="none"
                            stroke="#fff"
                            strokeWidth={1.1}
                            strokeLinecap="round"
                        />
                    </g>
                ) : null}
            </svg>
        </span>
    );
}

export default class ZuhauseTablets extends (window.visRxWidget as typeof VisRxWidget)<TabletsRxData, TabletsState> {
    private watcher?: StateWatcher;
    private clock?: ReturnType<typeof setInterval>;
    private roh?: string;
    private cfg: TabletConfig[] = [];

    constructor(props: VisRxWidgetProps) {
        super(props);
        this.state = { ...this.state, zhPopup: false, zhNow: Date.now() };
    }

    static getWidgetInfo(): RxWidgetInfo {
        return {
            id: 'tplZuhauseTablets',
            ...SET_INFO,
            visName: 'ZuhauseTablets',
            visWidgetLabel: 'tablets_label',
            visAttrs: [
                {
                    name: 'common',
                    label: 'group_common',
                    fields: [
                        { name: 'label', type: 'text', label: 'tablets_name', default: 'Tablets' },
                        {
                            name: 'geraete',
                            type: 'json',
                            label: 'tablets_devices',
                            tooltip: 'tablets_devices_tip',
                            default: '[]',
                        },
                    ],
                },
                { name: 'motion', label: 'group_animation', fields: MOTION_FIELDS },
            ],
            visDefaultStyle: { width: TILE_BASE, height: TILE_BASE },
            visPrev: 'widgets/vis-2-widgets-zuhause/img/prev-kachel.png',
        };
    }

    // Do not delete: VIS-2 reads the widget configuration through the instance
    // eslint-disable-next-line class-methods-use-this
    getWidgetInfo(): RxWidgetInfo {
        return ZuhauseTablets.getWidgetInfo();
    }

    static getI18nPrefix(): string {
        return PREFIX;
    }

    componentDidMount(): void {
        super.componentDidMount();
        ensureStyles();
        ensureTabletStyles();
        this.watcher = new StateWatcher(this.props.context.socket, () => this.setState({ zhNow: Date.now() }));
        this.watch();
        // only for "animation off at night", values arrive by subscription
        this.clock = setInterval(() => this.setState({ zhNow: Date.now() }), 60_000);
    }

    onRxDataChanged(): void {
        this.watch();
    }

    componentWillUnmount(): void {
        if (this.clock) {
            clearInterval(this.clock);
        }
        this.watcher?.stop();
        super.componentWillUnmount();
    }

    private tablets(): TabletConfig[] {
        const g: unknown = this.state.rxData.geraete;
        const roh = typeof g === 'string' ? g : JSON.stringify(g ?? []);
        if (roh !== this.roh) {
            this.roh = roh;
            this.cfg = parseTablets(roh);
        }
        return this.cfg;
    }

    private watch(): void {
        void this.watcher?.watch(this.tablets().flatMap(c => Object.values(tabletIds(c)) as string[]));
    }

    private open = (): void => {
        if (!this.props.editMode && this.tablets().length) {
            this.setState({ zhPopup: true });
        }
    };

    private close = (): void => this.setState({ zhPopup: false });

    private onKeyDown = (e: React.KeyboardEvent): void => {
        if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
            e.preventDefault();
            this.open();
        }
    };

    renderWidgetBody(props: RxRenderWidgetProps): React.JSX.Element {
        super.renderWidgetBody(props);
        const d = this.state.rxData;
        const name = d.label || 'Tablets';
        const liste = this.tablets().map(c => tabletView(c, id => this.watcher?.snapshot(id)?.val));
        const rot = liste.some(t => t.art === 'problem');
        const stufe = motionClass(d.animationStufe, d.nachtAus, new Date(this.state.zhNow));
        const levelClass = motionAllowed(stufe) && d.animation === 'keine' ? `${stufe} zh-tab-still` : stufe;
        const text = zusammenfassung(liste);

        const overlay = liste.length ? (
            <span style={{ position: 'absolute', inset: 0 }}>
                {liste.map((t, i) => (
                    <Ring
                        key={`${i}-${t.name}`}
                        t={t}
                        i={i}
                        mitte={MITTEN[liste.length][i]}
                    />
                ))}
            </span>
        ) : undefined;

        return (
            <Scaled base={TILE_BASE}>
                {scale => (
                    <>
                        <Tile
                            look="switch-off"
                            surface={
                                liste.length
                                    ? {
                                          background: rot ? v('warn-bg') : v('st-on-bg'),
                                          border: `1.5px solid ${rot ? v('warn-bd') : v('st-on-bd')}`,
                                      }
                                    : undefined
                            }
                            label={liste.length ? '' : name}
                            hideEmptyLabel
                            ariaLabel={text ? `${name}: ${text}` : name}
                            title={text}
                            icon={null}
                            overlay={overlay}
                            clickable={!this.props.editMode && liste.length > 0}
                            levelClass={levelClass}
                            scale={scale}
                            onPointerUp={this.props.editMode ? undefined : this.open}
                            onKeyDown={this.props.editMode ? undefined : this.onKeyDown}
                        />
                        {this.state.zhPopup && !this.props.editMode ? (
                            <TabletsPopup
                                liste={liste}
                                title={name}
                                levelClass={levelClass}
                                onClose={this.close}
                            />
                        ) : null}
                    </>
                )}
            </Scaled>
        );
    }
}
