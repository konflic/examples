import { tr, scene, win, effect, row, shuffled, alphabet, say, clamp } from './common.js';
import { word, icon, inventions } from './words.js';

export const parts = [
    ['wheel', 'Wheels', 'Колёса'],
    ['arm', 'Arms', 'Руки'],
    ['leg', 'Legs', 'Ноги'],
    ['eye', 'Eyes', 'Глаза'],
    ['battery', 'Batteries', 'Батареи'],
    ['fan', 'Fans', 'Вентиляторы']
];
const repairs = [
    [
        [0, 2, 1, 2, 1, 0],
        [0, 2, 2, 2, 4, 0]
    ],
    [
        [1, 2, 0, 2, 1, 0],
        [4, 2, 0, 2, 1, 0]
    ],
    [
        [0, 0, 2, 1, 1, 0],
        [0, 2, 2, 2, 1, 0]
    ],
    [
        [0, 3, 1, 2, 1, 0],
        [0, 2, 2, 2, 1, 0]
    ],
    [
        [2, 0, 0, 1, 1, 0],
        [2, 1, 0, 3, 2, 1]
    ],
    [
        [0, 1, 0, 1, 0, 0],
        [0, 2, 6, 2, 2, 0]
    ],
    [
        [0, 2, 1, 1, 1, 0],
        [0, 4, 2, 1, 3, 0]
    ],
    [
        [2, 1, 0, 1, 2, 0],
        [4, 2, 0, 2, 4, 1]
    ],
    [
        [3, 4, 1, 2, 1, 0],
        [0, 2, 0, 2, 3, 2]
    ],
    [
        [0, 0, 0, 1, 0, 0],
        [2, 4, 2, 3, 4, 1]
    ]
];
export const partName = (g, i) => tr(g, parts[i][1], parts[i][2]);
function hospitalView(g) {
    const order = g.goal
        .map((n, i) => (g.parts[i] !== n ? partName(g, i) + ' ' + g.parts[i] + '/' + n : ''))
        .filter(Boolean);
    const v = scene(
        g.free
            ? tr(g, 'Design a robot', 'Создай робота')
            : order.slice(0, 3).join('   ·   ') || tr(g, 'Ready to test!', 'Пора проверить!'),
        tr(
            g,
            'Select a part to attach it. Switch to − to remove parts.',
            'Выбери деталь. Нажми −, чтобы снимать детали.'
        ),
        'clinic',
        null
    );
    v.add('turntable', 0, 1);
    v.add('patient', 0, 1, { parts: g.parts, scale: 1.55, y: 0.4 });
    parts.forEach(([model], i) => {
        const label = partName(g, i) + ' ' + g.parts[i] + (g.free ? '' : '/' + g.goal[i]);
        v.add(model, i < 3 ? -6.5 : 6.5, row(i % 3, 3, 3.8), { label, action: 'part' + i, scale: 1.1 });
    });
    v.button('plus', tr(g, '+ Attach', '+ Добавить'), !g.remove);
    v.button('minus', tr(g, '− Remove', '− Убрать'), g.remove);
    v.button('test', tr(g, 'Test robot', 'Проверить'));
    v.read = g.goal
        .map((n, i) => (n ? partName(g, i) + ' ' + n : ''))
        .filter(Boolean)
        .join(', ');
    return v;
}
function hospitalAct(g, a) {
    if (a === 'minus' || a === 'plus') g.remove = a === 'minus';
    if (a.startsWith('part')) {
        const i = Number(a.slice(4));
        g.parts[i] = clamp(g.parts[i] + (g.remove ? -1 : 1), 0, 6);
        say(g, partName(g, i) + ' ' + g.parts[i]);
        effect(g, 'fit', partName(g, i) + ' ' + g.parts[i], 0.42, {
            model: parts[i][0],
            from: i < 3 ? -6.5 : 6.5,
            z: row(i % 3, 3, 3.8)
        });
    }
    if (a === 'test') {
        const [wheels, , legs, , batteries, fans] = g.parts;
        const motion = !batteries
            ? 'sleep'
            : fans
              ? 'fly'
              : wheels
                ? 'roll'
                : legs % 2
                  ? 'spin'
                  : legs > 2
                    ? 'crawl'
                    : legs
                      ? 'walk'
                      : 'hop';
        const i = g.goal.findIndex((n, i) => g.parts[i] !== n);
        const ok = i === -1 || g.free;
        effect(
            g,
            'test',
            ok ? tr(g, 'Ready to roll!', 'Поехали!') : partName(g, i) + ' ' + g.parts[i] + ' / ' + g.goal[i],
            2,
            { motion }
        );
        if (ok) win(g, g.note);
    }
}

