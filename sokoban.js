'use strict';

(() => {
    const byId = id => document.getElementById(id);
    const canvas = byId('warehouse-board'), ctx = canvas.getContext('2d');
    const directions = {up: [0,-1], down: [0,1], left: [-1,0], right: [1,0]};
    const keys = {ArrowUp:'up', w:'up', ArrowDown:'down', s:'down', ArrowLeft:'left', a:'left', ArrowRight:'right', d:'right'};
    // Coordinates are cell indices with a one-cell void border.
    let level = 0, stride, rows, player, pushes, history, crates, floors, goals, tiles, solved;
    let facing = 'down', motion = null, frame = 0, swipe = null;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const point = cell => [cell % stride, Math.floor(cell / stride)];

    const picker = byId('level-picker');
    const storageKey = 'sokoban-campaign-v1';
    let saved;
    try {
        saved = JSON.parse(localStorage.getItem(storageKey)) || {};
    } catch {
        saved = {};
    }
    const validLevel = n => Number.isInteger(n) && n >= 0 && n < warehouseLevels.length;
    level = validLevel(saved.level) ? saved.level : 0;
    const cleared = new Set(Array.isArray(saved.cleared) ? saved.cleared.filter(validLevel) : []);

    function saveCampaign() {
        try {
            localStorage.setItem(storageKey, JSON.stringify({level, cleared: [...cleared]}));
        } catch { /* The campaign can be played with browser storage disabled. */ }
    }

    function optionName(i) {
        return (i + 1) + '. ' + warehouseLevels[i].title + (cleared.has(i) ? ' ✓' : '');
    }

    let group;
    warehouseLevels.forEach((layout, i) => {
        if (layout.chapter) {
            group = document.createElement('optgroup');
            group.label = layout.chapter;
            picker.append(group);
        }
        group.append(new Option(optionName(i), String(i)));
    });
    picker.addEventListener('change', () => {
        level = Number(picker.value);
        loadLevel();
        canvas.focus({preventScroll: true});
    });

    function loadLevel() {
        const layout = warehouseLevels[level];
        stride = Math.max(...layout.rows.map(row => row.length)) + 2;
        rows = layout.rows.length;
        crates = []; floors = new Set(); goals = new Set(); tiles = [];
        layout.rows.forEach((row, y) => [...row].forEach((ch, x) => {
            const cell = (y + 1) * stride + x + 1;
            if (' .$@*+'.includes(ch)) floors.add(cell);
            if ('.*+'.includes(ch)) goals.add(cell);
            if ('$*'.includes(ch)) crates.push(cell);
            if ('@+'.includes(ch)) player = cell;
        }));
        layout.rows.forEach((row, y) => [...row].forEach((ch, x) => {
            const cell = (y + 1) * stride + x + 1;
            const wall = ch === '#';
            if (wall && ![-1,0,1].some(dy => [-1,0,1].some(dx => floors.has(cell + dy * stride + dx)))) return;
            if (wall || floors.has(cell)) tiles.push({x:x + 1, y:y + 1, wall, goal:goals.has(cell)});
        }));
        pushes = 0; history = []; solved = false; facing = 'down'; motion = null;
        picker.value = String(level);
        saveCampaign();
        update(); redraw();
    }

    function update() {
        const filled = crates.filter(cell => goals.has(cell)).length;
        solved = filled === goals.size;
        if (solved && !cleared.has(level)) {
            cleared.add(level);
            picker.options[level].textContent = optionName(level);
            saveCampaign();
        }
        byId('campaign-progress').textContent = cleared.size + ' of ' + warehouseLevels.length + ' levels cleared';
        byId('moves').textContent = history.length;
        byId('pushes').textContent = pushes;
        byId('filled').textContent = filled + ' / ' + goals.size;
        byId('undo').disabled = !history.length;
        byId('next-level').hidden = !solved;
        const last = level === warehouseLevels.length - 1;
        const allCleared = cleared.size === warehouseLevels.length;
        byId('next-level').textContent = last ? (allCleared ? 'Play again' : 'Next unsolved level') : 'Next level';
        byId('room').textContent = solved ? (allCleared ? 'All deliveries complete!' : 'Delivery complete!') : '';
    }

    function move(direction) {
        if (solved) return;
        const [dx,dy] = directions[direction], delta = dy * stride + dx;
        const target = player + delta, crate = crates.indexOf(target);
        if (!floors.has(target)) return;
        const destination = target + delta;
        if (crate >= 0 && (!floors.has(destination) || crates.includes(destination))) return;
        history.push({player, crate, facing});
        if (crate >= 0) { crates[crate] = destination; pushes++; }
        motion = {from: player, crate, crateFrom: target, start: performance.now()};
        player = target; facing = direction; update(); redraw();
        if (solved) celebrateWin();
    }

    function undo() {
        const last = history.pop();
        if (!last) return;
        motion = {from: player, crate: last.crate, crateFrom: crates[last.crate], start: performance.now()};
        if (last.crate >= 0) { crates[last.crate] = player; pushes--; }
        player = last.player; facing = last.facing; update(); redraw();
    }

    function next() {
        if (!solved) return;
        if (level < warehouseLevels.length - 1) {
            level++;
        } else {
            const remaining = warehouseLevels.findIndex((_, i) => !cleared.has(i));
            level = remaining < 0 ? 0 : remaining;
        }
        loadLevel();
    }

    // Orthographic projection. Each solid is built from its top and two visible faces.
    function draw(now) {
        frame = 0;
        const w = canvas.clientWidth, h = canvas.clientHeight;
        if (!w || !h) return;
        const dpr = Math.min(devicePixelRatio || 1, 2);
        if (canvas.width !== Math.round(w*dpr) || canvas.height !== Math.round(h*dpr)) {
            canvas.width = Math.round(w*dpr); canvas.height = Math.round(h*dpr);
        }
        ctx.setTransform(dpr,0,0,dpr,0,0); ctx.clearRect(0,0,w,h);
        const cols = stride - 2;
        const size = Math.min(w * .86 / (cols + rows * .58), h * .82 / (cols * .34 + rows * .59 + 1.2));
        const cx = (cols + 1) / 2, cy = (rows + 1) / 2;
        function project(x,y,z) {
            return [w/2 + size * ((x-cx) - (y-cy)*.58), h*.52 + size * ((x-cx)*.34 + (y-cy)*.59 - z*.92)];
        }
        function face(color, vertices) {
            ctx.fillStyle = color; ctx.beginPath();
            vertices.forEach(([x,y,z],i) => {const [u,v] = project(x,y,z); if (i) ctx.lineTo(u,v); else ctx.moveTo(u,v);});
            ctx.closePath(); ctx.fill();
        }
        function box(x,y,z,a,b,height,colors) {
            const l=x-a/2, r=x+a/2, back=y-b/2, front=y+b/2, top=z+height;
            face(colors[1], [[l,front,z],[r,front,z],[r,front,top],[l,front,top]]);
            face(colors[2], [[r,front,z],[r,back,z],[r,back,top],[r,front,top]]);
            face(colors[0], [[l,back,top],[r,back,top],[r,front,top],[l,front,top]]);
        }
        function ring(x,y,r,z,color,width) {
            ctx.beginPath();
            for (let i=0; i<=40; i++) {
                const a=i*Math.PI/20, [u,v]=project(x+Math.cos(a)*r, y+Math.sin(a)*r,z);
                if (i) ctx.lineTo(u,v); else ctx.moveTo(u,v);
            }
            ctx.strokeStyle=color; ctx.lineWidth=Math.max(2,width*size); ctx.stroke();
        }
        const t = !motion || reduced.matches ? 1 : Math.min(1, (now-motion.start)/130);
        function position(cell,from) {
            const [x,y]=point(cell);
            if (t===1 || from===undefined) return {x,y};
            const [px,py]=point(from), rest=(1-t)**2;
            return {x:x+(px-x)*rest,y:y+(py-y)*rest};
        }
        const objects = tiles.map(tile => ({...tile,kind:'tile'}));
        crates.forEach((c,i) => objects.push({...position(c,i===motion?.crate ? motion.crateFrom : undefined),kind:'crate',parked:goals.has(c)}));
        objects.push({...position(player,motion?.from),kind:'robot'});
        const depth = o => o.x*.58 + o.y;
        objects.sort((a,b) => depth(a)-depth(b) || (a.kind==='tile' ? -1 : 1));
        const wall=['#65748c','#46536b','#344158'], robot=['#c5b7ff','#9988d3','#7463ad'];
        const ink=['#344055','#293347','#20283a'], lamp=['#bcfff0','#9bedda','#6ab9a8'];
        for (const o of objects) {
            const {x,y}=o;
            if (o.kind==='tile') {
                const top=(x+y)%2 ? '#45536b' : '#4b5a72';
                box(x,y,-.28,.985,.985,.28,[top,'#303a50','#263044']);
                if (o.wall) box(x,y,0,.94,.94,.35,wall);
                if (o.goal) ring(x,y,.30,.015,'#9af2d8',.075);
            } else if (o.kind==='crate') {
                const wood=o.parked ? ['#88cbb1','#579882','#407966'] : ['#e9b786','#bf835d','#9d684e'];
                box(x,y,.01,.77,.77,.65,wood);
                box(x,y,.66,.65,.65,.055,wood);
                for (const side of [-.23,.23]) box(x+side,y,.715,.06,.65,.025,ink);
                if (o.parked) ring(x,y,.13,.745,'#244e47',.045);
            } else {
                box(x-.17,y,.01,.20,.43,.14,ink); box(x+.17,y,.01,.20,.43,.14,ink);
                box(x,y,.14,.53,.45,.32,robot); box(x,y,.46,.60,.53,.33,robot);
                const [dx,dy]=directions[facing];
                box(x+dx*.27,y+dy*.245,.54,dx ? .08 : .42,dy ? .08 : .40,.16,ink);
                for (const side of [-.11,.11]) {
                    box(x+dx*.307+(dy?side:0),y+dy*.285+(dx?side:0),.59,.055,.055,.05,lamp);
                }
                box(x,y,.79,.19,.16,.045,lamp);
            }
        }
        if (t<1) redraw(); else motion=null;
    }
    function redraw() { if (!frame) frame=requestAnimationFrame(draw); }

    document.addEventListener('keydown', e => {
        if (e.altKey || e.ctrlKey || e.metaKey || e.target.closest('.collection-bar, details, select')) return;
        const key=e.key.length===1 ? e.key.toLowerCase() : e.key;
        if (keys[key]) move(keys[key]);
        else if (key==='z') undo();
        else if (key==='r') loadLevel();
        else if (key==='Enter' && solved && !e.target.closest('button')) next();
        else return;
        e.preventDefault();
    });
    byId('undo').onclick=undo; byId('restart').onclick=loadLevel; byId('next-level').onclick=next;
    document.querySelectorAll('[data-dir]').forEach(b => b.onclick=() => move(b.dataset.dir));
    // Consume a board swipe so the browser does not treat the next tap as a fling stop.
    canvas.addEventListener('touchstart', event => event.preventDefault(), {passive: false});
    canvas.addEventListener('pointerdown', e => {
        if (!e.isPrimary || e.button !== 0) return;
        canvas.setPointerCapture(e.pointerId); swipe={x:e.clientX,y:e.clientY};
    });
    canvas.addEventListener('pointercancel', () => { swipe=null; });
    canvas.addEventListener('pointerup', e => {
        if (!e.isPrimary || !swipe) return;
        const x=e.clientX-swipe.x, y=e.clientY-swipe.y; swipe=null;
        if (Math.max(Math.abs(x),Math.abs(y))<14) return;
        move(Math.abs(x)>Math.abs(y) ? (x>0?'right':'left') : (y>0?'down':'up'));
    });
    new ResizeObserver(redraw).observe(canvas);
    loadLevel();
})();
