'use strict';

// Walls and landmarks stay still between pickups. Cache them for the large mazes.
function drawMazeTerrain(view, cols, rows, walls, locks, shortcut) {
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
            floor(x+.01, y+.01, .98, .98, (x+y)%2 ? '#48576a' : '#4e5e70');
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
    const markers = [];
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
            if (locks.length>1) markers.push({x,y,z:.54,color:lock.color});
        }
    }
    pieces.sort((a,b) => view.depth(a.x,a.y)-view.depth(b.x,b.y));
    for (const p of pieces) box(p.x,p.y,p.base,p.w,p.h,p.top,p.color);
    for (const lock of locks) {
        if (lock.collected) continue;
        const x=lock.keyCell%cols+.5, y=Math.floor(lock.keyCell/cols)+.5;
        const paint=mazeKeyColors[lock.color].paint;
        if (locks.length>1) markers.push({x,y,z:.54,color:lock.color,key:true});
        if (view.ring) {
            view.ring(x-.17,y,.13,.195,paint[0],.075);
            box(x+.09,y,.15,.37,.075,.075,paint);
            box(x+.245,y+.07,.15,.075,.19,.075,paint);
            box(x+.12,y+.05,.15,.065,.13,.075,paint);
            continue;
        }
        const [u,v] = project(x,y,.20);
        // Keep the key's cutout legible on a phone even on the last 28×28 maze.
        const unit = Math.max(12,scale);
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
    for (const marker of markers) drawMazeEmblem(view,marker);
}

// Upright signs use the same silhouette on a key and the door it opens.
const mazeEmblems = {
    blue: [[0,-1],[1,0],[0,1],[-1,0]],
    coral: [[0,-1],[1,.82],[-1,.82]],
    mint: [[-.83,-.83],[.83,-.83],[.83,.83],[-.83,.83]],
    violet: [[-.32,-1],[.32,-1],[.32,-.32],[1,-.32],[1,.32],[.32,.32],[.32,1],
        [-.32,1],[-.32,.32],[-1,.32],[-1,-.32],[-.32,-.32]],
    gold: Array.from({length:10},(_,i)=>{
        const angle=i*Math.PI/5-Math.PI/2, r=i%2 ? .46 : 1;
        return [r*Math.cos(angle),r*Math.sin(angle)];
    })
};

function drawMazeEmblem(view,{x,y,z,color,key}) {
    if (view.ctx && view.scale<18) {
        // On a whole-maze phone view a tile can be narrower than a printed glyph.
        // Keep the key's teeth and the padlock's shackle visible at screen size.
        const ctx=view.ctx, [u,v]=view.project(x,y,z), tint=mazeKeyColors[color].paint[0];
        ctx.save(); ctx.translate(u,v);
        ctx.lineCap='round'; ctx.lineJoin='round';
        for (const [stroke,width] of [['#172431',4.5],[tint,2.2]]) {
            ctx.strokeStyle=stroke; ctx.lineWidth=width; ctx.beginPath();
            if (key) {
                ctx.moveTo(-2,0); ctx.lineTo(5,3); ctx.lineTo(6,1);
                ctx.moveTo(2,2); ctx.lineTo(3,0);
            } else {
                ctx.arc(0,-2,3,Math.PI,0); ctx.lineTo(3,1);
            }
            ctx.stroke();
        }
        ctx.fillStyle='#192837'; ctx.strokeStyle=tint; ctx.lineWidth=1.2; ctx.beginPath();
        if (key) ctx.arc(-3,0,4.4,0,Math.PI*2);
        else ctx.roundRect(-4.9,-1.7,9.8,8,1.3);
        ctx.fill(); ctx.stroke();
        ctx.font='bold 8px system-ui,sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle';
        ctx.fillStyle=tint; ctx.fillText(mazeKeyColors[color].symbol,key ? -3 : 0,key ? .3 : 2.4);
        ctx.restore();
        return;
    }
    const radius=Math.max(.19,Math.min(.43,4.7/view.scale));
    // Offset the backing along the camera axis so the glyph stays crisp in WebGL.
    const point=(u,v,depth=0)=>[x+.75*u*radius+.58*depth,y-.43*u*radius+depth,z-v*radius+.86*depth];
    const corners=[[-1,-1],[1,-1],[1,1],[-1,1]];
    view.face('#203041',corners.map(([u,v])=>point(u,v,-.015)));
    const shape=mazeEmblems[color];
    for (let i=0;i<shape.length;i++) {
        const [u,v]=shape[i], [nu,nv]=shape[(i+1)%shape.length];
        view.face(mazeKeyColors[color].paint[0],[point(0,0),point(.82*u,.82*v),point(.82*nu,.82*nv)]);
    }
}
