import { tr, scene, win, effect, row, sum, shuffled } from './common.js';

const cargo = [
    ['melon', 'watermelons', 'арбузы'],
    ['box', 'parcels', 'посылки'],
    ['wheel', 'wheels', 'колёса'],
    ['chicken', 'chickens', 'цыплята'],
    ['bot', 'robots', 'роботы'],
    ['bolt', 'bolts', 'болты'],
    ['cake', 'cakes', 'торты']
];
const depotNames = [
    ['Farm', 'Ферма'],
    ['School', 'Школа'],
    ['Shop', 'Магазин']
];
const address = (g, i) => (g.level === 0 ? tr(g, 'Hospital', 'Мастерская') : tr(g, ...depotNames[i]));
function startDelivery(g) {
    const n = g.level,
        chapter = Math.floor(n / 10),
        i = n % 10;
    g.cargo = n === 0 ? 5 : (n + chapter) % cargo.length;
    const sizes = [3, 1, 4, 2, 5, 2, 4, 5, 3, 5];
    const count = chapter === 0 ? sizes[i] : chapter === 1 ? i + 1 : 5 + (i % 6);
    g.amount = 0;
    g.stop = 0;
    g.stock = [0, 0];
    g.delivered = [];
    g.trips = 0;
    g.loading = false;
    g.capacity = chapter === 5 ? 5 : g.free ? 20 : 12;
    g.orders = [count];
    if (chapter === 2) g.split = [2 + (i % 3), count - 2 - (i % 3)];
    if (chapter === 3) g.orders = [2 + (i % 2), count - 2 - (i % 2)];
    if (chapter === 4) g.orders = [1 + (i % 3), 2 + (i % 2), 2 + ((i * 3) % 4)];
    if (chapter === 5) g.orders = [2 + (i % 3), 1 + (i % 2), 3 + (i % 3)];
}
function deliveryView(g) {
    const [model, en, ru] = cargo[g.cargo];
    const left = g.orders.slice(g.stop);
    const order = left.map((n, i) => address(g, g.stop + i) + ' × ' + n).join('   ·   ');
    const loading =
        g.split && !g.stop
            ? g.split.map((n, i) => String.fromCharCode(65 + i) + ' ' + g.stock[i] + '/' + n).join('   ')
            : '';
    const hint =
        g.level >= 30 && g.level < 50
            ? tr(
                  g,
                  'Load all orders in one trip. Each stop takes its share.',
                  'Загрузи все заказы за один рейс. На остановках оставляй нужное количество.'
              )
            : tr(g, 'Load one at a time. Drive to each address in order.', 'Бери по одному. Развези заказы по порядку.');
    const v = scene(tr(g, en, ru) + '   →   ' + order, loading || hint, 'road', 'truck');
    v.load = Array(g.amount).fill(model);
    v.badge = g.amount + ' / ' + g.capacity;
    v.speed = 1 / (1 + g.amount * 0.065);
    for (let i = 0; i < (g.split ? 2 : 1); i++) {
        const z = g.split ? row(i, 2, 5) : 0;
        v.add('warehouse', -7, z, {
            action: 'load' + i,
            dockX: -4,
            dock: z,
            label: (g.split ? 'AB'[i] + ' ' : '') + '+1',
            color: '#509aae'
        });
        v.add(model, -6.85, z + 1.53, { scale: 0.7, action: 'load' + i, dockX: -4, dock: z });
    }
    g.orders.forEach((n, i) => {
        const z = row(i, g.orders.length, 3.8);
        v.add('house', 7, z, {
            action: i < g.stop ? null : 'stop' + i,
            dockX: 3.85,
            dock: z,
            label: address(g, i) + ' ' + (i < g.stop ? '✓' : n),
            color: ['#faab51', '#7fa1d8', '#ce7d83'][i]
        });
        for (let j = 0; j < (g.delivered[i] || 0); j++)
            v.add(model, 5.25 - (j % 3) * 0.65, z + 0.5 - Math.floor(j / 3) * 0.65, { scale: 0.4 });
    });
    if (g.level >= 30 && g.level < 50)
        v.hint = tr(
            g,
            'Bring all orders. Set the quantity to leave at each stop before arriving.',
            'Привези все заказы. Перед остановкой выбери, сколько оставить.'
        );
    if (g.level >= 50)
        v.hint = tr(
            g,
            'Only five slots. Go back to the warehouse for the next load.',
            'В кузове пять мест. Возвращайся на склад за грузом.'
        );
    if (g.level >= 50)
        v.hint += ' ' + tr(g, 'Trips', 'Рейсы') + ' ' + g.trips + ' / ' + Math.ceil(sum(g.orders) / g.capacity);
    if (g.free) v.button('cargo', tr(g, 'Change cargo', 'Сменить груз'));
    v.button('minus', tr(g, 'Unload one', 'Выгрузить 1'));
    if (g.level >= 30 && g.level < 50)
        v.button('share', tr(g, 'Set drop size', 'Сколько оставить') + ' · ' + (g.share || 0));
    return v;
}
function deliveryAct(g, a) {
    if (a === 'cargo' && g.free) {
        const next = (g.cargo + 1) % cargo.length;
        startDelivery(g);
        g.cargo = next;
        g.share = 0;
        g.sources = [];
        return;
    }
    const model = cargo[g.cargo][0];
    if (a === 'minus' && g.amount) {
        if (g.stop > 0 && g.level < 50) {
            g.note = tr(g, 'Keep the remaining orders.', 'Оставь груз для других заказов.');
            return;
        }
        g.amount--;
        g.stock[g.sources.pop()]--;
        g.share = 0;
        return;
    }
    if (a === 'share') {
        g.share = ((g.share || 0) + 1) % (g.amount + 1);
        return;
    }
    if (a.startsWith('load')) {
        if (g.amount >= g.capacity) {
            effect(g, 'spill', tr(g, 'Full! Time to deliver.', 'Кузов полон! Пора в путь.'), 1.2, { model, count: 1 });
            return;
        }
        if (g.stop > 0 && g.level < 50) {
            g.note = tr(g, 'Deliver the remaining load.', 'Развези остаток груза.');
            return;
        }
        const i = Number(a.slice(4));
        g.loading = true;
        g.sources ??= [];
        g.sources.push(i);
        g.stock[i]++;
        g.amount++;
        effect(g, 'load', String(g.amount), 0.28, { model: cargo[g.cargo][0] });
        return;
    }
    if (!a.startsWith('stop')) return;
    if (g.stop !== Number(a.slice(4))) {
        g.note = tr(g, 'Check the address first.', 'Проверь адрес.');
        return;
    }
    const target = g.orders[g.stop],
        single = g.level >= 30 && g.level < 50;
    if (g.split && g.stock.some((n, i) => n !== g.split[i])) {
        effect(g, 'bump', tr(g, 'Check both warehouses.', 'Проверь оба склада.'));
        return;
    }
    if (single && !g.stop && g.amount !== sum(g.orders)) {
        effect(g, 'bump', tr(g, 'Bring the whole order in one trip.', 'Привези весь заказ за один рейс.'));
        return;
    }
    const amount = single ? g.share || 0 : g.level >= 50 ? Math.min(g.amount, target) : g.amount;
    if (amount !== target || amount > g.amount) {
        effect(
            g,
            amount > target ? 'spill' : 'bump',
            amount > target ? tr(g, 'Too many!', 'Слишком много!') : tr(g, 'A little more!', 'Нужно ещё!'),
            1.1,
            { model, count: Math.max(1, amount - target) }
        );
        return;
    }
    if (g.loading) g.trips++;
    g.loading = false;
    g.amount -= target;
    g.share = 0;
    g.delivered.push(target);
    g.stop++;
    for (let i = 0; i < target; i++) g.stock[g.sources.pop()]--;
    effect(g, 'delivery', tr(g, 'Delivered!', 'Доставлено!'), 1.1, { model, count: target });
    if (g.stop === g.orders.length) {
        const best = g.level >= 50 && g.trips === Math.ceil(sum(g.orders) / g.capacity);
        win(
            g,
            g.orders.join(' + ') +
                ' = ' +
                sum(g.orders) +
                (best ? tr(g, ' · Shortest route!', ' · Кратчайший путь!') : '')
        );
        if (g.free) {
            g.stop = 0;
            g.amount = 0;
            g.stock = [0, 0];
            g.sources = [];
            g.delivered = [];
            g.trips = 0;
        }
    }
}