const vehicles = ['car', 'bus', 'truck'];
const destinations = [
    ['Shop', 'Магазин'],
    ['School', 'Школа'],
    ['Farm', 'Ферма']
];
function startTraffic(g) {
    g.mode = ['count', 'count', 'blue', 'blue', 'ferry', 'ducks', 'route', 'route', 'letters', 'letters'][g.level];
    g.target = g.level === 0 ? 5 : (g.level % 3) + 2;
    g.route = 0;
    g.sent = [];
    g.crossed = false;
    g.green = false;
    const spelling = word(g, g.level === 8 ? 0 : 10);
    g.sequence = g.mode === 'letters' ? spelling : '';
    g.queue = Array.from({ length: 18 }, (_, i) => ({
        type: vehicles[(i * 5 + g.level) % 3],
        blue: i % 3 === 0,
        letter: g.sequence ? (i % 2 === 0 ? alphabet(g)[i] : spelling[Math.floor(i / 2) % spelling.length]) : ''
    }));
}
function trafficView(g) {
    const goals = {
        count: tr(g, 'Let through', 'Пропусти') + ' ' + g.target,
        blue: tr(g, 'Only blue vehicles', 'Только синие машины') + ' × ' + g.target,
        ferry: tr(g, 'Fill the ferry', 'Заполни паром') + ' × ' + g.target,
        ducks: tr(g, 'Stop after three. Let the ducks cross.', 'Останови после трёх. Пропусти уток.'),
        route: tr(
            g,
            'Cars → Shop · Buses → School · Trucks → Farm',
            'Машины → Магазин · Автобусы → Школа · Грузовики → Ферма'
        ),
        letters: g.sequence.split('').join('  ')
    };
    const v = scene(
        goals[g.mode],
        tr(
            g,
            'Green moves one vehicle. Red closes the gate and checks the count.',
            'Зелёный пропускает одну машину. Красный закрывает ворота и проверяет счёт.'
        ),
        'traffic',
        null
    );
    v.add('signal', -1, -1.7, { green: g.green, label: g.sent.map((c) => c.letter).join('') || String(g.sent.length) });
    g.queue
        .slice(0, 4)
        .forEach((car, i) =>
            v.add(car.type, -2 - i * 2.15, 1, {
                angle: Math.PI / 2,
                color: car.blue ? '#318ceb' : '#f4814e',
                label:
                    car.letter ||
                    (g.mode === 'route'
                        ? tr(g, ['Car', 'Bus', 'Truck'], ['Авто', 'Автобус', 'Грузовик'])[vehicles.indexOf(car.type)]
                        : ''),
                scale: 0.82
            })
        );
    if (g.mode === 'route')
        v.hint = tr(g, 'Pick a destination, then press green.', 'Выбери адрес и нажми зелёную кнопку.');
    if (g.ambulance || g.fx?.type === 'ambulance') {
        v.add('ambulance', 1, -4, { color: '#fff7ed', label: '✚' });
        v.hint = tr(
            g,
            'An ambulance is coming! Press red to let it through.',
            'Скорая помощь! Нажми красную кнопку, чтобы пропустить её.'
        );
    }
    if (g.mode === 'route')
        destinations.forEach((d, i) => {
            v.add('house', 7, row(i, 3, 3.8), {
                label: tr(g, ...d),
                action: 'route' + i,
                color: g.route === i ? '#fbba46' : '#849eb2'
            });
            v.button('route' + i, tr(g, ...d), g.route === i);
        });
    else {
        if (g.mode === 'ferry') v.add('boat', 5.5, 1.4, { scale: 2.6 });
        if (g.mode === 'ducks') for (let i = 0; i < 3; i++) v.add('chicken', 1.7, -2.2 - i * 0.95, { scale: 0.6 });
        g.sent.forEach((car, i) =>
            v.add(car.type, 3.5 + (i % 3) * 2, 1 + Math.floor(i / 3) * 2, {
                scale: 0.65,
                label: car.letter,
                color: car.blue ? '#318ceb' : '#f4814e',
                y: g.mode === 'ferry' ? 1.3 : 0
            })
        );
    }
    v.button('go', tr(g, '🟢 Go', '🟢 Ехать'));
    if (['blue', 'letters'].includes(g.mode)) v.button('skip', tr(g, 'Turn aside', 'В объезд'));
    v.button('stop', tr(g, '🔴 Stop', '🔴 Стоп'));
    return v;
}
function trafficAct(g, a) {
    if (g.ambulance) {
        if (a === 'stop') {
            g.green = false;
            g.ambulance = false;
            effect(g, 'ambulance', '✚', 1.45);
        } else g.note = tr(g, 'Red light for the ambulance!', 'Красный свет! Пропусти скорую!');
        return;
    }
    if (a.startsWith('route')) {
        g.route = Number(a.slice(-1));
        return;
    }
    if (a === 'stop') {
        g.green = false;
        if (g.mode === 'route') {
            g.note = tr(g, 'Select a destination, then go.', 'Укажи адрес и нажми «Ехать».');
            return;
        }
        const goal = g.sequence.length || (g.mode === 'ducks' ? 3 : g.target);
        if (g.sent.length === goal) {
            effect(g, g.mode === 'ducks' ? 'ducks' : 'depart', '✓', 1.5);
            win(g, g.sequence || String(goal));
        } else if (g.sent.length > goal) {
            g.queue.unshift(g.sent.pop());
            effect(g, 'bump', tr(g, 'One backed up. Count again.', 'Одна вернулась. Посчитай ещё раз.'));
        } else g.note = tr(g, 'A few more!', 'Ещё немного!');
        return;
    }
    const car = g.queue[0];
    if (a === 'skip') {
        g.queue.push(g.queue.shift());
        effect(g, 'turn', '', 0.48, { car });
        return;
    }
    if (a !== 'go') return;
    const wrong =
        (g.mode === 'route' && vehicles[g.route] !== car.type) ||
        (g.mode === 'blue' && !car.blue) ||
        (g.sequence && car.letter !== g.sequence[g.sent.length]);
    if (wrong || g.sent.length >= 6) {
        effect(
            g,
            'bump',
            g.mode === 'route'
                ? tr(g, 'Check the address', 'Проверь адрес')
                : g.sent.length === (g.sequence.length || g.target)
                  ? tr(g, 'Close the gate!', 'Закрой ворота!')
                  : tr(g, 'Try the side road.', 'Попробуй объезд.')
        );
        return;
    }
    g.green = true;
    g.sent.push(g.queue.shift());
    if (g.level === 7 && g.sent.length === 3) g.ambulance = true;
    effect(g, 'drive', String(g.sent.length), 0.68, { car, to: g.mode === 'route' ? row(g.route, 3, 3.8) : 1 });
    if (g.mode === 'route' && g.sent.length === 6) win(g);
}

