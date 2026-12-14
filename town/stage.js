import { places, row, clamp } from './common.js';
import { model } from './models.js';

export function landscape(theme) {
    const parts = [];
    const box = (c, x, y, z, w, h, d) => parts.push(['box', c, x, y, z, w, h, d, 0, 0, 0]);
    const asphalt = '#687f8c',
        grass = '#97ca83',
        cream = '#fff0c7';
    const base =
        {
            jump: '#74bbd9',
            stage: '#c78764',
            clinic: '#b8d7dc',
            kitchen: '#ffdbaf',
            yard: '#cec6a2',
            rail: '#9fbd8b',
            meadow: '#95c87d'
        }[theme] || grass;
    box(base, 0, -0.28, 0, 60, 0.5, 40);
    function street(x, z, w, d) {
        box('#d7dbc5', x, -0.045, z, w + 0.45, 0.07, d + 0.45);
        box(asphalt, x, -0.01, z, w, 0.071, d);
        const horizontal = w > d;
        for (let i = -(horizontal ? w : d) / 2 + 1; i < (horizontal ? w : d) / 2; i += 1.56)
            box(
                cream,
                x + (horizontal ? i : 0),
                0.035,
                z + (horizontal ? 0 : i),
                horizontal ? 0.71 : 0.075,
                0.02,
                horizontal ? 0.075 : 0.71
            );
    }
    function rail(z) {
        for (let x = -15; x <= 15; x += 0.78) box('#946748', x, 0.04, z, 0.2, 0.11, 1.58);
        for (const s of [-1, 1]) box('#495867', 0, 0.12, z + s * 0.55, 32, 0.08, 0.105);
    }
    if (theme === 'town') {
        for (const x of [-9.8, -4.9, 0, 4.9, 9.8]) street(x, 0, 1.43, 26);
        for (const z of [-2.46, 1.54, 5.54]) street(0, z, 33, 1.43);
        for (const p of places) {
            box('#e7cda5', p.x, 0.01, p.z - 0.37, 3.38, 0.13, 2.1);
            for (let i = -1; i <= 1; i++) box(cream, p.x + i * 0.23, 0.051, p.z + 1.07, 0.12, 0.038, 0.44);
        }
        for (const p of places) {
            for (const sign of [-1, 1])
                for (let i = 0; i < 3; i++)
                    parts.push([
                        'ball',
                        i === 1 ? '#91c56b' : '#6aa762',
                        p.x + sign * 1.52,
                        0.32,
                        p.z - 0.88 + i * 0.57,
                        0.56,
                        0.67,
                        0.67,
                        0,
                        0,
                        0
                    ]);
        }
    } else if (theme === 'jump') {
        for (let i = 0; i < 46; i++) {
            const x = Math.sin(i * 37) * 12,
                z = Math.cos(i * 17) * 6.5;
            if (Math.abs(z) > 1) box('#91d4e6', x, 0.006, z, 0.5 + (i % 3) * 0.3, 0.03, 0.105);
        }
        for (const s of [-1, 1]) {
            box('#edbb78', s * 12, 0.02, 0, 4, 0.85, 15);
            box('#8ac76b', s * 12, 0.51, 0, 3.8, 0.26, 15);
        }
    } else if (theme === 'road') {
        for (const x of [-5, 5]) street(x, 0, 2.4, 22);
        street(0, 0, 32, 3.15);
    } else if (theme === 'rail') {
        rail(-3);
        rail(2.5);
        for (let i = -4; i <= 4; i++) box('#957054', -5 + i * 0.54, 0.054, 0.05 - i * 0.6, 0.86, 0.1, 0.4);
    } else if (theme === 'traffic') {
        street(1, 0, 3, 25);
        street(0, 1, 37, 3);
        for (let i = -3; i <= 3; i++) box(cream, 1.6, 0.065, 1 + i * 0.36, 1.05, 0.05, 0.17);
    } else if (theme === 'race') {
        street(0, 0, 16.3, 36);
        for (const x of [-2.63, 2.63]) for (let z = -10; z < 12; z += 2) box(cream, x, 0.06, z, 0.13, 0.04, 1.13);
        for (let i = -8; i <= 8; i++)
            for (let j = 0; j < 2; j++) box((i + j) % 2 ? cream : '#394857', i, 0.06, -2.8 + j * 0.5, 1, 0.04, 0.5);
    } else if (theme === 'stage') {
        for (let x = -20; x <= 20; x++) box('#ad7154', x, 0.01, 0, 0.026, 0.06, 18);
        for (let x = -14; x <= 14; x++) box(x % 2 ? '#773963' : '#914678', x, 2, -5.7, 1.2, 5, 0.79);
        for (const x of [-10, 10]) box('#893957', x, 2, 0, 1.57, 5, 12);
    } else if (['clinic', 'kitchen', 'yard'].includes(theme)) {
        const color = theme === 'yard' ? '#ddd2b0' : theme === 'clinic' ? '#cce2e5' : '#ffe6c3';
        for (let i = -6; i <= 6; i++)
            for (let j = -4; j <= 4; j++) if ((i + j) % 2) box(color, 2 * i, -0.04, 2 * j, 2, 0.052, 2);
        for (const z of [-6.6, 6.65]) {
            box('#506975', 0, 0.1, z, 32, 0.25, 0.36);
            for (let i = -15; i <= 15; i += 2) box('#ffca62', i, 0.12, z, 1, 0.27, 0.39);
        }
    }
    if (!['stage', 'kitchen', 'clinic', 'jump'].includes(theme)) {
        for (const s of [-1, 1])
            for (let i = -4; i <= 4; i++) {
                const x = s * (11.7 + Math.sin(i * 15) * 0.64),
                    z = i * 2;
                for (const [shape, c, dx, y, dz, ...rest] of model({ type: 'tree' }))
                    parts.push([shape, c, x + dx, y, z + dz, ...rest]);
            }
    }
    return parts;
}

