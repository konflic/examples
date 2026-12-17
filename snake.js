'use strict';

const snakeDirections = {up:[0,-1], down:[0,1], left:[-1,0], right:[1,0]};
function spawnSnakeSection(state) {
    const occupied = new Set(state.body.map(p=>p.y*state.cols+p.x));
    const free = [];
    for (let i=0;i<state.cols*state.rows;i++) if (!occupied.has(i)) free.push(i);
    if (!free.length) return null;
    const i = free[Math.floor(Math.random()*free.length)];
    return {x:i%state.cols,y:Math.floor(i/state.cols),band:1+state.score%3};
}
function newSnake() {
    const state = {cols:12,rows:10,body:[{x:5,y:5},{x:4,y:5},{x:3,y:5}],direction:'right',turns:[],bands:[0,0],score:0,phase:'ready'};
    state.pickup = spawnSnakeSection(state);
    return state;
}
function turnSnake(state,direction) {
    // Buffer a second corner without allowing a reversal between two ticks.
    const facing = state.turns.at(-1) || state.direction;
    const [dx,dy]=snakeDirections[direction], [fx,fy]=snakeDirections[facing];
    if (state.turns.length<2 && dx*fx+dy*fy===0) state.turns.push(direction);
}
function advanceSnake(state) {
    state.direction = state.turns.shift() || state.direction;
    const [dx,dy]=snakeDirections[state.direction], head=state.body[0];
    const x=head.x+dx,y=head.y+dy, growing=x===state.pickup.x && y===state.pickup.y;
    // On a normal step the last segment leaves its square at the same time the head moves.
    const occupied = growing ? state.body : state.body.slice(0,-1);
    const hitWall = x<0 || y<0 || x>=state.cols || y>=state.rows;
    if (hitWall || occupied.some(p=>p.x===x && p.y===y)) {
        state.phase='lost';
        return hitWall ? 'wall' : 'body';
    }
    state.body.unshift({x,y});
    if (growing) {
        state.bands.push(state.pickup.band);
        state.score++;
        state.pickup=spawnSnakeSection(state);
        if (!state.pickup) state.phase='won';
    } else state.body.pop();
}