function startMagnet(g) {
    const n = g.level;
    const chars = alphabet(g);
    const vowels = tr(g, 'AEIOU', 'АЕЁИОУЫЭЮЯ');
    const mode = [
        'match',
        'match',
        'count',
        'even',
        'odd',
        'vowels',
        'initial',
        'word',
        'count',
        'initial',
        'word',
        'vowels'
    ][n];
    const letter = chars[n];
    const target = word(g, n === 7 ? 0 : 4);
    const data =
        mode === 'initial'
            ? inventions.slice(0, 12).map((_, i) => word(g, i))
            : mode === 'word'
              ? shuffled(
                    [...target, ...[...chars].filter((c) => !target.includes(c)).slice(0, 12 - target.length)],
                    g.seed
                )
              : ['even', 'odd', 'count'].includes(mode)
                ? shuffled(
                      Array.from({ length: 12 }, (_, i) => String(i + 1)),
                      g.seed
                  )
                : mode === 'match'
                  ? shuffled([...chars.slice(3, 11), letter, letter, letter, letter], g.seed)
                  : shuffled([...chars.slice(n === 11 ? 7 : 0, n === 11 ? 19 : 12)], g.seed);
    const first = data[n === 6 ? 0 : 2][0];
    const matches = data.map(
        (c, i) =>
            ({
                match: c === letter,
                count: true,
                even: Number(c) % 2 === 0,
                odd: Number(c) % 2 === 1,
                vowels: vowels.includes(c),
                initial: c[0] === first,
                word: target.includes(c)
            })[mode]
    );
    // For spelling mode accept just the required multiplicity of each letter.
    if (mode === 'word') {
        const pool = [...target];
        data.forEach((c, i) => {
            const j = pool.indexOf(c);
            matches[i] = j !== -1;
            if (j !== -1) pool.splice(j, 1);
        });
    }
    g.rule = mode;
    g.data = data;
    g.matches = matches;
    g.count = mode === 'count' ? (n === 2 ? 3 : 7) : matches.filter(Boolean).length;
    g.wanted = {
        match: letter,
        count: String(g.count),
        even: tr(g, 'Even', 'Чётные'),
        odd: tr(g, 'Odd', 'Нечётные'),
        vowels: tr(g, 'Vowels', 'Гласные'),
        initial: first + '…',
        word: target
    }[mode];
    g.held = [];
    g.polarity = 0;
}
function magnetView(g) {
    const v = scene(
        '🧲 ' + g.wanted + '   ·   ' + g.held.length + ' / ' + g.count,
        tr(
            g,
            'Drive close and switch on the magnet. Drop your load at the bin.',
            'Подъедь поближе и включи магнит. Отвези груз в ящик.'
        ),
        'yard',
        'magnet'
    );
    g.data.forEach((c, i) => {
        if (g.held.includes(i)) return;
        const label = g.rule === 'initial' ? icon[inventions[i][0]] + ' ' + c : c;
        v.add('tile', row(i % 4, 4, 4) - 1.5, row(Math.floor(i / 4), 3, 3.6), {
            label,
            wide: g.rule === 'initial',
            action: 'pull' + i
        });
    });
    v.add('bin', 8, 0, { action: 'bin', label: '↓' });
    v.speed = 1 / (1 + g.held.length * 0.12);
    v.magnets = g.held.map((i) => g.data[i]);
    v.button('pull', tr(g, 'Magnet on', 'Притянуть'));
    v.button('polarity', g.polarity ? tr(g, 'All objects', 'Все предметы') : g.wanted, !g.polarity);
    v.button('release', tr(g, 'Release', 'Отпустить'));
    return v;
}
function magnetAct(g, a) {
    if (a === 'polarity') g.polarity = 1 - g.polarity;
    if (a.startsWith('pull')) {
        const caught = [];
        g.data.forEach((c, i) => {
            const x = row(i % 4, 4, 4) - 1.5,
                z = row(Math.floor(i / 4), 3, 3.6);
            const near = Math.hypot(g.x - x, g.z - z) < (g.rule === 'count' ? 1.8 : 4.15);
            if (near && (g.polarity || g.matches[i]) && !g.held.includes(i)) {
                caught.push({ x, z, label: c });
                g.held.push(i);
            }
        });
        effect(g, 'pull', caught.length ? '+' + caught.length : tr(g, 'Move closer', 'Подъедь ближе'), 0.5, { caught });
    }
    if (a === 'release') {
        g.held = [];
        effect(g, 'spill', '', 0.6);
    }
    if (a === 'bin') {
        if (g.held.length === g.count && g.held.every((i) => g.matches[i])) {
            effect(g, 'spill', g.wanted);
            win(g, g.wanted + ' ✓');
            g.held = [];
        } else
            g.note = tr(g, 'Check your cargo. Release to try again.', 'Проверь груз. Можно отпустить и начать заново.');
    }
}

