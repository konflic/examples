'use strict';

function drawHeldMazeKey(hands, paint) {
    // The bow rests on one palm and the shaft runs across the other.
    for (const forward of [-.09,.09]) hands.box(-.19,forward,0,.24,.055,.06,paint);
    for (const side of [-.28,-.10]) hands.box(side,0,0,.06,.14,.06,paint);
    hands.box(.10,0,0,.39,.065,.06,paint);
    for (const side of [.16,.26]) hands.box(side,.06,0,.055,.10,.06,paint);
}

// Walls and landmarks stay still between pickups. Cache them for the large mazes.
function drawMazeTerrain(view, cols, rows, walls, locks, shortcut, mission) {
    const {box, face, project, ctx, scale} = view;
    const stone = ['#a0b7bc', '#70868e', '#506772'];
    const gold = mazeKeyColors.gold.paint;
    const open = ['#a0edd1', '#69ac96', '#507e73'];
    function floor(x, y, w, h, color) {
        face(color, [[x,y,0], [x+w,y,0], [x+w,y+h,0], [x,y+h,0]]);
    }
    box(cols/2, rows/2, -.28, cols+.12, rows+.12, .27, ['#525e70', '#39455a', '#2b3547']);
    for (let y=0; y<rows; y++) {
        for (let x=0; x<cols; x++) {
            floor(x+.01, y+.01, .98, .98, mission.world.floor[(x+y)%2]);
        }
    }
    const arrows = {east:[1,0], west:[-1,0], north:[0,-1], south:[0,1]};
    for (const [cell, kind] of mission.tracks) {
        const x = cell % cols + .5, y = Math.floor(cell / cols) + .5;
        if (kind === 'ice') {
            floor(x-.45, y-.45, .90, .90, '#87cde5');
        } else {
            const [dx,dy] = arrows[kind];
            face('#ffd399', [[x+dx*.33,y+dy*.33,.02],
                [x-dx*.22+dy*.24,y-dy*.22-dx*.24,.02],
                [x-dx*.22-dy*.24,y-dy*.22+dx*.24,.02]]);
        }
    }
    for (const lock of locks) {
        if (lock.pad === undefined || lock.open) continue;
        for (const cell of [lock.pad, lock.keyCell]) {
            const x = cell % cols, y = Math.floor(cell/cols);
            floor(x+.08,y+.08,.84,.84,mazeKeyColors[lock.color].paint[1]);
            floor(x+.18,y+.18,.64,.64,'#334854');
        }
    }
    for (const item of mission.pickups) {
        if (item.taken) continue;
        const x = item.cell % cols + .5, y = Math.floor(item.cell / cols) + .5;
        if (item.robot) {
            box(x,y,.04,.55,.5,.5,open);
            box(x,y+.24,.26,.4,.06,.15,stone);
            box(x,y,.54,.12,.12,.2,gold);
        } else {
            for (let i=0; i<5; i++) {
                const a = i * Math.PI * .4;
                face('#ffdb61', [[x+.4*Math.sin(a),y-.4*Math.cos(a),.12],
                    [x+.19*Math.cos(a),y+.19*Math.sin(a),.12],
                    [x-.19*Math.cos(a),y-.19*Math.sin(a),.12]]);
            }
        }
    }
    const ex = cols-1, ey = rows-1;
    const exit = locks[locks.length-1];
    floor(ex+.06, ey+.06, .88, .88, exit.open ? '#507c70' : '#846f47');
    const pieces = [];
    function piece(x, y, w, h, top, color, base=0) {
        pieces.push({x,y,w,h,top,color,base});
    }
    for (let y=0; y<rows; y++) {
        for (let x=0; x<cols; x++) {
            const i=y*cols+x, w=walls[i], goldGate=shortcut?.b === i;
            if (w&1) piece(x+.5,y,1.08,.09,.28,goldGate && shortcut.opposite===1 ? gold : stone);
            if (w&8) piece(x,y+.5,.09,1.08,.28,goldGate && shortcut.opposite===8 ? gold : stone);
            if (y===ey && w&4) piece(x+.5,y+1,1.08,.09,.28,stone);
            if (x===ex && y!==ey && w&2) piece(x+1,y+.5,.09,1.08,.28,stone);
        }
    }
    for (const lock of locks) {
        const ax=lock.a%cols, ay=Math.floor(lock.a/cols);
        const bx=lock.b===-1 ? cols : lock.b%cols;
        const by=lock.b===-1 ? ey : Math.floor(lock.b/cols);
        const x=(ax+bx+1)/2, y=(ay+by+1)/2;
        const acrossRows=ay!==by;
        const paint=lock.open && lock.b===-1 ? open : mazeKeyColors[lock.color].paint;
        for (const side of [-.40,.40]) {
            piece(x+(acrossRows?side:0),y+(acrossRows?0:side),.14,.14,.49,paint);
        }
        if (!lock.open) {
            piece(x,y,acrossRows ? .79 : .13,acrossRows ? .13 : .79,.22,paint,.18);
        }
    }
    pieces.sort((a,b) => view.depth(a.x,a.y)-view.depth(b.x,b.y));
    for (const p of pieces) box(p.x,p.y,p.base,p.w,p.h,p.top,p.color);
    for (const lock of locks) {
        if (lock.collected) continue;
        const x=lock.keyCell%cols+.5, y=Math.floor(lock.keyCell/cols)+.5;
        const paint=mazeKeyColors[lock.color].paint;
        if (view.ring) {
            view.ring(x-.17,y,.13,.195,paint[0],.075);
            box(x+.09,y,.15,.37,.075,.075,paint);
            box(x+.245,y+.07,.15,.075,.19,.075,paint);
            box(x+.12,y+.05,.15,.065,.13,.075,paint);
            continue;
        }
        const [u,v] = project(x,y,.20);
        // Keep the key's cutout legible on a phone even on the last 28×28 maze.
        const unit = Math.max(18,scale);
        ctx.save();
        ctx.translate(u,v);
        ctx.rotate(-.43);
        ctx.scale(unit,unit);
        for (const [color,width] of [['#253040',.15],[paint[0],.09]]) {
            ctx.beginPath();
            ctx.arc(-.16,0,.115,0,2*Math.PI);
            ctx.moveTo(-.04,0); ctx.lineTo(.22,0); ctx.lineTo(.22,.13);
            ctx.moveTo(.10,0); ctx.lineTo(.10,.09);
            ctx.strokeStyle=color; ctx.lineWidth=width; ctx.lineCap='round'; ctx.stroke();
        }
        ctx.restore();
    }
}
