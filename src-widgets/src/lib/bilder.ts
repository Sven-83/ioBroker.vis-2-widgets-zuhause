/*
 * Drawn pictures of the tiles, pins and pages in the look of the window picture: SVG markup in a 100 x 100 box.
 * Same motif and same states as the line icons of lib/icons.ts (they stay for the editor and for names without a
 * picture). Only numbers and fixed names go in, never texts of a data point.
 */
import { symbolSvg } from './symbole';

const G = (id: string, a: string, b: string, x = 0, y = 1): string =>
    `<linearGradient id="${id}" x1="0" y1="0" x2="${x}" y2="${y}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
const L = (d: string, f: string, w = 4, x = ''): string =>
    `<path d="${d}" fill="none" stroke="${f}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
/** crossed out = switched off, as in the line icons */
const STRICH = `${L('M14 12L86 88', '#1d1d20', 15)}${L('M14 12L86 88', '#ece9e1', 6.5)}`;

export interface BildOpt {
    on: boolean;
    animate: boolean;
    /** brightness of a dimmable lamp 0..100: the arc shows it */
    dimmer?: number;
    /** blind: 100 open .. 0 closed */
    offen?: number;
    /** thermometer °C, battery % */
    wert?: number;
    co2?: boolean;
    replay?: boolean;
    /** oven: what heats */
    heizt?: 'none' | 'heat' | 'heatfast' | 'mikro';
}
type Zeichner = (o: BildOpt, id: string) => string;
const a = (o: BildOpt, cls: string): string => (o.animate ? ` class="${cls}"` : '');

