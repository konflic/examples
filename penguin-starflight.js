'use strict';

(() => {
    const canvas = document.getElementById('sky'), c = canvas.getContext('2d');
    const starfieldBackground = document.createElement('canvas');
    const card = document.querySelector('.flight-card'), title = document.getElementById('flight-title');
    const message = document.getElementById('flight-message'), launch = document.getElementById('launch');
    const pauseButton = document.getElementById('flight-pause'), altitude = document.getElementById('height');
    const progress = document.getElementById('climb'), worldWidth = 500;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const picker = document.getElementById('flight-route'), tally = document.getElementById('flight-tally');
    const scarf = document.getElementById('scarf');
    const storageKey = 'starflight-flight-v1';
    let saved;
    try { saved = JSON.parse(gameStorage.getItem(storageKey)); } catch { /* Start fresh. */ }
    if (!Array.isArray(saved?.records)) saved = {records:[], index:0, scarf:0};
    starflightRoutes.forEach((route,i)=>picker.add(new Option(route.title, i)));
    let route, goal, flight, record, planets;
    const globes = new Map();
    const random = makePRNG(1529);
    const stars = Array.from({length:155}, () => ({
        x:random(), y:random(), size:.55+random()**3*1.65, layer:.09+random()*.23
    }));
    const keys = new Set(), trail = [];
    let ship, state = 'ready', pointerId = null, targetX = null;
    let width, height, scale, left, horizon, frame = 0, lastTime = null, elapsed = 0;
    let trailClock = 0, nearPlanet = null;
    const clamp = (n,low,high) => Math.max(low,Math.min(high,n));
    function save() {
        record.best=Math.max(record.best,Math.floor(ship.y));
        const stars=saved.records.reduce((n,r)=>n+(r?.stars || 0),0);
        const cleared=saved.records.filter(r=>r?.stars).length;
        players.record({altitude:record.best,stars,cleared,total:starflightRoutes.length});
        gameStorage.setItem(storageKey,JSON.stringify(saved));
        starflightRoutes.forEach((r,i)=>{
            picker.options[i].textContent=(i+1)+'. '+r.title+' '+'★'.repeat(saved.records[i]?.stars || 0);
        });
        for (const [i,name,needed] of [[1,'Mint',3],[2,'Gold',12]]) {
            scarf.options[i].disabled=stars<needed;
            scarf.options[i].textContent=name+(stars<needed?' · '+needed+' stars':'');
        }
    }
    function reset(checkpoint) {
        flight=createFlight(route,checkpoint);
        ship=flight.ship; planets=flight.planets;
        planets.forEach((p,i)=>{
            const key=p.kind+'-'+i;
            if(!globes.has(key)) globes.set(key,starflightArt.globe(p.kind,i+951));
            p.image=globes.get(key);
        });
        trail.length=0; trailClock=0; nearPlanet=null;
        refreshTally();
    }
    function fishCount() { return flight.items.filter(i=>i.kind==='fish' && i.taken).length; }
    function refreshTally() {
        const tasks=flight.items.filter(i=>i.kind!=='fish');
        tally.textContent='Fish '+fishCount()+'/'+route.fish.length+
            (tasks.length ? (route.rescue?' · Crew ':' · Rings ')+tasks.filter(i=>i.taken).length+'/'+tasks.length : '')+
            (flight.checkpoint?' · ⚑ '+flight.checkpoint.y+' m':'');
    }
    function selectRoute(index) {
        if (flight && state!=='won') save();
        saved.index=picker.selectedIndex=index;
        route=starflightRoutes[index];
        record=saved.records[index] ??= {best:0,stars:0};
        progress.max=goal=route.goal;
        document.getElementById('goal').textContent=' / '+goal.toLocaleString('en-US')+' m';
        reset(record.checkpoint);
        save();
        title.textContent=route.title;
        message.textContent=route.brief+(record.best?' Best altitude '+record.best+' m.':'');
        launch.textContent=record.checkpoint?'Continue from '+record.checkpoint.y+' m':'Launch';
        setState('ready');
    }
    function clearInput() {
        keys.clear(); targetX=null;
        if (pointerId!==null && canvas.hasPointerCapture(pointerId)) canvas.releasePointerCapture(pointerId);
        pointerId=null;
    }
    function setState(next, cause) {
        state=next;
        clearInput();
        lastTime=null; elapsed=0;
        pauseButton.hidden=state!=='flying';
        card.hidden=state==='flying';
        if (state==='flying') {
            canvas.focus({preventScroll:true});
        } else {
            if (state==='paused') {
                save();
                title.textContent='Flight paused'; message.textContent='Ready when you are.'; launch.textContent='Resume';
            } else if (state==='crashed') {
                save();
                title.textContent={planet:'Caught by gravity',rock:'Asteroid ahead!',rescue:'Missed a penguin',rings:'Missed a ring'}[cause];
                message.textContent='You reached '+Math.floor(ship.y)+' m. '+route.brief;
                launch.textContent=record.checkpoint?'Retry from '+record.checkpoint.y+' m':'Try again';
            } else if (state==='won') {
                const stars=fishCount()===route.fish.length?3:fishCount()*2>=route.fish.length?2:1;
                record.stars=Math.max(record.stars,stars);
                delete record.checkpoint;
                save();
                title.textContent=route.title+' complete!';
                message.textContent='★'.repeat(stars)+'☆'.repeat(3-stars)+' · '+goal+' m · '+fishCount()+' of '+route.fish.length+' fish';
                launch.textContent=saved.index+1<starflightRoutes.length?'Next mission':'Fly again';
                celebrateWin();
            }
            launch.focus({preventScroll:true});
        }
        requestDraw();
    }
    function start(restart=false) {
        if(restart) { delete record.checkpoint; save(); }
        reset(record.checkpoint);
        setState('flying');
    }
    function update(dt) {
        let steer=Number(keys.has('ArrowRight')||keys.has('d'))-Number(keys.has('ArrowLeft')||keys.has('a'));
        if (targetX!==null) steer=clamp((targetX-ship.x)/50,-1,1);
        const before=flight.collected;
        const outcome=flight.step(dt,steer);
        nearPlanet=flight.nearPlanet;
        if(flight.checkpoint && !record.checkpoint) {
            record.checkpoint=flight.checkpoint;
            save(); refreshTally();
        }
        if(flight.collected!==before) {
            uiAudio.success();refreshTally();
        }
        if(outcome) { setState(outcome==='won'?'won':'crashed',outcome); return; }
        trailClock+=dt;
        if (trailClock>=.028) {
            trailClock-=.028; trail.push({x:ship.x,y:ship.y});
            if (trail.length>16) trail.shift();
        }
    }

    function screenY(y) { return horizon-(y-ship.y)*scale; }
    function field(p,sy) {
        const x=left+p.x*scale, radius=p.field*scale, active=nearPlanet===p;
        if (sy+radius<0 || sy-radius>height) return;
        c.save();c.translate(x,sy);
        c.beginPath();c.arc(0,0,radius,0,Math.PI*2);
        c.strokeStyle=active?'#ffcd8ba8':'#c6daef51';c.lineWidth=active?1.7:1;
        c.setLineDash([4,7]);c.stroke();c.setLineDash([]);
        c.strokeStyle=active?'#ffdfaa':'#bccce78c';c.lineWidth=1.5;
        for (let i=0;i<8;i++) {
            c.save();c.rotate(i*Math.PI/4+.2);
            c.beginPath();c.moveTo(radius-4,-3);c.lineTo(radius-8,0);c.lineTo(radius-4,3);
            c.stroke();c.restore();
        }
        c.restore();
    }
    function glacier() {
        const base=screenY(-53);
        if (base>height+78*scale) return;
        for(const [offset,color,depth] of [[0,'#42778b',1],[23,'#62a3af',.72],[41,'#a4d5ce',.50]]) {
            const y=base+offset*scale, step=width/12;
            c.beginPath();c.moveTo(0,height);
            for(let i=0;i<=12;i++){
                const ridge=(Math.sin(i*1.62+offset)*17+Math.cos(i*.75+offset)*24)*scale*depth;
                c.lineTo(i*step,y+ridge);
            }
            c.lineTo(width,height);c.closePath();c.fillStyle=color;c.fill();
        }
    }
    function drawObjects() {
        if(route.checkpoint && !flight.checkpoint) {
            const y=screenY(route.checkpoint);
            c.fillStyle='#b8ffde';c.fillRect(left,y,width-2*left,1);
            c.font='600 14px system-ui';c.fillText('⚑ Checkpoint',left+12,y-7);
        }
        for(const item of [...flight.items,...flight.rocks]) {
            const y=screenY(item.y);
            if(item.taken || y < -45*scale || y>height+45*scale) continue;
            c.save();c.translate(left+item.x*scale,y);c.scale(scale,scale);
            if(item.kind==='fish') {
                c.fillStyle='#ffce62';
                c.beginPath();c.ellipse(0,0,13,8,0,0,Math.PI*2);c.fill();
                c.beginPath();c.moveTo(8,0);c.lineTo(19,-8);c.lineTo(19,8);c.fill();
                c.fillStyle='#382650';c.beginPath();c.arc(-6,-1,2,0,Math.PI*2);c.fill();
            } else if(item.kind) {
                c.strokeStyle='#8feaff';c.lineWidth=4;c.fillStyle='#69ddff29';
                c.beginPath();c.arc(0,0,32,0,Math.PI*2);c.fill();c.stroke();
                if(item.kind==='rescue') starflightArt.pilot(c,0,5,.73,0);
            } else {
                c.fillStyle='#a1899c';c.strokeStyle='#ffd2af';c.lineWidth=2;
                c.beginPath();
                for(let i=0;i<9;i++){
                    const angle=i*2*Math.PI/9, r=i%2?17:21;
                    c.lineTo(r*Math.cos(angle),r*Math.sin(angle));
                }
                c.closePath();c.fill();c.stroke();
                c.fillStyle='#685870';
                for(const [x,y,r] of [[-5,-6,6],[9,0,4],[-3,9,3]]) {
                    c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
                }
            }
            c.restore();
        }
    }
    function draw() {
        c.drawImage(starfieldBackground,0,0,width,height);
        for (const s of stars) {
            const x=s.x*width, y=(s.y*height+ship.y*scale*s.layer)%height;
            if(s.size>1.8) starflightArt.star(c,x,y,s.size*2.15,'#e4f5ffbd');
            else {c.fillStyle=s.size>1?'#c6e8ffd1':'#a4bad482';c.fillRect(x,y,s.size,s.size);}
        }
        // On wide screens the faint rails mark how far the saucer can steer.
        if (left>5) {
            c.fillStyle='#080e291f';
            c.fillRect(0,0,left,height);c.fillRect(width-left,0,left,height);
            c.strokeStyle='#c9e6ff25';c.setLineDash([2,10]);c.beginPath();
            for(const x of [left,width-left]){c.moveTo(x,0);c.lineTo(x,height);}
            c.stroke();c.setLineDash([]);
        }
        glacier();
        for(const p of planets) field(p,screenY(p.y));
        for(const p of planets){
            const r=p.r*scale, x=left+p.x*scale, y=screenY(p.y);
            if(y+r*1.5<0 || y-r*1.5>height)continue;
            const color=starflightArt.planets[p.kind][0];
            const glow=c.createRadialGradient(x,y,r*.92,x,y,r*1.40);
            glow.addColorStop(0,color+'49');glow.addColorStop(1,color+'00');
            c.fillStyle=glow;c.fillRect(x-r*1.4,y-r*1.4,r*2.8,r*2.8);
            c.drawImage(p.image,x-r*128/120,y-r*128/120,r*256/120,r*256/120);
        }
        drawObjects();
        const beaconY=screenY(goal);
        if(beaconY>-20 && beaconY<height+20){
            c.strokeStyle='#a1f7e0';c.lineWidth=2;c.setLineDash([6,8]);c.beginPath();
            c.moveTo(left,beaconY);c.lineTo(width-left,beaconY);c.stroke();c.setLineDash([]);
            const bx=width/2;
            c.fillStyle='#142d44';c.beginPath();c.arc(bx,beaconY,19,0,Math.PI*2);c.fill();c.stroke();
            starflightArt.star(c,bx,beaconY,13,'#fff0a4');
        }
        const sx=left+ship.x*scale, pilotScale=scale*1.05;
        if(!reduced.matches && trail.length>1){
            for(let i=0;i<trail.length;i++){
                const t=(i+1)/trail.length, p=trail[i];
                c.fillStyle='rgba(121,243,216,'+(.03+t*.16)+')';
                c.beginPath();c.arc(left+p.x*scale,screenY(p.y)+13*pilotScale,(1.8+3.3*t)*scale,0,Math.PI*2);c.fill();
            }
        }
        starflightArt.pilot(c,sx,horizon,pilotScale,reduced.matches?0:ship.vx/1250,scarf.selectedIndex);
        const metres=Math.floor(ship.y);
        const text=metres.toLocaleString('en-US')+' m';
        if (altitude.textContent!==text) {altitude.textContent=text;progress.value=metres;}
    }
    function tick(time) {
        frame=0;
        if (state==='flying' && lastTime!==null) {
            elapsed+=Math.min((time-lastTime)/1000,.09);
            while(elapsed>=1/120 && state==='flying'){elapsed-=1/120;update(1/120);}
        }
        lastTime=time;
        draw();
        if(state==='flying') requestDraw();
    }
    function requestDraw() { if (!frame) frame=requestAnimationFrame(tick); }
    function resize() {
        width=canvas.clientWidth; height=canvas.clientHeight;
        if(!width || !height) return;
        const dpr=Math.min(devicePixelRatio||1,2);
        canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
        c.setTransform(dpr,0,0,dpr,0,0);
        starfieldBackground.width=Math.ceil(width/2); starfieldBackground.height=Math.ceil(height/2);
        starflightArt.backdrop(starfieldBackground.getContext('2d'),starfieldBackground.width,starfieldBackground.height);
        scale=Math.min(width/worldWidth,height/430);
        left=(width-worldWidth*scale)/2;horizon=height*.74;
        requestDraw();
    }
    function horizontalTarget(event) {
        return clamp((event.clientX-canvas.getBoundingClientRect().left-left)/scale,23,worldWidth-23);
    }
    canvas.addEventListener('pointerdown',event=>{
        if(state!=='flying'||!event.isPrimary||event.button!==0) return;
        event.preventDefault();canvas.focus({preventScroll:true});
        pointerId=event.pointerId;canvas.setPointerCapture(pointerId);targetX=horizontalTarget(event);
    });
    canvas.addEventListener('pointermove',event=>{if(event.pointerId===pointerId)targetX=horizontalTarget(event);});
    for(const type of ['pointerup','pointercancel','lostpointercapture']) {
        canvas.addEventListener(type,event=>{if(event.pointerId===pointerId){pointerId=null;targetX=null;}});
    }
    function steeringKey(event) {
        return event.key.length===1 ? event.key.toLowerCase() : event.key;
    }
    canvas.addEventListener('keydown',event=>{
        if(state!=='flying'||event.ctrlKey||event.metaKey||event.altKey) return;
        const key=steeringKey(event);
        if(['ArrowLeft','ArrowRight','a','d'].includes(key)){
            event.preventDefault();keys.add(key);targetX=null;
        } else if(key==='p'||key==='Escape'){
            event.preventDefault();setState('paused');
        }
    });
    window.addEventListener('keyup',event=>keys.delete(steeringKey(event)));
    function pause() {if(state==='flying')setState('paused');}
    window.addEventListener('blur',pause);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
    document.addEventListener('beforetoggle',event=>{
        if(event.target.id==='game-menu' && event.newState==='open')pause();
    },true);
    launch.addEventListener('click',()=>{
        if(state==='paused')setState('flying');
        else if(state==='won' && saved.index+1<starflightRoutes.length) selectRoute(saved.index+1);
        else start();
    });
    picker.onchange=()=>selectRoute(picker.selectedIndex);
    scarf.onchange=()=>{ saved.scarf=scarf.selectedIndex; save(); requestDraw(); };
    window.addEventListener('pagehide',save);
    pauseButton.addEventListener('click',pause);
    document.getElementById('restart-flight').addEventListener('click',()=>{
        const menu=document.getElementById('game-menu');
        if(menu?.matches(':popover-open'))menu.hidePopover();
        start(true);
    });
    selectRoute(starflightRoutes[saved.index] ? saved.index : 0);
    scarf.selectedIndex=scarf.options[saved.scarf] && !scarf.options[saved.scarf].disabled ? saved.scarf : 0;
    new ResizeObserver(resize).observe(canvas);
    resize();
})();
