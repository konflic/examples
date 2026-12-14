import assert from 'node:assert/strict';
import { places, total, sum } from '../town/common.js';
import { town, start, perform, advance, view, finish, quest, dock } from '../town/world.js';
import { model } from '../town/models.js';
import { moveRaft } from '../town/numbers.js';
import { actors } from '../town/stage.js';
import { word, inventions } from '../town/words.js';

function render(t, g) {
    const v = view(t, g);
    for (const o of actors(g, v, 0)) {
        const parts = model(o);
        assert.ok(parts.length && Number.isFinite(o.x + o.z), o.type);
        for (const [type, color, ...coords] of parts) {
            assert.ok(type && color && coords.every(Number.isFinite), o.type + ' has invalid geometry');
        }
    }
}
function play(t, g) {
    // All choices must be available as a button or a reachable object in this scene.
    return function act(action) {
        const v = view(t, g);
        const o = v.objects.find((obj) => obj.action === action);
        assert.ok(o || v.buttons.some((b) => b.action === action), g.id + ' ' + g.level + ' missing ' + action);
        if (o) {
            const point = dock(o);
            g.x = point.x;
            g.z = point.z;
        }
        perform(g, action);
        advance(g, 0.11);
        render(t, g);
        advance(g, 10);
    };
}
function solve(t, g) {
    const act = play(t, g);
    const repeat = (n, a) => {
        for (let i = 0; i < n; i++) act(a);
    };
    switch (g.id) {
        case 'yard':
            act('take' + g.letters.indexOf(g.target[g.gap]));
            act('make');
            act('use');
            break;
        case 'train':
            for (const c of g.mode === 'repair' ? [g.target[g.missing]] : g.target) act('link' + g.letters.indexOf(c));
            if (g.level >= 8) repeat(g.target.length - 2, 'switch');
            act('tunnel');
            break;
        case 'monster':
            act('food' + [0, 1, 2, 3, 4, 5, 6, 7, 8][g.level]);
            act('feed');
            break;
        case 'delivery':
            if (g.split) {
                repeat(g.split[0], 'load0');
                repeat(g.split[1], 'load1');
            } else if (g.level < 50) repeat(sum(g.orders), 'load0');
            g.orders.forEach((n, i) => {
                if (g.level >= 50) repeat(n, 'load0');
                if (g.level >= 30 && g.level < 50) repeat(n, 'share');
                act('stop' + i);
            });
            break;
        case 'jump': {
            const n = (g.distance - g.boost) / g.mult;
            if (g.double) {
                repeat(n / 2, 'pump0');
                repeat(n / 2, 'pump1');
            } else repeat(n, 'pump0');
            act('jump');
            break;
        }
        case 'rail':
            for (let stage = 0; stage < (g.unload ? 2 : 1); stage++) {
                if (stage) while (g.train.length) act('unhook');
                const chosen = Array.from({ length: 2 ** g.available.length }, (_, mask) =>
                    g.available.map((_, i) => i).filter((i) => mask & (1 << i))
                ).find((indices) => sum(indices.map((i) => g.available[i])) + sum(g.train) === g.goal);
                for (const i of chosen) act('hook' + i);
                act('cross');
            }
            break;
        case 'pizza':
            for (let i = 0; i < 2 && !g.won; i++) {
                g.recipe.forEach((n, j) => repeat(n, 'add' + j));
                repeat(g.guests * g.each - 1, 'cut');
                act('bake');
            }
            break;
        case 'hospital':
            g.goal.forEach((n, i) => {
                act(g.parts[i] < n ? 'plus' : 'minus');
                repeat(Math.abs(n - g.parts[i]), 'part' + i);
            });
            act('test');
            break;
        case 'traffic':
            for (let i = 0; i < 35 && !g.won; i++) {
                if (g.ambulance) {
                    act('stop');
                    continue;
                }
                const car = g.queue[0];
                if (g.mode === 'route') act('route' + ['car', 'bus', 'truck'].indexOf(car.type));
                else if (g.sent.length === (g.sequence.length || (g.mode === 'ducks' ? 3 : g.target))) {
                    act('stop');
                    break;
                }
                if ((g.mode === 'blue' && !car.blue) || (g.sequence && car.letter !== g.sequence[g.sent.length]))
                    act('skip');
                else act('go');
            }
            break;
        case 'magnet':
            for (let i = 0; i < g.matches.length && g.held.length < g.count; i++)
                if (g.matches[i] && !g.held.includes(i)) act('pull' + i);
            act('bin');
            break;
        case 'race':
            for (let i = 0; i < g.finish; i++) act('gate' + g.options.indexOf(g.answer));
            break;
        case 'movie':
            g.goal.forEach((n, i) => repeat(n, 'cycle' + i));
            act('play');
            break;
    }
    assert.ok(g.won, [g.id, g.lang, g.level, g.note].join(' '));
    finish(t, g);
}