const jumps = [[2], [3], [5], [4], [6, 1], [7, 2], [9, 2], [8, 0, 2], [10, 0, 2], [6, -2], [10, 2, 2], [12, 0, 2, true]];
function startJump(g) {
    const [distance, boost = 0, mult = 1, double = false] = jumps[g.level];
    Object.assign(g, { distance, boost, mult, double, springs: [0, 0] });
    if (g.level === 10) {
        g.moving = true;
        g.period = 0;
    }
}
function jumpView(g) {
    const extra = g.boost < 0 ? ' 🪂 − 2' : g.boost ? ' + ' + g.boost : '';
    const power = (g.double ? '(' + g.springs.join(' + ') + ')' : g.springs[0]) + (g.mult > 1 ? ' × 2' : '') + extra;
    const v = scene(
        power + '  →  ⚑ ' + g.distance,
        tr(
            g,
            'Space winds the spring. Press Enter to jump exactly onto the flag.',
            'Пробел сжимает пружину. Enter — прыгнуть точно к флагу.'
        ),
        'jump',
        null
    );
    if (g.moving) {
        v.hint = tr(
            g,
            'The raft moves between 8 and 10. Brake to hold it still.',
            'Плот ходит между 8 и 10. Останови его тормозом.'
        );
        v.button('brake', g.braked ? tr(g, 'Release brake', 'Отпустить тормоз') : tr(g, 'Brake', 'Тормоз'), g.braked);
    }
    const start = g.moving ? -6.4 : -g.distance * 0.64;
    v.add('platform', start, 0, { color: '#5d9bb4' });
    for (let i = 1; i <= g.distance; i++)
        v.add(i === g.distance ? 'platform' : 'pad', start + i * 1.28, 0, {
            label: String(i),
            color: i === g.distance ? '#70cc83' : '#8bd2ef',
            scale: i === g.distance ? 0.83 : 0.76
        });
    const d = g.fx?.type === 'jump' ? g.fx.distance : 0;
    v.add('car', start, 0, { y: 0.7, angle: Math.PI / 2, launch: d, hat: g.boost < 0, scale: 1.15 });
    v.add('flag', start + g.distance * 1.28, -1.7);
    if (g.mult > 1) v.add('spring', -8, -2.5, { label: '×2' });
    if (g.boost > 0) v.add('belt', -8, 2.4, { label: '+' + g.boost });
    for (let i = 0; i < g.springs.length; i++)
        if (i === 0 || g.double)
            v.add('spring', -4 + 3 * i, 3, { action: 'pump' + i, label: (i ? 'B ' : 'A ') + g.springs[i] });
    v.button('pump0', g.double ? 'A +1' : tr(g, 'Wind +1', 'Сжать +1'));
    if (g.double) v.button('pump1', 'B +1');
    v.button('reset', tr(g, 'Release', 'Сброс'));
    v.button('jump', tr(g, 'Jump!', 'Прыжок!'), true);
    return v;
}
export function moveRaft(g, dt) {
    if (!g.moving || g.braked || g.won || g.fx?.type === 'jump') return false;
    g.period += dt;
    if (g.period < 4) return false;
    g.period = 0;
    g.distance = g.distance === 8 ? 10 : 8;
    effect(g, 'raft', '', 0.5);
    return true;
}
function jumpAct(g, a) {
    if (a === 'brake') g.braked = !g.braked;
    if (a.startsWith('pump')) {
        const i = Number(a.slice(-1));
        g.springs[i] = Math.min(g.double ? 4 : 12, g.springs[i] + 1);
        effect(g, 'coil', String(g.springs[i]), 0.16);
    } else if (a === 'reset') g.springs = [0, 0];
    else if (a === 'jump') {
        const distance = Math.max(0, sum(g.springs) * g.mult + g.boost);
        const ok = distance === g.distance;
        effect(
            g,
            'jump',
            ok
                ? '★ ' + distance
                : distance < g.distance
                  ? tr(g, 'Jelly bath!', 'Плюх в желе!')
                  : tr(g, 'Into the hay!', 'В стог сена!'),
            1.8,
            { distance, ok }
        );
        if (ok) win(g, '⚑ ' + distance);
        else g.springs = [0, 0];
    }
}

