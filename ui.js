/* ============================================================
   ui.js — shared helpers for the games collection
   Pairs with ui.css. Include once per page via <script src="ui.js">
   before the game's own inline script.
   ============================================================ */

function initGameControls() {
    const btn = document.getElementById('theme-toggle');
    if (!btn) return;

    const onHub = Boolean(document.getElementById('games-grid'));
    if (!onHub) {
        const trigger = document.createElement('button');
        trigger.type = 'button';
        trigger.className = btn.className;
        trigger.setAttribute('popovertarget', 'game-menu');
        trigger.setAttribute('aria-label', 'Game menu');
        trigger.title = 'Game menu';
        trigger.textContent = '☰';

        const menu = document.createElement('nav');
        menu.id = 'game-menu';
        menu.setAttribute('popover', 'auto');
        menu.setAttribute('aria-label', 'Game menu');
        const home = document.createElement('a');
        home.href = 'index.html';
        home.textContent = 'All games';
        home.setAttribute('autofocus', '');
        btn.before(trigger, menu);
        btn.className = '';
        menu.append(home, btn);
        // Keep keyboard shortcuts in the game from intercepting menu commands.
        menu.addEventListener('keydown', event => event.stopPropagation());
        trigger.addEventListener('keydown', event => {
            if (event.key === ' ') event.stopPropagation();
        });
    }

    function showTheme(theme) {
        document.documentElement.dataset.theme = theme;
        const label = theme === 'dark' ? 'Use light theme' : 'Use dark theme';
        btn.textContent = onHub ? (theme === 'dark' ? '☀' : '☾') : label;
        btn.title = label;
        btn.setAttribute('aria-label', label);
    }
    showTheme(localStorage.getItem('ui-theme') || 'dark');
    btn.addEventListener('click', () => {
        const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
        showTheme(theme);
        localStorage.setItem('ui-theme', theme);
    });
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
