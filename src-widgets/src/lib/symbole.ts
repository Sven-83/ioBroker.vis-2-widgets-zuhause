/*
 * Drawn symbols of the security pages in the look of the window pictures, as SVG markup in a 100 x 100 box.
 * Plain strings, because the tablet pins and the phone view (no React) draw the same picture. Only numbers and
 * fixed names go in, never texts of a data point. `uid` keeps the gradient ids apart on one page.
 */
export type SymbolName = 'tor' | 'rauchmelder' | 'bewegung' | 'sirene' | 'thermometer' | 'waschmaschine' | 'trockner';

export interface SymbolBild {
    name: SymbolName;
    /** open, triggered, running */
    an: boolean;
    /** thermometer: °C */
    wert?: number;
}

const verlauf = (id: string, a: string, b: string, quer = false): string =>
    `<linearGradient id="${id}" x1="0" y1="0" x2="${quer ? 1 : 0}" y2="${quer ? 0 : 1}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;

/** column of the thermometer: 8 (cold) to 48 (hot) */
export function saeule(wert: number | undefined): number {
    return wert === undefined || !Number.isFinite(wert) ? 8 : Math.max(8, Math.min(48, 8 + wert * 1.35));
}

function tor(an: boolean, id: string): string {
    const haus = `<defs>${verlauf(id, '#dfe5ea', '#8d99a5')}</defs><path d="M4 40L50 9L96 40V94H4Z" fill="#33404d" stroke="currentColor" stroke-width="7" stroke-linejoin="round"/><path d="M18 47H82V94H18Z" fill="#070c13"/>`;
    return an
        ? `${haus}<path d="M27 94V80Q27 77 30 76L35 65Q36 63 39 63H61Q64 63 65 65L70 76Q73 77 73 80V94Z" fill="#6f93b8"/><path d="M36 76L39 68H61L64 76Z" fill="#cfe4f7"/><circle cx="35" cy="84" r="3.6" fill="#ffe9a8"/><circle cx="65" cy="84" r="3.6" fill="#ffe9a8"/><path d="M18 47H82V56H18Z" fill="url(#${id})"/>`
        : `${haus}<path d="M18 47H82V94H18Z" fill="url(#${id})"/><path d="M18 58.5H82M18 70H82M18 81.5H82" stroke="#4d5965" stroke-width="3.4"/>`;
}

function rauchmelder(an: boolean, id: string): string {
    const rauch =
        '<g fill="none" stroke="#fff" stroke-width="6.5" stroke-linecap="round"><path class="zh-a-rauch" d="M28 76c-7 8 7 13 0 22"/><path class="zh-a-rauch zh-r2" d="M50 78c-7 8 7 13 0 22"/><path class="zh-a-rauch zh-r3" d="M72 76c-7 8 7 13 0 22"/></g>';
    return `<defs>${verlauf(id, '#ffffff', '#aeb6bd')}</defs><g transform="translate(0 ${an ? -16 : 0})"><path d="M5 44V56C5 72 25 82 50 82S95 72 95 56V44Z" fill="#8c959d"/><path d="M12 62C20 71 34 75 50 75S80 71 88 62" fill="none" stroke="#2c3238" stroke-width="6" stroke-dasharray="7 5"/><ellipse cx="50" cy="43" rx="45" ry="24" fill="url(#${id})"/><ellipse cx="50" cy="41" rx="21" ry="10.5" fill="#dfe4e8" stroke="#98a1a9" stroke-width="3"/><circle cx="50" cy="41" r="5.5" fill="${an ? '#e5484d' : '#3fbf63'}"/></g>${an ? rauch : ''}`;
}

function bewegung(an: boolean, id: string): string {
    const figur =
        '<g fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"><path d="M50 65L48 79L38 95M48 79L58 85L61 96M50 66L62 74M50 66L38 74"/></g><circle cx="52" cy="54" r="6.5" fill="#fff"/>';
    const strahlen =
        '<path d="M34 54L18 90M50 54V92M66 54L82 90" stroke="#c3c8cc" stroke-width="5" stroke-linecap="round" stroke-dasharray="9 10"/>';
    return `<defs>${verlauf(id, '#ffffff', '#aab3bb')}</defs><path d="M40 36L4 97H96L60 36Z" fill="${an ? '#7aa7ff' : '#8d969e'}" opacity="${an ? 0.42 : 0.2}"/><path d="M27 5H73Q79 5 79 11V24Q79 42 50 42T21 24V11Q21 5 27 5Z" fill="url(#${id})"/><path d="M31 21H69Q67 36 50 36T31 21Z" fill="${an ? '#3f74e0' : '#59636d'}"/><path d="M40 22V33M50 22V36M60 22V33" stroke="#fff" stroke-opacity=".5" stroke-width="2.4"/>${an ? figur : strahlen}`;
}

function sirene(an: boolean, id: string): string {
    const strahlen =
        '<g stroke="#ffd0cc" stroke-width="7.5" stroke-linecap="round"><path d="M50 3V13M17 15L24 23M83 15L76 23M3 46H13M97 46H87"/></g>';
    return `<defs>${verlauf(id, an ? '#ff9a90' : '#c96a66', an ? '#e5161f' : '#6e2527')}</defs>${an ? strahlen : ''}<path d="M24 74V48C24 32 35 21 50 21S76 32 76 48V74Z" fill="url(#${id})"/><path d="M33 68V49C33 40 38 33 45 31" fill="none" stroke="#fff" stroke-opacity=".65" stroke-width="5" stroke-linecap="round"/><path d="M50 45V66" stroke="#fff" stroke-opacity="${an ? 1 : 0.45}" stroke-width="8" stroke-linecap="round"/><rect x="12" y="73" width="76" height="20" rx="6" fill="#d5dade"/><rect x="12" y="84" width="76" height="9" rx="4.5" fill="#8c959d"/>`;
}

function thermometer(wert: number | undefined, id: string): string {
    const farbe = wert === undefined || !Number.isFinite(wert) ? '#8c959d' : wert < 12 ? '#4aa3ff' : '#ef5a4c';
    return `<defs>${verlauf(id, '#ffffff', '#9fb3c4', true)}</defs><path d="M36 20a14 14 0 0 1 28 0V58a23 23 0 1 1-28 0Z" fill="url(#${id})"/><path d="M42 21a8 8 0 0 1 16 0V61a16 16 0 1 1-16 0Z" fill="#17202b"/><path d="M50 ${Math.round((70 - saeule(wert)) * 10) / 10}V76" stroke="${farbe}" stroke-width="9" stroke-linecap="round"/><circle cx="50" cy="76" r="12" fill="${farbe}"/><circle cx="46" cy="72" r="3.4" fill="#fff" fill-opacity=".7"/><path d="M72 24H84M72 36H80M72 48H84" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>`;
}

function maschine(an: boolean, trockner: boolean, id: string): string {
    // colour only while it runs: a machine that is off must not look busy
    const farbe = trockner ? (an ? '#f0a35e' : '#87919b') : an ? '#4aa3ff' : '#5f7890';
    const blase = an ? '#cfe4f7' : '#7f93a5';
    const trommel = trockner
        ? `<path d="M50 60C42 50 48 43 55 42C61 47 58 54 50 60C61 56 68 61 67 68C60 71 54 68 50 60C50 72 42 76 36 72C35 64 42 61 50 60Z" fill="${farbe}"/>`
        : `<path d="M28 60Q36 52 44 60T60 60T76 60V84H28Z" fill="${farbe}"/><circle cx="43" cy="51" r="3.4" fill="${blase}"/><circle cx="58" cy="50" r="2.6" fill="${blase}"/>`;
    return `<defs>${verlauf(id, '#ffffff', '#b4bcc3')}<clipPath id="${id}k"><circle cx="50" cy="60" r="20"/></clipPath></defs><rect x="11" y="4" width="78" height="92" rx="9" fill="url(#${id})"/><path d="M11 25H89" stroke="#8c959d" stroke-width="3"/><rect x="19" y="11" width="25" height="8" rx="3" fill="#5b6670"/><circle cx="77" cy="15" r="4.6" fill="${an ? '#3fbf63' : '#8c959d'}"/><circle cx="50" cy="60" r="26" fill="#77828c"/><circle cx="50" cy="60" r="20" fill="#13263b"/><g clip-path="url(#${id}k)"><g${an ? ' class="zh-a-trommel"' : ''}><circle cx="50" cy="60" r="20" fill="none"/>${trommel}</g></g><path d="M37 52Q41 45 48 44" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="3.4" stroke-linecap="round"/>`;
}

/** Inner markup for <svg viewBox="0 0 100 100"> */
export function symbolSvg(b: SymbolBild, uid: string): string {
    const id = `zs${uid.replace(/[^\w-]/g, '')}`;
    switch (b.name) {
        case 'tor':
            return tor(b.an, id);
        case 'rauchmelder':
            return rauchmelder(b.an, id);
        case 'bewegung':
            return bewegung(b.an, id);
        case 'sirene':
            return sirene(b.an, id);
        case 'thermometer':
            return thermometer(b.wert, id);
        case 'waschmaschine':
        case 'trockner':
            return maschine(b.an, b.name === 'trockner', id);
    }
}

/** Warning signs at a pin, inner markup for <svg viewBox="0 0 40 40">: weak battery (orange) and no reception (red) */
export function zeichenSvg(art: 'akku' | 'funk', uid: string): string {
    const id = `zz${uid.replace(/[^\w-]/g, '')}`;
    const grund = `<defs>${verlauf(id, '#ffffff', '#a9b2ba')}${verlauf(`${id}d`, '#3a3f47', '#15181c')}${verlauf(`${id}o`, '#ffc46b', '#ef7d1a')}</defs><circle cx="20" cy="20" r="18" fill="url(#${id}d)" stroke="${art === 'akku' ? '#f59a2f' : '#ff4d55'}" stroke-width="3"/>`;
    return art === 'akku'
        ? `${grund}<rect x="13" y="10.5" width="14" height="21" rx="3" fill="url(#${id})"/><rect x="16.8" y="7" width="6.4" height="4.5" rx="1.4" fill="#d5dade"/><rect x="15.4" y="13" width="9.2" height="16" rx="1.4" fill="#17202b"/><rect x="16" y="23.4" width="8" height="5" rx="1" fill="url(#${id}o)"/>`
        : `${grund}<g fill="none" stroke="#dfe4e8" stroke-width="3.6" stroke-linecap="round"><path d="M9.5 17.5A15 15 0 0 1 30.5 17.5M14 22.8A8.6 8.6 0 0 1 26 22.8"/></g><circle cx="20" cy="28.6" r="2.7" fill="#dfe4e8"/><path d="M11 30.5L29 10.5" stroke="#15181c" stroke-width="7.4"/><path d="M11 30.5L29 10.5" stroke="#ff4d55" stroke-width="4" stroke-linecap="round"/>`;
}