function startRail(g) {
    const n = g.level;
    g.train = n === 0 ? [3, 2] : [];
    g.available = n === 0 ? [1, 2, 4] : shuffled([1, 2, 3, 4, 5, 6], g.seed);
    g.goal = [7, 5, 6, 8, 9, 10, 12, 14, 15, 16, 18, 20][n];
    g.unload = n >= 8 ? [3, 4, 6, 5][n - 8] : 0;
    g.crossed = false;
}
function railView(g) {
    const v = scene(
        (g.train.join(' + ') || '0') + '  →  ' + g.goal,
        tr(g, 'Couple wagons until their weight lowers the bridge.', 'Подбери вес вагонов, чтобы опустить мост.'),
        'rail',
        'engine'
    );
    g.available.forEach((n, i) => {
        if (n) v.add('wagon', row(i, g.available.length, 2.9), -3, { action: 'hook' + i, label: String(n) });
    });
    v.add('bridge', 7, 2.6, { label: '⚖ ' + g.goal, action: 'cross', open: sum(g.train) === g.goal });
    v.add('switch', -7, 2.6, { action: 'unhook', label: '−1' });
    v.wagons = g.train;
    v.button('unhook', tr(g, 'Uncouple', 'Отцепить'));
    if (g.unload && !g.crossed)
        v.hint += tr(g, ' Next station unloads ', ' На следующей станции выгрузка ') + g.unload + '.';
    return v;
}
function railAct(g, a) {
    if (a.startsWith('hook')) {
        const i = Number(a.slice(4));
        g.train.push(g.available[i]);
        g.available[i] = null;
    }
    if (a === 'unhook' && g.train.length) {
        const empty = g.available.indexOf(null),
            n = g.train.pop();
        if (empty === -1) g.available.push(n);
        else g.available[empty] = n;
    }
    if (a === 'cross') {
        const weight = sum(g.train);
        if (weight !== g.goal) {
            effect(g, 'bump', weight < g.goal ? tr(g, 'Too light', 'Мало груза') : tr(g, 'Too heavy', 'Слишком тяжело'));
            return;
        }
        if (g.unload && !g.crossed) {
            g.crossed = true;
            const target = g.goal - g.unload;
            g.note = g.goal + ' − ' + g.unload + ' = ' + target;
            g.goal = target;
            return;
        }
        effect(g, 'cross', String(weight), 1.25);
        win(g, g.train.join(' + ') + ' = ' + weight);
    }
}

