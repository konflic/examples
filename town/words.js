import { tr, alphabet, shuffled, scene, effect, win, say, row, tiles } from './common.js';

// The model, the two spellings and the use of each invention stay together.
export const inventions = [
    ['cat', 'CAT', 'КОТ', 'mouse', 'Catch the mouse', 'Поймай мышку'],
    ['car', 'CAR', 'АВТО', 'flag', 'Drive to the finish', 'Езжай к финишу'],
    ['fan', 'FAN', 'ВЕТЕР', 'cloud', 'Blow away the fog', 'Разгони туман'],
    ['van', 'VAN', 'ФУРГОН', 'box', 'Pick up the parcel', 'Забери посылку'],
    ['box', 'BOX', 'ЯЩИК', 'star', 'Climb up to the star', 'Дотянись до звезды'],
    ['fox', 'FOX', 'ЛИСА', 'chicken', 'Herd the hen home', 'Верни курицу домой'],
    ['key', 'KEY', 'КЛЮЧ', 'lock', 'Unlock the warehouse', 'Открой склад'],
    ['ice', 'ICE', 'ЛЁД', 'pond', 'Freeze the pond', 'Заморозь пруд'],
    ['dog', 'DOG', 'ПЁС', 'bone', 'Dig up the bone', 'Выкопай кость'],
    ['bus', 'BUS', 'АВТОБУС', 'bot', 'Pick up the robot', 'Подбери робота'],
    ['boat', 'BOAT', 'ЛОДКА', 'pond', 'Sail across the pond', 'Переплыви пруд'],
    ['leg', 'LEG', 'НОГА', 'bot', 'Bring the leg to the patient', 'Привези ногу роботу'],
    ['whale', 'WHALE', 'КИТ', 'cloud', 'Make a big splash', 'Устрой фонтан'],
    ['house', 'HOUSE', 'ДОМ', 'bot', 'Give the robot a home', 'Построй роботу дом'],
    ['fish', 'FISH', 'СОМ', 'pond', 'Release the fish', 'Выпусти рыбу'],
    ['crab', 'CRAB', 'РАК', 'shell', 'Find a shell', 'Найди ракушку'],
    ['flower', 'POPPY', 'МАК', 'bee', 'Feed the bee', 'Покорми пчелу'],
    ['hat', 'HAT', 'ШЛЯПА', 'bot', 'Dress the robot', 'Надень шляпу на робота']
];
export const word = (g, i) => inventions[i][g.lang === 'ru' ? 2 : 1];
const swapPairs = {
    en: [
        [0, 1],
        [2, 3],
        [4, 5]
    ],
    ru: [
        [0, 12],
        [13, 14],
        [15, 16]
    ]
};
export function yardOrder(g) {
    const pairs = swapPairs[g.lang];
    return [...new Set([...pairs.flat(), ...inventions.keys()])];
}
function nextLetters(g, needed, n = 5) {
    const others = shuffled(
        [...alphabet(g)].filter((c) => !needed.includes(c)),
        g.seed * 71
    );
    return shuffled([...needed, ...others.slice(0, Math.max(0, n - needed.length))], g.seed + 19);
}
function startYard(g) {
    const order = yardOrder(g);
    g.item = order[g.level];
    g.target = word(g, g.item);
    const swap = swapPairs[g.lang].find((pair) => pair[1] === g.item);
    g.source = swap?.[0];
    const old = swap ? word(g, g.source) : '';
    g.gap = swap ? [...old].findIndex((c, i) => c !== g.target[i]) : (g.level + g.target.length - 1) % g.target.length;
    g.blank = g.free ? [] : [...g.target].map((c, i) => (i === g.gap ? '＿' : c));
    g.letters = g.free ? [...alphabet(g)] : nextLetters(g, [g.target[g.gap]], g.level < 4 ? 3 : 6);
}
function yardView(g) {
    const item = inventions[g.item],
        made = g.made != null;
    const goal = made
        ? tr(g, item[4], item[5])
        : g.free
          ? tr(g, 'Invent a word', 'Собери слово')
          : (g.source != null ? word(g, g.source) + ' → ' : '') + g.blank.join(' ') + '   ' + icon[item[0]];
    const v = scene(
        goal,
        made
            ? tr(g, 'Drive to the striped pad to use your invention.', 'Езжай к полосатой площадке.')
            : tr(g, 'Pick up a letter, then bring it to the machine.', 'Возьми букву и отвези её к машине.'),
        'yard',
        'bot'
    );
    v.add('machine', 0, -3.3, {
        label: made ? g.target : g.blank.join('') || '…',
        action: made ? null : 'make',
        color: '#f49b43'
    });
    if (made) {
        const model = item[0],
            ride = ['car', 'van', 'bus', 'boat'].includes(model);
        if (g.free && inventions.some((_, i) => word(g, i).startsWith(g.target) && word(g, i) !== g.target))
            v.button('extend', tr(g, 'Longer word', 'Продолжить слово'));
        if (ride) v.vehicle = model;
        else v.pet = model;
        const used = g.used;
        v.add('pad', 6, 1, { color: '#ffe287' });
        if (!used) v.add(item[3], 6, 1, { action: 'use', label: '★', y: item[3] === 'star' ? 2 : 0 });
        else {
            const result = {
                ice: 'ice',
                boat: 'boat',
                key: 'house',
                dog: 'bone',
                house: 'house',
                fish: 'fish',
                hat: 'bot',
                leg: 'bot'
            };
            v.add(result[model] || 'star', 6, 1, { hat: model === 'hat', scale: 1.35 });
            if (g.free) v.button('clear', tr(g, 'Another word', 'Ещё слово'));
        }
    } else {
        if (g.source != null) v.add(inventions[g.source][0], -4, -3, { scale: 1.45 });
        v.add('scrap', -7, -3);
        v.add('scrap', 7, -3);
        if (g.free) {
            for (let i = 0; i < g.letters.length; i++) {
                const n = 11;
                v.add('tile', row(i % n, n, 1.58), -0.9 + Math.floor(i / n) * 2.25, {
                    label: g.letters[i],
                    action: 'take' + i,
                    scale: 0.82
                });
            }
            v.button('back', tr(g, 'Remove letter', 'Убрать букву'));
            v.button('clear', tr(g, 'Clear', 'Очистить'));
            v.button('book', tr(g, 'Word book', 'Словарь'));
        } else tiles(v, g.letters, 1, 'take');
        v.carry = g.carry;
        if (g.carry) v.button('drop', tr(g, 'Drop', 'Бросить') + ' ' + g.carry);
    }
    return v;
}
export const icon = {
    cat: '🐈',
    car: '🚗',
    fan: '🌀',
    van: '🚐',
    box: '📦',
    fox: '🦊',
    key: '🔑',
    ice: '🧊',
    dog: '🐕',
    bus: '🚌',
    boat: '⛵',
    leg: '🦿',
    whale: '🐋',
    house: '🏠',
    fish: '🐟',
    crab: '🦀',
    flower: '🌺',
    hat: '🎩'
};