function lampe(o: BildOpt, id: string): string {
    const dim = o.dimmer !== undefined;
    const h = o.on ? (dim ? Math.max(1, Math.min(100, o.dimmer!)) : 100) : 0;
    const u = 2 * Math.PI * 46;
    const schein = h
        ? `<g${a(o, 'zh-a-glow')} stroke="#ffd667" stroke-width="5.5" stroke-linecap="round"><path d="M50 -9V-1M10 7L16 13M90 7L84 13M-3 42H5M103 42H95"/></g>`
        : '';
    return `<defs>${G(id, '#f3f6f8', '#8f99a3')}<radialGradient id="${id}g" cx=".42" cy=".35" r=".75"><stop offset="0" stop-color="${h ? '#fffbe6' : '#8b96a2'}"/><stop offset=".5" stop-color="${h ? '#ffe28a' : '#5f6a78'}"/><stop offset="1" stop-color="${h ? '#f0a020' : '#3c4550'}"/></radialGradient></defs>${
        dim
            ? `<circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" stroke-opacity=".28" stroke-width="6"/>${h ? `<circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-dasharray="${((u * h) / 100).toFixed(1)} ${u.toFixed(1)}" transform="rotate(-90 50 50)"/>` : ''}`
            : schein
    }<g transform="${dim ? 'translate(17 14) scale(.66)' : ''}"><path d="M50 5C30 5 17 19 17 38C17 54 30 58 33 71H67C70 58 83 54 83 38C83 19 70 5 50 5Z" fill="url(#${id}g)"${h ? ' stroke="#a8690c" stroke-width="3"' : ''}/>${L('M42 70L37 44L45 50L50 43L55 50L63 44L58 70', h ? '#c27a10' : '#aab3bd', 3.4)}${L('M28 38C28 27 34 19 43 16', '#fff', 5, `opacity="${h ? 0.9 : 0.5}"`)}<path d="M34 71H66V84Q66 88 62 89L56 95H44L38 89Q34 88 34 84Z" fill="url(#${id})"/>${L('M34 77H66M35 84H65', '#59636d', 2.6)}</g>`;
}

const garten: Zeichner = (o, id) =>
    `<defs>${G(id, '#86cf88', '#2f6f42')}</defs>${o.on ? `<g${a(o, 'zh-a-glow')}><circle cx="50" cy="35" r="33" fill="#ffd667" opacity=".3"/></g>` : ''}<rect x="46" y="48" width="8" height="42" fill="#aab3bb"/><path d="M33 24H67L62 50H38Z" fill="${o.on ? '#ffdf82' : '#5b6672'}"/><path d="M27 25L50 6L73 25Z" fill="#dfe4e8"/><path d="M50 6L73 25H50Z" fill="#aab3bb"/><path d="M7 90C5 72 12 62 27 60C29 74 24 86 12 92Z" fill="url(#${id})"/><path d="M93 90C95 72 88 62 73 60C71 74 76 86 88 92Z" fill="url(#${id})"/>${L('M12 88Q15 72 25 63M88 88Q85 72 75 63', '#bfe8bf', 2.4)}<path d="M4 92H96" stroke="#4d8a57" stroke-width="7" stroke-linecap="round"/>`;

const alarm: Zeichner = (o, id) => symbolSvg({ name: 'sirene', an: o.on }, id) + (o.on ? '' : STRICH);

/** letter: empty = pale closed envelope, post there = white letter with stamp that sticks out */
const post: Zeichner = (o, id) =>
    o.on
        ? `<defs>${G(id, '#fffdf3', '#e2d3a8')}</defs><g${a(o, 'zh-a-wobble')}><path d="M6 42L50 10L94 42V86Q94 91 89 91H11Q6 91 6 86Z" fill="#b98f45"/><path d="M18 22H82V66H18Z" fill="#ffffff"/><path d="M27 32H60M27 41H72M27 50H72" stroke="#a9b4be" stroke-width="4" stroke-linecap="round"/><path d="M66 24H79V38H66Z" fill="#e5484d"/><path d="M6 42L50 71L94 42V86Q94 91 89 91H11Q6 91 6 86Z" fill="url(#${id})"/>${L('M9 88L42 65M91 88L58 65', '#b98f45', 3.4)}</g>`
        : `<defs>${G(id, '#aab3bb', '#69737d')}</defs><rect x="8" y="24" width="84" height="58" rx="6" fill="url(#${id})"/>${L('M11 28L50 58L89 28', '#dfe4e8', 4.5)}${L('M11 79L38 52M89 79L62 52', '#59636d', 3.4)}`;

const tv: Zeichner = (o, id) =>
    `<defs>${G(id, o.on ? '#6bb3f0' : '#3a424c', o.on ? '#2b3f9a' : '#171b20', 1)}</defs><rect x="4" y="14" width="92" height="58" rx="6" fill="#c3cad0"/><rect x="8.500" y="18.500" width="83" height="49" rx="3" fill="url(#${id})"/>${o.on ? `<g${a(o, 'zh-a-flicker')}><path d="M9 67V52L30 36L46 49L62 32L91 54V67Z" fill="#7fe0a0"/><circle cx="73" cy="31" r="7" fill="#ffe08a"/></g>` : '<path d="M8.500 18.500H50L28 67.500H8.500Z" fill="#fff" opacity=".1"/>'}<path d="M43 72H57L60 85H40Z" fill="#8c959d"/><rect x="26" y="84" width="48" height="6.500" rx="3" fill="#dfe4e8"/>${o.on ? '' : STRICH}`;

/** camcorder, the same picture as in the ring of the tile (KreisRing) */
const kamera: Zeichner = o =>
    `<path d="M70 43L91 30Q95 28 95 33V67Q95 72 91 70L70 57Z" fill="${o.on ? '#2f7fd6' : '#6b7680'}" stroke="#2b333b" stroke-width="3.500" stroke-linejoin="round"/><rect x="5" y="23" width="67" height="54" rx="14" fill="${o.on ? '#ffffff' : '#c9ced3'}" stroke="#2b333b" stroke-width="3.500"/><circle${a(o, 'zh-a-rec')} cx="22" cy="40" r="7.300" fill="${o.on ? '#e5242b' : '#7b858e'}"/>${o.on ? '' : STRICH}`;

const haustuer: Zeichner = (o, id) =>
    `<defs>${G(id, '#b98a5e', '#6d4c30', 1)}</defs><path d="M16 4H84V95H16Z" fill="#dfe4e8"/><path d="M23 11H77V95H23Z" fill="#141c25"/>${
        o.on
            ? `<path d="M23 11H77V95H23Z" fill="url(#${id})"/><path d="M33 20H67V46H33ZM33 55H67V86H33Z" fill="#4a3220" opacity=".55"/><circle cx="70" cy="52" r="4" fill="#f4e6c8"/>`
            : `<path d="M23 11H77V95H23Z" fill="#ffe9a8" opacity=".2"/><path d="M23 11L57 20V99L23 95Z" fill="url(#${id})"/><path d="M30 24L50 29V50L30 47ZM30 57L50 60V87L30 85Z" fill="#4a3220" opacity=".55"/><circle cx="52" cy="57" r="3.600" fill="#f4e6c8"/>`
    }<path d="M8 95H92" stroke="#8c959d" stroke-width="5" stroke-linecap="round"/>`;

/** only the gate moves after a change, the house stands still: the gate is everything after the dark opening */
const garage: Zeichner = (o, id) => {
    const svg = symbolSvg({ name: 'tor', an: o.on }, id);
    const oeffnung = '<path d="M18 47H82V94H18Z" fill="#070c13"/>';
    const i = svg.indexOf(oeffnung) + oeffnung.length;
    return o.replay
        ? `${svg.slice(0, i)}<clipPath id="${id}t"><rect x="18" y="47" width="64" height="47"/></clipPath><g clip-path="url(#${id}t)"><g class="zh-a-garage">${svg.slice(i)}</g></g>`
        : svg;
};
const maschine =
    (name: 'waschmaschine' | 'trockner'): Zeichner =>
    (o, id) =>
        symbolSvg({ name, an: o.on || o.animate }, id);

const spuelmaschine: Zeichner = (o, id) =>
    `<defs>${G(id, '#ffffff', '#a9b2ba')}</defs><rect x="10" y="5" width="80" height="91" rx="9" fill="url(#${id})"/><path d="M10 25H90" stroke="#7b858e" stroke-width="3"/><rect x="18" y="11.500" width="24" height="7.500" rx="3" fill="#4b555f"/><circle cx="79" cy="15.500" r="4.400" fill="${o.on ? '#3fbf63' : '#8c959d'}"/><rect x="18" y="32" width="64" height="56" rx="6" fill="#16263a"/>${o.on ? '<path d="M18 76Q26 71 34 76T50 76T66 76T82 76V82Q82 88 76 88H24Q18 88 18 82Z" fill="#4aa3ff"/>' : ''}${[31, 50, 69].map(x => `<ellipse cx="${x}" cy="61" rx="7.500" ry="14" fill="#f4f6f8"/><ellipse cx="${x + 1.5}" cy="61" rx="4" ry="9" fill="#c3cbd2"/>`).join('')}${o.animate ? `<g stroke="#9fd0ff" stroke-width="4" stroke-linecap="round"><path class="zh-a-bregen" d="M32 36V42"/><path class="zh-a-bregen zh-d2" d="M50 36V42"/><path class="zh-a-bregen zh-d3" d="M68 36V42"/></g>` : ''}`;

const backofen: Zeichner = (o, id) => {
    const art = o.heizt ?? (o.animate ? 'heat' : 'none');
    const heiss = art === 'heat' || art === 'heatfast';
    const innen = heiss ? ['#ffb347', '#a53a10'] : art === 'mikro' ? ['#5fa8e8', '#1c3f75'] : ['#36404a', '#12171c'];
    const zusatz = heiss
        ? `<g fill="none" stroke="#fff0c8" stroke-width="4.5" stroke-linecap="round">${[26, 41, 56].map((x, i) => `<path class="zh-a-bdampf${['', ' zh-d2', ' zh-d3'][i]}${art === 'heatfast' ? ' zh-bo-fast' : ''}" d="M${x} 66c5-6-5-11 0-18"/>`).join('')}</g>`
        : art === 'mikro'
          ? `<g fill="none" stroke="#dff0ff" stroke-width="4.5" stroke-linecap="round">${[36, 48, 60].map((y, i) => `<path class="zh-bo-wave" style="animation-delay:${i * 0.25}s" d="M20 ${y}q5-6 10.500 0t10.500 0 10.500 0 10.500 0"/>`).join('')}</g>`
          : '';
    return `<defs>${G(id, '#eceff1', '#97a1aa')}${G(`${id}g`, innen[0], innen[1])}</defs><rect x="4" y="17" width="92" height="66" rx="8" fill="url(#${id})"/><rect x="11" y="25" width="60" height="50" rx="5" fill="url(#${id}g)"/>${zusatz || '<path d="M11 58H71" stroke="#59636d" stroke-width="3"/>'}<path d="M11 25H40L24 75H11Z" fill="#fff" opacity=".12"/><path d="M76 32V68" stroke="#6b757e" stroke-width="3.400" stroke-linecap="round"/>${[33, 50, 67].map((y, i) => `<circle cx="87" cy="${y}" r="4.600" fill="${i === 0 && art !== 'none' ? (heiss ? '#ff9a3d' : '#4aa3ff') : '#59636d'}"/>`).join('')}`;
};

const aquarium: Zeichner = (o, id) =>
    `<defs>${G(id, '#6fc3f2', '#134b7d')}</defs><rect x="4" y="12" width="92" height="9" rx="3" fill="#c3cad0"/><rect x="6" y="23" width="88" height="62" rx="4" fill="url(#${id})"/><path d="M6 76Q28 68 50 76T94 74V81Q94 85 90 85H10Q6 85 6 81Z" fill="#b99a6b"/>${L('M20 76C14 64 25 58 19 46M31 77C26 68 35 62 30 54M80 75C74 62 86 56 79 42', '#5fc777', 5)}<g${a(o, 'zh-a-swim')}><path d="M44 50Q54 40 66 50Q54 60 44 50L35 43V57Z" fill="#ff9d4a"/><circle cx="59" cy="48" r="2" fill="#20262c"/></g>${o.co2 ? '<g fill="#cfe9ff"><circle class="zh-a-bdampf" cx="70" cy="42" r="3"/><circle class="zh-a-bdampf zh-d2" cx="62" cy="36" r="2.400"/></g>' : ''}<rect x="4" y="85" width="92" height="7" rx="3" fill="#59636d"/>`;

const steckdose: Zeichner = (o, id) =>
    `<defs>${G(id, o.on ? '#ffffff' : '#c9ced2', o.on ? '#c4cbd1' : '#8a9299')}${G(`${id}i`, '#9aa3ab', '#eef1f3')}</defs><rect x="5" y="5" width="90" height="90" rx="17" fill="url(#${id})"/><rect x="5" y="5" width="90" height="90" rx="17" fill="none" stroke="#5b6670" stroke-width="2.500"/><circle cx="50" cy="50" r="33" fill="url(#${id}i)"/><circle cx="50" cy="50" r="33" fill="none" stroke="${o.on ? '#f5a623' : '#6b757e'}" stroke-width="${o.on ? 7 : 3}"${o.on ? a(o, 'zh-a-ring') : ''}/><circle cx="50" cy="50" r="25" fill="${o.on ? '#fff6dd' : '#b7bec4'}"/><circle cx="38" cy="50" r="5.600" fill="#20262c"/><circle cx="62" cy="50" r="5.600" fill="#20262c"/><path d="M45 24H55V32H45ZM45 68H55V76H45Z" fill="#7a848d"/>`;

const rollo: Zeichner = (o, id) => {
    const p = Math.max(0, Math.min(100, o.offen ?? (o.on ? 15 : 85)));
    let q = '';
    for (let i = 1; i < 11; i++) {
        q += `<path d="M19 ${(92 - i * 7.1).toFixed(1)}H81" stroke="#5c6872" stroke-width="2.400"/>`;
    }
    return `<defs>${G(id, '#eef2f5', '#8d99a5')}${G(`${id}s`, '#8fc2ee', '#e9d9a8')}<clipPath id="${id}c"><rect x="19" y="21" width="62" height="71"/></clipPath></defs><rect x="11" y="13" width="78" height="83" rx="5" fill="#dfe4e8"/><rect x="19" y="21" width="62" height="71" fill="url(#${id}s)"/><path d="M50 21V92" stroke="#dfe4e8" stroke-width="5"/>${L('M27 50L43 30', '#fff', 4, 'opacity=".7"')}<g clip-path="url(#${id}c)"><g class="zh-panzer" style="transform:translateY(${((-p / 100) * 71).toFixed(1)}px)"><rect x="19" y="21" width="62" height="71" fill="#b9c3cc"/><g${a(o, 'zh-a-slats')}>${q}</g><rect x="19" y="87" width="62" height="5" fill="#6b7782"/></g></g><rect x="6" y="4" width="88" height="17" rx="5" fill="url(#${id})"/><path d="M8 17H92" stroke="#5c6872" stroke-width="2"/>`;
};

const heizung: Zeichner = (o, id) =>
    `<defs>${G(id, '#ffb055', '#e8481c')}</defs><path d="M51 3C57 24 80 35 80 61A30 30 0 0 1 20 61C20 46 33 41 33 24C42 29 46 36 46 43C53 32 54 17 51 3Z" fill="${o.on ? `url(#${id})` : '#6a7580'}"/><path d="M50 47C54 57 65 61 65 72A15 15 0 0 1 35 72C35 61 46 58 50 47Z" fill="${o.on ? '#ffe08a' : '#9aa4ad'}"/>`;

const wolke = (id: string, extra: string, cls = '', hoch = 0): string =>
    `<defs>${G(id, '#ffffff', '#9fb0c0')}</defs>${extra}<g${cls}><path transform="translate(0 ${hoch})" d="M26 66A19 19 0 0 1 26 28A26 26 0 0 1 74 25A20 20 0 0 1 77 66Z" fill="url(#${id})"/></g>`;
const sonne = (x: number, y: number, r: number, cls: string): string =>
    `<g${cls}><circle cx="${x}" cy="${y}" r="${r}" fill="#ffc94d"/><path d="${[0, 45, 90, 135, 180, 225, 270, 315].map(w => `M${(x + Math.cos((w * Math.PI) / 180) * r * 1.4).toFixed(1)} ${(y + Math.sin((w * Math.PI) / 180) * r * 1.4).toFixed(1)}L${(x + Math.cos((w * Math.PI) / 180) * r * 1.85).toFixed(1)} ${(y + Math.sin((w * Math.PI) / 180) * r * 1.85).toFixed(1)}`).join('')}" stroke="#ffc94d" stroke-width="6" stroke-linecap="round"/></g>`;
const TROPFEN = (o: BildOpt): string =>
    `<g stroke="#4aa3ff" stroke-width="6.500" stroke-linecap="round"><path${a(o, 'zh-a-bregen')} d="M31 72L27 85"/><path${a(o, 'zh-a-bregen zh-d2')} d="M51 72L47 85"/><path${a(o, 'zh-a-bregen zh-d3')} d="M71 72L67 85"/></g>`;

const schule: Zeichner = () =>
    '<path d="M22 46V68Q50 86 78 68V46Z" fill="#3a5f96"/><path d="M50 18L97 41L50 64L3 41Z" fill="#6f9bd8"/><path d="M50 18L97 41L50 44Z" fill="#a9c8ef"/><path d="M88 45V70" stroke="#f2c14e" stroke-width="4"/><circle cx="88" cy="74" r="6" fill="#f2c14e"/>';

const flamme = heizung;
const solar: Zeichner = (o, id) =>
    `<defs>${G(id, '#4f8fd6', '#1b3f73')}</defs>${sonne(76, 24, 13, a(o, 'zh-a-slow'))}<path d="M20 38H84L95 80H6Z" fill="#e6eaed"/><path d="M24 42H81L90 76H12Z" fill="url(#${id})"/>${L('M19 58H86M43 42L37 76M62 42L65 76', '#bcd8f5', 2.6)}<path d="M50 80V93M34 93H66" stroke="#8c959d" stroke-width="6" stroke-linecap="round"/>`;
const speicher: Zeichner = (o, id) => {
    const p = Math.max(0, Math.min(100, o.wert ?? 60));
    return `<defs>${G(id, '#ffffff', '#aeb6bd', 1)}</defs><rect x="38" y="4" width="24" height="10" rx="3" fill="#aab3bb"/><rect x="22" y="12" width="56" height="84" rx="9" fill="url(#${id})"/><rect x="30" y="20" width="40" height="68" rx="5" fill="#17202b"/><rect x="33" y="${(23 + 62 * (1 - p / 100)).toFixed(1)}" width="34" height="${(0.62 * p).toFixed(1)}" rx="3" fill="#35b872"/>`;
};
/** network devices: tower of the UniFi router, switch, access point, unknown switch / powerline plug */
const router: Zeichner = (_o, id) =>
    `<defs><linearGradient id="${id}"><stop offset="0" stop-color="#d3d9de"/><stop offset=".3" stop-color="#fff"/><stop offset=".65" stop-color="#f4f6f8"/><stop offset="1" stop-color="#a7b0b9"/></linearGradient></defs><ellipse cx="50" cy="95" rx="25" ry="3.5" fill="#000" opacity=".3"/><path d="M22 24C22 10 35 3 50 3S78 10 78 24V77Q78 95 60 95H40Q22 95 22 77Z" fill="url(#${id})"/><path d="M22 24H78" stroke="#3d8bff" stroke-width="6" stroke-linecap="butt"/><rect x="45" y="45" width="10" height="19" rx="5" fill="#14305f"/><path d="M50 50.5v.01M48.6 57h2.8" stroke="#8fc0ff" stroke-width="3" stroke-linecap="round"/>`;
const netzschalter: Zeichner = (_o, id) =>
    `<defs>${G(id, '#ffffff', '#9ba6b0')}</defs><rect x="3" y="30" width="94" height="42" rx="8" fill="url(#${id})"/>${[12, 28, 44, 60].map(x => `<rect x="${x}" y="43" width="12" height="15" rx="2" fill="#17202b"/><rect x="${x + 3}" y="37" width="6" height="3" fill="#5fe08a"/>`).join('')}<circle cx="85" cy="51" r="5" fill="#4aa3ff"/>`;
const zugangspunkt: Zeichner = (_o, id) =>
    `<defs>${G(id, '#ffffff', '#a3adb6', 1)}</defs><circle cx="50" cy="50" r="44" fill="url(#${id})"/><circle cx="50" cy="50" r="44" fill="none" stroke="#6b757e" stroke-width="2.500"/><circle cx="50" cy="50" r="22" fill="none" stroke="#4aa3ff" stroke-width="5"/><circle cx="50" cy="50" r="5" fill="#8c959d"/>`;
const powerline: Zeichner = (_o, id) =>
    `<defs>${G(id, '#ffffff', '#9ba6b0')}</defs><path d="M36 4V24M64 4V24" stroke="#8c959d" stroke-width="8" stroke-linecap="round"/><rect x="20" y="20" width="60" height="58" rx="12" fill="url(#${id})"/><path d="M54 28L38 52H49L45 70L62 45H51Z" fill="#f2a93b"/><path d="M50 78V96" stroke="#4aa3ff" stroke-width="7" stroke-linecap="round"/>`;

const BILDER: Record<string, Zeichner> = {
    flamme,
    solar,
    speicher,
    router,
    netzschalter,
    zugangspunkt,
    powerline,
    licht: lampe,
    garten,
    alarm,
    post,
    tv,
    kamera,
    haustuer,
    garage,
    waschmaschine: maschine('waschmaschine'),
    trockner: maschine('trockner'),
    spuelmaschine,
    backofen,
    aquarium,
    steckdose,
    jalousie: rollo,
    heizung,
    schule,
    sirene: (o, id) => symbolSvg({ name: 'sirene', an: o.on }, id),
    rauchmelder: (o, id) => symbolSvg({ name: 'rauchmelder', an: o.on }, id),
    bewegung: (o, id) => symbolSvg({ name: 'bewegung', an: o.on }, id),
    thermometer: (o, id) => symbolSvg({ name: 'thermometer', an: false, wert: o.wert ?? 20 }, id),
    'wetter-sonne': o => sonne(50, 50, 21, a(o, 'zh-a-slow')),
    'wetter-teilweise': (o, id) => wolke(id, sonne(68, 30, 15, ''), a(o, 'zh-a-drift'), 14),
    'wetter-wolke': (o, id) => wolke(id, '', a(o, 'zh-a-drift'), 5),
    'wetter-regen': (o, id) => wolke(id, TROPFEN(o), '', -6),
    'wetter-schnee': (o, id) =>
        wolke(
            id,
            `<g fill="#fff"><circle${a(o, 'zh-a-bregen')} cx="30" cy="77" r="5"/><circle${a(o, 'zh-a-bregen zh-d2')} cx="50" cy="84" r="5"/><circle${a(o, 'zh-a-bregen zh-d3')} cx="70" cy="77" r="5"/></g>`,
            '',
            -6,
        ),
    'wetter-gewitter': (_o, id) => `${wolke(id, '', '', -6)}<path d="M54 52L36 76H49L43 96L66 68H52Z" fill="#ffc94d"/>`,
    'wetter-nebel': (_o, id) => `${wolke(id, '', '', -12)}${L('M14 66H86M24 79H76M34 92H66', '#b9c4ce', 6.5)}`,
};

export const hatBild = (name: string): boolean => name in BILDER;

/** Inner markup for <svg viewBox="0 0 100 100">, empty for names without a picture */
export function bildSvg(name: string, o: BildOpt, uid: string): string {
    const svg = BILDER[name]?.(o, `zb${uid.replace(/[^\w-]/g, '')}`) ?? '';
    // motion switched off: the picture keeps its state, only the movement goes
    return o.animate || o.replay ? svg : svg.replace(/ class="zh-(a|bo)-[^"]*"/g, '');
}
