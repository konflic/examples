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
    return {cols, rows:5, tiles, slot, blocks, switchTile:{x:0,y:3,stand:true}, player:{x:Math.floor(cols/2), y:3, dx:0, dy:1},
        held:null, placed:null, wrong:false, solved:false};
}

function nearbyDeliveryTile(board) {
    if (board.solved) return;
    const p = board.player;
    const facing = t => t.x===p.x+p.dx && t.y===p.y+p.dy;
    const tile = board.tiles.find(t=>!t.hidden && facing(t));
    if (!tile && board.racks) return BlockStacks.target(board,p.x+p.dx,p.y+p.dy);
    const target = tile || board.blocks.find(facing);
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
    if (board.racks && board.placed && !board.wrong) return {step:'check',targets:[board.switchTile]};
    if (board.held) {
        if (board.held.rejected) return {step:'retry',targets:[board.held]};
        const targets = board.sorting ? board.tiles.filter(t=>!t.hidden && t.mark!=='correct' && t.text===board.held.text) : [board.slot];
        if (targets.length) return {step:'place',targets};
        const rack=board.racks?.find(r=>!Block.at(board.blocks,r.x,r.y));
        return {step:'return',targets:[rack || board.held]};
    }
    if (board.sorting ? !board.slot : board.placed && !board.wrong) {
        return {step:'check',targets:[board.switchTile]};
    }
    const targets = board.sorting
        ? [...board.blocks.filter(b=>!b.onTile && b.text===board.slot.text),
           ...board.tiles.filter(t=>t.block?.text===board.slot.text)]
        : board.blocks.filter(b=>b!==board.placed && !b.rejected);
    if (board.racks) {
        const tops=targets.map(t=>Block.at(board.blocks,t.x,t.y) || t);
        return {step:board.sorting && tops[0]!==targets[0] ? 'uncover' : 'pick',targets:[...new Set(tops)]};
    }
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
        const camera = zoom=>isometricBoard(canvas,cols,rows,cx,cy,.86,zoom);
        let v = view = camera(1);
        if (!v) return;
        const loose=board.racks ? BlockStacks.spots(board) : board.blocks;
        if (board.racks && !follow) {
            const zoom=BlockStacks.fit(board,loose,v,canvas.clientHeight);
            if (zoom<1) v=view=camera(zoom);
        }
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
        const actors = [...board.tiles.filter(t=>!t.hidden),...loose,board.player];
        if (pad.stack?.length) actors.push(pad);
        actors.sort((a,b)=>depth(a)-depth(b));
        for (const tile of actors) {
            const x = tile.x+.5, y = tile.y+.5;
            if (tile === board.player) {
                const rx = px+.5, ry = py+.5;
                v.shadow?.(rx,ry);
                drawBoardRobot(v,rx,ry,[tile.dx,tile.dy],board.held && (hands => {
                    if (board.racks) return board.held.draw(v,hands.x,hands.y,hands.z,gold,print);
                    hands.box(0,0,0,.54,.44,.155,gold);
                    label(board.held.text,hands.x,hands.y,hands.z+.155,.41,hands.yaw);
                }),Boolean(board.racks));
            } else if (board.tiles.includes(tile)) {
                const gap = tile === board.slot;
                let ink = gap ? (board.wrong ? coral : mint) : cream;
                if (board.sorting) ink = tile.mark==='correct' ? mint : tile.mark==='wrong' ? coral : cream;
                box(x,y,0,.94,.94,.12,gap ? mint : floor);
                const filled = board.sorting ? tile.block : gap ? board.placed : true;
                const paint = filled ? ink : empty;
                const lift = tile.mark==='wrong' ? jump : 0;
                if (filled && board.racks) {
                    (tile.fixed || filled).draw(v,x,y,.12+lift,paint,print);
                } else {
                    box(x,y,.12+lift,.84,.83,filled ? .24 : .055,paint);
                    if (board.sorting && !filled && !gap) continue;
                    const text = board.sorting ? tile.block?.text || '?' : gap ? board.placed?.text || '?' : tile.text;
                    label(text,x,y,(filled ? .36 : .175)+lift,text.length>1 ? .78 : .61);
                }
                const mark = board.sorting ? tile.mark : gap && (board.wrong ? 'wrong' : board.solved && 'correct');
                if (mark && (!board.sorting || tile.y===activeRow)) {
                    marker(tile,.76+lift,mark);
                }
            } else if (board.racks) {
                if (board.racks.length) box(x,y,0,.83,.83,BlockStacks.rackHeight,tile===target ? mint : empty);
                const highlight=tile===pad ? (board.wrong ? coral : mint) : tile===target && board.station && mint;
                BlockStacks.drawStack(v,print,board,tile,gold,highlight,empty);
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
            const above=board.racks ? BlockStacks.topZ(board,tile)+.42 : .84;
            marker(tile,tile.mark || (tile===board.slot && board.wrong) ? 1.5 : Math.max(.84,above),'guide');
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
    return {draw,tileAt,arrowAt,blockAt:(board,u,v)=>BlockStacks.hit(board,view,u,v)};
}

const deliveryEnglish = {
    hint:'Click a block, or use arrows / WASD and Space.', touchHint:'Tap a block, then the gap, then ✓.',
    help:'Hint', guide:{
        pick:'Choose a marked block to pick it up.',
        uncover:'Move the top letter to an empty rack to uncover the next letter.',
        place:'Select the marked space to place your block.',
        retry:'Return this number to its rack and try another.',
        return:'This block belongs in a later row. Select its rack to put it back.',
        check:'Select the ✓ pad to check your answer.'
    },
    take:'Pick up', stack:'Stack', put:'Place', back:'Return', swap:'Swap for', use:'Pick up / place', blank:'blank',
    controls:'Move the robot', directions:['Up','Left','Down','Right'], space:'Space', robot:'Robot', blocks:'Letter blocks', position:(x,y)=>'column '+x+', row '+y,
    check:'Check button'
};

function createDeliveryGame(onCheck, onPlace) {
    const byId = id => document.getElementById(id);
    const field = byId('playfield'), action = byId('interact'), instruction = byId('instruction');
    const scene = createDeliveryBoardView(field);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const help = document.createElement('button');
    help.type = 'button';
    help.className = 'delivery-help';
    help.setAttribute('aria-controls','controls-hint');
    let board, labels, robot, frame = 0, hint, misses, dismissed;
    function draw(now) {
        frame = 0;
        if (!board) return;
        const {x,y} = robot.position(now);
        const elapsed = now-board.checkedAt;
        const hopping = !reduced.matches && elapsed>=0 && elapsed<460;
        scene.draw(board,x,y,hopping ? .18*Math.sin(Math.PI*elapsed/460) : 0,hint);
        if (hopping || robot.moving) redraw();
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
        } else if (target && board.racks && held) {
            verb = labels.stack;
            symbol = held.text;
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
        instruction.textContent = message || (board.racks && placed && !board.wrong ? labels.ready : held ? labels.carrying(held.text.toUpperCase()) :
            board.sorting ? labels.prompt : board.wrong ? board.retryMessage || labels.retry : placed ? labels.ready : labels.prompt);
        const position = t => labels.position(t.x+1,t.y+1);
        field.setAttribute('aria-label',labels.robot+' · '+position(player));
        const loose = board.racks ? BlockStacks.spots(board).filter(t=>!t.empty).map(t=>
            BlockStacks.stack(board,t).map(b=>b.text).join(' ↑ ')+' · '+position(t)) :
            board.blocks.filter(b=>!b.onTile && b!==held && b!==placed).map(b=>b.text+' · '+position(b));
        const spelled = board.tiles.filter(t=>!t.hidden).map(t=>board.sorting ?
            (t.block?.text || labels.blank)+(t.mark ? ' '+t.mark : '') : t===slot ? placed?.text || labels.blank : t.text);
        byId('board-description').textContent = (spelled.length ? spelled.join(', ')+'. ' : '')+(slot ? labels.blank+' · '+position(slot)+'. ' : '')+
            labels.check+' · '+position(board.switchTile)+(board.switchTile.stack?.length ? ' · '+board.switchTile.stack.map(b=>b.text).join(', ') : '')+
            '. '+labels.blocks+' · '+loose.join('. ');
        redraw();
    }
    function move(direction,turnOnly=false) {
        if (board.solved || board.busy) return;
        if (robot.move(direction,{turnOnly}) && onPad() && readyToDeliver()) checkAnswer();
    }
    function interact() {
        if (board.solved || board.busy) return;
        const target = nearbyDeliveryTile(board);
        if (!target) return missedAction();
        setHint(false);
        if (target===board.switchTile) return checkAnswer();
        if (board.tiles.includes(target)) {
            if (onPlace) {
                update(onPlace(target));
                return;
            }
            if (board.racks) BlockStacks.exchange(board,target);
            else if (board.held) {
                board.placed = board.held;
                board.held = null;
            } else {
                board.held = board.placed;
                board.placed = null;
            }
            board.wrong = false;
        } else if (board.racks) {
            BlockStacks.move(board,target);
        } else {
            // A swapped block returns to its own rack.
            board.held = target === board.held ? null : target;
        }
        update();
    }
    function useAction() {
        robot.cancel();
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
        if (board.solved || board.busy) return;
        const arrow = hint && scene.arrowAt(u,v);
        if (arrow) return robot.approach(arrow);
        const [bx,by] = scene.tileAt(u,v,.415), [sx,sy] = scene.tileAt(u,v,.15);
        const block = board.racks ? scene.blockAt(board,u,v) :
            board.blocks.find(t=>!t.onTile && t!==board.placed && t.x===bx && t.y===by);
        const slot = board.tiles.find(t=>!t.hidden && t.x===sx && t.y===sy) ||
            board.tiles.find(t=>(t.block || (t===board.slot && board.placed)) && t.x===bx && t.y===by);
        const target = block || slot;
        const [gx,gy] = isPad(sx,sy) ? [sx,sy] : scene.tileAt(u,v,0);
        const pad = !target && isPad(gx,gy);
        if (!board.station && (target ? !canUseDeliveryTile(board,target) : pad && !readyToDeliver())) {
            robot.cancel();
            return missedAction();
        }
        if (target) return robot.approach(target);
        if (pad) return robot.approach(board.switchTile);
        const spot = board.racks && BlockStacks.target(board,gx,gy);
        if (spot) robot.approach(spot);
        else if (robot.canEnter(gx,gy)) robot.walkTo(gx,gy);
    }
    function arrive(target) {
        if (!target || board.solved || board.busy) return;
        if (target===board.switchTile && target.stand) {
            if (readyToDeliver()) checkAnswer();
        } else if (target.empty || nearbyDeliveryTile(board)===target) interact();
    }
    RobotBoard.bindKeys({
        move:(direction,event)=>move(direction,board.station && event.shiftKey),
        act:useAction, cancel:cancelTravel
    });
    action.onclick = () => { useAction(); focusBoard(); };
    const coarse = matchMedia('(pointer: coarse)');
    function showHint() {
        const el = byId('controls-hint');
        const text = hint ? labels.guide[hint.step] : coarse.matches ? labels.touchHint : labels.hint;
        if (el.textContent!==text) el.textContent = text;
    }
    coarse.addEventListener('change',showHint);
    enableBoardDirections(field,move);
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
        robot?.cancel();
    }
    new ResizeObserver(redraw).observe(field);
    enableThreeGrid(field,redraw);
    return {
        start(nextBoard,copy) {
            cancelTravel();
            board = nextBoard; labels = copy;
            robot = RobotBoard.create({
                cols:board.cols, rows:board.rows, player:board.player, reduced,
                objects:()=>[board.switchTile,...board.tiles,...(board.racks?.length ? board.racks : board.blocks)],
                onStep:()=>uiAudio.robotStep(Boolean(board.held)),
                onChange:update, onArrive:arrive,
                onBlocked() {
                    if (board.station) update('The path is blocked. Move a letter to clear the way.');
                }
            });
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
        walkToPad() { if (!board.busy && !board.solved) robot.approach(board.switchTile); },
        focusBoard, redraw, update
    };
}
