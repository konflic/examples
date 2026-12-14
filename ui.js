/* ============================================================
   ui.js — shared helpers for the games collection
   Pairs with ui.css. Include once per page via <script src="ui.js">
   before the game's own inline script.
   ============================================================ */

// Player zero keeps the original unprefixed saves. Bind each open game to
// its starting player so a late save in another tab cannot cross profiles.
const players = (() => {
    function read(key) {
        try { return localStorage.getItem(key); } catch { return null; }
    }
    function write(key, value) {
        try { localStorage.setItem(key, value); return true; } catch { return false; }
    }
    function profiles() {
        try {
            const names = JSON.parse(read('game-players'));
            if (Array.isArray(names) && names.length && names.every(n => typeof n === 'string')) return names;
        } catch { /* Start with the existing saves. */ }
        return ['Player 1'];
    }
    function current() {
        const id = Number(read('game-player'));
        return Number.isInteger(id) && profiles()[id] ? id : 0;
    }
    const id = current();
    const prefix = id ? 'player-' + id + ':' : '';
    const game = new URLSearchParams(location.search).get('game');
    const page = location.pathname.split('/').pop() + (game ? '?game=' + encodeURIComponent(game) : '');
    function load(key, fallback) {
        try { return JSON.parse(read(prefix + key)) ?? fallback; } catch { return fallback; }
    }
    function recent() {
        const list = load('recent-games', []);
        return Array.isArray(list) ? list : [];
    }
    function result(url = page) {
        return load('result-' + url, {});
    }
    function record(values) {
        const next = {...result()};
        for (const [key, value] of Object.entries(values)) {
            if (Number.isFinite(value)) next[key] = Math.max(next[key] || 0, value);
        }
        write(prefix + 'result-' + page, JSON.stringify(next));
    }
    return {
        id, current, profiles, recent, result, record, read, write,
        storage: {
            getItem: key => read(prefix + key),
            setItem: (key, value) => write(prefix + key, value),
            removeItem(key) {
                try { localStorage.removeItem(prefix + key); } catch { /* Optional storage. */ }
            }
        },
        visit() {
            const list = [page, ...recent().filter(url => url !== page)].slice(0, 4);
            write(prefix + 'recent-games', JSON.stringify(list));
        },
        select(index) {
            if (profiles()[index] && write('game-player', index)) location.reload();
        },
        add(name) {
            const names = profiles();
            if (!name || names.some(n => n.toLowerCase() === name.toLowerCase())) return 'Choose a different name.';
            if (!write('game-players', JSON.stringify([...names, name]))) return 'Enable browser storage to add players.';
            this.select(names.length);
        }
    };
})();
const gameStorage = players.storage;
window.addEventListener('pageshow', event => {
    if (event.persisted && players.current() !== players.id) location.reload();
});

const desktopGameLayout = matchMedia('(min-width: 901px) and (min-height: 521px) and (pointer: fine)');

// Canvas and grid games use this when measuring the space available for play.
function onGameFieldResize(callback) {
    window.addEventListener('resize', callback);
    window.addEventListener('gamesidebarchange', callback);
}

function addFullscreenToggle(menu) {
    const button = document.createElement('button');
    button.type = 'button';
    button.id = 'fullscreen-toggle';
    button.innerHTML = '<span aria-hidden="true">⛶</span><span class="fullscreen-label"></span>';
    const root = document.documentElement;
    const enter = root.requestFullscreen || root.webkitRequestFullscreen;
    const leave = document.exitFullscreen || document.webkitExitFullscreen;
    const available = enter && leave && (document.fullscreenEnabled ?? document.webkitFullscreenEnabled ?? true);
    const active = () => Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    const status = document.createElement('small');
    status.setAttribute('role', 'status');
    function update() {
        const label = available ? (active() ? 'Exit fullscreen' : 'Enter fullscreen') : 'Fullscreen unavailable';
        button.lastElementChild.textContent = label;
        button.title = label;
        button.setAttribute('aria-label', label);
        button.disabled = !available;
        button.setAttribute('aria-pressed', String(active()));
    }
    button.addEventListener('click', async event => {
        status.textContent = '';
        try {
            if (active()) await leave.call(document);
            else await enter.call(root);
            if (menu.matches(':popover-open')) menu.hidePopover();
            if (desktopGameLayout.matches && event.detail) button.blur();
        } catch {
            status.textContent = 'The browser could not switch fullscreen.';
            if (menu.hasAttribute('popover') && !menu.matches(':popover-open')) menu.showPopover();
        }
        update();
    });
    document.addEventListener('fullscreenchange', update);
    document.addEventListener('webkitfullscreenchange', update);
    menu.append(button, status);
    update();
    return button;
}

