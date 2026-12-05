'use strict';

const mazeKeyColors = {
    blue:   {name:'Blue',   symbol:'◆', paint:['#72c7ff','#478ee9','#395fa8']},
    coral:  {name:'Coral',  symbol:'▲', paint:['#ff947f','#e96e64','#ac4d52']},
    mint:   {name:'Mint',   symbol:'■', paint:['#67e2a8','#40ac85','#2d8067']},
    violet: {name:'Violet', symbol:'✚', paint:['#d49bff','#ab78d7','#7958b2']},
    gold:   {name:'Gold',   symbol:'★', paint:['#ffe391','#d2a452','#ab783b']}
};

// Walls are four bits: north, east, south, west. Carving into unvisited cells makes a tree.
function carveLabyrinth(cols, rows, rand, branchChance) {
    const walls = new Uint8Array(cols*rows).fill(15), visited = new Uint8Array(walls.length);
    const active = [0], deadEnds = [];
    const directions = [[1,0,2,8],[0,1,4,1],[-1,0,8,2],[0,-1,1,4]];
    let firstStep;
    visited[0] = 1;
    while (active.length) {
        // Returning to an earlier frontier cell grows a new branch off an existing corridor.
        const index = branchChance && rand() < branchChance ? Math.floor(rand()*active.length) : active.length-1;
        const cell = active[index], x = cell%cols, y = Math.floor(cell/cols);
        const options = [];
        for (const [dx,dy,bit,opposite] of directions) {
            const nx=x+dx, ny=y+dy, next=ny*cols+nx;
            if (nx>=0 && nx<cols && ny>=0 && ny<rows && !visited[next]) options.push([next,bit,opposite]);
        }
        if (!options.length) {
            // In the introductory levels the frontier is the original DFS stack.
            if (!branchChance && cell!==0 && [7,11,13,14].includes(walls[cell]) && !active.includes(walls.length-1)) {
                deadEnds.push({cell,distance:active.length-1});
            }
            active.splice(index,1);
            continue;
        }
        const [next,bit,opposite] = options[Math.floor(rand()*options.length)];
        walls[cell] &= ~bit;
        walls[next] &= ~opposite;
        visited[next]=1; active.push(next);
        if (cell===0) firstStep=next;
    }
    return {walls,deadEnds,firstStep};
}

function searchLabyrinth(walls, cols, starts) {
    const parent = new Int32Array(walls.length).fill(-1);
    const distance = new Int32Array(walls.length).fill(-1);
    const root = new Int32Array(walls.length);
    const queue = [...starts], directions = [[1,-cols],[2,1],[4,cols],[8,-1]];
    starts.forEach((cell,i) => { distance[cell]=0; root[cell]=i; });
    for (const cell of queue) {
        for (const [bit,delta] of directions) {
            const next=cell+delta;
            if ((walls[cell]&bit) || distance[next]!==-1) continue;
            parent[next]=cell; root[next]=root[cell]; distance[next]=distance[cell]+1;
            queue.push(next);
        }
    }
    return {parent,distance,root};
}

function mazeShortcut(walls, cols, keyCell) {
    const exit=walls.length-1;
    const fromKey=searchLabyrinth(walls,cols,[keyCell]).distance;
    const fromExit=searchLabyrinth(walls,cols,[exit]).distance;
    let best=fromKey[exit], shortcut=null;
    for (let a=0; a<walls.length; a++) {
        for (const [bit,delta,opposite] of [[2,1,8],[4,cols,1]]) {
            const b=a+delta;
            if (b>exit || (bit===2 && b%cols===0) || !(walls[a]&bit)) continue;
            const length=1+Math.min(fromKey[a]+fromExit[b],fromKey[b]+fromExit[a]);
            if (length<best) { best=length; shortcut={a,b,bit,opposite}; }
        }
    }
    return shortcut;
}

function placeMazeLocks(walls, cols, colors) {
    const exit=walls.length-1, path=[];
    const {parent}=searchLabyrinth(walls,cols,[0]);
    for (let cell=exit; cell!==-1; cell=parent[cell]) path.push(cell);
    path.reverse();
    // Cutting the unique exit path splits the tree into ordered regions. A key belongs
    // inside its own region, so neither collecting it nor reaching its door can be circular.
    const {root,distance}=searchLabyrinth(walls,cols,path);
    const locks=colors.map((color,i)=>{
        const cut=Math.ceil(path.length*(i+1)/colors.length);
        return {color,a:path[cut-1],b:cut<path.length ? path[cut] : -1,
            keyCell:-1,collected:false,open:false};
    });
    for (let cell=1; cell<exit; cell++) {
        const lock=locks[Math.floor(root[cell]*locks.length/path.length)];
        if (lock.keyCell===-1 || distance[cell]>distance[lock.keyCell]) lock.keyCell=cell;
    }
    return {locks, shortestDetour:Math.min(...locks.map(lock=>distance[lock.keyCell]))};
}

function createLabyrinthLevel(level) {
    const cols=6+2*Math.floor((level-1)/10), rows=cols;
    const rand=makePRNG(level*1013904223+7);
    if (level<=20) {
        const {walls,deadEnds,firstStep}=carveLabyrinth(cols,rows,rand,0);
        deadEnds.sort((a,b)=>a.distance-b.distance);
        const pick=level===1 ? 0 : Math.floor(rand()*deadEnds.length);
        const keyCell=deadEnds[pick]?.cell ?? firstStep;
        const locks=[{color:'gold',a:walls.length-1,b:-1,keyCell,collected:false,open:false}];
        return {cols,rows,walls,locks,shortcut:level>=11 ? mazeShortcut(walls,cols,keyCell) : null};
    }

    const interiors = level<=40 ? 1 : level<=70 ? 2 : level<=100 ? 3 : 4;
    const colors=['blue','coral','mint','violet'].slice(0,interiors).concat('gold');
    const branchChance=.30+.55*(level-21)/99;
    // Prefer a layout where even the shortest key hunt takes several steps off the main path.
    let best;
    for (let attempt=0; attempt<12; attempt++) {
        const {walls}=carveLabyrinth(cols,rows,rand,branchChance);
        const {locks,shortestDetour}=placeMazeLocks(walls,cols,colors);
        if (!best || shortestDetour>best.shortestDetour) best={walls,locks,shortestDetour};
        if (shortestDetour>=3+interiors) break;
    }
    return {cols,rows,walls:best.walls,locks:best.locks,shortcut:null};
}