export function raceRound(g) {
    const n = g.level;
    g.mode = [
        'letter',
        'case',
        'number',
        'count',
        'spell',
        'sound',
        'case',
        'count',
        'number',
        'spell',
        'road',
        'road',
        'spell',
        'sound'
    ][n];
    const chars = alphabet(g),
        num = g.gate + 1;
    const roads = tr(g, ['SHOP', 'FARM', 'SCHOOL'], ['МАГАЗИН', 'ФЕРМА', 'ШКОЛА']);
    const target = word(g, n === 4 ? 0 : n === 9 ? 9 : 10);
    const pool =
        g.mode === 'road'
            ? roads
            : ['count', 'number'].includes(g.mode)
              ? ['1', '2', '3', '4', '5', '6', '7', '8', '9']
              : [...chars];
    const wanted =
        g.mode === 'road'
            ? roads[(num + n) % 3]
            : g.mode === 'spell'
              ? target[g.gate]
              : g.mode === 'number'
                ? String(num)
                : g.mode === 'count'
                  ? String(num + 1)
                  : chars[(g.seed + num * 3) % chars.length];
    const seed = g.seed + num * 37;
    g.options = shuffled(
        [
            wanted,
            ...shuffled(
                pool.filter((c) => c !== wanted),
                seed
            ).slice(0, 2)
        ],
        seed + 71
    );
    g.answer = wanted;
    g.finish = g.mode === 'spell' ? target.length : 5;
    g.cue =
        g.mode === 'case'
            ? wanted.toLowerCase()
            : g.mode === 'spell'
              ? target.slice(0, g.gate) + ' [' + wanted + '] ' + target.slice(g.gate + 1)
              : g.mode === 'sound'
                ? '♫'
                : g.mode === 'count'
                  ? '● '.repeat(num + 1)
                  : g.mode === 'road'
                    ? ['🛒', '🐄', '🏫'][roads.indexOf(wanted)]
                    : wanted;
}
function raceView(g) {
    const v = scene(
        g.cue + '   ·   ' + g.gate + ' / ' + g.finish,
        tr(
            g,
            'Steer through the matching gate. Stop to think as long as you like.',
            'Езжай через нужные ворота. Можно остановиться и подумать.'
        ),
        'race',
        'car'
    );
    g.options.forEach((c, i) =>
        v.add('gate', row(i, 3, 5.25), -3, { label: c, action: 'gate' + i, color: ['#42afa6', '#f3ab43', '#8872db'][i] })
    );
    v.read = g.answer;
    return v;
}
function raceAct(g, a) {
    const ok = g.options[Number(a.slice(4))] === g.answer;
    effect(
        g,
        ok ? 'boost' : 'bump',
        ok ? '★' : tr(g, 'Boing! Try another gate.', 'Пружинка! Попробуй другие ворота.'),
        0.7
    );
    if (ok) {
        say(g, g.answer);
        g.gate++;
        if (g.gate >= g.finish) win(g, '🏁 ' + g.finish);
        else raceRound(g);
    }
    g.z = 4.7;
}

