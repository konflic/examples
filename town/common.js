// Activities share world coordinates, controls, feedback and the player's garage.
export const places = [
    ['yard', 'Robot Junkyard', 'Свалка роботов', 18, '#f59d48', 'ABC'],
    ['delivery', 'Crazy Delivery', 'Доставка', 60, '#4797dc', '123'],
    ['hospital', 'Robot Hospital', 'Мастерская', 10, '#ed796e', '✚'],
    ['pizza', 'Pizza Panic', 'Пиццерия', 12, '#dc6756', '🍕'],
    ['train', 'Alphabet Express', 'Буквовоз', 16, '#4eaf8c', 'ABC'],
    ['jump', 'Stunt School', 'Школа трюков', 12, '#eeaa36', '↗'],
    ['magnet', 'Magnetic Monster', 'Магнит', 12, '#eb7458', 'U'],
    ['traffic', 'Traffic Control', 'Светофор', 10, '#55aeab', '🚦'],
    ['monster', 'Hungry Monster', 'Словоежка', 9, '#a985d9', '★'],
    ['rail', 'Number Railway', 'Поезд чисел', 12, '#538cc9', '+'],
    ['race', 'Alphabet Racing', 'Гонки букв', 14, '#5da669', '🏁'],
    ['movie', 'Movie Studio', 'Киностудия', 10, '#9979d1', '▶']
].map(([id, en, ru, count, color, sign], i) => ({
    id,
    en,
    ru,
    count,
    color,
    sign,
    x: ((i % 4) - 1.5) * 4.9,
    z: (Math.floor(i / 4) - 1) * 4
}));

export const place = (id) => places.find((p) => p.id === id);
export const total = places.reduce((n, p) => n + p.count, 0);
export const tr = (g, en, ru) => (g.lang === 'ru' ? ru : en);
export const sum = (a) => a.reduce((x, y) => x + y, 0);
export const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
export const alphabet = (g) => tr(g, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ');
export function shuffled(list, seed) {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i--) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const j = seed % (i + 1);
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

export function scene(goal, hint, theme = 'grass', vehicle = 'rover') {
    const objects = [],
        buttons = [];
    return {
        goal,
        hint,
        theme,
        vehicle,
        objects,
        buttons,
        add(type, x, z, props = {}) {
            const item = { type, x, z, ...props };
            objects.push(item);
            return item;
        },
        button(action, label, active = false) {
            buttons.push({ action, label, active });
        }
    };
}

export function effect(g, type, text = '', seconds = 0.75, data = {}) {
    g.fx = { type, text, duration: seconds, left: seconds, ...data };
    g.note = text;
}
export function win(g, text) {
    if (!g.free) g.won = true;
    g.note = text || tr(g, 'Great work!', 'Получилось!');
    g.good = true;
}
export function say(g, text) {
    g.speak = text;
}
export function row(i, n, space = 2) {
    return (i - (n - 1) / 2) * space;
}
export function tiles(v, letters, z, prefix, options = {}) {
    letters.forEach((letter, i) => {
        if (letter == null) return;
        v.add('tile', row(i, letters.length, Math.min(2.4, 16 / Math.max(1, letters.length - 1))), z, {
            label: letter,
            action: prefix + i,
            ...options
        });
    });
}
