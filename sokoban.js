'use strict';

(() => {
    const byId = id => document.getElementById(id);
    const canvas = byId('warehouse-board'), ctx = canvas.getContext('2d');
    const directions = {up: [0,-1], down: [0,1], left: [-1,0], right: [1,0]};
    const keys = {ArrowUp:'up', w:'up', ArrowDown:'down', s:'down', ArrowLeft:'left', a:'left', ArrowRight:'right', d:'right'};
    // Coordinates are cell indices with a one-cell void border.
    let stride, rows, player, pushes, history, crates, floors, goals, tiles, solved;
    let facing = 'down', motion = null, frame = 0;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const point = cell => [cell % stride, Math.floor(cell / stride)];

    const campaign = createPuzzleCampaign({
        levels: warehouseLevels,
        storageKey: 'sokoban-original-1988-v1',
        loadLevel, undo,
        focusBoard: () => canvas.focus({preventScroll: true})
    });

    function loadLevel(layout) {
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
        update(); redraw();
    }

    function update() {
        const filled = crates.filter(cell => goals.has(cell)).length;
        solved = filled === goals.size;
        const allCleared = campaign.update(history.length > 0, solved);
        byId('moves').textContent = history.length;
        byId('pushes').textContent = pushes;
        byId('filled').textContent = filled + ' / ' + goals.size;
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
        uiAudio.robotStep(crate >= 0);
        if (solved) celebrateWin(byId('room').textContent);
    }

    function undo() {
        const last = history.pop();
        if (!last) return;
        motion = {from: player, crate: last.crate, crateFrom: crates[last.crate], start: performance.now()};
        if (last.crate >= 0) { crates[last.crate] = player; pushes--; }
        player = last.player; facing = last.facing; update(); redraw();
        uiAudio.robotStep(last.crate >= 0);
    }

    function draw(now) {
        frame = 0;
        const view = isometricBoard(canvas, stride - 2, rows);
        if (!view) return;
        const {box, project, scale: size} = view;
        function ring(x,y,r,z,color,width) {
            if (view.ring) { view.ring(x,y,r,z,color,width); return; }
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
        const depth = o => view.depth(o.x, o.y);
        objects.sort((a,b) => depth(a)-depth(b) || (a.kind==='tile' ? -1 : 1));
        const wall=['#65748c','#46536b','#344158'];
        const ink=['#344055','#293347','#20283a'];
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
                drawBoardRobot(view, x, y, directions[facing]);
            }
        }
        view.finish?.();
        if (t<1) redraw(); else motion=null;
    }
    function redraw() { if (!frame) frame=requestAnimationFrame(draw); }

    document.addEventListener('keydown', e => {
        if (e.altKey || e.ctrlKey || e.metaKey || e.target.closest('.collection-bar, details, select')) return;
        const key=e.key.length===1 ? e.key.toLowerCase() : e.key;
        if (keys[key]) move(keys[key]);
        else return;
        e.preventDefault();
    });
    enableBoardDirections(canvas, move);
    new ResizeObserver(redraw).observe(canvas);
    campaign.restart();
    enableThreeGrid(canvas, redraw);
})();
