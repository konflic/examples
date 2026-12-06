'use strict';

function makeLetterBoard(markedWord, level, alphabet, random) {
    const letters = [...markedWord.toLowerCase()];
    const missing = letters.findIndex((letter, i) => letter !== markedWord[i]);
    const cols = Math.max(6, letters.length);
    const start = Math.floor((cols - letters.length) / 2);
    const word = letters.map((letter, i) => ({x:start + i, y:0, letter}));
    const slot = word[missing];
    const others = shuffle([...alphabet].filter(c => c !== slot.letter), random);
    const choices = shuffle([slot.letter, ...others.slice(0, level < 30 ? 2 : 3)], random);
    const front = Math.floor(random() * 2);
    // The middle aisle stays open, even when all four letter racks are occupied.
    const blocks = choices.map((letter, i) => ({
        x:Math.floor((i + .5) * cols / choices.length), y:(i + front) % 2 ? 2 : 4, letter
    }));
    return {cols, rows:5, word, slot, blocks, switchTile:{x:0,y:3}, player:{x:Math.floor(cols/2), y:3, dx:0, dy:1},
        held:null, placed:null, wrong:false, solved:false};
}

function nearbyLetterTile(board) {
    const p = board.player;
    const available = board.blocks.filter(b => b !== board.placed);
    if (board.held || board.placed) available.unshift(board.slot);
    const near = available.filter(b => Math.abs(b.x-p.x) + Math.abs(b.y-p.y) === 1);
    return near.find(b => b.x === p.x+p.dx && b.y === p.y+p.dy) || near[0];
}

function createLetterBoardView(canvas) {
    const floor = ['#829999','#657f80','#516c72'], alternate = ['#8ca3a1','#657f80','#516c72'];
    const cream = ['#fff0c9','#cfb78e','#b59c76'], gold = ['#ffd07c','#d9974d','#af753d'];
    const mint = ['#67d0ad','#489d87','#387969'], empty = ['#3b6365','#345355','#294448'];
    const coral = ['#e9a18b','#bb796a','#946456'];
    const switchBase = ['#486175','#36495c','#273e50'], switchOff = ['#64788a','#495c6e','#394d60'];
    const switchOn = ['#16865f','#146247','#15513e'];
    const prints = new Map();
    function print(symbol) {
        if (prints.has(symbol)) return prints.get(symbol);
        const image = document.createElement('canvas');
        image.width = image.height = 128;
        const ctx = image.getContext('2d');
        if (symbol === '✓') {
            ctx.strokeStyle = '#fffaf0';
            ctx.lineWidth = 19;
            ctx.lineJoin = ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(20,54); ctx.lineTo(48,96); ctx.lineTo(108,28);
            ctx.stroke();
        } else {
            ctx.font = '800 104px system-ui, sans-serif';
            ctx.fillStyle = symbol === '?' ? '#fffaf0' : '#203540';
            const m = ctx.measureText(symbol);
            const width = m.actualBoundingBoxLeft+m.actualBoundingBoxRight;
            const height = m.actualBoundingBoxAscent+m.actualBoundingBoxDescent;
            const scale = 116/Math.max(width,height);
            ctx.translate(64,64);
            ctx.scale(scale,scale);
            ctx.fillText(symbol,(m.actualBoundingBoxLeft-m.actualBoundingBoxRight)/2,
                (m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2);
        }
        prints.set(symbol,image);
        return image;
    }
    function draw(board, px, py) {
        const v = isometricBoard(canvas,board.cols,board.rows,board.cols/2,board.rows/2,.86);
        if (!v) return;
        const {box, surfaceImage} = v;
        for (let y=0;y<board.rows;y++) for (let x=0;x<board.cols;x++) {
            box(x+.5,y+.5,-.22,.978,.978,.22,(x+y)%2 ? floor : alternate);
        }
        const pad = board.switchTile, sx = pad.x+.5, sy = pad.y+.5;
        const pressed = Math.abs(px-pad.x)+Math.abs(py-pad.y)<.45;
        const ready = board.placed && !board.wrong;
        const cap = pressed ? .028 : .105;
        box(sx,sy,0,.91,.91,.035,switchBase);
        box(sx,sy,.035,.76,.76,cap,ready ? switchOn : switchOff);
        surfaceImage(print('✓'),sx,sy,.035+cap,.52);
        const target = nearbyLetterTile(board);
        const depth = tile => tile === board.player ? v.depth(px,py) : v.depth(tile.x,tile.y);
        const actors = [...board.word,...board.blocks,board.player].sort((a,b) => depth(a)-depth(b));
        for (const tile of actors) {
            const x = tile.x+.5, y = tile.y+.5;
            if (tile === board.player) {
                const rx = px+.5, ry = py+.5;
                v.shadow?.(rx,ry);
                drawBoardRobot(v,rx,ry,[tile.dx,tile.dy],Boolean(board.held));
                if (board.held) {
                    box(rx,ry,.895,.66,.66,.26,gold);
                    surfaceImage(print(board.held.letter.toUpperCase()),rx,ry,1.155,.51);
                }
            } else if (tile.y === 0) {
                const gap = tile === board.slot;
                const ink = gap ? (board.wrong ? coral : mint) : cream;
                box(x,y,0,.94,.94,.12,gap ? mint : floor);
                const filled = !gap || board.placed;
                box(x,y,.12,.84,.83,filled ? .24 : .055,filled ? ink : empty);
                const letter = gap ? board.placed?.letter || '?' : tile.letter;
                surfaceImage(print(letter.toUpperCase()),x,y,filled ? .36 : .175,.61);
            } else {
                // Empty racks stay in place so a swapped block always has a home.
                box(x,y,0,.83,.83,.085,tile === target ? mint : empty);
                if (tile !== board.held && tile !== board.placed) {
                    box(x,y,.085,.70,.70,.33,gold);
                    surfaceImage(print(tile.letter.toUpperCase()),x,y,.415,.56);
                }
            }
        }
        v.finish?.();
    }
    return {draw};
}