// Move the original controls so their values and game listeners survive layout changes.
function mountGameSidebar(header, menu, trigger, fullscreen, theme, home) {
    const root = document.documentElement;
    const settings = document.createElement('div');
    settings.className = 'game-menu-settings';
    menu.prepend(settings);
    const items = Array.from(document.querySelectorAll('[data-game-menu]'), node => {
        const marker = document.createComment('game menu');
        node.before(marker);
        const wrapper = document.createElement(node.dataset.menuSummary ? 'details' : 'div');
        if (node.dataset.menuSummary) {
            const summary = document.createElement('summary');
            summary.textContent = node.dataset.menuSummary;
            wrapper.append(summary);
        }
        const owner = node.dataset.menuOwner && document.querySelector(node.dataset.menuOwner);
        if (owner) {
            const sync = () => { wrapper.hidden = !owner.getClientRects().length; };
            new MutationObserver(sync).observe(owner, {attributes:true, attributeFilter:['class','style','hidden']});
            sync();
        }
        return {node, marker, wrapper, originalLabel:node.dataset.menuLabel ? node.textContent : null};
    });
    let expanded = true;
    try { expanded = localStorage.getItem('game-sidebar') !== 'closed'; } catch { /* Optional preference. */ }
    function showDock() {
        root.dataset.gameSidebar = expanded ? 'open' : 'closed';
        menu.hidden = !expanded;
        trigger.setAttribute('aria-expanded', String(expanded));
        trigger.title = expanded ? 'Collapse game menu' : 'Expand game menu';
        trigger.setAttribute('aria-label', trigger.title);
    }
    const wideScreen = matchMedia('(min-width: 901px) and (min-height: 521px)');
    let layout;
    function arrange() {
        const nextLayout = desktopGameLayout.matches ? 'sidebar' : wideScreen.matches ? 'topbar' : 'popover';
        if (layout === nextLayout) return;
        layout = nextLayout;
        header.classList.toggle('compact', layout !== 'topbar');
        trigger.hidden = layout === 'topbar' && !items.some(({node}) => node.dataset.gameMenu === 'all');
        menu.append(theme, home);
        if (menu.matches(':popover-open')) menu.hidePopover();
        if (desktopGameLayout.matches) {
            menu.removeAttribute('popover');
            trigger.removeAttribute('popovertarget');
            trigger.setAttribute('aria-controls', menu.id);
            header.insertBefore(fullscreen, menu);
            showDock();
        } else {
            delete root.dataset.gameSidebar;
            menu.hidden = false;
            menu.setAttribute('popover', 'auto');
            trigger.setAttribute('popovertarget', menu.id);
            trigger.removeAttribute('aria-expanded');
            trigger.title = 'Game menu';
            trigger.setAttribute('aria-label', 'Game menu');
            if (layout === 'topbar') header.append(theme, fullscreen);
            else menu.insertBefore(fullscreen, settings.nextSibling);
        }
        for (const {node, marker, wrapper, originalLabel} of items) {
            if (layout === 'sidebar' || node.dataset.gameMenu === 'all') {
                settings.append(wrapper);
                wrapper.append(node);
                if (originalLabel !== null) node.textContent = node.dataset.menuLabel;
            } else if (node.parentNode === wrapper) {
                marker.after(node);
                wrapper.remove();
                if (originalLabel !== null) node.textContent = originalLabel;
            }
        }
        if (desktopGameLayout.matches) requestAnimationFrame(() => window.dispatchEvent(new Event('gamesidebarchange')));
    }
    function toggleDock() {
        expanded = !expanded;
        showDock();
        window.dispatchEvent(new Event('gamesidebarchange'));
        try { localStorage.setItem('game-sidebar', expanded ? 'open' : 'closed'); } catch { /* Optional preference. */ }
    }
    trigger.addEventListener('click', event => {
        if (!desktopGameLayout.matches) return;
        toggleDock();
        if (!expanded && event.detail) trigger.blur();
    });
    header.addEventListener('keydown', event => {
        if (event.key === 'Escape' && desktopGameLayout.matches && expanded && !document.fullscreenElement) {
            toggleDock(); trigger.focus();
        }
    });
    arrange();
    desktopGameLayout.addEventListener('change', arrange);
    wideScreen.addEventListener('change', arrange);
}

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

    trigger.hidden = onHub;
    if (onHub) {
        header.append(btn);
    } else {
        players.visit();
        const fullscreen = addFullscreenToggle(menu);
        mountGameSidebar(header, menu, trigger, fullscreen, btn, home);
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
    showTheme(players.read('ui-theme') || 'dark');
    btn.addEventListener('click', () => {
        const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
        showTheme(theme);
        players.write('ui-theme', theme);
    });
}

