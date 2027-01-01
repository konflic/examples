import {cities,cityId,region,sanFrancisco,destinations} from './cities.js';
import {supercar,poseWheel,finishCars} from './supercar.js';
import {Tuning} from './tuning.js';
import {circuits,timeLap,stopwatch} from './circuits.js';
import {updateLights} from './signals.js';
import * as T from '../vendor/three-0.187.0/three.webgpu.js';
import {garages,entrance,floorName,atWorkshop} from './garages.js';
import {cell,key,spawn,drive,chaseDistance} from './roads.js';
import {World,coupe} from './world.js';
import {Tracks} from './tracks.js';
import {radius} from './dynamics.js';
import {playerContact} from './road-contact.js';

import {rearView} from './cabin.js';
import {TireAudio} from './tire-audio.js';
import {TireSmoke} from './smoke.js';

const tracks=new Tracks(), smoke=new TireSmoke();

const el=id=>document.getElementById(id);
let home=region.start;
document.title='Bay Drive · '+region.name;
el('loadStatus').textContent='Loading '+region.name+'…';
el('retry').onclick=()=>location.reload();
el('view').setAttribute('aria-label',region.name+' driving simulator');
el('city').setAttribute('aria-label',region.name+' roads');
for(const [id,place] of Object.entries(cities))el('region').add(new Option(place.name,id,false,id===cityId));
el('region').onchange=e=>{
    // Replace this session so Back does not retain a stack of loaded worlds.
    location.replace('?city='+encodeURIComponent(e.target.value));
};
if(!sanFrancisco){
    el('customize').hidden=true;
    el('workshopHint').textContent=(region.left?'Drive on the left. ':'Drive on the right. ')+
        'Visit San Francisco for tuning garages and drift courses. Your saved car travels with you.';
}
const world=new World(), dialog=document.querySelector('dialog');
const map=el('map').getContext('2d'), tach=el('tach').getContext('2d');
const view=new T.PerspectiveCamera(57,1,.13,4500);
let renderer,model,car,tuning,trip=0,mode=0,heading,noticeTimer,loaded=false;
const held=new Map(),taps=new Set();
const bindings={KeyW:'gas',ArrowUp:'gas',KeyS:'reverse',ArrowDown:'reverse',
    KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',Space:'stop',
    ShiftLeft:'handbrake',ShiftRight:'handbrake',KeyH:'handbrake'};
const pressed=k=>taps.has(k)||[...held.values()].includes(k);

