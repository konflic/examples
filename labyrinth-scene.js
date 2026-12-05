'use strict';

// Walls and landmarks stay still between pickups. Cache them for the large mazes.
function drawMazeTerrain(view, cols, rows, walls, keyCell, hasKey, shortcut) {
    const {box, face, project, ctx, scale} = view;
    const stone = ['#a0b7bc', '#70868e', '#506772'];
    const gold = ['#ffe391', '#d2a452', '#ab783b'];
    const locked = ['#f49b88', '#b65d56', '#944a47'];
    const open = ['#a0edd1', '#69ac96', '#507e73'];
    function floor(x, y, w, h, color) {
        face(color, [[x,y,0], [x+w,y,0], [x+w,y+h,0], [x,y+h,0]]);
    }
    box(cols/2, rows/2, -.28, cols+.12, rows+.12, .27, ['#525e70', '#39455a', '#2b3547']);
    for (let y=0; y<rows; y++) {
        for (let x=0; x<cols; x++) {
            floor(x+.01, y+.01, .98, .98, (x+y)%2 ? '#48576a' : '#4e5e70');
        }
    }
    const ex = cols-1, ey = rows-1;
    floor(ex+.06, ey+.06, .88, .88, hasKey ? '#507c70' : '#825b62');
    const door = hasKey ? open : locked;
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
    // A gate across the only outward opening becomes two mint posts when unlocked.
    piece(cols,ey+.10,.12,.14,.53,door);
    piece(cols,ey+.90,.12,.14,.53,door);
    if (!hasKey) piece(cols,ey+.5,.11,.73,.14,door,.23);
    pieces.sort((a,b) => view.depth(a.x,a.y)-view.depth(b.x,b.y));
    for (const p of pieces) box(p.x,p.y,p.base,p.w,p.h,p.top,p.color);
    if (!hasKey) {
        const x = keyCell%cols+.5, y = Math.floor(keyCell/cols)+.5;
        if (view.ring) {
            view.ring(x-.17,y,.13,.195,gold[0],.075);
            box(x+.09,y,.15,.37,.075,.075,gold);
            box(x+.245,y+.07,.15,.075,.19,.075,gold);
            box(x+.12,y+.05,.15,.065,.13,.075,gold);
            return;
        }
        const [u,v] = project(x,y,.20);
        // Keep the key's cutout legible on a phone even on the last 28×28 maze.
        const unit = Math.max(12,scale);
        ctx.save();
        ctx.translate(u,v);
        ctx.rotate(-.43);
        ctx.scale(unit,unit);
        for (const [color,width] of [['#574323',.14],['#ffdc72',.085]]) {
            ctx.beginPath();
            ctx.arc(-.16,0,.115,0,2*Math.PI);
            ctx.moveTo(-.04,0); ctx.lineTo(.22,0); ctx.lineTo(.22,.13);
            ctx.moveTo(.10,0); ctx.lineTo(.10,.09);
            ctx.strokeStyle=color; ctx.lineWidth=width; ctx.lineCap='round'; ctx.stroke();
        }
        ctx.restore();
    }
}