// Coordinates are fractions of the viewport, with burst velocities measured in radii per second.
function drawWinFireworks(canvas, motionPreference) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const palettes = [
        ['#ffb13e', '#ffe08a', '#fff4cc'], ['#ff568b', '#ff966e', '#ffdbaf'],
        ['#36e8cd', '#83eeff', '#ddfff5'], ['#a576ff', '#ff97dd', '#f7d8ff'],
        ['#479bff', '#8cc8ff', '#d2f3ff']
    ];
    // Each cue gives the time and position of the explosion, then its shape, palette and size.
    const cues = [
        [.58, .24, .33, 'peony', 1, .95], [.87, .75, .28, 'ring', 2, 1],
        [1.32, .49, .24, 'willow', 0, 1.16], [1.68, .16, .48, 'ring', 3, .72],
        [1.95, .82, .44, 'peony', 4, .94], [2.28, .34, .29, 'peony', 3, .92],
        [2.53, .68, .25, 'willow', 2, .99], [2.94, .19, .40, 'peony', 1, .87],
        [3.04, .81, .39, 'ring', 3, .9], [3.18, .50, .29, 'willow', 0, 1.32]
    ];
    const compact = Math.min(innerWidth, innerHeight) < 540;
    const circle = Math.PI * 2;
    const shells = cues.map(([time, x, y, shape, palette, size]) => {
        const sparks = [];
        const count = compact ? 65 : 92;
        const rotation = Math.random() * circle;
        for (let i = 0; i < count; i++) {
            const inner = i >= count * .72;
            const angle = rotation + i * 2.39996; // Golden angle distributes points around both layers.
            const spread = shape === 'ring' && !inner ? 1 : .22 + .88*Math.sqrt(Math.random());
            const speed = (inner ? .52 : 1) * spread * (shape === 'willow' ? 1.65 : 1.95);
            sparks.push({
                dx: Math.cos(angle) * speed,
                dy: Math.sin(angle) * speed * (shape === 'ring' ? .77 : .93),
                color: palettes[palette][inner ? i%3 : i%2],
                life: (shape === 'willow' ? 1.35 : .88) + Math.random() * .44,
                glitter: Math.random() * circle
            });
        }
        // A few stars split again at the outside of the bloom.
        const clusters = [];
        const clusterCount = shape === 'willow' ? 7 : 4;
        for (let i=0; i<clusterCount; i++) {
            const angle = rotation + circle*i/clusterCount;
            clusters.push({
                dx: Math.cos(angle)*(.55+.25*Math.random()), dy: Math.sin(angle)*.65,
                delay: .36+Math.random()*.32, phase: Math.random()*circle
            });
        }
        return {time, x, y, shape, size, sparks, clusters, color: palettes[palette][0]};
    });
    // Pre-render the soft glow once per color. The bright heads and thin tails stay sharp.
    const glows = new Map();
    function glow(x, y, radius, color) {
        if (!glows.has(color)) {
            const stamp = document.createElement('canvas');
            stamp.width = stamp.height = 64;
            const brush = stamp.getContext('2d');
            const light = brush.createRadialGradient(32, 32, 0, 32, 32, 32);
            light.addColorStop(0, '#fffbea');
            light.addColorStop(.14, color + 'e0');
            light.addColorStop(.40, color + '65');
            light.addColorStop(1, color + '00');
            brush.fillStyle = light;
            brush.fillRect(0, 0, 64, 64);
            glows.set(color, stamp);
        }
        ctx.drawImage(glows.get(color), x-radius, y-radius, radius*2, radius*2);
    }

    const start = performance.now();
    function frame(now) {
        if (!canvas.isConnected || motionPreference.matches) return;
        const width = canvas.clientWidth, height = canvas.clientHeight;
        if (!width || !height) return;
        const dpr = Math.min(devicePixelRatio || 1, 1.5);
        if (canvas.width !== Math.round(width*dpr) || canvas.height !== Math.round(height*dpr)) {
            canvas.width = Math.round(width*dpr);
            canvas.height = Math.round(height*dpr);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, width, height);
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        const time = (now-start)/1000;
        const scale = Math.min(width*.26, height*.27, 212);
        const stroke = compact ? 1.55 : 2;
        for (const shell of shells) {
            const t = time-shell.time;
            if (t < -.58 || t > 1.8) continue;
            const x = width*shell.x, y = height*shell.y, radius = scale*shell.size;
            if (t < 0) {
                // A curved comet climbs fast, shedding a gold dotted tail as it slows.
                for (let i = 8; i >= 0; i--) {
                    const ascent = 1 - (t+.58-i*.014)/.58;
                    if (ascent > 1) continue;
                    const u = x + (shell.x < .5 ? 1 : -1)*width*.115*ascent;
                    const v = y + (height*.94-y)*ascent*(.28+.72*ascent);
                    ctx.globalAlpha = 1-i/9;
                    glow(u, v, i ? stroke*2.7 : stroke*5.5, '#ffc35d');
                }
                continue;
            }
            const willow = shell.shape === 'willow';
            const gravity = willow ? .40 : .21;
            const travel = 1-Math.exp(-1.75*t);
            // A broad golden trail arcs down on willows. Rings leave short, clean strokes.
            const back = Math.max(0, t-(willow ? .47 : .18));
            const rearTravel = 1-Math.exp(-1.75*back);
            const mid = (back+t)/2;
            const midTravel = 1-Math.exp(-1.75*mid);
            const reach = radius/1.65;
            const centerY = y + radius*gravity*t*t;
            const rearY = y + radius*gravity*back*back;
            // Colored haze makes the overlapping layers read as one luminous bloom.
            ctx.globalAlpha = .26*Math.max(0, 1-t/1.35);
            glow(x, y, radius*(.48+travel*.65), shell.color);
            if (t < .55) {
                ctx.globalAlpha = 1-t/.55;
                glow(x, y, radius*(.28-.16*t), shell.color);
            }
            for (const spark of shell.sparks) {
                if (t >= spark.life) continue;
                const fade = Math.min(1, (spark.life-t)*2.8);
                const headX = x + reach*spark.dx*travel, headY = centerY + reach*spark.dy*travel;
                const tailX = x + reach*spark.dx*rearTravel, tailY = rearY + reach*spark.dy*rearTravel;
                const midX = x + reach*spark.dx*midTravel;
                const midY = y + radius*gravity*mid*mid + reach*spark.dy*midTravel;
                ctx.strokeStyle = spark.color;
                ctx.globalAlpha = fade*.21;
                ctx.lineWidth = stroke*2.7;
                ctx.beginPath();
                ctx.moveTo(tailX, tailY);
                ctx.quadraticCurveTo(2*midX-(tailX+headX)/2, 2*midY-(tailY+headY)/2, headX, headY);
                ctx.stroke();
                ctx.globalAlpha = fade*.92;
                ctx.lineWidth = stroke*.77;
                ctx.stroke();
                if (willow) {
                    ctx.globalAlpha = fade*.62;
                    glow(midX, midY, stroke*2, spark.color);
                    glow(tailX, tailY, stroke*1.35, '#ffd077');
                }

                const twinkle = .5+.5*Math.cos(t*10+spark.glitter);
                ctx.globalAlpha = fade*(.58+.42*twinkle);
                glow(headX, headY, stroke*(1.9+twinkle), spark.color);
                if (twinkle > .95 && t > .28) {
                    const ray = stroke*(1.6+fade);
                    ctx.fillStyle = '#fff6db';
                    ctx.fillRect(headX-.5, headY-ray, 1, 2*ray);
                    ctx.fillRect(headX-ray, headY-.5, 2*ray, 1);
                }
            }
            for (const cluster of shell.clusters) {
                const age = t-cluster.delay;
                if (age < 0 || age > .65) continue;
                const cx = x + radius*cluster.dx, cy = y + radius*(cluster.dy+.14*age);
                const scatter = radius*.17*(1-Math.exp(-4.4*age));
                ctx.globalAlpha = (1-age/.65)*.9;
                glow(cx, cy, stroke*(5-4*age), '#ffd486');
                for (let i=0; i<9; i++) {
                    const angle = cluster.phase + i*2.39996;
                    const distance = scatter*(i%3 === 0 ? .56 : 1);
                    const sx = cx+Math.cos(angle)*distance, sy = cy+Math.sin(angle)*distance+radius*.12*age*age;
                    glow(sx, sy, stroke*(1.9-age), i%2 ? '#ffe4a0' : shell.color);
                }
            }
        }
        if (time < 5) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
}

