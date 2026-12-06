'use strict';

function makeDeliveryBoard(symbols, missing, choices, random = Math.random) {
    const cols = Math.max(6, symbols.length, choices.length);
    const start = Math.floor((cols-symbols.length)/2);
    const tiles = symbols.map((text,i) => ({x:start+i,y:0,text}));
    const slot = tiles[missing];
    const front = Math.floor(random() * 2);
    // The middle aisle stays open, for every arrangement of the racks.
    const blocks = choices.map((text, i) => ({
        x:Math.floor((i + .5) * cols / choices.length), y:(i + front) % 2 ? 2 : 4, text
    }));
    return {cols, rows:5, tiles, slot, blocks, switchTile:{x:0,y:3}, player:{x:Math.floor(cols/2), y:3, dx:0, dy:1},
        held:null, placed:null, wrong:false, solved:false};
}

function nearbyDeliveryTile(board) {
    const p = board.player;
    const available = board.blocks.filter(b => b !== board.placed && (!b.rejected || b===board.held));
    if (board.held || board.placed) available.unshift(board.slot);
    const near = available.filter(b => Math.abs(b.x-p.x) + Math.abs(b.y-p.y) === 1);
    return near.find(b => b.x === p.x+p.dx && b.y === p.y+p.dy) || near[0];
}

function createDeliveryBoardView(canvas) {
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
        // Reuse individual glyphs so an endless stream of numbers needs only ten digit textures.
        function label(text,x,y,z,size,yaw=0) {
            const chars = [...text.toUpperCase()];
            const step = size/chars.length;
            chars.forEach((c,i) => {
                const offset = (i-(chars.length-1)/2)*step;
                surfaceImage(print(c),x+offset*Math.cos(yaw),y-offset*Math.sin(yaw),z,step,yaw,size);
            });
        }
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
        const target = nearbyDeliveryTile(board);
        const depth = tile => tile === board.player ? v.depth(px,py) : v.depth(tile.x,tile.y);
        const actors = [...board.tiles,...board.blocks,board.player].sort((a,b) => depth(a)-depth(b));
        for (const tile of actors) {
            const x = tile.x+.5, y = tile.y+.5;
            if (tile === board.player) {
                const rx = px+.5, ry = py+.5;
                v.shadow?.(rx,ry);
                drawBoardRobot(v,rx,ry,[tile.dx,tile.dy],board.held && (hands => {
                    hands.box(0,0,0,.54,.44,.155,gold);
                    label(board.held.text,hands.x,hands.y,hands.z+.155,.41,hands.yaw);
                }));
            } else if (tile.y === 0) {
                const gap = tile === board.slot;
                const ink = gap ? (board.wrong ? coral : mint) : cream;
                box(x,y,0,.94,.94,.12,gap ? mint : floor);
                const filled = !gap || board.placed;
                box(x,y,.12,.84,.83,filled ? .24 : .055,filled ? ink : empty);
                const text = gap ? board.placed?.text || '?' : tile.text;
                label(text,x,y,filled ? .36 : .175,text.length>1 ? .78 : .61);
            } else {
                // Empty racks stay in place so a swapped block always has a home.
                box(x,y,0,.83,.83,.085,tile === target ? mint : empty);
                if (tile !== board.held && tile !== board.placed) {
                    box(x,y,.085,.70,.70,.33,tile.rejected ? coral : gold);
                    label(tile.text,x,y,.415,tile.text.length>1 ? .67 : .56);
                }
            }
        }
        v.finish?.();
    }
    return {draw};
}

const deliveryEnglish = {
    hint:'Arrows or WASD to move · Space to pick up or place', touchHint:'Swipe or use the arrows to move. Tap the action to pick up or place.',
    take:'Pick up', put:'Place', back:'Return', swap:'Swap for', use:'Pick up / place', blank:'blank',
    controls:'Move the robot', directions:['Up','Left','Down','Right'], space:'Space', robot:'Robot', blocks:'Letter blocks', position:(x,y)=>'column '+x+', row '+y,
    check:'Check button'
};

