'use strict';

(() => {
    const byId=id=>document.getElementById(id);
    const query=new URLSearchParams(location.search);
    const kind=['planks','words','museum'].includes(query.get('game')) ? query.get('game') : 'planks';
    let lang=query.get('lang');
    if (!lang) {
        try { lang=localStorage.getItem('word-island-language'); } catch { /* Optional preference. */ }
    }
    const game=kind==='words' ? makeWordIsland(lang==='ru'?'ru':'en') : kind==='museum' ? museumMixup : plankPatrol;
    const ru=game.lang==='ru';
    const canvas=byId('board'), panel=byId('objects'), room=byId('room');
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    document.title=byId('title').textContent=game.title;
    document.body.dataset.game=kind;
    document.documentElement.lang=ru?'ru':'en';
    byId('intro').textContent=game.intro;
    canvas.setAttribute('aria-label',ru?'Остров. Стрелки или WASD — ходить, пробел — использовать предмет.':
        game.title+'. Tap an object to walk to it and use it. Arrow keys or WASD move. Space uses an adjacent object.');
    const controls=byId('controls');
    controls.querySelector('summary').textContent=ru?'Управление':'Controls';
    controls.querySelector('p').textContent=ru?'Нажми на предмет, чтобы подойти и использовать его. Стрелки или WASD — ходить, пробел — использовать предмет рядом.':
        'Tap an object or its button to walk over and use it. Arrow keys or WASD move. Space uses an object beside the robot.';
    if (kind==='words') {
        byId('language-field').hidden=false;
        byId('language-field').firstElementChild.textContent=ru?'Язык':'Language';
        byId('language').value=game.lang;
        byId('language').onchange=event=>{
            const url=new URL(location.href), value=event.target.value;
            url.searchParams.set('lang',value);
            try { localStorage.setItem('word-island-language',value); } catch { /* Optional preference. */ }
            location.assign(url);
        };
    }

    let state, player, targets=[], hitBoxes=[], view, undoStack=[];
    let frame=0, motion=null, route=[], arrival=null, queuedTarget=null, effect=null;
    const directions=[[1,0],[0,1],[-1,0],[0,-1]];
    const campaign=createPuzzleCampaign({
        levels:game.levels,storageKey:'board-adventure-'+kind+(game.lang?'-'+game.lang:'')+'-v1',
        boardActions:byId('board-actions'),focusBoard:()=>canvas.focus({preventScroll:true}),
        loadLevel(level) {
            stop(); state=game.create(level); player={x:state.start[0],y:state.start[1],facing:[0,1]};
            undoStack=[]; effect=null; byId('world').classList.remove('shuffle');
            room.textContent=game.tip(state); refresh();
        },
        undo() {
            if (!undoStack.length) return;
            stop(); effect=null; byId('world').classList.remove('shuffle');
            ({state,player}=undoStack.pop()); room.textContent=ru?'Действие отменено.':'Last action undone.'; refresh();
        }
    });
    if (ru) {
        byId('level-picker').parentNode.firstChild.textContent='Уровень ';
        byId('restart').textContent='Заново'; byId('undo').textContent='Отменить';
        panel.setAttribute('aria-label','Предметы на острове');
    }

    function refresh() {
        targets=game.objects(state);
        byId('world').classList.toggle('night',kind==='words' && state.level.kind==='light' && !state.open);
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
        if (ru) byId('next-level').textContent=Number(byId('level-picker').value)===game.levels.length-1 ? 'Играть дальше' : 'Дальше';
        requestDraw();
    }
    function stop() { motion=null; route=[]; arrival=null; queuedTarget=null; }
    function traversable(x,y) {
        if (x<0 || y<0 || x>=state.width || y>=state.height) return false;
        if (['ravine','water'].includes(game.tile(state,x,y))) return false;
        return !targets.some(o=>o.art==='pedestal' && o.x===x && o.y===y);
    }
    function pathTo(test) {
        const key=(x,y)=>y*state.width+x;
        const start=key(player.x,player.y), queue=[[player.x,player.y]], previous=new Map([[start,null]]);
        for (const [x,y] of queue) {
            if (test(x,y)) {
                const path=[]; let current=key(x,y);
                while (current!==start) {
                    path.push([current%state.width,Math.floor(current/state.width)]);
                    current=previous.get(current);
                }
                return path.reverse();
            }
            for (const [dx,dy] of directions) {
                const nx=x+dx,ny=y+dy,id=key(nx,ny);
                if (!traversable(nx,ny) || previous.has(id)) continue;
                previous.set(id,key(x,y));queue.push([nx,ny]);
            }
        }
        return null;
    }
    function blocked() {
        room.textContent=game.blocked || (kind==='planks'?'Finish the bridge before crossing the river.':'Walk around the pedestals to reach that spot.');
    }
    function approach(id) {
        if (state.won) return;
        const o=targets.find(item=>item.id===id);
        if (!o) return;
        if (motion && arrival) {
            if (id!==arrival) queuedTarget=id;
            return;
        }
        stop();
        const path=pathTo((x,y)=>Math.abs(x-o.x)+Math.abs(y-o.y)<=(o.stand?0:1) && (id!=='word' || x<=o.x));
        if (!path) { blocked();requestDraw();return; }
        travel(path,id);
    }
    function travel(path,id=null) {
        route=path;arrival=id;
        if (reduced.matches) {
            for (const [x,y] of route) advance(x,y);
            route=[];
        }
        nextStep(performance.now());
    }
    function advance(x,y) {
        player.facing=[x-player.x,y-player.y];player.x=x;player.y=y;
    }
    function nextStep(now) {
        if (route.length) {
            const [x,y]=route.shift();
            motion={fromX:player.x,fromY:player.y,start:now};advance(x,y);
        } else {
            motion=null;
            const onFlag=targets.find(o=>o.id==='flag' && o.x===player.x && o.y===player.y);
            const id=arrival || onFlag?.id, queued=queuedTarget; arrival=null; queuedTarget=null;
            if (id) interact(id);
            if (queued) approach(queued);
        }
        requestDraw();
    }
    function interact(id) {
        const o=targets.find(item=>item.id===id);
        if (!o || state.won) return;
        const before={state:structuredClone(state),player:structuredClone(player)};
        if (o.x!==player.x || o.y!==player.y) player.facing=[Math.sign(o.x-player.x),Math.sign(o.y-player.y)];
        const result=game.act(state,id);
        if (result.changed!==false) undoStack.push(before);
        room.textContent=result.text;
        if (result.effect==='shuffle') {
            byId('world').classList.remove('shuffle'); void byId('world').offsetWidth;
            byId('world').classList.add('shuffle');
        }
        effect=result.effect && !reduced.matches ? {name:result.effect,start:performance.now()} : null;
        refresh();
        if (state.won) celebrateWin();
        if (result.effect==='open' && state.level.kind==='water') {
            const trip=pathTo((x,y)=>x===5 && y===2);
            if (trip) travel(trip);
        }
    }

    function sceneDecor() {
        if (kind==='museum') return [1,3,5].map(x=>({x,y:-.42,art:'gallery'}));
        const props=[{x:state.width-1.08,y:-.36,art:'tree'},{x:state.width-1.28,y:.36,art:'tree'}];
        if (kind==='words') {
            const scene=state.level.kind;
            if (!['water','log','map','draw'].includes(scene)) props.push({x:4,y:2,art:'gate',open:state.open});
            if (scene==='light') props.push({x:4.7,y:1.55,art:'lamp'});
            if (scene==='wind') props.push({x:4.8,y:.7,art:'windmill',open:state.open});
            if (scene==='music') props.push({x:4.85,y:1.1,art:'bell'});
            if (!state.open && scene==='animal') props.push({x:4,y:2,art:'mouse'});
            if (!state.open && scene==='garden') props.push({x:4,y:2,art:'reeds'});
        }
        return props;
    }
    function draw(now) {
        frame=0;
        if (!state) return;
        if (motion && now-motion.start>=105) nextStep(now);
        view=isometricBoard(canvas,state.width,state.height,state.width/2,state.height/2,.92);
        if (!view) return;
        drawAdventureGround(view,game,state);
        const t=motion ? Math.min(1,Math.max(0,(now-motion.start)/105)) : 1;
        const px=motion ? motion.fromX+(player.x-motion.fromX)*t : player.x;
        const py=motion ? motion.fromY+(player.y-motion.fromY)*t : player.y;
        const decor=sceneDecor();
        if (kind==='words' && state.open && state.level.kind==='water') {
            decor.push({x:Math.min(4.65,Math.max(3.35,px)),y:2,art:'ferry',whale:ru});
        }
        const objects=[...decor,...targets,{x:px,y:py,art:'robot'}];
        objects.sort((a,b)=>view.depth(a.x,a.y)-view.depth(b.x,b.y) || Number(a.art==='robot')-Number(b.art==='robot'));
        hitBoxes=[];
        for (const o of objects) {
            if (!['gallery','gate','ferry'].includes(o.art)) {
                const [sx,sy]=view.project(o.x+.54,o.y+.57,.015), ctx=view.ctx;
                ctx.beginPath();ctx.ellipse(sx,sy,view.scale*.31,view.scale*.12,.16,0,Math.PI*2);
                ctx.fillStyle='#283c4628';ctx.fill();
            }
            if (o.art==='robot') {
                drawBoardRobot(view,px+.5,py+.5,player.facing);
                const carried=game.carried(state);
                if (carried) {
                    if (kind==='museum') drawCarriedExhibit(view,px+.72,py+.73,state.held);
                    if (kind==='planks') {
                        const length=.32+.115*state.stock[state.held];
                        view.box(px+.52,py+.78,.34,length,.18,.095,adventureColors.wood);
                        for (let i=0;i<state.stock[state.held];i++) view.box(px+.52-length/2+length*(i+.5)/state.stock[state.held],
                            py+.78,.435,.035,.16,.012,adventureColors.cream);
                    }
                    adventureBadge(view,px+.5,py+.5,1.08,carried,true);
                }
                continue;
            }
            drawAdventureProp(view,o);
            if (!o.id) continue;
            const top=o.art==='word'?1.26:o.art==='pedestal'?1.28:o.art==='letter'?.44:.65;
            const [u,v]=view.project(o.x+.5,o.y+.5,top*.53);
            hitBoxes.push({id:o.id,u,v,w:view.scale*.8,h:Math.max(21,view.scale*top)});
            if (o.badge) {
                const [u,v,w,h]=adventureBadge(view,o.x+.5,o.y+.5,top,o.badge,o.selected);
                hitBoxes.push({id:o.id,u,v,w:w+5,h:h+5});
            }
        }
        if (effect && kind==='words') {
            const age=(now-effect.start)/900;
            if (age<1) {
                const [u,v]=view.project(3.5,2.5,1.05);
                view.ctx.strokeStyle=effect.name==='open'?'#ffeb9d':'#fff4d1';
                view.ctx.globalAlpha=1-age; view.ctx.lineWidth=2;
                view.ctx.beginPath();view.ctx.arc(u,v,view.scale*(.22+age*.70),0,2*Math.PI);view.ctx.stroke();
                view.ctx.globalAlpha=1;
                if (effect.name==='try' && state.level.forms[state.form][0]==='COAT') {
                    const [cx,cy]=view.project(px+.5,py+.5,.4);
                    view.ctx.font=Math.max(16,view.scale*.58)+'px sans-serif';view.ctx.fillText('🧥',cx,cy);
                }
                requestDraw();
            } else effect=null;
        }
        if (motion) requestDraw();
    }
    function requestDraw() { if (!frame) frame=requestAnimationFrame(draw); }

    canvas.addEventListener('click',event=>{
        if (!view || state.won) return;
        const rect=canvas.getBoundingClientRect(), u=event.clientX-rect.left,v=event.clientY-rect.top;
        const hit=hitBoxes.slice().reverse().find(h=>Math.abs(h.u-u)<=h.w/2 && Math.abs(h.v-v)<=h.h/2);
        if (hit) { approach(hit.id);return; }
        const [x,y]=view.ground(u,v).map(Math.floor);
        if (x<0 || y<0 || x>=state.width || y>=state.height) return;
        stop(); const path=pathTo((a,b)=>a===x && b===y);
        if (path) travel(path); else { blocked();requestDraw(); }
    });
    document.addEventListener('keydown',event=>{
        if (event.defaultPrevented || state.won || event.altKey || event.ctrlKey || event.metaKey ||
            event.target.closest('select, input, .collection-bar')) return;
        const keys={ArrowUp:[0,-1],w:[0,-1],ArrowDown:[0,1],s:[0,1],
            ArrowLeft:[-1,0],a:[-1,0],ArrowRight:[1,0],d:[1,0]};
        const direction=keys[event.key] || keys[event.key.toLowerCase()];
        if (direction) {
            event.preventDefault();
            if (event.repeat && motion) return;
            stop();
            const x=player.x+direction[0],y=player.y+direction[1];
            if (traversable(x,y)) travel([[x,y]]); else { blocked();requestDraw(); }
        } else if ((event.key===' ' || event.key==='Enter') && !event.target.closest('button')) {
            event.preventDefault(); stop();
            const [dx,dy]=player.facing;
            const near=targets.find(o=>o.x===player.x+dx && o.y===player.y+dy) ||
                targets.find(o=>o.x===player.x && o.y===player.y) ||
                targets.find(o=>Math.abs(o.x-player.x)+Math.abs(o.y-player.y)===1);
            if (near) approach(near.id); else room.textContent=ru?'Подойди к предмету.':'Walk up to an object to use it.';
        }
    });
    new ResizeObserver(requestDraw).observe(canvas);
    campaign.restart();
})();