// Animation state is derived from the same world data as the controls and hit targets.
export function actors(g, v, time) {
    const fx = g.fx || {},
        t = fx.type ? clamp(1 - fx.left / fx.duration, 0, 1) : 0;
    const arc = Math.sin(t * Math.PI),
        bounce = Math.sin(t * Math.PI * 4),
        result = [];
    const add = (type, x, z, props = {}) => result.push({ type, x, z, ...props });
    let x = g.x,
        z = g.z,
        y = 0.08;
    if (fx.type === 'boost') z = -3 + 7.7 * t;
    if (fx.type === 'bump') x += bounce * 0.2;
    if (fx.type === 'cross') x = 6 + 3 * t;
    for (const obj of v.objects) {
        const o = { y: 0.07, scale: 1, ...obj };
        if (o.type === 'machine' && ['poof', 'sneeze'].includes(fx.type)) o.x += bounce * 0.22;
        if (o.type === 'monster') {
            if (o.power === 0) o.scale = 1.75;
            if (o.power === 1) o.scale = 0.52;
            if (o.power === 4) {
                o.roll = 1.35;
                o.label = 'Z z z';
                o.y = 0.95;
            }
            if (o.power === 6) o.y += 0.57;
            if (fx.type === 'eat') {
                o.x += fx.ok ? 8 * t : 1.55 * arc;
                if (o.power === 5 || o.power === 6) o.y += 3.67 * arc;
                if (o.power === 3) o.x += bounce * 2;
                if (o.power === 8 || o.power === 7)
                    for (let j = 0; j < 6; j++)
                        add(o.power === 8 ? 'tomato' : 'ice', o.x + 1 + j * 0.53, -2.7, {
                            scale: 0.29,
                            y: 1 + Math.sin(j + t * 8) * 0.26
                        });
            }
            if (g.won && !fx.type) o.x = 4;
        }
        if (g.id === 'monster' && o.type !== 'monster' && o.type !== 'tile' && g.won) {
            if (g.power === 7 && o.type === 'pond') o.type = 'ice';
            if (g.power === 8 && o.type === 'ice') o.type = 'pond';
        }
        if (o.type === 'patient' && fx.type === 'test') {
            const motion = fx.motion;
            if (motion === 'fly') o.y += 3 * arc;
            if (motion === 'spin') o.angle = t * Math.PI * 4;
            if (motion === 'sleep') {
                o.roll = arc * 1.35;
                o.label = 'Z z z';
            }
            if (['walk', 'roll', 'crawl'].includes(motion)) o.x = bounce * (motion === 'roll' ? 4.3 : 2.5);
            if (motion === 'hop') o.y += Math.abs(bounce) * 2;
            if (['crawl', 'walk'].includes(motion)) o.roll = Math.sin(t * 35) * 0.15;
        }
        if (fx.type === 'raft' && (o.type === 'flag' || (o.type === 'platform' && o.x > 0)))
            o.x += (g.distance === 8 ? 1 : -1) * 2.56 * (1 - t);
        if (fx.type === 'ambulance' && o.type === 'ambulance') o.z += 10 * t;
        if (o.launch != null) {
            const end = Math.min(9 - o.x, o.launch * 1.28),
                u = Math.min(1, t * 1.36);
            if (fx.type === 'jump') {
                o.x += end * u;
                o.y += Math.sin(u * Math.PI) * 4;
                if (!fx.ok && u === 1) {
                    o.roll = t * 11;
                    o.y = 0.2;
                    add(o.launch > g.distance ? 'scrap' : 'pond', o.x, o.z, { scale: 1.2 });
                }
            } else if (g.won) o.x += g.distance * 1.28;
        }
        if (o.type === 'pizza' && fx.type === 'bake') {
            o.x = 7 * t;
            o.pizza = fx.pizza;
            o.scale = 1 - t * 0.58;
        }
        if (o.type === 'chicken' && fx.type === 'ducks') o.z += t * 8;
        if (g.id === 'traffic' && fx.type === 'depart' && ['car', 'truck', 'bus', 'boat'].includes(o.type)) o.x += t * 11;
        if (o.role && fx.type === 'film') {
            const a = o.role === 'actor',
                u = Math.min(1, t * 1.75);
            if (a) {
                o.x += u * (fx.verb === 'jump' ? 11 : fx.verb === 'paint' ? 5.4 : 8);
                o.roll = bounce * 0.09;
                if (fx.verb === 'ride') {
                    o.y += u * 2.15 + arc * 1.25;
                    o.x -= 3 * Math.max(0, 2 * t - 1);
                }
                if (fx.verb === 'jump') o.y += 4 * Math.sin(u * Math.PI);
                if (fx.verb === 'eat') o.scale += arc * 0.62;
            } else {
                if (fx.verb === 'paint' && u > 0.65) {
                    o.color = '#78d880';
                    o.label = '🎨';
                }
                if (fx.verb === 'eat') o.scale *= 1 - u ** 4;
                if (fx.verb === 'ride') o.x -= 3 * Math.max(0, 2 * t - 1);
            }
        }
        result.push(o);
    }
    if (fx.type === 'drive' || fx.type === 'turn')
        add(fx.car.type, -2 + 9 * t, 1 + (fx.type === 'drive' ? fx.to - 1 : -7) * t, {
            angle: Math.PI / 2,
            color: fx.car.blue ? '#318ceb' : '#f4814e',
            scale: 0.83,
            label: fx.car.letter
        });
    if (['drop', 'fit'].includes(fx.type))
        add(fx.model, fx.from * (1 - t), (fx.z ?? -3) * (1 - t) + t, { y: 1 + arc * 3, scale: 0.76 });
    if (fx.type === 'pull')
        for (const c of fx.caught)
            add('tile', c.x + (x - c.x) * t, c.z + (z - c.z) * t, { y: arc * 2, scale: 0.55, label: c.label });
    if (g.id === 'yard' && g.made == null) {
        add('arm', x + 0.94, z - 0.15, { y: 0.98, scale: 0.55, roll: -0.48 });
        add('magnetHead', x + 1.28, z + 0.02, { y: 1.55, scale: 0.55 });
    }
    if (!v.vehicle) return result;
    if (fx.type === 'use') {
        const { target, model } = fx;
        if (['cat', 'fox', 'fan', 'whale'].includes(model))
            add(target, 6 + t * 4, 1 - t * 4, { y: arc * 2, scale: 0.84 });
        if (['dog', 'box', 'crab'].includes(model)) y += 2.6 * arc;
        if (['bus', 'van', 'leg', 'hat', 'house'].includes(model)) add(target, 6 - arc, 1, { y: arc * 2, scale: 1 - t });
        if (model === 'boat') z -= t * 3;
        if (model === 'car') x += t * 3;
    }
    if (v.load) y -= Math.min(0.11, v.load.length * 0.013);
    if (v.wheels === 2) y += 0.1;
    const a = g.angle,
        sin = Math.sin(a),
        cos = Math.cos(a);
    const scale = g.id === 'town' ? 0.59 : g.id === 'magnet' ? 0.73 : 0.89;
    add(v.vehicle, x, z, {
        y,
        scale,
        color: v.color,
        angle: a,
        hat: v.hat,
        wheels: v.wheels,
        player: true,
        roll: fx.type === 'bump' ? bounce * 0.24 : 0,
        label: v.badge
    });
    if (v.carry)
        add('tile', x + (g.id === 'yard' ? 1.26 : 0), z, {
            y: g.id === 'yard' ? 0.68 : 2.18,
            label: v.carry,
            scale: 0.68,
            wide: v.carry.length > 1
        });
    if (v.pet) {
        const newborn = fx.type === 'poof';
        if (fx.type === 'use' && ['cat', 'fox'].includes(v.pet)) {
            add(v.pet, x - 1.42 + 4.5 * t, z - t * 4.4, { scale: 0.89, y: 0.12 + Math.abs(bounce) * 0.63, angle: 2.26 });
        } else {
            const scale = v.pet === 'whale' ? 1.65 : 0.82;
            add(v.pet, newborn ? x * t : x - 1.42, newborn ? -3 + (z + 3) * t : z - 0.33, {
                scale,
                y: newborn ? arc * 3 : 0.25 + Math.sin(time * 3) * 0.06
            });
        }
    }
    if (v.companion) add(v.companion, x + 1.15, z - 0.54, { scale: 0.64 });
    if (v.load && fx.type === 'load')
        add(fx.model, -6.85 + (x + 6.85) * t, z + 1.53 * (1 - t), { scale: 0.5, y: 1 + arc * 2.35 });
    if (v.load)
        v.load.forEach((type, i) => {
            if (fx.type === 'load' && i === v.load.length - 1) return;
            const offset = i % 2 ? 0.28 : -0.28;
            const sway = type === 'cake' || type === 'melon' ? Math.sin(time * 7 + i) * 0.16 : 0;
            add(type, x + offset * cos - sin * 0.52, z - offset * sin - cos * 0.52, {
                scale: 0.39,
                y: 0.89 + Math.floor(i / 2) * 0.49,
                roll: sway
            });
        });
    if (['spill', 'delivery'].includes(fx.type)) {
        const n = fx.count || 4;
        for (let j = 0; j < n; j++) {
            const jump = Math.abs(Math.sin(t * Math.PI * (1 + (j % 3)))) * (1 - t);
            const to = fx.type === 'delivery' ? 2.4 : row(j, n, 0.8);
            const drift = fx.model === 'chicken' ? Math.sin(j * 3 + t * 6) * 1.8 : 0;
            add(fx.model || 'box', x + t * (to + drift), z + t * ((j % 3) - 1) * 1.43, {
                y: 0.35 + 2.6 * jump,
                scale: 0.55,
                roll: fx.model === 'chicken' ? 0 : j + t * 5
            });
        }
    }
    if (v.magnets)
        v.magnets.forEach((label, i) =>
            add('tile', x + Math.sin(i * 1.65) * 1.25, z + Math.cos(i * 1.65), {
                y: Math.floor(i / 4) * 0.79 + 0.15,
                label,
                scale: 0.52
            })
        );
    if (v.wagons) {
        let start = 0;
        v.wagons.forEach((label, i) => {
            while (start + 1 < g.trail.length) {
                const p = g.trail[start];
                if (Math.hypot(p.x - x, p.z - z) >= 1.37) break;
                start++;
            }
            const point = g.trail[start];
            const valid = point && Math.hypot(point.x - x, point.z - z) >= 1.2;
            x = valid ? point.x : x - 1.44;
            z = valid ? point.z : z;
            if (fx.type === 'tunnel') {
                const u = clamp(t * 2 - i / v.wagons.length, 0, 1);
                x += (8 - x) * u;
                z += (4 - z) * u;
                if (u === 1) return;
            }
            add('wagon', x, z, { scale: 0.79, label: String(label), angle: point?.angle || 0 });
        });
    }
    return result;
}
