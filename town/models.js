// Centred toy parts. The renderer batches parts of the same shape across the entire town.
const ink = '#29425a',
    rubber = '#283849',
    white = '#fff6dc',
    mint = '#79e5c7',
    red = '#ef6351',
    yellow = '#ffbd3e',
    blue = '#509cce',
    sky = '#9adee8',
    wood = '#bf794d',
    green = '#6ab560';
const pair = [-1, 1],
    half = Math.PI / 2;
export function model(o) {
    const parts = [],
        color = o.color || yellow;
    const part =
        (kind) =>
        (c, x, y, z, w, h = w, d = w, rx = 0, ry = 0, rz = 0) =>
            parts.push([kind, c, x, y, z, w, h, d, rx, ry, rz]);
    const box = part('box'),
        ball = part('ball'),
        disc = part('disc'),
        cone = part('cone');
    const wheel = (x, y, z, r = 0.29) => {
        if (o.wheels === 2) r *= 1.43;
        disc(rubber, x, y, z, 2 * r, o.wheels === 2 ? 0.37 : 0.22, 2 * r, 0, 0, half);
        if (o.wheels)
            disc(o.wheels === 1 ? red : yellow, x + Math.sign(x) * 0.2, y, z, 1.3 * r, 0.055, 1.3 * r, 0, 0, half);
        disc(white, x + Math.sign(x) * 0.12, y, z, r * 1.14, 0.045, r * 1.14, 0, 0, half);
    };
    function face(y, z, w = 1, n = 2) {
        box(ink, 0, y, z, w, 0.38, 0.14);
        for (let i = 0; i < n; i++)
            ball(mint, (i - (n - 1) / 2) * Math.min(0.4, (0.8 * w) / n), y, z + 0.081, 0.135, 0.205, 0.065);
    }
    function robot(patient) {
        const [wheels, arms, legs, eyes, batteries, fans] = patient ? o.parts : [0, 2, 2, 2, 1, 0];
        for (let i = 0; i < legs; i++) {
            const x = (i % 2 ? 1 : -1) * (0.26 + 0.12 * Math.floor(i / 2)),
                z = (Math.floor(i / 2) - Math.floor((legs - 1) / 2) / 2) * 0.49;
            box(ink, x, 0.3, z, 0.19, 0.52, 0.18);
            box(color, x, 0.13, z + 0.09, 0.38, 0.24, 0.46);
        }
        for (let i = 0; i < wheels; i++) wheel(i % 2 ? -0.4 : 0.4, 0.26, Math.floor(i / 2) * 0.56 - 0.25);
        box(white, 0, 0.79, 0, 1.02, 0.76, 0.76);
        box(color, 0, 0.82, 0.39, 0.73, 0.45, 0.06);
        for (let i = 0; i < batteries; i++) box(ink, (i - (batteries - 1) / 2) * 0.105, 0.83, 0.43, 0.065, 0.23, 0.04);
        for (let i = 0; i < arms; i++) {
            const sign = i % 2 ? 1 : -1,
                y = 1 - Math.floor(i / 2) * 0.29;
            box(ink, sign * 0.67, y, 0, 0.42, 0.16, 0.22, 0, 0, -0.25 * sign);
            ball(color, sign * 0.93, y - 0.08, 0, 0.4);
        }
        box(color, 0, 1.5, 0, 1.4, 0.85, 1.03);
        face(1.51, 0.49, 1.18, eyes);
        for (const s of pair) disc(white, 0.72 * s, 1.49, 0, 0.4, 0.15, 0.4, 0, 0, half);
        disc(ink, 0, 2, 0, 0.075, 0.29);
        ball(red, 0, 2.18, 0, 0.2);
        for (let i = 0; i < fans; i++) box(mint, 0, 2.26 + i * 0.13, 0, 1.74, 0.095, 0.23, 0, i * 1.25);
        if (o.hat) {
            disc(ink, 0, 1.97, 0, 1.46, 0.12);
            if (o.hat === 1) disc(red, 0, 2.17, 0, 0.98, 0.4);
            else cone(o.hat === 2 ? yellow : mint, 0, 2.28, 0, 0.94, 0.79);
        }
    }
    function vehicle(type) {
        const truck = ['truck', 'magnet', 'forklift', 'tractor'].includes(type),
            bus = type === 'bus',
            engine = type === 'engine';
        const length = bus ? 2.45 : truck ? 2.25 : 1.88;
        const cab = truck ? 0.57 : engine ? -0.38 : 0;
        box(ink, 0, 0.36, 0, 1.23, 0.32, length);
        box(color, 0, 0.61, 0, 1.29, 0.5, length + 0.03);
        for (const s of pair) {
            wheel(s * 0.65, 0.34, -length * 0.29, type === 'tractor' ? 0.53 : 0.34);
            wheel(s * 0.65, 0.31, length * 0.3);
            ball(white, s * 0.39, 0.66, length * 0.5, 0.23, 0.22, 0.12);
        }
        box(white, 0, 0.38, length * 0.5, 1.1, 0.12, 0.16);
        box(ink, 0, 1.06, cab, 1.1, 0.58, bus ? 2.13 : 0.94);
        box(color, 0, 1.39, cab, 1.27, 0.17, bus ? 2.23 : 1.14);
        face(1.05, cab + (bus ? 1.06 : 0.45), 1.02);
        if (bus) for (let i = -1; i <= 1; i++) box(color, 0, 1.1, i * 0.53, 1.15, 0.52, 0.09);
        if (!truck && !bus && !engine) {
            disc(ink, 0, 1.57, 0, 0.055, 0.34);
            ball(red, 0, 1.76, 0, 0.19);
            if (o.hat) {
                disc(ink, 0, 1.5, 0, 1.2, 0.1);
                cone(o.hat === 1 ? red : mint, 0, 1.83, 0, 0.89, 0.77);
            }
        }
        if (truck) {
            for (const s of pair) box(color, s * 0.6, 0.98, -0.53, 0.14, 0.4, 1.15);
            box(white, 0, 0.96, -1.08, 1.27, 0.34, 0.12);
        }
        if (type === 'forklift')
            for (const s of pair) {
                box(ink, s * 0.42, 0.97, 1.18, 0.12, 1.6, 0.14);
                box(ink, s * 0.42, 0.21, 1.67, 0.16, 0.12, 1);
            }
        if (type === 'magnet') {
            box(ink, 0, 1.33, -0.77, 0.16, 1.35, 0.2);
            box(red, 0, 2, -0.77, 1.15, 0.24, 0.26);
            for (const s of pair) {
                box(red, s * 0.46, 1.7, -0.77, 0.24, 0.64, 0.26);
                box(white, s * 0.46, 1.37, -0.77, 0.24, 0.2, 0.26);
            }
        }
        if (engine) {
            disc(ink, 0, 1.06, 0.53, 0.42, 0.78);
            disc(red, 0, 1.48, 0.53, 0.62, 0.18);
        }
    }
    function building(shop) {
        const c = color;
        box(white, 0, 0.74, 0, 2.96, 1.44, 1.85);
        box(c, 0, 0.22, 0, 3.1, 0.42, 1.94);
        box(ink, 0, 0.55, 0.95, 0.8, 1.07, 0.08);
        for (const s of pair) {
            box(ink, s * 0.97, 0.82, 0.94, 0.68, 0.67, 0.092);
            box(sky, s * 0.97, 0.84, 1, 0.54, 0.51, 0.06);
            box(white, s * 0.97, 0.83, 1.045, 0.065, 0.55, 0.04);
        }
        box(c, 0, 1.54, 0, 3.25, 0.25, 2.12);
        box(c, 0, 1.75, 0, 2.92, 0.27, 1.79);
        if (['hospital', 'pizza', 'traffic', 'movie'].includes(o.kind) || !shop) {
            for (let i = -4; i <= 4; i++) box(i % 2 ? white : c, i * 0.34, 1.32, 1.11, 0.36, 0.19, 0.64, 0.28);
        } else {
            for (const s of pair) {
                disc(ink, s * 1.12, 1.98, -0.35, 0.42, 0.65);
                disc(white, s * 1.12, 2.26, -0.35, 0.49, 0.13);
            }
        }
        if (shop) {
            const props = {
                yard: 'magnetHead',
                delivery: 'truck',
                hospital: 'cross',
                pizza: 'pizza',
                train: 'engine',
                jump: 'spring',
                magnet: 'magnetHead',
                traffic: 'signal',
                monster: 'monster',
                rail: 'bridge',
                race: 'flag',
                movie: 'camera'
            };
            const type = props[o.kind];
            const roof = model({
                type,
                color: yellow,
                pizza: [
                    { i: 0, angle: 0 },
                    { i: 0, angle: 2.1 },
                    { i: 0, angle: 4.2 }
                ],
                slices: 1,
                open: true
            });
            const size =
                { pizza: 0.49, bridge: 0.46, signal: 0.64, monster: 0.63, truck: 0.83, flag: 0.77 }[type] || 0.87;
            for (const [shape, paint, x, y, z, w, h, d, ...rot] of roof)
                parts.push([shape, paint, x * size, 1.9 + y * size, z * size, w * size, h * size, d * size, ...rot]);
        }
        if (o.built) {
            disc(ink, -1.36, 2.35, 0.55, 0.05, 1);
            box('#ffe687', -1, 2.68, 0.55, 0.73, 0.39, 0.08);
        }
    }
    function animal(type) {
        const c = o.color || { dog: wood, cat: '#f29e46', fox: '#ee7941', mouse: '#9990ab', chicken: white }[type];
        ball(c, 0, 0.54, -0.22, 0.91, 0.85, 1.13);
        ball(c, 0, 1.05, 0.34, 1.1, 1, 0.95);
        for (const s of pair) {
            if (type === 'mouse') ball(c, s * 0.45, 1.46, 0.18, 0.56);
            else if (type === 'dog') ball(wood, s * 0.49, 1, 0.26, 0.38, 0.8, 0.44);
            else if (type !== 'chicken') cone(c, s * 0.35, 1.55, 0.28, 0.45, 0.59);
            ball(ink, s * 0.22, 1.14, 0.78, 0.13);
            ball(c, s * 0.23, 0.21, 0.23, 0.26, 0.38, 0.36);
            ball(c, s * 0.23, 0.21, -0.51, 0.26, 0.38, 0.36);
        }
        ball(white, 0, 0.87, 0.79, 0.54, 0.33, 0.23);
        ball(type === 'chicken' ? yellow : ink, 0, 0.97, 0.94, 0.2, 0.14, 0.14);
        if (type === 'chicken') ball(red, 0, 1.59, 0.22, 0.25, 0.49, 0.36);
        else box(c, 0.21, 0.91, -0.76, 0.23, 0.83, 0.26, -0.56);
    }
    switch (o.type) {
        case 'magnetHead':
            box(red, 0, 1.18, 0, 1.61, 0.42, 0.49);
            for (const s of pair) {
                box(red, s * 0.61, 0.78, 0, 0.4, 0.83, 0.49);
                box(white, s * 0.61, 0.22, 0, 0.4, 0.39, 0.49);
            }
            break;
        case 'cross':
            disc(white, 0, 0.79, 0, 1.76, 0.36, 1.76, half);
            box(red, 0, 0.79, 0.24, 1.16, 0.41, 0.13);
            box(red, 0, 0.79, 0.24, 0.41, 1.16, 0.13);
            break;
        case 'camera':
            box(ink, 0, 0.51, 0, 1.57, 0.9, 0.76);
            for (const s of pair) {
                disc(ink, s * 0.42, 1.28, 0, 0.83, 0.65, 0.83, half);
                disc(white, s * 0.42, 1.28, 0.35, 0.48, 0.06, 0.48, half);
            }
            cone(ink, 1.01, 0.5, 0, 0.88, 0.81, 0.88, 0, 0, half);
            break;
        case 'ambulance':
            vehicle('bus');
            box(red, 0, 1.51, 0, 0.82, 0.16, 0.3);
            box(red, 0, 1.52, 0, 0.3, 0.16, 0.91);
            break;
        case 'patient':
        case 'bot':
            robot(o.type === 'patient');
            break;
        case 'car':
        case 'van':
        case 'bus':
        case 'rover':
        case 'engine':
        case 'magnet':
        case 'truck':
        case 'tractor':
        case 'forklift':
            vehicle(o.type === 'van' ? 'bus' : o.type);
            break;
        case 'house':
        case 'warehouse':
        case 'shop':
            building(o.type === 'shop');
            break;
        case 'cat':
        case 'dog':
        case 'fox':
        case 'chicken':
        case 'mouse':
            animal(o.type);
            break;
        case 'monster':
            ball(o.power === 2 ? red : '#9c79d3', 0, 1, 0, 2.43, 2, 1.78);
            box(ink, 0, 0.83, 0.86, 1.56, 0.54, 0.15);
            for (const s of pair) {
                ball(white, s * 0.44, 1.74, 0.56, 0.64);
                ball(ink, s * 0.44, 1.76, 0.84, 0.29);
                cone(yellow, s * 0.9, 1.85, 0, 0.45, 0.82);
                box(white, s * 0.44, 0.97, 0.97, 0.19, 0.24, 0.09);
                ball('#7752ae', s * 0.56, 0.22, 0.2, 0.7, 0.39, 0.85);
                if (o.power === 6) ball(white, s * 1.55, 1.28, 0, 1.5, 0.57, 0.45);
            }
            break;
        case 'machine':
        case 'oven':
        case 'tunnel':
        case 'gate':
            for (const s of pair) {
                box(ink, s * 1.56, 1, 0, 0.54, 2, 0.96);
                box(color, s * 1.56, 1.2, 0.5, 0.5, 1.42, 0.09);
                ball(mint, s * 1.56, 2.56, 0, 0.28);
            }
            box(color, 0, 2.15, 0, 3.82, 0.64, 1.21);
            if (o.type !== 'gate') {
                box(ink, 0, 1, 0, 2.63, 1.89, 0.5);
                box(white, 0, 0.19, 0.72, 3.49, 0.28, 1.35);
                if (o.type === 'oven') box(red, 0, 0.8, 0.3, 2.4, 0.82, 0.11);
            }
            break;
        case 'tile':
        case 'wagon': {
            const w = o.wide ? 3.46 : 1.39;
            box(o.color || '#e4a95c', 0, 0.6, 0, w, 1.18, 1.1);
            box(white, 0, 1.18, 0, w - 0.12, 0.13, 1.02);
            if (o.type === 'wagon') for (const s of pair) wheel(s * 0.64, 0.22, 0, 0.25);
            break;
        }
        case 'box':
        case 'bin':
        case 'scrap':
            box(wood, 0, 0.59, 0, 1.37, 1.14, 1.14);
            for (const s of pair) box(yellow, s * 0.41, 0.59, 0, 0.15, 1.23, 1.19);
            if (o.type === 'scrap') {
                disc(rubber, 0, 1.37, 0, 1.24, 0.44);
                box(blue, 0.31, 1.88, 0, 0.85, 0.66, 0.68, 0, 0.32, 0.24);
            }
            break;
        case 'bridge':
            for (const s of pair) box(ink, s * 1.74, 0.41, 0, 0.32, 0.74, 2.78);
            for (let i = -3; i <= 3; i++)
                box(wood, i * 0.45, 0.68 + (!o.open ? (i + 3) * 0.22 : 0), 0, 0.41, 0.19, 2.42, 0, 0, o.open ? 0 : 0.45);
            break;
        case 'platform':
        case 'turntable':
        case 'pad':
            disc(color, 0, 0.11, 0, 2.25, 0.24);
            disc(white, 0, 0.24, 0, 1.91, 0.07);
            if (o.type !== 'pad') disc(color, 0, 0.4, 0, 1.77, 0.33);
            break;
        case 'belt':
            box(ink, 0, 0.17, 0, o.wide ? 17 : 2.5, 0.33, o.wide ? 4.7 : 1.2);
            for (let i = -4; i <= 4; i++)
                box('#657d91', i * (o.wide ? 1.75 : 0.24), 0.32, 0, o.wide ? 1.6 : 0.16, 0.1, o.wide ? 4.4 : 1);
            break;
        case 'flag':
        case 'switch':
        case 'signal':
            disc(ink, 0, 1, 0, 0.14, 2);
            if (o.type === 'signal') {
                box(ink, 0, 1.8, 0, 0.82, 1.58, 0.63);
                ball(o.green ? '#7b3738' : red, 0, 2.14, 0.34, 0.49);
                ball(o.green ? mint : '#367363', 0, 1.5, 0.34, 0.49);
            } else box(red, 0.42, 1.8, 0, 0.88, 0.59, 0.12);
            break;
        case 'tree':
            disc(wood, 0, 0.65, 0, 0.3, 1.3);
            ball(green, 0, 1.43, 0, 1.58, 1.8, 1.55);
            ball('#a6d46f', 0.25, 1.87, 0.15, 1.05);
            break;
        case 'spring':
            for (let i = 0; i < 5; i++) disc(i % 2 ? blue : white, 0, 0.13 + i * 0.25, 0, 1.3, 0.19);
            break;
        case 'wheel':
            disc(rubber, 0, 0.67, 0, 1.3, 0.56, 1.3, half);
            disc(white, 0, 0.67, 0, 0.7, 0.6, 0.7, half);
            break;
        case 'arm':
            box(ink, 0, 0.7, 0, 0.39, 1.29, 0.43, 0, 0, -0.55);
            ball(yellow, 0.4, 1.39, 0, 0.92);
            break;
        case 'bolt':
            disc('#9faab5', 0, 0.87, 0, 0.46, 1.14);
            disc(ink, 0, 1.5, 0, 0.95, 0.43);
            for (let i = 0; i < 4; i++) disc(white, 0, 0.35 + i * 0.21, 0, 0.59, 0.09);
            break;
        case 'battery':
            box(green, 0, 0.76, 0, 0.88, 1.42, 0.78);
            box(ink, 0, 1.55, 0, 0.42, 0.19, 0.49);
            box(white, 0, 1, 0.43, 0.48, 0.13, 0.07);
            box(white, 0, 1, 0.43, 0.13, 0.48, 0.07);
            break;
        case 'leg':
            disc(ink, 0, 0.76, 0, 0.56, 1.28);
            disc(o.type === 'battery' ? green : yellow, 0, 1.35, 0, 0.78, 0.27);
            box(color, 0, 0.24, 0.12, 0.92, 0.44, 0.98);
            break;
        case 'eye':
            ball(white, 0, 0.7, 0, 1.35);
            ball(ink, 0, 0.78, 0.59, 0.68);
            break;
        case 'fan':
            disc(ink, 0, 0.73, 0, 0.14, 1.46);
            for (let i = 0; i < 3; i++) box(sky, 0, 1.28, 0.15, 0.29, 1.82, 0.15, 0, 0, (i * Math.PI) / 3);
            ball(yellow, 0, 1.28, 0.32, 0.4);
            break;
        case 'boat':
            box(red, 0, 0.4, 0, 1.89, 0.56, 1.56);
            box(white, 0, 0.68, 0, 2, 0.17, 1.68);
            disc(ink, 0, 1.38, 0, 0.09, 1.5);
            cone(white, 0.24, 1.49, 0, 1.05, 1.12);
            break;
        case 'pizza': {
            disc('#d79744', 0, 0.55, 0, 4, 0.34);
            disc('#f8c857', 0, 0.74, 0, 3.61, 0.12);
            for (let i = 0; i < o.pizza.length; i++) {
                const { angle, i: k } = o.pizza[i],
                    r = 0.48 + Math.sqrt(i) * 0.27;
                disc([red, '#fff6dc', '#fff178'][k], Math.sin(angle) * r, 0.87, Math.cos(angle) * r, 0.53, 0.14);
                if (k === 1) disc(wood, Math.sin(angle) * r, 0.96, Math.cos(angle) * r, 0.29, 0.12);
            }
            if (o.slices > 1)
                for (let i = 0; i < o.slices; i++) {
                    const a = (i * Math.PI * 2) / o.slices;
                    box(ink, 0.98 * Math.sin(a), 1.03, 0.98 * Math.cos(a), 0.045, 0.04, 1.96, 0, a);
                }
            break;
        }
        case 'cake':
            disc('#eb937d', 0, 0.47, 0, 1.68, 0.9);
            disc(white, 0, 0.94, 0, 1.71, 0.19);
            ball(red, 0, 1.22, 0, 0.46);
            face(0.54, 0.79, 0.88);
            break;
        case 'tomato':
        case 'melon':
            ball(o.type === 'tomato' ? red : green, 0, 0.64, 0, 1.27);
            box('#497f49', 0, 1.29, 0, 0.19, 0.29, 0.17);
            break;
        case 'mushroom':
            disc(white, 0, 0.4, 0, 0.59, 0.8);
            ball(wood, 0, 0.96, 0, 1.55, 0.88, 1.55);
            break;
        case 'cheese':
            box('#ffcf42', 0, 0.5, 0, 1.33, 0.98, 1);
            for (const s of pair) ball('#e9912a', s * 0.34, 0.54, 0.5, 0.3, 0.3, 0.06);
            break;
        case 'whale':
        case 'fish':
            ball(o.type === 'fish' ? yellow : blue, 0, 0.85, 0, 2.15, 1.53, 1.6);
            for (const s of pair) ball(blue, 1.1, 1 + s * 0.31, 0, 0.66, 0.82, 0.4);
            face(0.86, 0.78);
            break;
        case 'hat':
            disc(ink, 0, 0.15, 0, 1.92, 0.22);
            disc(ink, 0, 0.69, 0, 1.19, 0.95);
            disc(red, 0, 0.49, 0, 1.21, 0.17);
            break;
        case 'cloud':
        case 'bone':
            for (const s of [-1, 0, 1]) ball(white, s * 0.58, 0.68, 0, s ? 0.98 : 1.43);
            break;
        case 'pond':
        case 'ice':
            disc(o.type === 'pond' ? blue : sky, 0, 0.15, 0, 3.5, 0.31, 2.82);
            break;
        case 'wall':
        case 'bed':
            box(o.type === 'wall' ? red : mint, 0, 0.75, 0, 2.9, 1.47, 1.5);
            break;
        case 'key':
        case 'lock':
            box(yellow, 0, 0.67, 0, 1.69, 0.29, 0.32);
            disc(yellow, -0.61, 0.67, 0, 0.89, 0.28, 0.89, half);
            box(yellow, 0.56, 0.49, 0, 0.29, 0.5, 0.32);
            break;
        case 'star':
            for (let i = 0; i < 3; i++) box(yellow, 0, 0.91, 0, 0.42, 1.65, 0.38, 0, 0, (i * Math.PI) / 3);
            break;
        case 'flower':
            disc(green, 0, 0.56, 0, 0.18, 1.16);
            ball(red, 0, 1.36, 0, 1.25);
            ball(yellow, 0, 1.42, 0.56, 0.46);
            break;
        case 'crab':
        case 'bee':
            ball(o.type === 'bee' ? yellow : red, 0, 0.62, 0, 1.55, 0.95, 1);
            face(0.76, 0.49);
            for (const s of pair) ball(o.type === 'bee' ? white : red, s * 0.95, 0.99, 0, 0.64);
            break;
        case 'pot':
            disc(ink, 0, 0.56, 0, 1.72, 1.1);
            disc(red, 0, 1.14, 0, 1.56, 0.1);
            break;
        case 'shell':
            ball('#ffae92', 0, 0.55, 0, 1.51, 1.1, 0.89);
            break;
        default:
            throw Error('Missing model ' + o.type);
    }
    return parts;
}
