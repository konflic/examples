import { places, place, tr, scene, clamp } from './common.js';
import { words, yardOrder, inventions } from './words.js';
import { numbers } from './numbers.js';
import { studio } from './studio.js';

export const activities = { ...words, ...numbers, ...studio };
export const key = (g) => g.id + '-' + g.level;
export const vehicles = ['rover', 'truck', 'car', 'tractor', 'bus', 'engine', 'boat'];
export const paint = ['#f6ae3b', '#48b8b2', '#ee7267', '#a790ef', '#71a6ef', '#79c568'];
export function town(lang = 'en') {
    return {
        lang,
        done: {},
        album: [],
        levels: {},
        car: 0,
        paint: 0,
        hat: 0,
        pets: [],
        friend: false,
        voice: true,
        story: 0,
        home: [0, 1.9]
    };
}
export function quest(t) {
    const adventure = [
        ['yard', 0, 'A mouse stole Pip’s parts. Make a cat to catch it!', 'Мышка утащила детали Пипа. Создай кота!'],
        [
            'yard',
            yardOrder(t).indexOf(11),
            'Pip needs a leg. Make one in the Junkyard.',
            'Пипу нужна нога. Сделай её на свалке.'
        ],
        ['delivery', 0, 'Take three bolts to the repair crew.', 'Отвези три болта мастерам.'],
        ['hospital', 0, 'Fit the new leg and batteries. Test Pip!', 'Установи ногу и батареи. Проверь Пипа!'],
        ['pizza', 0, 'Pip opened a pizzeria. Bake the first pizza!', 'Пип открыл пиццерию. Испеки первую пиццу!']
    ];
    return adventure[t.story];
}
export function start(t, id = 'town', level = 0, free = false, seed = 1) {
    const g = {
        id,
        level,
        lang: t.lang,
        free,
        seed: seed + level * 997,
        x: 0,
        z: 4.7,
        angle: 0,
        trail: [],
        note: '',
        won: false
    };
    if (id === 'town') [g.x, g.z] = t.home;
    else activities[id].start(g);
    return g;
}
export function view(t, g) {
    if (g.id !== 'town') {
        const v = activities[g.id].view(g);
        v.color = paint[t.paint];
        v.hat = t.hat;
        v.wheels = t.wheels;
        return v;
    }
    const mission = quest(t);
    const v = scene(
        mission ? tr(g, mission[2], mission[3]) : tr(g, 'Explore Robot Town', 'Исследуй город роботов'),
        tr(
            g,
            'Click a building to drive there, or use arrows and Space.',
            'Нажми на здание или используй стрелки и пробел.'
        ),
        'town',
        vehicles[t.car]
    );
    v.color = paint[t.paint];
    v.hat = t.hat;
    v.wheels = t.wheels;
    for (const p of places) {
        const done = Object.keys(t.done).filter((k) => k.startsWith(p.id + '-')).length;
        v.add('shop', p.x, p.z - 0.36, {
            action: p.id,
            color: p.color,
            sign: p.sign,
            kind: p.id,
            scale: 0.84,
            label: (done === p.count ? '★ ' : '') + p[t.lang],
            dock: p.z + 1.46,
            highlight: p.id === mission?.[0],
            built: done > 0
        });
    }
    if (t.friend) v.pet = 'bot';
    if (t.pet) v.companion = t.pet;
    return v;
}
export function perform(g, a) {
    if (g.won || g.fx?.left > 0 || g.id === 'town') return;
    g.note = '';
    g.good = false;
    g.speak = '';
    activities[g.id].act(g, a);
}
export function finish(t, g) {
    if (!g.won || g.free) return;
    const k = key(g),
        first = !t.done[k],
        mission = quest(t);
    t.done[k] = true;
    if (g.id === mission?.[0] && g.level === mission[1]) {
        t.story++;
        if (t.story === 4) t.friend = true;
    }
    if (g.id === 'yard') {
        const model = inventions[g.item][0];
        if (['cat', 'fox', 'dog', 'fish', 'crab', 'whale'].includes(model) && !t.pets.includes(model)) t.pets.push(model);
    }
    if (first) {
        t.album.unshift({ id: g.id, level: g.level, caption: g.note, lang: g.lang });
        const p = place(g.id);
        const next = Array.from({ length: p.count }, (_, i) => (i + g.level + 1) % p.count).find(
            (n) => !t.done[p.id + '-' + n]
        );
        t.levels[p.id] = next ?? 0;
    }
    return first;
}
export function advance(g, dt) {
    if (!g.fx) return;
    g.fx.left -= dt;
    if (g.fx.left <= 0) g.fx = null;
}
export function dock(o) {
    return { x: o.dockX ?? o.x, z: o.dock ?? Math.min(5.5, o.z + 0.95), action: o.action };
}
export function move(g, dx, dz, dt, speed = 1) {
    const length = Math.hypot(dx, dz);
    if (!length) return;
    const step = Math.min(length, dt * 7.7 * speed);
    const x = clamp(g.x + (dx * step) / length, -9.4, 9.4);
    const z = clamp(g.z + (dz * step) / length, -5.7, 5.75);
    if (Math.hypot(g.x - x, g.z - z) < 0.001) return;
    g.angle = Math.atan2(dx, dz);
    g.x = x;
    g.z = z;
    if (!g.trail.length || Math.hypot(g.trail[0].x - x, g.trail[0].z - z) > 0.12) {
        g.trail.unshift({ x, z, angle: g.angle });
        if (g.trail.length > 170) g.trail.pop();
    }
}