for (const lang of ['en', 'ru']) {
    const t = town(lang);
    render(t, start(t));
    for (const p of places) for (let n = 0; n < p.count; n++) solve(t, start(t, p.id, n));
    assert.equal(Object.keys(t.done).length, total);
    console.log(lang, total, 'missions solved');
    const story = town(lang);
    for (let i = 0; i < 5; i++) {
        const [id, n] = quest(story);
        solve(story, start(story, id, n));
    }
    assert.ok(story.friend && !quest(story));
    const sandbox = start(t, 'yard', 0, true);
    const act = play(t, sandbox);
    inventions.forEach((_, i) => {
        for (const c of word(sandbox, i)) {
            if (sandbox.made != null) act('extend');
            act('take' + sandbox.letters.indexOf(c));
            act('make');
        }
        assert.equal(sandbox.made, i);
        act('use');
        act('clear');
    });
    assert.ok(!sandbox.won);
}

// A mistake must leave the relevant controls usable without a restart.
{
    const t = town(),
        g = start(t, 'yard'),
        a = play(t, g);
    a('take' + g.letters.findIndex((c) => c !== 'T'));
    a('make');
    assert.equal(g.made, undefined);
    assert.equal(g.carry, null);
    solve(t, g);
}
{
    const t = town(),
        g = start(t, 'delivery'),
        a = play(t, g);
    for (let i = 0; i < 4; i++) a('load0');
    a('stop0');
    assert.ok(!g.won);
    a('minus');
    a('stop0');
    assert.ok(g.won);
}
{
    const t = town(),
        g = start(t, 'hospital', 5),
        a = play(t, g);
    a('part1');
    a('test');
    assert.ok(!g.won);
    solve(t, g);
}
{
    const t = town(),
        g = start(t, 'train', 14),
        a = play(t, g);
    const original = [...g.letters];
    a('link0');
    a('reverse');
    a('undo');
    assert.deepEqual(g.letters, original);
    solve(t, g);
}
{
    const t = town(),
        g = start(t, 'jump'),
        a = play(t, g);
    a('pump0');
    a('jump');
    assert.ok(!g.won);
    solve(t, g);
}
{
    const t = town(),
        g = start(t, 'race', 4),
        a = play(t, g);
    a('gate' + g.options.findIndex((c) => c !== g.answer));
    assert.equal(g.gate, 0);
    solve(t, g);
}
{
    const t = town(),
        g = start(t, 'monster'),
        a = play(t, g);
    a('food' + g.menu.find((i) => ![0, 5, 6, 7].includes(i)));
    a('feed');
    assert.ok(!g.won);
    a('food7');
    a('feed');
    assert.ok(g.won);
}
{
    const t = town(),
        g = start(t, 'movie', 0, true),
        a = play(t, g);
    for (let i = 0; i < 3; i++) a('cycle0');
    a('play');
    assert.ok(!g.won);
    finish(t, g);
    assert.deepEqual(t.done, {});
}
console.log('Mistakes, retries, alternate solutions and free play passed');

{
    const t = town(),
        g = start(t, 'jump', 10);
    assert.ok(moveRaft(g, 4));
    advance(g, 1);
    assert.equal(g.distance, 8);
    play(t, g)('brake');
    assert.equal(moveRaft(g, 10), false);
    solve(t, g);
}