function yardAct(g, a) {
    if (a === 'extend') {
        g.made = null;
        g.used = false;
        return;
    }
    if (a === 'clear') {
        g.blank = [];
        g.carry = null;
        g.made = null;
        g.used = false;
        return;
    }
    if (a === 'back') {
        g.blank.pop();
        return;
    }
    if (a === 'drop') {
        g.carry = null;
        return;
    }
    if (a.startsWith('take')) {
        g.carry = g.letters[Number(a.slice(4))];
        say(g, g.carry);
        g.note = tr(g, 'To the machine!', 'К машине!');
        return;
    }
    if (a === 'make') {
        if (!g.carry) {
            g.note = tr(g, 'Bring a letter first.', 'Сначала привези букву.');
            return;
        }
        if (g.free) {
            if (g.blank.length < 10) g.blank.push(g.carry);
            g.carry = null;
            const i = inventions.findIndex((_, i) => word(g, i) === g.blank.join(''));
            if (i < 0) {
                g.note = inventions.some((_, j) => word(g, j).startsWith(g.blank.join('')))
                    ? tr(g, 'Keep building!', 'Продолжай!')
                    : tr(g, 'Try removing a letter.', 'Попробуй убрать букву.');
                return;
            }
            g.item = i;
            g.target = word(g, i);
        } else if (g.carry !== g.target[g.gap]) {
            const wrong = g.blank.map((c) => (c === '＿' ? g.carry : c)).join('');
            g.carry = null;
            effect(g, 'sneeze', wrong + '? ' + tr(g, 'The machine sneezed!', 'Машина чихнула!'));
            return;
        }
        g.carry = null;
        g.made = g.item;
        effect(g, 'poof', g.target + '!', 1);
        say(g, g.target);
    }
    if (a === 'use') {
        g.used = true;
        const [model, , , target] = inventions[g.item];
        effect(g, 'use', g.target + '!', 1.45, { model, target });
        win(g, g.target + '!');
    }
}