const toppings = [
    ['tomato', '🍅', 'Tomato', 'Томат'],
    ['mushroom', '🍄', 'Mushroom', 'Гриб'],
    ['cheese', '🧀', 'Cheese', 'Сыр']
];
function pizzaOrder(g) {
    const n = g.level;
    g.recipe = [1 + (g.seed % 4), n < 2 ? 0 : 1 + ((g.seed >> 3) % 4), n < 4 ? 0 : 1 + ((g.seed >> 5) % 4)];
    g.pizza = [];
    g.slices = 1;
    g.turn = 0;
    g.guests = n < 7 ? 1 : [2, 4, 3, 2, 4][n - 7];
    g.each = n >= 9 ? 2 : 1;
    g.remaining = n === 5 || n === 6 ? 2 : 1;
}
function pizzaView(g) {
    const name = (i) => (g.level < 5 ? toppings[i][1] : tr(g, toppings[i][2], toppings[i][3]));
    const goal = g.recipe
        .map((n, i) => (n ? name(i) + ' × ' + n : ''))
        .filter(Boolean)
        .join('   ');
    const v = scene(
        goal,
        g.guests > 1
            ? tr(g, 'Guests × slices each', 'Гости × порции') + '   ' + g.guests + ' × ' + g.each + '   ·   ' + g.slices
            : tr(g, 'Drop the toppings and send the pizza into the oven.', 'Добавь начинку и отправь пиццу в печь.'),
        'kitchen',
        null
    );
    v.add('belt', 0, 1.1, { wide: true });
    v.add('oven', 7, 1, { action: 'bake', label: tr(g, 'Bake', 'Печь') });
    v.add('pizza', 0, 1, { pizza: g.pizza, slices: g.slices, angle: g.turn });
    for (let i = 0; i < 3; i++) {
        v.add(toppings[i][0], row(i, 3, 4), -3.1, { action: 'add' + i, label: name(i), scale: 1.45 });
        v.button('add' + i, toppings[i][1] + ' +1');
    }
    for (let i = 0; i < g.guests; i++) v.add('bot', -7 + (i % 2) * 1.6, Math.floor(i / 2) * 2, { scale: 0.86 });
    v.button('undo', tr(g, 'Remove', 'Убрать'));
    v.button('spin', tr(g, 'Rotate', 'Повернуть'));
    if (g.guests > 1) v.button('cut', tr(g, 'Slices', 'Кусочки') + ' ' + g.slices);
    v.button('bake', tr(g, 'Bake', 'Печь'), true);
    return v;
}
function pizzaAct(g, a) {
    if (a.startsWith('add')) {
        const i = Number(a.slice(3));
        if (g.pizza.length >= 18) {
            effect(g, 'sneeze', tr(g, 'Cheese mountain!', 'Сырная гора!'));
            return;
        }
        g.pizza.push({ i, angle: g.turn });
        g.turn += 2.4;
        effect(g, 'drop', '', 0.32, { model: toppings[i][0], from: row(i, 3, 4) });
    }
    if (a === 'spin') g.turn += Math.PI / 4;
    if (a === 'undo') g.pizza.pop();
    if (a === 'cut') g.slices = (g.slices % 8) + 1;
    if (a === 'bake') {
        const diff = g.recipe.map((n, i) => g.pizza.filter((t) => t.i === i).length - n);
        const i = diff.findIndex((x) => x !== 0);
        if (i !== -1) {
            effect(
                g,
                'sneeze',
                toppings[i][1] +
                    (diff[i] > 0 ? tr(g, ' Too many!', ' Слишком много!') : tr(g, ' Add more!', ' Добавь ещё!'))
            );
        } else if (g.guests * g.each !== g.slices)
            g.note = tr(g, 'Check the number of slices.', 'Проверь количество кусочков.');
        else {
            effect(g, 'bake', tr(g, 'Delicious!', 'Вкусно!'), 1.4, { pizza: g.pizza });
            if (g.remaining > 1 || g.free) {
                const remaining = g.remaining;
                g.seed += 139;
                pizzaOrder(g);
                g.remaining = remaining - 1;
            } else win(g, g.note);
        }
    }
}

export const numbers = {
    delivery: { start: startDelivery, view: deliveryView, act: deliveryAct },
    jump: { start: startJump, view: jumpView, act: jumpAct },
    rail: { start: startRail, view: railView, act: railAct },
    pizza: { start: pizzaOrder, view: pizzaView, act: pizzaAct }
};
