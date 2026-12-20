'use strict';

(() => {
    const byId=id=>document.getElementById(id);
    const requested=new URLSearchParams(location.search).get('game');
    if (requested === 'words') {
        location.replace('index.html#words');
        return;
    }
    if (requested === 'museum') {
        location.replace('index.html');
        return;
    }
    const game=plankPatrol;
    const canvas=byId('board'), panel=byId('objects'), room=byId('room');
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    document.title=byId('title').textContent=game.title;
    byId('intro').textContent=game.intro;
    canvas.setAttribute('aria-label',game.title+'. Tap an object to walk to it and use it. Arrow keys or WASD move. Face a plank and press Space to pick it up.');

    let state, player, targets=[], hitBoxes=[], view, undoStack=[];
    let frame=0, robot, queuedTarget=null;
    const campaign=createPuzzleCampaign({
        levels:game.levels,storageKey:'board-adventure-planks-v1',focusBoard:()=>canvas.focus({preventScroll:true}),
        loadLevel(level) {
            stop(); state=game.create(level); player={x:state.start[0],y:state.start[1],dx:0,dy:1};
            setupRobot();
            undoStack=[];
            room.textContent=game.tip(state); refresh();
        },
        undo() {
            if (!undoStack.length) return;
            stop();
            ({state,player}=undoStack.pop());
            setupRobot();
            room.textContent='Last action undone.'; refresh();
        }
    });
    function refresh() {
        targets=game.objects(state);
        byId('mission').textContent=game.mission(state);
        const ids=new Set();
        for (const o of targets) {
            ids.add(o.id);
            let button=byId('action-'+o.id);
            if (!button) {
                button=document.createElement('button'); button.type='button'; button.id='action-'+o.id;
                button.onclick=()=>approach(o.id);
                panel.append(button);
            }
            button.textContent=o.label;
            button.disabled=Boolean(state.won);
            if (o.selected!==undefined) button.setAttribute('aria-pressed',String(o.selected));
        }
        for (const button of [...panel.children]) if (!ids.has(button.id.slice(7))) button.remove();
        campaign.update(undoStack.length>0,Boolean(state.won));
        requestDraw();
    }
    function setupRobot() {
        robot=RobotBoard.create({
            cols:state.width, rows:state.height, player, reduced, stepMs:105,
            objects:()=>targets,
            floor:(x,y)=>game.tile(state,x,y)!=='water',
            onStep:()=>uiAudio.robotStep(state.held!==null),
            onChange:requestDraw, onBlocked:blocked, onArrive:arrive
        });
    }
    function stop() {
        robot?.cancel();
        queuedTarget=null;
    }
    function blocked() {
        room.textContent='Finish the bridge before crossing the river.';
    }
    function approach(id) {
        if (state.won) return;
        const target=targets.find(item=>item.id===id);
        if (!target) return;
        if (robot.destination) {
            if (id!==robot.destination.id) queuedTarget=id;
            return;
        }
        robot.approach(target);
    }
    function arrive(target) {
        const flag=targets.find(o=>o.id==='flag' && o.x===player.x && o.y===player.y);
        const id=target?.id || flag?.id, queued=queuedTarget;
        queuedTarget=null;
        if (id) interact(id);
        if (queued) approach(queued);
    }
    function interact(id) {
        const o=targets.find(item=>item.id===id);
        if (!o || state.won) return;
        const before={state:structuredClone(state),player:structuredClone(player)};
        const result=game.act(state,id);
        if (result.changed!==false) undoStack.push(before);
        room.textContent=result.text;
        refresh();
        if (state.won) celebrateWin(result.text);
    }

    function sceneDecor() {
        return [{x:state.width-1.08,y:-.36,art:'tree'},{x:state.width-1.28,y:.36,art:'tree'}];
    }
    function draw(now) {
        frame=0;
        if (!state) return;
        view=isometricBoard(canvas,state.width,state.height,state.width/2,state.height/2,.92);
        if (!view) return;
        drawAdventureGround(view,game,state);
        const {x:px,y:py}=robot.position(now);
        const objects=[...sceneDecor(),...targets,{x:px,y:py,art:'robot'}];
        objects.sort((a,b)=>view.depth(a.x,a.y)-view.depth(b.x,b.y) || Number(a.art==='robot')-Number(b.art==='robot'));
        hitBoxes=[];
        for (const o of objects) {
            if (view.shadow) {
                view.shadow(o.x+.54,o.y+.57);
            } else {
                const [sx,sy]=view.project(o.x+.54,o.y+.57,.015), ctx=view.ctx;
                ctx.beginPath();ctx.ellipse(sx,sy,view.scale*.31,view.scale*.12,.16,0,Math.PI*2);
                ctx.fillStyle='#283c4628';ctx.fill();
            }
            if (o.art==='robot') {
                const carried=game.carried(state);
                drawBoardRobot(view,px+.5,py+.5,[player.dx,player.dy],carried && (hands => {
                    const length=.32+.115*state.stock[state.held];
                    hands.box(0,0,0,length,.22,.095,adventureColors.wood);
                    for (let i=0;i<state.stock[state.held];i++) hands.box(-length/2+length*(i+.5)/state.stock[state.held],
                        0,.095,.035,.19,.012,adventureColors.cream);
                }));
                if (carried) adventureBadge(view,px+.5,py+.5,1.18,carried,true);
                continue;
            }
            drawAdventureProp(view,o);
            if (!o.id) continue;
            const top=.65;
            const [u,v]=view.project(o.x+.5,o.y+.5,top*.53);
            hitBoxes.push({id:o.id,u,v,w:view.scale*.8,h:Math.max(21,view.scale*top)});
            if (o.badge) {
                const [u,v,w,h]=adventureBadge(view,o.x+.5,o.y+.5,top,o.badge,o.selected);
                hitBoxes.push({id:o.id,u,v,w:w+5,h:h+5});
            }
        }
        view.finish?.();
        if (robot.moving) requestDraw();
    }
    function requestDraw() { if (!frame) frame=requestAnimationFrame(draw); }

    canvas.addEventListener('click',event=>{
        if (!view || state.won) return;
        const rect=canvas.getBoundingClientRect(), u=event.clientX-rect.left,v=event.clientY-rect.top;
        const hit=hitBoxes.slice().reverse().find(h=>Math.abs(h.u-u)<=h.w/2 && Math.abs(h.v-v)<=h.h/2);
        if (hit) { approach(hit.id);return; }
        const [x,y]=view.ground(u,v).map(Math.floor);
        if (x<0 || y<0 || x>=state.width || y>=state.height) return;
        stop();
        robot.walkTo(x,y);
    });
    RobotBoard.bindKeys({
        active:()=>!state.won, enter:true, cancel:stop,
        move(direction,event) {
            if (event.repeat && robot.moving) return;
            stop();
            if (robot.move(direction)) arrive(null);
            else if (!targets.some(o=>o.x===player.x+player.dx && o.y===player.y+player.dy)) blocked();
        },
        act() {
            stop();
            const near=targets.find(o=>o.x===player.x+player.dx && o.y===player.y+player.dy) ||
                targets.find(o=>o.stand && o.x===player.x && o.y===player.y);
            if (near) approach(near.id); else room.textContent='Face a plank or stand on a bridge post to use it.';
        }
    });
    new ResizeObserver(requestDraw).observe(canvas);
    campaign.restart();
    enableThreeGrid(canvas, requestDraw);
})();
