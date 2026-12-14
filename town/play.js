import { places, place, tr, total, clamp } from './common.js';
import { town, quest, vehicles, paint, start, view, perform, finish, move, dock, advance, key } from './world.js';
import { inventions, word, icon } from './words.js';
import { moveRaft } from './numbers.js';
import { createRenderer } from './render.js';

const $ = (id) => document.getElementById(id);
const canvas = $('world'),
    overlay = $('labels'),
    renderer = createRenderer(canvas, overlay);
const storage = 'robot-town-v1';
const sandbox = new Set(['yard', 'delivery', 'hospital', 'pizza', 'monster', 'movie']);
const directions = {
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    KeyW: [0, -1],
    KeyS: [0, 1],
    KeyA: [-1, 0],
    KeyD: [1, 0]
};
const keys = new Set();
let saved;
try {
    saved = JSON.parse(gameStorage.getItem(storage));
} catch {
    /* Start in town. */
}
const t = saved?.town?.done ? saved.town : town();
t.reduced ??= matchMedia('(prefers-reduced-motion: reduce)').matches;
let g = saved?.game || start(t);
let v,
    near,
    hover,
    route = [],
    lastTime = 0,
    frame = 0,
    dirty = true,
    noteUntil = 0;
const text = (en, ru) => tr(t, en, ru);
const townName = () => text('Robot Town', 'Город роботов');
const count = () => Object.keys(t.done).length;
const isTown = () => g.id === 'town';
const currentQuest = () => quest(t);
const direct = () => !v.vehicle;
function save() {
    if (isTown()) t.home = [g.x, g.z];
    gameStorage.setItem(storage, JSON.stringify({ town: t, game: { ...g, fx: null, photo: false, speak: '' } }));
}
function updateLibrary() {
    players.record({ cleared: count(), total, stars: count() });
    $('stars').textContent = '★ ' + count() + ' / ' + total;
}
function speak(line) {
    if (!t.voice || !line || !window.speechSynthesis) return;
    speechSynthesis.cancel();
    const speech = new SpeechSynthesisUtterance(line);
    speech.lang = t.lang === 'ru' ? 'ru-RU' : 'en-US';
    speech.rate = 0.82;
    const current = g;
    speech.onerror = (event) => {
        if (g === current && g.mode === 'sound' && !['canceled', 'interrupted'].includes(event.error)) {
            g.showCue = true;
            refresh();
        }
    };
    speechSynthesis.speak(speech);
}
function button(parent, label, fn, selected = false) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.onclick = fn;
    if (selected) b.classList.add('primary');
    parent.append(b);
    return b;
}
function focus() {
    if ($('game-menu')?.matches(':popover-open')) $('game-menu').hidePopover();
    canvas.focus({ preventScroll: true });
}
function labelUI() {
    document.documentElement.lang = t.lang;
    const labels = {
        home: ['⌂ Town', '⌂ Город'],
        restart: ['↻ Restart', '↻ Заново'],
        listen: ['♫ Listen', '♫ Слушать'],
        garage: ['Garage', 'Гараж'],
        album: ['Album', 'Альбом'],
        'travel-title': ['Travel to', 'Поехать в'],
        'lang-title': ['Language', 'Язык'],
        'voice-title': ['Sound & speech', 'Звук и речь'],
        'motion-title': ['Less motion', 'Меньше движения'],
        'rules-title': ['How to play', 'Как играть'],
        rules: [
            'Click a building or object to drive up and use it. Arrow keys or WASD drive. Space uses the nearest object. Number keys select actions below the stage. Enter continues after a win. Escape returns to town. Each new mission earns a star.',
            'Нажимай на здания и предметы, чтобы подъехать и использовать их. Стрелки или WASD — движение. Пробел — действие рядом. Цифры — кнопки под сценой. Enter — дальше. Escape — в город. За каждое новое задание даётся звезда.'
        ]
    };
    for (const [id, pair] of Object.entries(labels)) $(id).textContent = text(...pair);
    $('language').value = t.lang;
    $('voice').checked = t.voice;
    $('motion').checked = t.reduced;
    $('travel').replaceChildren(new Option(townName(), 'town'), ...places.map((p) => new Option(p[t.lang], p.id)));
    $('travel').value = g.id;
    $('home').hidden = isTown();
    $('restart').hidden = isTown();
    $('level').hidden = isTown();
    $('free').hidden = !sandbox.has(g.id);
    $('free').textContent = g.free ? text('Missions', 'Задания') : text('Free play', 'Свободная игра');
    $('free').setAttribute('aria-pressed', String(g.free));
    $('place').textContent = isTown() ? townName() : place(g.id)[t.lang];
    if (!isTown()) {
        $('level').replaceChildren(
            ...Array.from(
                { length: place(g.id).count },
                (_, i) => new Option(text('Mission ', 'Задание ') + (i + 1) + (t.done[g.id + '-' + i] ? ' ✓' : ''), i)
            )
        );
        $('level').value = g.level;
    }
    updateLibrary();
}
function nearest() {
    if (direct()) return;
    let best = 1.65,
        closest;
    for (const o of v.objects)
        if (o.action) {
            const d = dock(o),
                dist = Math.hypot(g.x - d.x, g.z - d.z);
            if (dist < best) {
                closest = o.action;
                best = dist;
            }
        }
    return closest;
}
function actions() {
    const footer = $('actions');
    footer.replaceChildren();
    const add = (...args) => button(footer, ...args);
    const small = (label) => {
        const el = document.createElement('small');
        el.textContent = label;
        footer.append(el);
    };
    if (g.won) {
        if (g.fx) {
            small(g.note);
            return;
        }
        add(text('↻ Again', '↻ Ещё раз'), () => open(g.id, g.level));
        add(text('⌂ Town', '⌂ Город'), () => open('town'));
        const q = currentQuest();
        add(g.storyStep && q ? '★ ' + place(q[0])[t.lang] + ' →' : text('Next →', 'Далее →'), next, true);
        return;
    }
    if (isTown()) {
        const q = currentQuest();
        if (q) add('★ ' + place(q[0])[t.lang], () => driveTo(q[0]), true);
        add(text('Garage', 'Гараж'), garage);
        add(text('Photo album', 'Фотоальбом'), album);
    }
    for (const b of v.buttons) add(b.label, () => act(b.action), b.active);
    if (!direct()) {
        const o = v.objects.find((item) => item.action && item.action === near);
        const label = o
            ? text('Space · ', 'Пробел · ') + (o.label || '✓')
            : text('Arrows to drive · Space to use', 'Стрелки — ехать · Пробел — действие');
        if (o) add(label, () => act(near), true);
        else if (v.buttons.length < 3) small(label);
    } else if (!v.buttons.length) small(text('Click an object', 'Нажми на предмет'));
}
function refresh() {
    v = view(t, g);
    near = nearest();
    if (g.moving && t.reduced) {
        v.buttons = v.buttons.filter((b) => b.action !== 'brake');
        v.hint = text('Use both the spring and the conveyor.', 'Используй пружину и ленту.');
    }
    if (g.mode === 'sound') {
        if (!t.voice || !window.speechSynthesis || g.showCue) v.goal = v.read;
        else v.button('reveal', text('Show letters', 'Показать буквы'));
    }
    $('goal').textContent = v.goal;
    $('instruction').textContent = v.hint;
    $('listen').hidden = !t.voice || !window.speechSynthesis;
    $('message').textContent = g.note;
    $('message').classList.toggle('success', g.won || !!g.good);
    noteUntil = performance.now() + Math.max(1750, (g.fx?.duration || 0) * 1000);
    actions();
    dirty = true;
    request();
}
function open(id, level = t.levels[id] || 0, free = false) {
    if (isTown()) t.home = [g.x, g.z];
    keys.clear();
    route = [];
    hover = null;
    window.speechSynthesis?.cancel();
    g = start(t, id, Number(level), free, free ? 1 + Math.floor(Math.random() * 1e5) : 1);
    labelUI();
    refresh();
    save();
    focus();
    if (g.mode === 'sound') speak(v.read);
}
function next() {
    const q = currentQuest();
    if (g.storyStep && q) open(q[0], q[1]);
    else open(g.id, (g.level + 1) % place(g.id).count);
}
function snapshot() {
    const thumb = document.createElement('canvas');
    thumb.width = 240;
    thumb.height = Math.round((240 * canvas.height) / canvas.width);
    const c = thumb.getContext('2d');
    c.drawImage(canvas, 0, 0, thumb.width, thumb.height);
    c.drawImage(overlay, 0, 0, thumb.width, thumb.height);
    gameStorage.setItem('town-photo-' + key(g), thumb.toDataURL('image/webp', 0.68));
}
// Short feedback may be interrupted so quick key presses still count.
function busy() {
    return g.fx && !['load', 'coil', 'drop', 'fit'].includes(g.fx.type);
}
function act(action) {
    if (!action || g.won) return;
    if (busy()) return;
    g.fx = null;
    if (action === 'reveal') {
        g.showCue = true;
        refresh();
        focus();
        return;
    }
    if (action === 'book') {
        book();
        return;
    }
    if (isTown()) {
        const q = currentQuest();
        open(action, action === q?.[0] ? q[1] : t.levels[action] || 0);
        return;
    }
    route = [];
    focus();
    perform(g, action);
    if (g.won) {
        const step = t.story;
        const first = finish(t, g);
        g.storyStep = step !== t.story;
        g.photo = first;
        if (first) g.note = '★ ' + g.note;
        if (t.voice) uiAudio.win();
        if (!t.reduced) celebrateAnswer();
        labelUI();
    } else if (t.voice) {
        if (g.fx?.type === 'bump' || g.fx?.type === 'sneeze') uiAudio.error();
        else if (g.good) uiAudio.success();
        else uiAudio.beep(550, 0.065, 0.09);
    }
    if (g.mode === 'sound' && !g.won) speak(g.answer || g.target);
    else if (g.speak) speak(g.speak);
    save();
    refresh();
}
function driveTo(action) {
    const o = v.objects.find((o) => o.action === action);
    if (!o || g.fx || g.won) return;
    if (direct()) {
        act(action);
        return;
    }
    focus();
    route = [];
    const d = dock(o);
    if (isTown()) {
        // Follow the avenues between rows of buildings.
        const lane = clamp(Math.round(g.x / 4.9) * 4.9, -9.4, 9.4);
        const street = clamp(Math.round((g.z - 1.54) / 4) * 4 + 1.54, -2.46, 5.54);
        route.push({ x: g.x, z: street }, { x: lane, z: street }, { x: lane, z: d.z });
    }
    route.push(d);
    request();
}
function tick(now) {
    frame = 0;
    const dt = Math.min(0.06, (now - lastTime) / 1000);
    lastTime = now;
    if ($('collection').open) return;
    if (!t.reduced && moveRaft(g, dt)) refresh();
    if (g.fx) {
        advance(g, t.reduced ? g.fx.duration : dt);
        if (!g.fx) {
            actions();
        }
        dirty = true;
    } else if (!g.won && !direct() && (keys.size || route.length)) {
        const x = g.x,
            z = g.z;
        if (keys.size) {
            let dx = 0,
                dz = 0;
            for (const code of keys) {
                dx += directions[code][0];
                dz += directions[code][1];
            }
            move(g, dx * 5, dz * 5, dt, v.speed);
            if (isTown())
                for (const p of places) {
                    if (Math.abs(p.x - g.x) < 1.76 && Math.abs(p.z - 0.36 - g.z) < 1.09) {
                        if (Math.abs(p.x - x) >= 1.76) g.x = x;
                        else g.z = z;
                    }
                }
        } else {
            const target = route[0];
            move(g, target.x - g.x, target.z - g.z, dt, v.speed);
            if (Math.hypot(g.x - target.x, g.z - target.z) < 0.06) {
                route.shift();
                if (target.action) act(target.action);
            }
        }
        if (g.id === 'race' && keys.size && g.z <= -2.2) {
            const gate = v.objects.find((o) => Math.abs(g.x - o.x) < 2.05);
            if (gate) {
                keys.clear();
                act(gate.action);
            } else g.z = -2.18;
        }
        const current = nearest();
        if (current !== near) {
            near = current;
            actions();
        }
        dirty = true;
    }
    if (!g.won && now >= noteUntil) $('message').textContent = '';
    if (dirty) {
        renderer.draw(g, v, near, hover, t.reduced ? 0 : now / 1000);
        dirty = false;
        if (g.photo && (!g.fx || g.fx.left <= g.fx.duration * 0.45)) {
            snapshot();
            g.photo = false;
        }
    }
    if (
        (g.moving && !g.braked && !g.won && !t.reduced) ||
        g.fx ||
        route.length ||
        keys.size ||
        (!g.won && $('message').textContent)
    )
        request();
}
function request() {
    if (!frame) frame = requestAnimationFrame(tick);
}
function redraw() {
    dirty = true;
    request();
}
function point(event) {
    const rect = canvas.getBoundingClientRect();
    return [event.clientX - rect.left, event.clientY - rect.top];
}
canvas.onpointermove = (event) => {
    const action = renderer.hit(...point(event));
    if (action !== hover) {
        hover = action;
        canvas.style.cursor = action ? 'pointer' : 'default';
        redraw();
    }
};
canvas.onpointerleave = () => {
    hover = null;
    redraw();
};
canvas.onpointerdown = (event) => {
    if (event.button !== 0 || g.won) return;
    if (busy()) return;
    g.fx = null;
    focus();
    const xy = point(event),
        action = renderer.hit(...xy);
    if (action) driveTo(action);
    else if (!direct()) {
        const d = renderer.ground(...xy);
        if (isTown()) {
            // Snap off-road clicks to the nearest street, keeping the buggy out of shops.
            const lane = clamp(Math.round(d.x / 4.9) * 4.9, -9.4, 9.4);
            const street = clamp(Math.round((d.z - 1.54) / 4) * 4 + 1.54, -2.46, 5.54);
            if (Math.abs(lane - d.x) < Math.abs(street - d.z)) d.x = lane;
            else d.z = street;
            const via = clamp(Math.round((g.z - 1.54) / 4) * 4 + 1.54, -2.46, 5.54);
            route = [{ x: g.x, z: via }, { x: lane, z: via }, { x: lane, z: d.z }, d];
        } else route = [d];
        request();
    }
};
window.addEventListener('keydown', (e) => {
    if (
        $('collection').open ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.target.closest('input,select,.collection-bar,button')
    )
        return;
    if (e.code in directions && !direct() && !g.won) {
        e.preventDefault();
        route = [];
        keys.add(e.code);
        request();
        return;
    }
    if (e.repeat) return;
    if (e.code === 'Escape' && !isTown()) open('town');
    if (e.code === 'KeyR' && !isTown()) open(g.id, g.level, g.free);
    if (g.won) {
        if (e.code === 'Enter' && !g.fx) next();
        return;
    }
    if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        if (g.id === 'jump') act(e.code === 'Enter' ? 'jump' : 'pump0');
        else if (direct()) act({ movie: 'play', pizza: 'bake', hospital: 'test', traffic: 'go' }[g.id]);
        else if (near) act(near);
        else if (g.id === 'magnet') act('pull');
    }
    if (/^Digit[1-9]$/.test(e.code)) $('actions').querySelectorAll('button')[Number(e.code[5]) - 1]?.click();
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
function stop() {
    keys.clear();
    route = [];
    save();
}
window.addEventListener('blur', stop);
window.addEventListener('pagehide', stop);
window.addEventListener('pageshow', redraw);
new ResizeObserver(redraw).observe(canvas);
$('home').onclick = () => open('town');
$('travel').onchange = (e) => open(e.target.value);
$('level').onchange = (e) => open(g.id, e.target.value, g.free);
$('restart').onclick = () => open(g.id, g.level, g.free);
$('free').onclick = () => open(g.id, g.level, !g.free);
$('listen').onclick = () => {
    speak(v.read || g.target || v.goal);
    focus();
};
$('language').onchange = (e) => {
    t.lang = e.target.value;
    open(g.id, g.level, g.free);
};
$('voice').onchange = (e) => {
    t.voice = e.target.checked;
    if (!t.voice) window.speechSynthesis?.cancel();
    save();
    refresh();
    focus();
};
$('motion').onchange = (e) => {
    t.reduced = e.target.checked;
    save();
    redraw();
    focus();
};

const dialog = $('collection'),
    contents = $('contents');
function collection(title) {
    stop();
    $('dialog-title').textContent = title;
    contents.replaceChildren();
    if (!dialog.open) dialog.showModal();
}
function heading(title) {
    const el = document.createElement('h3');
    el.textContent = title;
    contents.append(el);
}
function option(label, selected, fn, disabled = false) {
    const b = button(contents, label, () => {
        fn();
        save();
        refresh();
        garage();
    });
    b.setAttribute('aria-pressed', String(selected));
    b.disabled = disabled;
    return b;
}
function garage() {
    collection(text('My garage', 'Мой гараж'));
    heading(text('Paint', 'Краска'));
    paint.forEach((c, i) => {
        const swatch = option(i === t.paint ? '✓' : '', t.paint === i, () => (t.paint = i));
        swatch.className = 'swatch';
        swatch.style.background = c;
        swatch.style.color = '#14253d';
        swatch.setAttribute('aria-label', text('Color ', 'Цвет ') + (i + 1));
    });
    heading(text('Town vehicle', 'Транспорт в городе'));
    const names = text(
        ['Buggy', 'Truck', 'Car', 'Tractor', 'Bus', 'Train', 'Boat'],
        ['Багги', 'Грузовик', 'Авто', 'Трактор', 'Автобус', 'Поезд', 'Лодка']
    );
    vehicles.forEach((car, i) => {
        const needed = [0, 1, 3, 6, 9, 12, 16][i];
        option(names[i] + (needed > count() ? ' · ★ ' + needed : ''), t.car === i, () => (t.car = i), needed > count());
    });
    heading(text('Wheels', 'Колёса'));
    const wheelNames = text(['Classic', 'Rally', 'Monster'], ['Обычные', 'Ралли', 'Вездеход']);
    wheelNames.forEach((name, i) =>
        option(
            name + (i * 3 > count() ? ' · ★ ' + i * 3 : ''),
            (t.wheels || 0) === i,
            () => (t.wheels = i),
            i * 3 > count()
        )
    );
    heading(text('Hats', 'Шляпы'));
    ['—', '🎩', '👑', '🎉'].forEach((hat, i) =>
        option(hat + (i * 2 > count() ? ' · ★ ' + i * 2 : ''), t.hat === i, () => (t.hat = i), i * 2 > count())
    );
    heading(text('Animal friends from the Junkyard', 'Друзья со свалки'));
    option('—', !t.pet, () => (t.pet = null));
    for (const model of t.pets) option(icon[model], t.pet === model, () => (t.pet = model));
}
function album() {
    collection(text('My adventures', 'Мои приключения'));
    heading('★ ' + count() + ' / ' + total);
    for (const p of places) {
        const score = Object.keys(t.done).filter((k) => k.startsWith(p.id + '-')).length;
        button(contents, p[t.lang] + ' ' + score + '/' + p.count, () => {
            dialog.close();
            open(p.id);
        });
    }
    heading(text('First wins', 'Первые победы'));
    for (const entry of t.album) {
        const figure = document.createElement('figure'),
            caption = document.createElement('figcaption');
        const src = gameStorage.getItem('town-photo-' + key(entry));
        if (src?.startsWith('data:image/')) {
            const img = new Image();
            img.src = src;
            img.alt = '';
            figure.append(img);
        }
        caption.textContent = place(entry.id)[t.lang] + ' ' + (entry.level + 1) + ' · ' + entry.caption;
        figure.append(caption);
        contents.append(figure);
    }
}
function book() {
    collection(text('Word book', 'Словарь'));
    inventions.forEach(([model], i) => button(contents, icon[model] + ' ' + word(g, i), () => speak(word(g, i))));
}
$('close').onclick = () => dialog.close();
dialog.onclose = () => {
    focus();
    redraw();
};
$('garage').onclick = garage;
$('album').onclick = $('stars').onclick = album;
labelUI();
refresh();
save();
