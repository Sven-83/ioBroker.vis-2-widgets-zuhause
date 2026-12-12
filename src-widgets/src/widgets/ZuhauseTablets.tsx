/*
 * VIS-2 widget "Tablets": battery of up to three wall tablets and the reception of their charging plugs.
 * Look (decided 12.12.2026, "rings with a bolt"): one ring per tablet, green = on battery, gold with a light
 * running round = charging, red = problem; the bolt in the middle is lit while any tablet charges. Nothing
 * blinks. The tile shows only whether there is reception, the signal strength is in the popup.
 * The widget only reads, the charging script switches.
 */
import React from 'react';

import type { RxRenderWidgetProps, RxWidgetInfo, VisRxWidgetProps, VisRxWidgetState } from '@iobroker/types-vis-2';
import type VisRxWidget from '@iobroker/types-vis-2/visRxWidget';

import { Empfang, ensureTabletStyles, FARBE, LadeRing, ZAHL } from '../components/LadeRing';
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

const R = 18.6;
const DICKE = 3.5;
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
const BLITZ: Record<number, [number, number] | undefined> = { 2: [42.5, 15], 3: [42.5, 36.4] };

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
            <span style={{ font: `600 8px/8px ${fonts.text}`, color: '#a9e6bd' }}>{t.kurz}</span>
            <span
                style={{
                    font: `600 ${t.akku === 100 ? 15 : 18}px/15px ${fonts.numbers}`,
                    color: ZAHL[t.art],
                    textShadow: `0 0 6px ${FARBE[t.art]}aa`,
                    margin: '1px 0 1.5px',
                }}
            >
                {t.akku ?? '–'}
            </span>
            <Empfang
                da={t.empfang}
                size={8.5}
            />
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
        const laedt = liste.some(t => t.art === 'laedt');
        const stufe = motionClass(d.animationStufe, d.nachtAus, new Date(this.state.zhNow));
        const levelClass = motionAllowed(stufe) && d.animation === 'keine' ? `${stufe} zh-tab-still` : stufe;
        const blitz = BLITZ[liste.length];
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
                {blitz ? (
                    <svg
                        viewBox="-2 -3.2 4 6.4"
                        width={5}
                        height={8}
                        aria-hidden
                        style={{
                            position: 'absolute',
                            left: blitz[0] - 2.5,
                            top: blitz[1] - 4,
                            overflow: 'visible',
                            opacity: laedt ? 1 : 0.35,
                            transition: 'opacity 1s',
                            filter: laedt ? 'drop-shadow(0 0 2.5px #ffc53d)' : undefined,
                        }}
                    >
                        <path
                            d="M.8-3L-1.8.5H-.2L-.8 3L1.8-.5H.2Z"
                            fill={laedt ? '#ffd15c' : '#6fa984'}
                        />
                    </svg>
                ) : null}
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
                                          background: rot
                                              ? 'radial-gradient(circle at 50% 35%, #2d1417, #100607)'
                                              : 'radial-gradient(circle at 50% 35%, #13231a, #070c09)',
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
