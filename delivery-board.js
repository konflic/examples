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
    if (board.solved) return;
    const p = board.player;
    if (board.station) return board.station.target(board,p.x+p.dx,p.y+p.dy);
    const facing = t => t.x===p.x+p.dx && t.y===p.y+p.dy;
    const target = board.tiles.find(t=>!t.hidden && facing(t)) || board.blocks.find(facing);
    if (target && canUseDeliveryTile(board,target)) return target;
}

function canUseDeliveryTile(board,tile) {
    if (board.tiles.includes(tile)) {
        if (board.sorting) return tile.mark!=='correct' && Boolean(board.held || tile.block);
        return tile===board.slot && Boolean(board.held || board.placed);
    }
    return !tile.onTile && tile!==board.placed && (!tile.rejected || tile===board.held);
}

// Show the action, leaving the choice of answer to the player.
function deliveryHint(board) {
    if (board.held) {
        if (board.held.rejected) return {step:'retry',targets:[board.held]};
        const targets = board.sorting ? board.tiles.filter(t=>!t.hidden && t.mark!=='correct' && t.text===board.held.text) : [board.slot];
        return targets.length ? {step:'place',targets} : {step:'return',targets:[board.held]};
    }
    if (board.sorting ? !board.slot : board.placed && !board.wrong) {
        return {step:'check',targets:[board.switchTile]};
    }
    const targets = board.sorting
        ? [...board.blocks.filter(b=>!b.onTile && b.text===board.slot.text),
           ...board.tiles.filter(t=>t.block?.text===board.slot.text)]
        : board.blocks.filter(b=>b!==board.placed && !b.rejected);
    return {step:'pick',targets};
}