function createDeliveryGame(onCheck) {
    const byId = id => document.getElementById(id);
    const field = byId('playfield'), action = byId('interact'), instruction = byId('instruction');
    const scene = createDeliveryBoardView(field);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const directions = {up:[0,-1], down:[0,1], left:[-1,0], right:[1,0]};
    const keys = {arrowup:'up', w:'up', arrowdown:'down', s:'down', arrowleft:'left', a:'left', arrowright:'right', d:'right'};
    const physicalKeys = {KeyW:'up', KeyS:'down', KeyA:'left', KeyD:'right'};
    let board, labels, motion, frame = 0;
    function draw(now) {
        frame = 0;
        if (!board) return;
        const p = board.player;
        let x = p.x, y = p.y;
        if (motion) {
            const t = Math.min(1,(now-motion.start)/100);
            x = motion.x+(p.x-motion.x)*t; y = motion.y+(p.y-motion.y)*t;
            if (t < 1) redraw(); else motion = null;
        }
        scene.draw(board,x,y);
    }
    function redraw() { if (!frame) frame = requestAnimationFrame(draw); }

    function update(message) {
        const {player,slot,held,placed,solved} = board;
        const target = nearbyDeliveryTile(board);
        let verb = labels.use, symbol = '';
        if (target === slot) {
            verb = held ? labels.put : labels.take;
            symbol = (held || placed).text;
        } else if (target) {
            verb = held === target ? labels.back : held ? labels.swap : labels.take;
            symbol = target.text;
        }
        byId('action-label').textContent = (verb+' '+symbol.toUpperCase()).trim();
        action.disabled = !target || solved;
        byId('directions').hidden = solved;
        byId('controls-hint').hidden = solved;
        action.hidden = solved;
        instruction.textContent = message || (held ? labels.carrying(held.text.toUpperCase()) :
            board.wrong ? labels.retry : placed ? labels.ready : labels.prompt);
        const position = t => labels.position(t.x+1,t.y+1);
        field.setAttribute('aria-label',labels.robot+' · '+position(player));
        const spelled = board.tiles.map(t=>t===slot ? placed?.text || labels.blank : t.text);
        byId('board-description').textContent = spelled.join(', ')+'. '+labels.blank+' · '+position(slot)+'. '+
            labels.check+' · '+position(board.switchTile)+'. '+labels.blocks+' · '+board.blocks.filter(b=>b!==held && b!==placed).map(b=>b.text+' · '+position(b)).join('. ');
        redraw();
    }
    function move(direction) {
        if (board.solved) return;
        const p = board.player, [dx,dy] = directions[direction];
        p.dx = dx; p.dy = dy;
        const x = p.x+dx, y = p.y+dy;
        const occupied = tile => tile.x===x && tile.y===y;
        if (x>=0 && x<board.cols && y>=0 && y<board.rows && !board.tiles.some(occupied) && !board.blocks.some(occupied)) {
            motion = reduced.matches ? null : {x:p.x,y:p.y,start:performance.now()};
            p.x = x; p.y = y;
            uiAudio.robotStep(Boolean(board.held));
            if (x===board.switchTile.x && y===board.switchTile.y && board.placed && !board.wrong) {
                checkAnswer();
                return;
            }
        }
        update();
    }
    function interact() {
        if (board.solved) return;
        const target = nearbyDeliveryTile(board);
        if (!target) return;
        if (target === board.slot) {
            if (board.held) {
                board.placed = board.held;
                board.held = null;
            } else {
                board.held = board.placed;
                board.placed = null;
            }
            board.wrong = false;
        } else {
            // A swapped block returns to its own rack.
            board.held = target === board.held ? null : target;
        }
        update();
    }
    function checkAnswer() {
        board.solved = board.placed.text === board.slot.text;
        board.wrong = !board.solved;
        const message = onCheck(board);
        if (board.solved) uiAudio.success();
        else { uiAudio.error(); field.focus({preventScroll:true}); }
        update(message || labels.retry);
    }
    function focusBoard() {
        const menu = byId('game-menu');
        if (menu?.matches(':popover-open')) menu.hidePopover();
        field.focus({preventScroll:true});
    }
    document.addEventListener('keydown', e => {
        if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.isComposing ||
            e.target.closest('input, select, textarea, .collection-bar')) return;
        const direction = keys[e.key.toLowerCase()] || physicalKeys[e.code];
        if (direction) { e.preventDefault(); move(direction); }
        else if (e.code==='Space' || e.key===' ') {
            if (e.target.closest('button,summary,a')) return;
            e.preventDefault();
            if (!e.repeat) interact();
        }
    });
    action.onclick = () => { interact(); focusBoard(); };
    const coarse = matchMedia('(pointer: coarse)');
    function showHint() { byId('controls-hint').textContent = coarse.matches ? labels.touchHint : labels.hint; }
    coarse.addEventListener('change',showHint);
    enableBoardDirections(field,move);
    new ResizeObserver(redraw).observe(field);
    enableThreeGrid(field,redraw);
    return {
        start(nextBoard,copy) {
            board = nextBoard; labels = copy; motion = null;
            showHint(); update();
        },
        focusBoard
    };
}
