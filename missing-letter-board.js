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
    return {cols, rows:5, word, slot, blocks, player:{x:Math.floor(cols/2), y:3, dx:0, dy:1},
        held:null, placed:null, wrong:false, solved:false};
}

function nearbyLetterTile(board) {
    const p = board.player;
    const available = board.blocks.filter(b => b !== board.placed);
    if (board.held || board.placed) available.unshift(board.slot);
    const near = available.filter(b => Math.abs(b.x-p.x) + Math.abs(b.y-p.y) === 1);
    return near.find(b => b.x === p.x+p.dx && b.y === p.y+p.dy) || near[0];
}

function createLetterBoardView(canvas, overlay) {
    const floor = ['#829999','#657f80','#516c72'], alternate = ['#8ca3a1','#657f80','#516c72'];
    const cream = ['#fff0c9','#cfb78e','#b59c76'], gold = ['#ffd07c','#d9974d','#af753d'];
    const mint = ['#67d0ad','#489d87','#387969'], empty = ['#3b6365','#345355','#294448'];
    const coral = ['#e9a18b','#bb796a','#946456'];
    let glyphs;
    function reset(board) {
        overlay.replaceChildren();
        glyphs = new Map([...board.word, ...board.blocks].map(tile => {
            const glyph = document.createElement('span');
            glyph.textContent = tile.letter.toUpperCase();
            overlay.append(glyph);
            return [tile, glyph];
        }));
    }
    function draw(board, px, py) {
        const v = isometricBoard(canvas,board.cols,board.rows,board.cols/2,board.rows/2,.86);
        if (!v) return;
        const {box} = v, size = Math.max(13,Math.min(52,v.scale*.43));
        overlay.style.setProperty('--glyph-size',size+'px');
        function label(tile,x,y,z) {
            const [left,top] = v.project(x,y,z), el = glyphs.get(tile);
            el.style.left = left+'px'; el.style.top = top+'px';
        }
        for (let y=0;y<board.rows;y++) for (let x=0;x<board.cols;x++) {
            box(x+.5,y+.5,-.22,.978,.978,.22,(x+y)%2 ? floor : alternate);
        }
        const target = nearbyLetterTile(board);
        const depth = tile => tile === board.player ? v.depth(px,py) : v.depth(tile.x,tile.y);
        const actors = [...board.word,...board.blocks,board.player].sort((a,b) => depth(a)-depth(b));
        for (const tile of actors) {
            const x = tile.x+.5, y = tile.y+.5;
            if (tile === board.player) {
                const rx = px+.5, ry = py+.5;
                v.shadow?.(rx,ry);
                drawBoardRobot(v,rx,ry,[tile.dx,tile.dy]);
                if (board.held) {
                    box(rx,ry,.88,.66,.66,.28,gold);
                    label(board.held,rx,ry,1.18);
                }
            } else if (tile.y === 0) {
                const gap = tile === board.slot;
                const ink = gap ? (board.wrong ? coral : mint) : cream;
                box(x,y,0,.94,.94,.12,gap ? mint : floor);
                const filled = !gap || board.placed;
                box(x,y,.12,.84,.83,filled ? .24 : .055,filled ? ink : empty);
                if (gap) {
                    const el = glyphs.get(tile);
                    el.textContent = (board.placed?.letter || '?').toUpperCase();
                    el.classList.toggle('gap',!filled);
                }
                label(tile,x,y,filled ? .37 : .19);
            } else {
                // Empty racks stay in place so a swapped block always has a home.
                box(x,y,0,.83,.83,.085,tile === target ? mint : empty);
                glyphs.get(tile).hidden = tile === board.placed;
                if (tile !== board.held && tile !== board.placed) {
                    box(x,y,.085,.70,.70,.33,gold);
                    label(tile,x,y,.43);
                }
            }
        }
        v.finish?.();
    }
    return {reset,draw};
}
