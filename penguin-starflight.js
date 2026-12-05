'use strict';

(() => {
    const canvas = document.getElementById('sky'), c = canvas.getContext('2d');
    const starfieldBackground = document.createElement('canvas');
    const card = document.querySelector('.flight-card'), title = document.getElementById('flight-title');
    const message = document.getElementById('flight-message'), launch = document.getElementById('launch');
    const pauseButton = document.getElementById('flight-pause'), altitude = document.getElementById('height');
    const progress = document.getElementById('climb'), goal = progress.max, worldWidth = 500;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const planets = [
        [132,180,35,0], [344,353,43,1], [51,560,39,2], [418,616,37,3],
        [245,762,50,2], [95,948,40,1], [369,1038,54,0], [230,1230,54,3],
        [26,1382,46,2], [470,1495,49,1], [176,1615,43,3], [347,1780,54,2],
        [92,1928,51,0], [243,2090,55,1], [429,2230,41,3]
    ].map(([x,y,r,kind],i) => ({
        x,y,r,kind,field:r+103, image:starflightArt.globe(kind,i+951)
    }));
    const random = makePRNG(1529);
    const stars = Array.from({length:155}, () => ({
        x:random(), y:random(), size:.55+random()**3*1.65, layer:.09+random()*.23
    }));
    const keys = new Set(), trail = [];
    let ship, state = 'ready', pointerId = null, targetX = null;
    let width, height, scale, left, horizon, frame = 0, lastTime = null, elapsed = 0;
    let trailClock = 0, nearPlanet = null;
    const clamp = (n,low,high) => Math.max(low,Math.min(high,n));
    function freshShip() { return {x:250, y:0, vx:0, vy:82}; }
    function clearInput() {
        keys.clear(); targetX=null;
        if (pointerId!==null && canvas.hasPointerCapture(pointerId)) canvas.releasePointerCapture(pointerId);
        pointerId=null;
    }
    function setState(next) {
        state=next;
        clearInput();
        lastTime=null; elapsed=0;
        pauseButton.hidden=state!=='flying';
        card.hidden=state==='flying';
        if (state==='flying') {
            canvas.focus({preventScroll:true});
        } else {
            if (state==='paused') {
                title.textContent='Flight paused'; message.textContent='Ready when you are.'; launch.textContent='Resume';
            } else if (state==='crashed') {
                title.textContent='Caught by gravity';
                message.textContent='You reached '+Math.floor(ship.y).toLocaleString('en-US')+' m. Steer away before you get close to a planet.';
                launch.textContent='Try again';
            } else if (state==='won') {
                title.textContent='Beacon reached!';
                message.textContent='Your penguin made it all 2,400 m.'; launch.textContent='Fly again';
                celebrateWin();
            }
            launch.focus({preventScroll:true});
        }
        requestDraw();
    }
    function start() {
        ship=freshShip(); trail.length=0; trailClock=0; nearPlanet=null; setState('flying');
    }
    function update(dt) {
        let gx=0, gy=0, strongest=0;
        nearPlanet=null;
        for (const p of planets) {
            const dx=p.x-ship.x, dy=p.y-ship.y, d=Math.hypot(dx,dy);
            if (d>=p.field) continue;
            const capture=p.r+14;
            if (d<=capture) { setState('crashed'); return; }
            const strength=305*((p.field-d)/(p.field-capture))**1.4;
            gx+=strength*dx/d; gy+=strength*dy/d;
            if (strength>strongest) { strongest=strength; nearPlanet=p; }
        }
        let steer=Number(keys.has('ArrowRight')||keys.has('d'))-Number(keys.has('ArrowLeft')||keys.has('a'));
        if (targetX!==null) steer=clamp((targetX-ship.x)/50,-1,1);
        ship.vx+=((steer*217-ship.vx)*3.2+gx)*dt;
        ship.vy=clamp(ship.vy+((82-ship.vy)*1.8+gy)*dt,38,148);
        ship.x+=ship.vx*dt; ship.y+=ship.vy*dt;
        if (ship.x<23 || ship.x>worldWidth-23) { ship.x=clamp(ship.x,23,worldWidth-23);ship.vx=0; }
        if (ship.y>=goal) { ship.y=goal;setState('won');return; }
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
        starflightArt.pilot(c,sx,horizon,pilotScale,reduced.matches?0:ship.vx/1250);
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
    launch.addEventListener('click',()=>{if(state==='paused')setState('flying');else start();});
    pauseButton.addEventListener('click',pause);
    document.getElementById('restart-flight').addEventListener('click',()=>{
        const menu=document.getElementById('game-menu');
        if(menu?.matches(':popover-open'))menu.hidePopover();
        start();
    });
    ship=freshShip();
    new ResizeObserver(resize).observe(canvas);
    resize();
})();