(() => {
    const field=document.getElementById('field'),play=document.getElementById('play');
    const world=document.getElementById('world'),steering=document.getElementById('steering');
    const message=document.getElementById('message'),score=document.getElementById('score');
    const alwaysSlow=document.getElementById('always-slow');
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const grass=['#a5c284','#87986c','#667d60'], moss=['#95b375','#829869','#667d60'];
    const rim=['#938369','#776950','#655641'], skin=['#378a74','#227662','#1d6259'];
    const lime=['#a7d86e','#73b759','#558e48'], eyes=['#fff2ce','#d7d2aa','#afa987'];
    const ink=['#243746','#1a2c39','#12222e'], red=['#f47158','#da544e','#ac3943'];
    const bands=[lime,['#ffe28b','#dea954','#ae813e'],['#80dbe5','#54abbd','#41839b'],['#d4aff3','#b48cd2','#9070b2']];
    let state, timer, frame=0, previous, movedAt, collision;
    function scheduleStep() {
        const delay=alwaysSlow.checked ? 500 : Math.max(145,310-state.score*8);
        timer=setTimeout(tick,delay);
    }
    function status() {
        const messages={ready:'Ready to play?',running:'Collect the striped section.',paused:'Paused',lost:'Game over',won:'You filled the field!'};
        const actions={ready:'Start',running:'Pause',paused:'Resume',lost:'View result',won:'View result'};
        message.textContent=messages[state.phase];play.textContent=actions[state.phase];score.textContent=state.score;
        steering.hidden=state.phase==='lost' || state.phase==='won';
    }
    function reset() {
        clearTimeout(timer);
        world.classList.remove('wall-hit');
        state=newSnake(); previous=null; collision=null;
        status();redraw();
    }
    function showResult() {
        const title=state.phase==='won' ? 'You filled the field!' : 'Game over';
        const reason=collision==='wall' ? 'You hit the wall. ' : collision==='body' ? 'You bumped into yourself. ' : '';
        const tally='You collected '+state.score+(state.score===1 ? ' section.' : ' sections.');
        showReplayDialog(title,reason+tally,()=>{ reset(); toggle(); });
    }
    function tick() {
        if (state.phase!=='running') return;
        const oldScore=state.score;
        previous=state.body.slice();
        collision=advanceSnake(state);
        movedAt=performance.now();
        if (collision) {
            previous=null;
            if (collision==='wall') world.classList.add('wall-hit');
            uiAudio.lose();
            if (collision==='wall' && !reduced.matches) timer=setTimeout(showResult,300);
            else showResult();
        }
        else if (state.phase==='won') { celebrateWin(); uiAudio.win(); showResult(); }
        else {
            if (state.score!==oldScore) uiAudio.beep(760,.08,.15);
            scheduleStep();
        }
        status();redraw();
    }
    function pause() {
        if (state.phase!=='running') return;
        clearTimeout(timer);state.phase='paused';previous=null;status();redraw();
    }
    function toggle() {
        if (state.phase==='running') { pause();return; }
        if (state.phase==='lost' || state.phase==='won') { clearTimeout(timer); showResult(); return; }
        uiAudio.resume();
        state.phase='running';scheduleStep();
        status();field.focus({preventScroll:true});
    }
    function steer(direction) {
        if (state.phase!=='running' && state.phase!=='ready') return;
        turnSnake(state,direction);
        if (state.phase==='ready') toggle();
    }
    function draw(now) {
        frame=0;
        const v=isometricBoard(field,state.cols,state.rows,state.cols/2,state.rows/2,.9);
        if (!v) return;
        const {box}=v;
        box(state.cols/2,state.rows/2,-.34,state.cols+.24,state.rows+.24,.22,rim);
        for (let y=0;y<state.rows;y++) for(let x=0;x<state.cols;x++) {
            box(x+.5,y+.5,-.13,.986,.986,.13,(x+y)%2 ? moss : grass);
        }
        const t=previous && !reduced.matches ? Math.max(0,Math.min(1,(now-movedAt)/135)) : 1;
        const points=state.body.map((p,i)=>{
            const old=previous?.[Math.min(i,previous.length-1)] || p;
            return {x:old.x+(p.x-old.x)*t+.5,y:old.y+(p.y-old.y)*t+.5,i};
        });
        const actors=[...points];
        if (state.pickup) actors.push({x:state.pickup.x+.5,y:state.pickup.y+.5,i:-1});
        actors.sort((a,b)=>v.depth(a.x,a.y)-v.depth(b.x,b.y));
        function section(x,y,band,tail) {
            const w=tail ? .59 : .75, height=tail ? .26 : .31;
            box(x,y,.04,w,w,height,skin);
            for (const side of [-.20,.20]) box(x+side*w,y,.04+height,w*.18,w*.86,.055,bands[band]);
        }
        for (const {x,y,i} of actors) {
            v.shadow?.(x,y);
            if (i===-1) {
                box(x,y,.002,.90,.90,.025,eyes);
                section(x,y,state.pickup.band,true);
            } else if (i===0) {
                const [dx,dy]=snakeDirections[state.direction];
                box(x,y,.06,.83,.80,.36,skin);
                box(x+dx*.16,y+dy*.16,.11,.65,.65,.24,lime);
                for(const side of [-.23,.23]){
                    const ex=x+dy*side+dx*.16,ey=y-dx*side+dy*.16;
                    box(ex,ey,.39,.19,.19,.14,eyes);
                    box(ex+dx*.045,ey+dy*.045,.525,.09,.09,.035,ink);
                }
                box(x+dx*.51,y+dy*.51,.17,dx ? .2 : .065,dy ? .2 : .065,.036,red);
            } else {
                const last=i===points.length-1, next=points[i-1];
                box((x+next.x)/2,(y+next.y)/2,.08,Math.abs(x-next.x)+.40,Math.abs(y-next.y)+.40,.22,skin);
                section(x,y,state.bands[i-1],last);
            }
        }
        v.finish?.();
        if(t<1)redraw();else previous=null;
    }
    function redraw(){ if(!frame)frame=requestAnimationFrame(draw); }
    const keys={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',KeyW:'up',KeyS:'down',KeyA:'left',KeyD:'right'};
    document.addEventListener('keydown',e=>{
        if(e.altKey||e.ctrlKey||e.metaKey||e.target.closest('input,select,summary,.collection-bar'))return;
        if(keys[e.code]){
            e.preventDefault();if(!e.repeat)steer(keys[e.code]);
        } else if(e.code==='Space' && !e.target.closest('button,a')){
            e.preventDefault();if(!e.repeat)toggle();
        }
    });
    function returnToField() {
        const menu=document.getElementById('game-menu');
        if(menu?.matches(':popover-open'))menu.hidePopover();
        field.focus({preventScroll:true});
    }
    play.onclick=toggle;
    alwaysSlow.onchange=()=>{
        if(state.phase!=='running')return;
        clearTimeout(timer);
        scheduleStep();
        returnToField();
    };
    document.getElementById('restart').onclick=()=>{
        reset();
        returnToField();
    };
    document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
    window.addEventListener('blur',pause);
    enableBoardDirections(field,steer);
    reset();new ResizeObserver(redraw).observe(field);enableThreeGrid(field,redraw);
})();