function notify(msg){
    el('notice').textContent=msg;
    clearTimeout(noticeTimer);
    noticeTimer=setTimeout(()=>el('notice').textContent='',1450);
}
function openShop(){
    if(!sanFrancisco){if(!dialog.open)pause();el('region').focus();return;}
    if(!loaded || tuning.active)return;
    if(!atWorkshop(car)){
        if(!dialog.open)pause();
        dialog.querySelector('h1').textContent='Motor Works';
        el('district').focus();
        return;
    }
    held.clear();taps.clear();silence();
    if(dialog.open)dialog.close();
    el('enterShop').hidden=true;
    tuning.enter();resize();
}
function pause(){
    held.clear();taps.clear();car.pull=0;
    if(dialog.open)dialog.close();
    else {
        silence();cityMap();
        dialog.querySelector('h1').textContent='Drive paused';
        dialog.showModal();
    }
}
function camera(){
    mode=(mode+1)%(model.steering?5:4);
    notify(['Chase camera','Hood camera','Wide camera','Quarter view','Driver seat'][mode]);
}
let audio,gain,engine,tires,muted=true;
function silence(){
    if(!audio)return;
    gain.gain.cancelScheduledValues(audio.currentTime);
    gain.gain.setTargetAtTime(0,audio.currentTime,.015);
    tires.silence();
}
function sound(){
    if(!audio){
        audio=new AudioContext();
        gain=audio.createGain();gain.gain.value=0;
        engine=audio.createOscillator();engine.type='sawtooth';
        const filter=audio.createBiquadFilter();filter.frequency.value=255;
        engine.connect(filter).connect(gain).connect(audio.destination);
        engine.start();
        tires=new TireAudio(audio);
    }
    audio.resume();muted=!muted;
    if(muted)silence();
    el('waves').setAttribute('d',muted?'m16 10 5 5m0-5-5 5':'M16 9q3 3 0 6m3-9q6 6 0 12');
    el('audio').setAttribute('aria-label',muted?'Turn sound on':'Mute sound');
}
function reset(){
    car=spawn(world.roads,car.safeX,car.safeZ,car.angle);
    car.setup=tuning.saved;
    heading=car.angle;
    tracks.prev=null;smoke.clearSmoke();tires?.silence();
    notify('Back on the road');
}
const city=el('city'),mapSpan=17400;
function carArrow(c,x,y,angle,size){
    c.save();c.translate(x,y);c.rotate(angle);c.scale(size,size);
    c.lineJoin='round';
    c.beginPath();c.moveTo(0,-1);c.lineTo(.68,.75);c.lineTo(0,.42);c.lineTo(-.68,.75);c.closePath();
    c.strokeStyle='#132133';c.lineWidth=.36;c.stroke();
    c.fillStyle='#ff7525';c.fill();c.strokeStyle='white';c.lineWidth=.15;c.stroke();
    c.restore();
}
function cityMap(){
    document.querySelector('.atlas p').textContent=sanFrancisco?'Pick a road, drift course or P for parking':'Pick a road to start a new drive';
    const c=city.getContext('2d');
    c.setTransform(1,0,0,1,0,0);
    c.fillStyle='#246282';c.fillRect(0,0,city.width,city.height);
    c.translate(city.width/2,city.height/2);c.scale(city.width/mapSpan,city.height/mapSpan);
    c.lineCap='round';
    // The DEM supplies the coast. Inland rivers and islands come from
    // the same outlines that the placement system uses.
    c.fillStyle='#153448';
    for(let z=-8192;z<8192;z+=32){
        let start;
        for(let x=-8192;x<=8192;x+=32){
            if(x<8192 && world.rawHeight(x+16,z+16)>-.31)start??=x;
            else if(start!==undefined){
                c.fillRect(start,z,x-start,33);
                start=undefined;
            }
        }
    }
    c.fillStyle='#246282';
    for(const p of world.waterRings){
        c.beginPath();
        for(let i=1;i<p.length;i+=2)c.lineTo(p[i]/4,p[i+1]/4);
        c.fill();
    }
    for(const major of [false,true]){
        c.strokeStyle=major?'#d2dbe3':'#718994';
        c.lineWidth=major?32:15;
        c.beginPath();
        for(const s of world.roads.all)if((s.type>=6)===major){
            c.moveTo(s.x,s.z);c.lineTo(s.X,s.Z);
        }
        c.stroke();
    }
    for(const [i,course] of circuits.entries()){
        const [x,z]=course.spawn;
        c.fillStyle='#ff7525';c.strokeStyle='white';c.lineWidth=36;
        c.beginPath();c.arc(x,z,265,0,Math.PI*2);c.fill();c.stroke();
        c.fillStyle='#162337';c.textAlign='center';c.font='bold 360px Arial';c.fillText(i+1,x,z+125);
    }
    for(const g of garages){
        c.fillStyle='#1470be';c.fillRect(g.x-216,g.z-216,432,432);
        c.fillStyle='white';c.textAlign='center';c.font='bold 360px Arial';c.fillText('P',g.x,g.z+128);
    }
    carArrow(c,car.x,car.z,car.angle,465);
}
function relocate(x,z,angle,exact=false){
    silence();
    car=spawn(world.roads,x,z,angle);
    car.setup=tuning.saved;
    if(exact)Object.assign(car,{x,z,angle});
    heading=car.angle;trip=0;tracks.clearTracks();smoke.clearSmoke();
    world.traffic.cars.length=0;world.traffic.clock=0;world.traffic.time=0;
    dialog.close();
    loaded=false;el('loading').style.display='grid';
    world.stream(car);
}
city.onclick=e=>{
    const rect=city.getBoundingClientRect();
    const x=((e.clientX-rect.left)/rect.width-.5)*mapSpan;
    const z=((e.clientY-rect.top)/rect.height-.5)*mapSpan;
    for(const course of circuits){
        if(Math.hypot(course.spawn[0]-x,course.spawn[1]-z)<345)return relocate(...course.spawn);
    }
    for(const g of garages)if(Math.hypot(x-g.x,z-g.z)<325)return relocate(...entrance(g),true);
    let best=250,spot;
    for(const s of world.roads.all){
        const t=Math.max(0,Math.min(s.len,(x-s.x)*s.dx+(z-s.z)*s.dz));
        const X=s.x+s.dx*t,Z=s.z+s.dz*t,d=(X-x)**2+(Z-z)**2;
        if(d<best*best){best=Math.sqrt(d);spot=[X,Z,Math.atan2(s.dx,-s.dz)];}
    }
    if(spot)relocate(...spot);
    else document.querySelector('.atlas p').textContent='Choose a spot closer to a street';
};
function controls(){
    const actions={KeyT:openShop,KeyP:pause,KeyM:sound,KeyC:camera,KeyR:reset};
    window.addEventListener('keydown',e=>{
        if(e.ctrlKey||e.altKey||e.metaKey||!loaded)return;
        if(tuning.active){tuning.keydown(e);return;}
        if(dialog.open && e.code!=='KeyP' && e.code!=='KeyT')return;
        if(!bindings[e.code]&&!actions[e.code])return;
        e.preventDefault();
        if(e.repeat)return;
        if(actions[e.code])actions[e.code]();
        else {
            held.set(e.code,bindings[e.code]);taps.add(bindings[e.code]);
        }
    });
    window.addEventListener('keyup',e=>held.delete(e.code));
    window.addEventListener('blur',()=>{
        held.clear();taps.clear();
        if(loaded && !tuning.active && Math.hypot(car.v,car.slip)>.2 && !dialog.open)pause();
        silence();
    });
    document.querySelectorAll('[data-drive]').forEach(button=>{
        button.onpointerdown=e=>{
            button.setPointerCapture(e.pointerId);
            held.set(e.pointerId,button.dataset.drive);
            taps.add(button.dataset.drive);
        };
        button.onlostpointercapture=e=>held.delete(e.pointerId);
    });
    el('customize').onclick=el('enterShop').onclick=openShop;
    el('recover').onclick=reset;
    el('camera').onclick=camera;el('pause').onclick=pause;el('resume').onclick=pause;
    el('audio').onclick=sound;
    el('district').onchange=e=>{
        if(!e.target.value)return;
        const v=e.target.value;
        if(v.startsWith('tune-')){
            const g=garages[Number(v.slice(5))];
            relocate(...entrance(g),true);
            Object.assign(car,{garage:g,road:g,level:0,y:g.y,x:g.x+27,z:g.z,angle:-Math.PI/2});
            heading=car.angle;world.stream(car);
        }else if(v.startsWith('course-'))relocate(...circuits[Number(v.slice(7))].spawn);
        else if(v.startsWith('garage-'))relocate(...entrance(garages[Number(v.slice(7))]),true);
        else if(v.startsWith('via-'))relocate(...v.slice(4).split(',').map(Number));
        else relocate(...v.split(',').map(Number));
        e.target.value='';
    };
}
function minimap(){
    const c=map;
    c.setTransform(2,0,0,2,210,210);
    c.clearRect(-105,-105,210,210);
    c.save();c.beginPath();c.arc(0,0,100,0,Math.PI*2);c.clip();
    c.fillStyle='#111f2ce0';c.fillRect(-105,-105,210,210);
    c.rotate(-car.angle);
    const zoom=car.garage?1.35:car.road.course ? .46 : .34;
    c.scale(zoom,zoom);c.translate(-car.x,-car.z);
    const nearby=new Set();
    for(let i=cell(car.x)-2;i<=cell(car.x)+2;i++)for(let j=cell(car.z)-2;j<=cell(car.z)+2;j++){
        for(const s of world.roads.grid.get(key(i,j))||[])nearby.add(s);
    }
    c.lineCap='round';
    for(const major of [false,true]){
        c.beginPath();c.strokeStyle=major?'#c2cbd0':'#80909a';c.lineWidth=major?14:8;
        for(const s of nearby)if(!s.course && (s.type>=5)===major){
            c.moveTo(s.x,s.z);c.lineTo(s.X,s.Z);
        }
        c.stroke();
    }
    for(const course of circuits){
        c.beginPath();c.lineWidth=7;c.strokeStyle='#ffcd89';
        for(const s of nearby)if(s.course===course){c.moveTo(s.x,s.z);c.lineTo(s.X,s.Z);}
        c.stroke();
    }
    for(const g of garages){
        c.fillStyle='#267dac';c.fillRect(g.x-40,g.z-24,80,48);
        c.fillRect(g.x-38,g.z+24*g.side,20,(g.depth-24)*g.side);
        c.fillStyle='#ff892e';c.fillRect(g.x+20.5,g.z-4,14.5,8);
        if(car.garage){
            c.fillStyle='#a7d8ed';
            for(const side of [-1,1])c.fillRect(g.x-16,g.z+side*15-5,32,10);
        }
    }
    c.strokeStyle='#ffcb54';c.lineWidth=7;
    for(const a of world.roads.transit){
        const r=a.length*.5;
        c.beginPath();c.moveTo(a.x-r*a.dx,a.z-r*a.dz);
        c.lineTo(a.x+r*a.dx,a.z+r*a.dz);c.stroke();
    }
    c.restore();
    c.beginPath();c.arc(0,0,100,0,Math.PI*2);c.strokeStyle='#ffffffbb';c.lineWidth=1.6;c.stroke();
    carArrow(c,0,0,0,15);
    const x=-Math.sin(car.angle)*90,y=-Math.cos(car.angle)*90;
    c.fillStyle='#182331';c.beginPath();c.arc(x,y,11,0,Math.PI*2);c.fill();
    c.fillStyle='white';c.font='bold 13px Arial';c.textAlign='center';c.fillText('N',x,y+5);
}
function hud(){
    el('enterShop').hidden=!atWorkshop(car);
    const mph=Math.hypot(car.v,car.slip)*2.23694,gear=Math.min(5,1+Math.floor(mph/20));
    const rpm=Math.min(1,.11+(mph-20*(gear-1))*.038+(gear-1)*.025);
    el('street').textContent=car.offroad?'Off road':car.road.name||region.name;
    const course=car.road.course;
    el('cityLabel').textContent=course && !car.offroad ? Math.round(course.length)+' M · DRIFT COURSE' : region.label||region.name.toUpperCase();
    if(car.garage){
        el('cityLabel').textContent='PARKING  ·  '+(Number.isInteger(car.level)?floorName(car.level):
            floorName(Math.floor(car.level))+' ↔ '+floorName(Math.ceil(car.level)));
    }else if(car.road.tunnel)el('cityLabel').textContent='TUNNEL';
    else if(car.road.layer)el('cityLabel').textContent='ELEVATED ROAD';
    el('lap').hidden=!car.lap;
    if(car.lap){
        el('timer').textContent=stopwatch(car.lap.elapsed);
        el('record').textContent=course.best?'BEST '+stopwatch(course.best):'LAP';
    }
    el('speed').textContent=Math.round(mph);
    el('gear').textContent=car.v<-.05?'R':gear;
    if(mode===4)model.instruments(mph,rpm,car.v<-.05?'R':gear);
    el('trip').textContent=car.drifting
        ? 'DRIFT '+Math.round(Math.atan2(Math.abs(car.slip),car.v)*180/Math.PI)+'°'
        : (trip/1609.344).toFixed(1)+' MI';
    const c=tach;
    c.setTransform(2,0,0,2,260,260);c.clearRect(-130,-130,260,260);
    const falloff=c.createRadialGradient(0,0,0,0,0,124);
    falloff.addColorStop(0,'#0f1b2988');falloff.addColorStop(1,'#0f1b2900');
    c.fillStyle=falloff;c.fillRect(-130,-130,260,260);
    const start=Math.PI*.77,len=Math.PI*1.46;
    for(let i=0;i<=64;i++){
        const a=start+len*i/64,cs=Math.cos(a),sn=Math.sin(a);
        const major=i%8===0,r=major?99:106;
        c.strokeStyle=i<=rpm*64?'#ff7b32':i>54?'#ff583e':major?'white':'#ffffffae';
        c.lineWidth=major?3:1.55;c.beginPath();c.moveTo(cs*r,sn*r);c.lineTo(cs*115,sn*115);c.stroke();
        if(major){
            c.font='17px Barlow';c.textAlign='center';c.fillStyle='white';c.fillText(i/8,cs*86,sn*86+6);
        }
    }
    c.strokeStyle='#ff7027';c.lineWidth=5;c.beginPath();c.arc(0,0,121,start,start+len*rpm);c.stroke();
    if(audio){
        engine.frequency.setTargetAtTime(30+rpm*96,audio.currentTime,.065);
        const quiet=muted||dialog.open||!document.hasFocus();
        gain.gain.setTargetAtTime(quiet ? 0 : pressed('gas') ? .082 : .035,audio.currentTime,.035);
    }
    minimap();
}
function position(dt){
    const {x,z,angle,v}=car,h=(u,w)=>world.drivingHeight(u,w,car);
    const {y,grade,roll,travel,lift:bodyLift}=playerContact(car,world.drivingHeight);
    model.position.set(x,y,z);model.rotation.set(grade,-angle,roll,'YXZ');
    model.body.position.y=bodyLift;
    if(model.steering)model.steering.rotation.z=-car.lock*9;
    model.body.rotation.set(car.pitch,0,car.roll);
    for(let i=0;i<4;i++){
        const w=car.wheels[i];
        poseWheel(model,i,w.x,radius,w.z,w.spin,w.angle);
        model.wheels[i].position.y+=travel[i];
    }
    model.lamps.emissive.setHex(car.braking?0xff9273:0x9a1f0a);
    const drift=Math.atan2(car.slip,Math.max(5,v))*Math.min(1,Math.max(0,v/6));
    const course=angle+drift*.7;
    heading=Math.abs(course-heading)<.00001 ? course : heading+(course-heading)*(1-Math.exp(-dt*8));
    if(mode===4){
        model.body.localToWorld(view.position.set(-.394,1.183,.105));
        model.body.getWorldQuaternion(view.quaternion);
        view.rotateX(-.19);
        view.near=.04;view.fov=Math.min(100,Math.max(69,86/view.aspect**.58));
        view.updateProjectionMatrix();
        return;
    }
    view.near=.13;
    const a=mode===1?angle:mode===3?angle+.93:heading;
    const reach=[7.55,-.56,12,6.35][mode];
    const inside=car.garage || car.road.tunnel;
    let distance=inside?Math.min(6.6,reach):chaseDistance(world.roads,x,z,a,reach);
    const lift=Math.min(inside?2.68:5.3,[3.04,1.51,5.3,1.94][mode]);
    if(inside && distance>0){
        const dx=-Math.sin(a),dz=Math.cos(a);
        world.roads.boundaries(car,(u,w,U,W,r)=>{
            const det=dx*(W-w)-dz*(U-u);
            if(Math.abs(det)<.001)return;
            const d=((u-x)*(W-w)-(w-z)*(U-u))/det,t=((u-x)*dz-(w-z)*dx)/det;
            if(t>=0 && t<=1 && d>0)distance=Math.min(distance,Math.max(.5,d-r-.28));
        });
    }
    const horizon=car.suspension?.view??{grade,roll};
    const slope=horizon.grade*Math.cos(a-angle)+horizon.roll*Math.sin(a-angle);
    const X=x-Math.sin(a)*distance,Z=z+Math.cos(a)*distance;
    view.position.set(X,Math.max(h(X,Z)+1.2,y+car.heave+lift-Math.tan(slope)*distance),Z);
    const pitch=mode!==1 && distance<(inside?6.6:reach) ? Math.atan2(lift-1,distance+2) : [inside?.21:.175,.105,.27,.15][mode];
    view.rotation.set(slope-pitch,-a,0,'YXZ');
    view.fov=Math.max(57,Math.min(96,80/view.aspect**.6))+Math.abs(v)*.16;
    view.updateProjectionMatrix();
}
function resize(){
    if(tuning?.active){
        const {clientWidth:w,clientHeight:h}=el('view');
        renderer.setPixelRatio(Math.min(1.7,devicePixelRatio*1.25,Math.sqrt(2300000/(w*h))));
        renderer.setSize(w,h,false);tuning.dirty=true;return;
    }
    view.aspect=innerWidth/innerHeight;
    renderer.setPixelRatio(scale*Math.min(devicePixelRatio*1.25,1.65,Math.sqrt(2200000/(innerWidth*innerHeight))));
    renderer.setSize(innerWidth,innerHeight,false);
}
let last,lastDraw=0,elapsed=0,nextHud=0,inFlight=0;
let scale=1,frames=0,sample=0,previousFrame;
function adaptResolution(time){
    if(!sample){sample=time;return;}
    frames++;
    if(time-sample<1600)return;
    const fps=1000*frames/(time-sample);
    if(fps<22 && !world.reduced)world.setReducedDetail();
    const next=fps<32 ? Math.max(.58,scale-.14) : fps>55 ? Math.min(1,scale+.07) : scale;
    if(next!==scale){scale=next;resize();}
    frames=0;sample=time;
}
function frame(time){
    const dt=Math.min(.16,(time-(last??time))/1000);
    last=time;
    if(!loaded){
        if(world.tiles.get(key(cell(car.x),cell(car.z)))?.userData.lod!==0 || world.queue.some(j=>j.score<130))return;
        loaded=true;el('loading').style.display='none';
    }
    if(tuning.active){
        if(inFlight<2 && tuning.draw(renderer,dt))trackFrame();
        return;
    }
    if(dialog.open){sample=frames=0;return;}
    world.transit.update(car,world.height,world.traffic.time);
    elapsed+=dt;
    while(elapsed>=1/90){
        world.traffic.step(car,1/90);
        if(drive(car,pressed,world.roads,world.drivingHeight,1/90))notify('Impact');
        timeLap(car,1/90);
        tracks.step(car,world.drivingHeight,world.grassAt);
        smoke.step(car,world.drivingHeight,1/90);
        world.debris.step(1/90);
        const edge=Math.max(Math.abs(car.x),Math.abs(car.z));
        if(edge>8120 || (car.offroad && (world.drivingHeight(car.x,car.z)<-.38 || world.wet(car.x,car.z)))){
            if(edge>8120)relocate(...home);
            else reset();
            notify(edge>8120?'Map boundary · Returning to the start':'In the water · Back on the road');
            elapsed=0;taps.clear();return;
        }
        taps.clear();trip+=Math.hypot(car.v,car.slip)/90;
        elapsed-=1/90;
    }
    if(tires && !muted && document.hasFocus())tires.update(car);
    if(trip>14)el('hint').style.opacity=0;
    for(const tile of world.roads.solids.values())if(tile.moving.length)
        tile.moving=tile.moving.filter(move=>move(dt));
    world.stream(car,dt);
    position(dt);
    if(time>=nextHud){hud();nextHud=time+50;}
    // Bound queue latency when the GPU cannot keep up with the display.
    if(inFlight>=2)return;
    if(Math.abs(car.v)>1)adaptResolution(time);
    else sample=frames=0;
    const signature=[car.x,car.z,heading,car.v,car.lock.toFixed(4),car.pitch.toFixed(4),car.roll.toFixed(4),car.heave.toFixed(4),car.braking,mode,world.revision,innerWidth,innerHeight].join('/');
    // Ambient traffic keeps moving while the driver is parked. Limit idle
    // redraws without slowing the simulation or delaying camera changes.
    if(previousFrame===signature && time-lastDraw<50)return;
    lastDraw=time;
    previousFrame=signature;
    if(mode===4)rearView(model,renderer,world,time);
    else if(model.mirror)model.mirror.panel.visible=false;
    world.visibility.update(view,world.tiles);
    for(const tile of world.tiles.values())if(tile.lights && tile.visibility.mesh.visible)
        updateLights(tile.lights,tile.visibility.mesh.geometry.attributes.color,world.traffic.time);
    world.fleet.update(world.traffic.cars,world.trafficHeight,world.visibility);
    smoke.update();
    world.debris.update();
    renderer.render(world.scene,view);
    trackFrame();
}
function trackFrame(){
    inFlight++;
    const complete=()=>inFlight--;
    renderer.backend.device.queue.onSubmittedWorkDone().then(complete,complete);
}
let stopped=false;
function stopGame(message){
    if(stopped)return;
    stopped=true;loaded=false;
    silence();
    dialog.close();
    window.removeEventListener('resize',resize);
    world.worker?.terminate();
    el('loadStatus').textContent=message;
    el('retry').hidden=false;
    el('loading').style.display='grid';
    el('retry').focus();
}
async function start(){
    if(!isSecureContext)return stopGame('WebGPU requires a secure connection. Open Bay Drive over HTTPS or on localhost.');
    if(!navigator.gpu)return stopGame('Bay Drive requires WebGPU. Use a browser with WebGPU support and hardware acceleration enabled.');
    // Three's WebGPURenderer installs an automatic fallback. Select the
    // backend directly and use the same material library as WebGPURenderer.
    renderer=new T.Renderer(new T.WebGPUBackend({canvas:el('view')}));
    renderer.library=new T.StandardNodeLibrary();
    renderer.onDeviceLost=()=>{
        stopGame('The WebGPU device disconnected. Retry to restart your drive.');
        renderer.dispose().catch(console.error);
    };
    try {
        await renderer.init();
        // The canvas context is normally created lazily on the first frame.
        renderer.getContext();
    }catch(error){
        console.error(error);
        return stopGame('Could not start WebGPU. Check that hardware acceleration is enabled and your graphics driver is up to date.');
    }
    if(stopped)return;
    const [,gt,sport]=await Promise.all([world.init(),supercar(world.scene),coupe(world.scene)]);
    if(stopped)return;
    finishCars([gt,sport]);
    world.scene.add(tracks,smoke);
    if(!sanFrancisco){
        const presets=destinations(world.roads);
        home=presets[0].spawn;
        el('district').replaceChildren(new Option('Choose a starting point',''));
        for(const item of presets)el('district').add(new Option(item.name,item.spawn.join(',')));
    }
    car=spawn(world.roads,...home);heading=car.angle;
    tuning=new Tuning([gt,sport],world,message=>{
        model=tuning.car;
        if(mode===4 && !model.steering)mode=0;
        car.setup=tuning.saved;
        previousFrame=null;sample=frames=0;nextHud=0;
        resize();notify(message);
    });
    model=tuning.car;car.setup=tuning.saved;
    const photos=world.photos.visit(car.x,car.z);
    world.stream(car);
    await photos;
    if(stopped)return;
    controls();resize();window.addEventListener('resize',resize);
    await renderer.setAnimationLoop(frame);
}
start().catch(e=>{
    console.error(e);
    stopGame('Could not start Bay Drive. '+e.message);
});
