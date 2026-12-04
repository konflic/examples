/* ============================================================
   ui.js — shared helpers for the games collection
   Pairs with ui.css. Include once per page via <script src="ui.js">
   before the game's own inline script.
   ============================================================ */

function initGameControls() {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'theme-toggle';

    const onHub = Boolean(document.getElementById('games-grid'));
    const header = document.createElement('header');
    header.className = 'collection-bar';
    const brand = document.createElement('a');
    brand.className = 'collection-brand';
    brand.href = 'index.html';
    brand.innerHTML = '<span class="collection-mark" aria-hidden="true"><i></i><i></i><i></i><i></i></span>Game Hub';
    header.append(brand);
    const crumb = document.createElement('span');
    crumb.className = 'collection-location';
    crumb.textContent = onHub ? 'Library' : document.title;
    header.append(crumb);
    document.body.prepend(header);

    const compact = matchMedia('(max-width: 900px), (max-height: 520px)');
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'collection-trigger';
    trigger.setAttribute('popovertarget', 'game-menu');
    trigger.setAttribute('aria-label', 'Game menu');
    trigger.innerHTML = '<span aria-hidden="true">☰</span>';
    const menu = document.createElement('nav');
    menu.id = 'game-menu';
    menu.setAttribute('popover', 'auto');
    menu.setAttribute('aria-label', 'Game menu');
    const home = document.createElement('a');
    home.href = 'index.html';
    home.textContent = 'All games';
    menu.append(home);
    header.append(trigger, menu);
    header.addEventListener('keydown', event => event.stopPropagation());

    function layout() {
        const small = !onHub && compact.matches;
        if (menu.matches(':popover-open')) menu.hidePopover();
        header.classList.toggle('compact', small);
        trigger.hidden = !small;
        (small ? menu : header).append(btn);
    }

    function showTheme(theme) {
        document.documentElement.dataset.theme = theme;
        const light = theme === 'light';
        const label = light ? 'Use dark theme' : 'Use light theme';
        btn.className = 'collection-theme';
        btn.innerHTML = '<span aria-hidden="true">' + (light ? '☾' : '☀') + '</span>' +
            '<span>' + (light ? 'Dark theme' : 'Light theme') + '</span>';
        btn.title = label;
        btn.setAttribute('aria-label', label);
    }
    layout();
    compact.addEventListener('change', layout);
    showTheme(localStorage.getItem('ui-theme') || 'dark');
    btn.addEventListener('click', () => {
        const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
        showTheme(theme);
        localStorage.setItem('ui-theme', theme);
    });
}

// One short, non-interactive salute per win. Existing result panels keep focus.
function celebrateWin(message = '') {
    document.querySelector('.win-salute')?.remove();
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced && !message) return;
    const layer = document.createElement('div');
    layer.className = 'win-salute';
    if (message) {
        const result = document.createElement('div');
        result.className = 'win-notice';
        result.setAttribute('role', 'status');
        layer.append(result);
        document.body.append(layer);
        result.textContent = message;
    } else {
        document.body.append(layer);
    }
    if (!reduced) {
        const colors = ['#ffc76e', '#87e6cc', '#b7a5ff'];
        [22, 76, 48].forEach((left, i) => {
            const burst = document.createElement('div');
            burst.className = 'win-burst';
            burst.setAttribute('aria-hidden', 'true');
            burst.style.left = left + '%';
            burst.style.top = [39, 32, 24][i] + '%';
            burst.style.setProperty('--delay', i * 240 + 'ms');
            burst.style.color = colors[i];
            for (let j = 0; j < 20; j++) {
                const spark = document.createElement('i');
                spark.style.setProperty('--angle', j * 18 + 'deg');
                spark.style.setProperty('--reach', (j % 2 ? 0.72 : 1) + '');
                burst.append(spark);
            }
            layer.append(burst);
        });
    }
    setTimeout(() => layer.remove(), message ? 3600 : 2100);
}

// One tab stop per board. Native buttons handle Enter and Space.
function enableGridKeys(board, selector, getColumns) {
    board.addEventListener('focusin', event => {
        if (!event.target.matches(selector)) return;
        const previous = board.querySelector(selector + '[tabindex="0"]');
        if (previous) previous.tabIndex = -1;
        event.target.tabIndex = 0;
    });
    board.addEventListener('keydown', event => {
        if (!event.target.matches(selector)) return;
        const cells = Array.from(board.querySelectorAll(selector));
        const i = cells.indexOf(event.target), cols = getColumns();
        let next = i;
        switch (event.key) {
            case 'ArrowLeft': if (i % cols > 0) next--; break;
            case 'ArrowRight': if (i % cols < cols - 1) next++; break;
            case 'ArrowUp': next -= cols; break;
            case 'ArrowDown': next += cols; break;
            default: return;
        }
        event.preventDefault();
        cells[next]?.focus();
    });
}

// uiAudio — lazy AudioContext with auto-resume; game code uses the refs below
const uiAudio = (function () {
    let ctx = null;
    function ac() {
        if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
        if (ctx.state === 'suspended') ctx.resume();
        return ctx;
    }
    function beep(freq = 700, dur = 0.1, vol = 0.25) {
        const c = ac();
        const o = c.createOscillator(), g = c.createGain();
        o.connect(g); g.connect(c.destination);
        o.type = 'sine'; o.frequency.value = freq;
        g.gain.setValueAtTime(vol, c.currentTime);
        g.gain.exponentialRampToValueAtTime(0.01, c.currentTime + dur);
        o.start(); o.stop(c.currentTime + dur);
    }
    function success() { beep(600, 0.07, 0.25); setTimeout(() => beep(900, 0.07, 0.2), 80); }
    function error()   { beep(180, 0.14, 0.18); }
    function win()     { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, 0.12, 0.25), i * 120)); }
    return { beep, success, error, win, resume: ac };
})();

// makePRNG — Mulberry32 seeded PRNG (deterministic from seed)
function makePRNG(seed) {
    let s = seed >>> 0;
    return function () {
        s += 0x6D2B79F5;
        let t = Math.imul(s ^ (s >>> 15), 1 | s);
        t = t + Math.imul(t ^ (t >>> 7), 61 | t) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// shuffle — Fisher-Yates returning a new array; rand defaults to Math.random
function shuffle(arr, rand) {
    rand = rand || Math.random;
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initGameControls);
} else {
    initGameControls();
}