// A short reward for rounds that advance automatically.
function celebrateAnswer() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const sparks = document.createElement('div');
    sparks.className = 'answer-sparks';
    sparks.setAttribute('aria-hidden', 'true');
    sparks.textContent = '✦  ✧  ★  ✧  ✦';
    document.body.append(sparks);
    setTimeout(() => sparks.remove(), 950);
}

// The overlay lets pointer and keyboard input pass straight through to the game.
function celebrateWin(message = '') {
    document.querySelector('.win-salute')?.remove();
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    if (motion.matches && !message) return;
    const layer = document.createElement('div');
    layer.className = 'win-salute';
    document.body.append(layer);
    if (!motion.matches) {
        const canvas = document.createElement('canvas');
        canvas.className = 'win-fireworks';
        canvas.setAttribute('aria-hidden', 'true');
        layer.append(canvas);
        drawWinFireworks(canvas, motion);
    }
    if (message) {
        const result = document.createElement('div');
        result.className = 'win-notice';
        result.setAttribute('role', 'status');
        layer.append(result);
        result.textContent = message;
    }
    setTimeout(() => layer.remove(), motion.matches ? 3600 : 5100);
}

function showReplayDialog(title, detail, onReplay, replayLabel = 'Play again', closeLabel = 'Back to board') {
    const dialog = document.createElement('dialog');
    dialog.className = 'modal-content replay-dialog';
    dialog.setAttribute('aria-labelledby', 'replay-title');
    dialog.setAttribute('aria-describedby', 'replay-detail');
    dialog.innerHTML = '<h2 id="replay-title"></h2><p id="replay-detail"></p>' +
        '<form method="dialog" class="controls"><button value="replay" class="ui-primary" autofocus></button>' +
        '<button value="close"></button></form>';
    dialog.querySelector('h2').textContent = title;
    dialog.querySelector('p').textContent = detail;
    dialog.querySelector('[value="replay"]').textContent = replayLabel;
    dialog.querySelector('[value="close"]').textContent = closeLabel;
    dialog.addEventListener('keydown', event => event.stopPropagation());
    dialog.addEventListener('close', () => {
        dialog.remove();
        if (dialog.returnValue === 'replay') onReplay();
    }, {once: true});
    document.body.append(dialog);
    dialog.showModal();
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
        if (!ctx) {
            const Audio = window.AudioContext || window.webkitAudioContext;
            if (!Audio) return null;
            try { ctx = new Audio(); } catch { return null; }
        }
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        return ctx;
    }
    function beep(freq = 700, dur = 0.1, vol = 0.25) {
        const c = ac();
        if (!c) return;
        const o = c.createOscillator(), g = c.createGain();
        o.connect(g); g.connect(c.destination);
        o.type = 'sine'; o.frequency.value = freq;
        g.gain.setValueAtTime(vol, c.currentTime);
        g.gain.exponentialRampToValueAtTime(0.01, c.currentTime + dur);
        o.start(); o.stop(c.currentTime + dur);
    }
    // A quick “bip” and a sliding reply give each footstep two syllables.
    const chirps = [[640, 810, 1050], [760, 580, 420], [535, 675, 880], [880, 710, 560]];
    let step = 0, nextChirp = 0;
    function robotStep(loaded = false) {
        if (document.hidden) return;
        const c = ac();
        if (!c || c.currentTime < nextChirp) return;
        const now = c.currentTime, reply = now + .046, end = reply + .043;
        nextChirp = end; // Instant paths and fast key repeats share a single chirp.
        const [bip, bwoop, finish] = chirps[step];
        step = (step + 1) % chirps.length;
        const pitch = loaded ? .68 : 1;
        const voice = c.createOscillator(), envelope = c.createGain();
        voice.type = 'triangle';
        voice.frequency.setValueAtTime(bip * pitch, now);
        voice.frequency.setValueAtTime(bwoop * pitch, reply);
        voice.frequency.exponentialRampToValueAtTime(finish * pitch, end);
        envelope.gain.setValueAtTime(0, now);
        envelope.gain.linearRampToValueAtTime(.16, now + .005);
        envelope.gain.exponentialRampToValueAtTime(.001, now + .035);
        envelope.gain.setValueAtTime(.001, reply);
        envelope.gain.linearRampToValueAtTime(.13, reply + .005);
        envelope.gain.exponentialRampToValueAtTime(.001, end);
        voice.connect(envelope); envelope.connect(c.destination);
        voice.start(now); voice.stop(end);
    }
    function success() { beep(600, 0.07, 0.25); setTimeout(() => beep(900, 0.07, 0.2), 80); }
    function error()   { beep(180, 0.14, 0.18); }
    function lose() {
        const c = ac();
        if (!c) return;
        const now = c.currentTime;
        // Two short scoops, then a rubbery low note that curls back up.
        for (const [delay, duration, high, low, end] of [
            [0, .11, 560, 380, 420], [.13, .12, 405, 250, 285], [.28, .27, 265, 105, 165]
        ]) {
            const start = now + delay, stop = start + duration;
            const voice = c.createOscillator(), envelope = c.createGain();
            voice.type = 'triangle';
            voice.frequency.setValueAtTime(high, start);
            voice.frequency.exponentialRampToValueAtTime(low, start + duration * .7);
            voice.frequency.exponentialRampToValueAtTime(end, stop);
            envelope.gain.setValueAtTime(0, start);
            envelope.gain.linearRampToValueAtTime(.14, start + .008);
            envelope.gain.exponentialRampToValueAtTime(.001, stop);
            voice.connect(envelope); envelope.connect(c.destination);
            voice.start(start); voice.stop(stop);
        }
    }
    function win()     { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, 0.12, 0.25), i * 120)); }
    return { beep, robotStep, success, error, lose, win, resume: ac };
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