function startTrain(g) {
    const n = g.level;
    g.mode = ['order', 'order', 'word', 'word', 'repair', 'repair', 'sound', 'sound'][n % 8];
    g.target =
        g.mode === 'order'
            ? alphabet(g).slice(n, n + (n > 7 ? 7 : 4))
            : n === 15
              ? tr(g, 'ELEPHANT', 'СЛОН')
              : word(g, [0, 1, 7, 9, 12, 6, 2, 4, 0, 1, 10, 3, 13, 5, 16][n]);
    g.train = g.mode === 'repair' ? [...g.target] : [];
    g.missing = n % g.target.length;
    if (g.train.length) g.train[g.missing] = '＿';
    g.letters = nextLetters(
        g,
        g.mode === 'repair' ? [g.target[g.missing]] : [...g.target],
        Math.min(10, g.target.length + 2)
    );
    g.history = [];
    g.track = 2;
}
function trainView(g) {
    const cue =
        g.mode === 'sound'
            ? '♫  ' + tr(g, 'Listen', 'Послушай')
            : g.mode === 'repair'
              ? g.train.join(' ')
              : g.target.split('').join(' ');
    const v = scene(
        cue,
        tr(g, 'Couple wagons in order. Take the train to the tunnel.', 'Собери вагоны по порядку и езжай в тоннель.'),
        'rail',
        'engine'
    );
    g.letters.forEach((letter, i) => {
        if (letter) v.add('tile', row(i % 5, 5, 3.55), i < 5 ? -2.8 : 1.4, { label: letter, action: 'link' + i });
    });
    v.add('tunnel', 8, 4, { action: 'tunnel', label: '➜' });
    if (g.level >= 8) {
        v.add('switch', -7.5, 4, { action: 'switch', label: tr(g, 'Track', 'Путь') + ' ' + g.track });
        v.button('switch', tr(g, 'Track length', 'Длина пути') + ' · ' + g.track);
        v.goal += '   ·   ' + tr(g, 'Match the track length', 'Подбери длину пути');
    }
    v.wagons = g.train;
    if (g.train.length) v.hint = '🚂  ' + g.train.join(' · ') + '    →    ' + tr(g, 'Tunnel', 'Тоннель');
    v.button('undo', tr(g, 'Uncouple', 'Отцепить'));
    if (g.mode !== 'repair') v.button('reverse', tr(g, 'Reverse wagons', 'Развернуть вагоны'));
    v.read = g.target;
    return v;
}
function trainAct(g, a) {
    if (a === 'undo' && g.history.length) {
        const { i, train } = g.history.pop();
        g.letters[i] = g.original[i];
        g.train = train;
    }
    if (a === 'switch') g.track = g.track === 8 ? 2 : g.track + 1;
    if (a === 'reverse') g.train.reverse();
    if (a.startsWith('link')) {
        if (g.train.length === g.target.length && !g.train.includes('＿')) {
            g.note = tr(g, 'Uncouple a wagon first.', 'Сначала отцепи вагон.');
            return;
        }
        const i = Number(a.slice(4));
        g.original ??= [...g.letters];
        g.history.push({ train: [...g.train], i });
        if (g.mode === 'repair') g.train[g.missing] = g.letters[i];
        else g.train.push(g.letters[i]);
        say(g, g.letters[i]);
        g.letters[i] = null;
    }
    if (a === 'tunnel') {
        if (g.level >= 8 && g.train.length !== g.track) {
            effect(g, 'bump', tr(g, 'Count the wagons and switch tracks.', 'Посчитай вагоны и переведи стрелку.'));
        } else if (g.train.join('') === g.target) {
            say(g, g.target);
            effect(g, 'tunnel', g.target, 1.3);
            win(g, g.target + '!');
        } else {
            const i = [...g.target].findIndex((c, i) => g.train[i] !== c);
            effect(g, 'bump', tr(g, 'Check wagon ', 'Проверь вагон ') + (i + 1));
        }
    }
}