export const actors = [
    ['bot', 'ROBOT', 'РОБОТ'],
    ['dog', 'DOG', 'ПЁС'],
    ['cat', 'CAT', 'КОТ'],
    ['cake', 'CAKE', 'ТОРТ'],
    ['chicken', 'ROOSTER', 'ПЕТУХ'],
    ['tractor', 'TRACTOR', 'ТРАКТОР'],
    ['house', 'HOUSE', 'ДОМ']
];
const verbs = [
    ['eat', 'EATS', 'ЕСТ'],
    ['ride', 'RIDES', 'ОСЕДЛАЛ'],
    ['paint', 'PAINTS', 'КРАСИТ'],
    ['jump', 'JUMPS OVER', 'ПЕРЕПРЫГНУЛ']
];
const modifiers = [
    ['', '—', '—'],
    ['big', 'BIG', 'БОЛЬШОЙ'],
    ['green', 'GREEN', 'ЗЕЛЁНЫЙ'],
    ['tiny', 'TINY', 'МАЛЕНЬКИЙ']
];
const scripts = [
    [0, 0, 3, 0],
    [3, 0, 0, 0],
    [1, 1, 5, 0],
    [2, 2, 6, 0],
    [0, 1, 4, 0],
    [2, 3, 1, 0],
    [1, 2, 5, 2],
    [4, 3, 6, 1],
    [3, 1, 0, 3],
    [0, 3, 5, 2]
];
export function sentence(g, ids) {
    const [who, verb, what, adj] = ids;
    const name = ([, en, ru]) => tr(g, en, ru);
    const object = tr(g, actors[what][1], ['РОБОТА', 'ПСА', 'КОТА', 'ТОРТ', 'ПЕТУХА', 'ТРАКТОР', 'ДОМ'][what]);
    return [name(actors[who]), name(verbs[verb]), object, name(modifiers[adj])];
}
function movieView(g) {
    const ids = g.movie,
        target = sentence(g, g.goal),
        line = sentence(g, ids);
    const v = scene(
        g.free
            ? tr(g, 'Direct a funny scene', 'Сними смешной фильм')
            : [target[3], ...target.slice(0, 3)].filter((x) => x !== '—').join(' '),
        tr(g, 'Click words to change the cast. Play any scene you like.', 'Меняй слова и запускай любые сценки.'),
        'stage',
        null
    );
    v.add(actors[ids[0]][0], -4, 0.7, {
        role: 'actor',
        scale: ids[3] === 1 ? 2 : ids[3] === 3 ? 0.7 : 1.45,
        color: ids[3] === 2 ? '#68d780' : undefined
    });
    v.add(actors[ids[2]][0], 4, 0.7, { role: 'prop', scale: 1.35 });
    const pictures = ['🤖', '🐕', '🐈', '🎂', '🐓', '🚜', '🏠'];
    for (const i of [3, 0, 1, 2]) {
        const clue = g.level < 4 && (i === 0 || i === 2) ? pictures[ids[i]] + ' ' : '';
        v.button('cycle' + i, clue + line[i]);
    }
    v.button('play', tr(g, '▶ Play', '▶ Мотор'), true);
    v.read = [line[3], ...line.slice(0, 3)].filter((x) => x !== '—').join(' ');
    return v;
}
function movieAct(g, a) {
    if (a.startsWith('cycle')) {
        const i = Number(a.slice(5));
        g.movie[i] = (g.movie[i] + 1) % [actors, verbs, actors, modifiers][i].length;
        say(g, sentence(g, g.movie)[i]);
        return;
    }
    if (a === 'play') {
        const line = movieView(g).read;
        say(g, line);
        effect(g, 'film', line, 3, { verb: verbs[g.movie[1]][0] });
        if (g.free || g.goal.every((n, i) => g.movie[i] === n)) win(g, line);
    }
}
export const studio = {
    hospital: {
        start(g) {
            const [parts, goal] = repairs[g.level];
            g.parts = [...parts];
            g.goal = goal;
        },
        view: hospitalView,
        act: hospitalAct
    },
    traffic: { start: startTraffic, view: trafficView, act: trafficAct },
    magnet: { start: startMagnet, view: magnetView, act: magnetAct },
    race: {
        start(g) {
            g.gate = 0;
            raceRound(g);
        },
        view: raceView,
        act: raceAct
    },
    movie: {
        start(g) {
            g.movie = [0, 0, 0, 0];
            g.goal = scripts[g.level];
        },
        view: movieView,
        act: movieAct
    }
};