function createDeliveryBoardView(canvas) {
    const floor = ['#829999','#657f80','#516c72'], alternate = ['#8ca3a1','#657f80','#516c72'];
    const cream = ['#fff0c9','#cfb78e','#b59c76'], gold = ['#ffd07c','#d9974d','#af753d'];
    const mint = ['#67d0ad','#489d87','#387969'], empty = ['#3b6365','#345355','#294448'];
    const coral = ['#ef766f','#b64f50','#964248'];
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
    // Screen-space symbols stay upright in both Canvas and Three.js.
    const markers = [], arrows = [];
    let view, used;
    function marker(tile,z,kind) {
        let el = markers[used++];
        if (!el) {
            el = document.createElement('span');
            el.setAttribute('aria-hidden','true');
            canvas.parentElement.append(el);
            markers.push(el);
        }
        const [x,y] = view.project(tile.x+.5,tile.y+.5,z);
        const size = Math.min(24,Math.max(12,view.scale*.55),view.scale*.95);
        el.className = 'delivery-mark '+kind;
        const symbol = kind==='guide' ? '↓' : kind==='correct' ? '✓' : '×';
        if (el.textContent!==symbol) el.textContent = symbol;
        el.style.cssText = 'left:'+x+'px;top:'+y+'px;font-size:'+size+'px';
        el.hidden = false;
        if (kind==='guide') arrows.push({tile,x,y:y-size*.56,radius:size*.6});
    }
    function draw(board, px, py, jump, hint) {
        // A hint may point outside the follow camera's field of view.
        const follow = board.camera==='follow' && !hint;
        const cols = follow ? Math.min(7,board.cols) : board.cols;
        const rows = follow ? Math.min(6,board.rows) : board.rows;
        const cx = Math.max(cols/2,Math.min(board.cols-cols/2,px+.5));
        const cy = Math.max(rows/2,Math.min(board.rows-rows/2,py+.5));
        const v = view = isometricBoard(canvas,cols,rows,cx,cy,.86);
        if (!v) return;
        used = 0;
        arrows.length = 0;
        const {box, surfaceImage} = v;
        // Reuse individual glyphs so an endless stream of numbers needs only ten digit textures.
        function label(text,x,y,z,size,yaw=0) {
            const art = board.art?.get(text);
            if (art) {
                surfaceImage(art.complete && art.naturalWidth ? art : print(text),x,y,z,size,yaw);
                return;
            }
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
        if (board.station) {
            board.station.draw(v,sx,sy,board);
        } else {
            const pressed = Math.abs(px-pad.x)+Math.abs(py-pad.y)<.45;
            const ready = board.canConfirm || (board.placed && !board.wrong);
            const cap = pressed ? .028 : .105;
            box(sx,sy,0,.91,.91,.035,switchBase);
            box(sx,sy,.035,.76,.76,cap,ready ? switchOn : switchOff);
            surfaceImage(print('✓'),sx,sy,.035+cap,.52);
        }
        const target = nearbyDeliveryTile(board);
        const activeRow = board.sorting && board.tiles[board.solved ? board.tiles.length-1 : board.rowStart].y;
        const depth = tile => tile === board.player ? v.depth(px,py) : v.depth(tile.x,tile.y);
        const actors = [...board.tiles.filter(t=>!t.hidden),...board.blocks,board.player].sort((a,b) => depth(a)-depth(b));
        for (const tile of actors) {
            const x = tile.x+.5, y = tile.y+.5;
            if (tile === board.player) {
                const rx = px+.5, ry = py+.5;
                v.shadow?.(rx,ry);
                drawBoardRobot(v,rx,ry,[tile.dx,tile.dy],board.held && (hands => {
                    hands.box(0,0,0,.54,.44,.155,gold);
                    label(board.held.text,hands.x,hands.y,hands.z+.155,.41,hands.yaw);
                }));
            } else if (board.tiles.includes(tile)) {
                const gap = tile === board.slot;
                let ink = gap ? (board.wrong ? coral : mint) : cream;
                if (board.sorting) ink = tile.mark==='correct' ? mint : tile.mark==='wrong' ? coral : cream;
                box(x,y,0,.94,.94,.12,gap ? mint : floor);
                const filled = board.sorting ? tile.block : gap ? board.placed : true;
                const paint = filled ? ink : empty;
                const lift = tile.mark==='wrong' ? jump : 0;
                box(x,y,.12+lift,.84,.83,filled ? .24 : .055,paint);
                if (board.sorting && !filled && !gap) continue;
                const text = board.sorting ? tile.block?.text || '?' : gap ? board.placed?.text || '?' : tile.text;
                label(text,x,y,(filled ? .36 : .175)+lift,text.length>1 ? .78 : .61);
                const mark = board.sorting ? tile.mark : gap && (board.wrong ? 'wrong' : board.solved && 'correct');
                if (mark && (!board.sorting || tile.y===activeRow)) {
                    marker(tile,.76+lift,mark);
                }
            } else if (board.station) {
                box(x,y,0,.77,.77,.415,tile===target ? mint : gold);
                label(tile.text,x,y,.415,.58);
            } else {
                // Empty racks stay in place so a swapped block always has a home.
                box(x,y,0,.83,.83,.085,tile === target ? mint : empty);
                if (!tile.onTile && tile !== board.held && tile !== board.placed) {
                    box(x,y,.085,.70,.70,.33,tile.rejected ? coral : gold);
                    label(tile.text,x,y,.415,tile.text.length>1 ? .67 : .56);
                }
            }
        }
        if (hint) for (const tile of hint.targets) {
            marker(tile,tile.mark || (tile===board.slot && board.wrong) ? 1.5 : .84,'guide');
        }
        for (let i=used;i<markers.length;i++) markers[i].hidden = true;
        v.finish?.();
    }
    function tileAt(u,v,z=0) {
        if (!view) return [];
        const origin = view.project(0,0,0), top = view.project(0,0,z);
        return view.ground(u+origin[0]-top[0],v+origin[1]-top[1]).map(Math.floor);
    }
    function arrowAt(u,v) {
        return arrows.find(a=>Math.hypot(u-a.x,v-a.y)<=a.radius)?.tile;
    }
    return {draw,tileAt,arrowAt};
}

const deliveryEnglish = {
    hint:'Click a block, or use arrows / WASD and Space.', touchHint:'Tap a block, then the gap, then ✓.',
    help:'Hint', guide:{
        pick:'Choose a marked block to pick it up.',
        place:'Select the marked space to place your block.',
        retry:'Return this number to its rack and try another.',
        return:'This block belongs in a later row. Select its rack to put it back.',
        check:'Select the ✓ pad to check your answer.'
    },
    take:'Pick up', put:'Place', back:'Return', swap:'Swap for', use:'Pick up / place', blank:'blank',
    controls:'Move the robot', directions:['Up','Left','Down','Right'], space:'Space', robot:'Robot', blocks:'Letter blocks', position:(x,y)=>'column '+x+', row '+y,
    check:'Check button'
};

function createDeliveryGame(onCheck, onPlace) {
    const byId = id => document.getElementById(id);
    const field = byId('playfield'), action = byId('interact'), instruction = byId('instruction');
    const scene = createDeliveryBoardView(field);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const directions = {up:[0,-1], down:[0,1], left:[-1,0], right:[1,0]};
    const keys = {arrowup:'up', w:'up', arrowdown:'down', s:'down', arrowleft:'left', a:'left', arrowright:'right', d:'right'};
    const physicalKeys = {KeyW:'up', KeyS:'down', KeyA:'left', KeyD:'right'};
    const help = document.createElement('button');
    help.type = 'button';
    help.className = 'delivery-help';
    help.setAttribute('aria-controls','controls-hint');
    let board, labels, motion, frame = 0, travelTimer, hint, misses, dismissed;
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
        const elapsed = now-board.checkedAt;
        const hopping = !reduced.matches && elapsed>=0 && elapsed<460;
        scene.draw(board,x,y,hopping ? .18*Math.sin(Math.PI*elapsed/460) : 0,hint);
        if (hopping) redraw();
    }
    function redraw() { if (!frame) frame = requestAnimationFrame(draw); }

    function isPad(x,y) {
        return x===board.switchTile.x && y===board.switchTile.y;
    }
    function onPad() {
        return isPad(board.player.x,board.player.y);
    }
    function readyToDeliver() {
        return board.canConfirm || (board.placed && !board.wrong);
    }
    function setHint(show) {
        misses = 0;
        dismissed = false;
        hint = show ? deliveryHint(board) : null;
        help.setAttribute('aria-pressed',String(!!hint));
        showHint();
        redraw();
    }
    help.onclick = () => {
        setHint(!hint);
        dismissed = !hint;
        field.focus({preventScroll:true});
    };
    function missedAction() {
        if (!board.station && !hint && !dismissed && ++misses>=2) setHint(true);
    }
    function update(message) {
        const {player,slot,held,placed,solved} = board;
        const target = nearbyDeliveryTile(board);
        let verb = labels.use, symbol = '';
        if (target===board.switchTile) {
            verb = labels.check;
        } else if (target?.empty) {
            verb = labels.put;
            symbol = held.text;
        } else if (target && board.tiles.includes(target)) {
            verb = held ? labels.put : labels.take;
            symbol = (held || target.block || placed).text;
        } else if (target) {
            verb = held === target ? labels.back : held ? labels.swap : labels.take;
            symbol = target.text;
        }
        const checking = board.canConfirm && onPad();
        byId('action-label').textContent = checking ? labels.check : (verb+' '+symbol.toUpperCase()).trim();
        action.disabled = solved || board.busy || (!target && !checking);
        byId('directions').hidden = solved;
        byId('controls-hint').hidden = solved;
        help.hidden = solved;
        action.hidden = solved;
        instruction.textContent = message || (held ? labels.carrying(held.text.toUpperCase()) :
            board.sorting ? labels.prompt : board.wrong ? board.retryMessage || labels.retry : placed ? labels.ready : labels.prompt);
        const position = t => labels.position(t.x+1,t.y+1);
        field.setAttribute('aria-label',labels.robot+' · '+position(player));
        const spelled = board.tiles.filter(t=>!t.hidden).map(t=>board.sorting ?
            (t.block?.text || labels.blank)+(t.mark ? ' '+t.mark : '') : t===slot ? placed?.text || labels.blank : t.text);
        byId('board-description').textContent = (spelled.length ? spelled.join(', ')+'. ' : '')+(slot ? labels.blank+' · '+position(slot)+'. ' : '')+
            labels.check+' · '+position(board.switchTile)+'. '+labels.blocks+' · '+board.blocks.filter(b=>!b.onTile && b!==held && b!==placed).map(b=>b.text+' · '+position(b)).join('. ');
        redraw();
    }
    function canEnter(x,y) {
        if (board.station && isPad(x,y)) return false;
        const occupied = tile => !tile.hidden && tile.x===x && tile.y===y;
        return x>=0 && x<board.cols && y>=0 && y<board.rows && !board.tiles.some(occupied) && !board.blocks.some(occupied);
    }
    function move(direction,{turnOnly=false,autoCheck=true}={}) {
        if (board.solved || board.busy) return;
        const p = board.player, [dx,dy] = directions[direction];
        p.dx = dx; p.dy = dy;
        const x = p.x+dx, y = p.y+dy;
        if (!turnOnly && canEnter(x,y)) {
            motion = reduced.matches ? null : {x:p.x,y:p.y,start:performance.now()};
            p.x = x; p.y = y;
            uiAudio.robotStep(Boolean(board.held));
            if (autoCheck && onPad() && readyToDeliver()) {
                checkAnswer();
                return;
            }
        }
        update();
    }
    function interact() {
        if (board.solved || board.busy) return;
        const target = nearbyDeliveryTile(board);
        if (!target) return missedAction();
        setHint(false);
        if (board.station) {
            if (target===board.switchTile) return checkAnswer();
            onPlace(target);
        } else if (board.tiles.includes(target)) {
            if (onPlace) {
                update(onPlace(target));
                return;
            }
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
    function useAction() {
        clearTimeout(travelTimer);
        if (board.busy || board.solved) return;
        if (board.canConfirm && onPad()) checkAnswer(); else interact();
    }
    function checkAnswer() {
        if (board.station) return onCheck(board);
        setHint(false);
        if (board.placed) {
            board.solved = board.placed.text === board.slot.text;
            board.wrong = !board.solved;
        }
        const message = onCheck(board);
        if (!board.wrong) uiAudio.success();
        else { board.retryMessage = message; uiAudio.error(); field.focus({preventScroll:true}); }
        update(message || labels.retry);
    }
    function focusBoard() {
        const menu = byId('game-menu');
        if (menu?.matches(':popover-open')) menu.hidePopover();
        field.focus({preventScroll:true});
    }
    // Taps walk the same open aisles as the arrow keys.
    function walkToTile(u,v) {
        const arrow = hint && scene.arrowAt(u,v);
        if (arrow) return walkTo(arrow.x,arrow.y,arrow===board.switchTile ? null : arrow);
        const [bx,by] = scene.tileAt(u,v,.415), [sx,sy] = scene.tileAt(u,v,.15);
        const block = board.blocks.find(t=>!t.onTile && t!==board.placed && t.x===bx && t.y===by);
        const slot = board.tiles.find(t=>!t.hidden && t.x===sx && t.y===sy) ||
            board.tiles.find(t=>(t.block || (t===board.slot && board.placed)) && t.x===bx && t.y===by);
        const target = block || slot;
        const [gx,gy] = isPad(sx,sy) ? [sx,sy] : scene.tileAt(u,v,0);
        const pad = !target && isPad(gx,gy);
        if (!board.station && (target ? !canUseDeliveryTile(board,target) : pad && !readyToDeliver())) {
            clearTimeout(travelTimer);
            return missedAction();
        }
        if (board.station && !target) {
            const spot = board.station.target(board,gx,gy);
            if (spot && spot!==board.switchTile) return walkTo(gx,gy,spot);
        }
        walkTo(target?.x ?? gx,target?.y ?? gy,target);
    }
    function walkTo(x,y,target) {
        clearTimeout(travelTimer);
        if (board.solved || board.busy) return;
        // Both the screen and the platform use the same adjacent approach as a block.
        if (board.station && isPad(x,y)) target = board.switchTile;
        if (!target && isPad(x,y) && onPad() && readyToDeliver()) {
            checkAnswer();
            return;
        }
        if (!target && !canEnter(x,y)) return;
        const start = board.player.y*board.cols+board.player.x, queue = [start];
        const paths = new Map([[start,null]]);
        for (const cell of queue) {
            const cx=cell%board.cols, cy=Math.floor(cell/board.cols);
            if (Math.abs(cx-x)+Math.abs(cy-y)===(target ? 1 : 0)) {
                const steps=[];
                for (let at=cell; at!==start; at=paths.get(at).from) steps.push(paths.get(at).direction);
                const originalSlot = board.slot;
                function arrive() {
                    if (!target || board.busy || board.solved || board.slot!==originalSlot) return;
                    const dx=x-board.player.x, dy=y-board.player.y;
                    const turn=board.player.dx!==dx || board.player.dy!==dy;
                    board.player.dx=dx; board.player.dy=dy;
                    update();
                    function useTarget() { if (target.empty || nearbyDeliveryTile(board)===target) interact(); }
                    if (turn && !reduced.matches) travelTimer=setTimeout(useTarget,120);
                    else useTarget();
                }
                // Only an explicit trip to the pad should submit an answer.
                const submit = !target && isPad(x,y);
                const step = ()=>move(steps.pop(),{autoCheck:submit});
                function advance() {
                    if (!steps.length || board.busy || board.solved || board.slot!==originalSlot) { arrive(); return; }
                    step();
                    travelTimer=setTimeout(advance,100);
                }
                if (reduced.matches) {
                    while (steps.length && !board.busy && !board.solved && board.slot===originalSlot) step();
                    arrive();
                } else advance();
                return;
            }
            for (const [direction,[dx,dy]] of Object.entries(directions)) {
                const nx=cx+dx, ny=cy+dy, next=ny*board.cols+nx;
                if (paths.has(next) || !canEnter(nx,ny)) continue;
                paths.set(next,{from:cell,direction}); queue.push(next);
            }
        }
        if (board.station) update('The path is blocked. Move a letter to clear the way.');
    }
    document.addEventListener('keydown', e => {
        if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.isComposing ||
            e.target.closest('input, select, textarea, .collection-bar')) return;
        const direction = keys[e.key.toLowerCase()] || physicalKeys[e.code];
        if (direction) { e.preventDefault(); clearTimeout(travelTimer); move(direction,{turnOnly:board.station && e.shiftKey}); }
        else if (e.code==='Space' || e.key===' ') {
            if (e.target.closest('button,summary,a')) return;
            e.preventDefault();
            if (!e.repeat) useAction();
        }
    });
    action.onclick = () => { useAction(); focusBoard(); };
    const coarse = matchMedia('(pointer: coarse)');
    function showHint() {
        const el = byId('controls-hint');
        const text = hint ? labels.guide[hint.step] : coarse.matches ? labels.touchHint : labels.hint;
        if (el.textContent!==text) el.textContent = text;
    }
    coarse.addEventListener('change',showHint);
    enableBoardDirections(field,direction => { clearTimeout(travelTimer); move(direction); });
    let tap;
    field.addEventListener('pointerdown',e => {
        if (e.isPrimary && e.button===0) tap=[e.clientX,e.clientY];
    });
    field.addEventListener('pointercancel',() => { tap=null; });
    field.addEventListener('pointerup',e => {
        if (!tap || !e.isPrimary) return;
        if (!board.solved && Math.hypot(e.clientX-tap[0],e.clientY-tap[1])<12) {
            const rect=field.getBoundingClientRect();
            walkToTile(e.clientX-rect.left,e.clientY-rect.top);
        }
        tap=null;
    });
    function cancelTravel() {
        tap = null;
        clearTimeout(travelTimer);
    }
    window.addEventListener('blur',cancelTravel);
    document.addEventListener('visibilitychange',()=>{ if (document.hidden) cancelTravel(); });
    new ResizeObserver(redraw).observe(field);
    enableThreeGrid(field,redraw);
    return {
        start(nextBoard,copy) {
            cancelTravel();
            board = nextBoard; labels = copy; motion = null;
            if (!board.station) {
                if (!help.isConnected) {
                    help.innerHTML = '<img src="pictures/delivery-guide.png" alt="" width="50" height="50"><span></span>';
                    instruction.closest('.delivery-mission').append(help);
                }
                help.querySelector('span').textContent = labels.help;
                byId('controls-hint').setAttribute('aria-live','polite');
            }
            setHint(false);
            update();
        },
        walkToPad() { walkTo(board.switchTile.x,board.switchTile.y); },
        focusBoard, redraw, update
    };
}