export const foods = [
    ['BIG', 'РОСТ'],
    ['SMALL', 'МАЛЫШ'],
    ['RED', 'КРАСНЫЙ'],
    ['FAST', 'БЕГОМ'],
    ['SLEEP', 'СОН'],
    ['JUMP', 'ПРЫЖОК'],
    ['WINGS', 'КРЫЛЬЯ'],
    ['ICE', 'ЛЁД'],
    ['FIRE', 'ОГОНЬ']
];
const obstacles = [
    ['Cross the river', 'Пересечь реку', [0, 5, 6, 7], 'pond'],
    ['Fit inside the tiny tunnel', 'Пролезть в маленький тоннель', [1], 'tunnel'],
    ['Hide among red flowers', 'Спрятаться среди красных цветов', [2], 'flower'],
    ['Catch the runaway car', 'Догнать машину', [3, 6], 'car'],
    ['Take a nap', 'Вздремнуть', [4], 'bed'],
    ['Get over the wall', 'Перебраться через стену', [5, 6, 0], 'wall'],
    ['Visit the cloud', 'Добраться до облака', [6], 'cloud'],
    ['Cool the soup', 'Остудить суп', [7], 'pot'],
    ['Melt the ice', 'Растопить лёд', [8], 'ice']
];
export const foodName = (g, i) => foods[i][g.lang === 'ru' ? 1 : 0];
function monsterView(g) {
    const [en, ru, , obj] = obstacles[g.level];
    const v = scene(
        g.free ? tr(g, 'Feed any word', 'Дай любое слово') : tr(g, en, ru),
        tr(g, 'Pick up a word and feed it to your monster.', 'Подбери слово и накорми монстра.'),
        'meadow',
        'forklift'
    );
    v.add('monster', -4, -2.8, { action: 'feed', label: '♥', power: g.power });
    v.add(obj, 4, -2.7, { scale: 1.3 });
    g.menu.forEach((n, i) =>
        v.add('tile', row(i % 3, 3, 5.6), 0.25 + Math.floor(i / 3) * 2.2, {
            label: foodName(g, n),
            action: 'food' + n,
            wide: true
        })
    );
    v.carry = g.carry;
    return v;
}
function monsterAct(g, a) {
    if (a.startsWith('food')) {
        g.food = Number(a.slice(4));
        g.carry = foodName(g, g.food);
        say(g, g.carry);
    }
    if (a === 'feed') {
        if (!g.carry) {
            g.note = tr(g, 'Pick up a word.', 'Возьми слово.');
            return;
        }
        g.power = g.food;
        const ok = obstacles[g.level][2].includes(g.power);
        effect(g, 'eat', g.carry + '!', 1.7, { ok });
        if (ok || g.free) win(g, g.carry + '!');
        else g.note += tr(g, ' Try another power.', ' Попробуй другую силу.');
        g.carry = null;
    }
}

export const words = {
    yard: { start: startYard, view: yardView, act: yardAct },
    train: { start: startTrain, view: trainView, act: trainAct },
    monster: {
        start(g) {
            const options = obstacles[g.level][2];
            const all = shuffled([...foods.keys()], g.seed);
            g.menu = g.free ? all : shuffled([...new Set([...options, ...all])].slice(0, 6), g.seed);
        },
        view: monsterView,
        act: monsterAct
    }
};
