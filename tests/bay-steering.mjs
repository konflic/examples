import assert from 'node:assert/strict';
import {axle,halfTrack,dynamics,steering,steeringLock,integrate,readyToSwitch} from '../drive/dynamics.js';

const dt=1/90,mph=.44704;
const right=k=>k==='right',release=()=>false;

// Outside front wheel center path at walking speed, before the tire width.
const parking={...dynamics(),v:0,angle:0};
for(let i=0;i<180;i++)steering(parking,right,dt);
parking.v=.8;
integrate(parking,right,0,dt);
const diameter=2*Math.hypot(axle+parking.slip/parking.yaw,parking.v/parking.yaw+halfTrack);
assert(diameter>10.9 && diameter<11.3);
console.log('Full-lock turning diameter (m)',diameter.toFixed(2));

// Hold road speed constant and measure the rack separately from yaw inertia.
let prior=Infinity;
for(const speed of [10,40,70]){
    const car={...dynamics(),v:speed*mph};
    for(let i=0;i<180;i++)steering(car,right,dt);
    const lock=car.lock;
    assert(lock>0 && lock<prior);
    prior=lock;
    let up=0,down=0;
    while(car.lock>lock*.1 && down<90){steering(car,release,dt);down++;}
    Object.assign(car,dynamics());
    while(car.lock<lock*.9 && up<90){
        steering(car,right,dt);
        if(!up)assert(car.lock>0 && car.lock<.15*lock,'one-tick steering precision');
        up++;
    }
    assert(up*dt<.24 && down*dt<.13 && down<up);

    // Then coast through a 400 ms steering input and measure the chassis.
    const coast={...dynamics(),v:speed*mph,angle:0};
    for(let i=0;i<36;i++)integrate(coast,right,0,dt);
    assert(coast.yaw>.3);
    let settle=0;
    while(Math.abs(coast.yaw)>5*Math.PI/180 && settle<90){
        integrate(coast,release,0,dt);
        settle++;
    }
    assert(settle*dt<.34);
    console.log(speed+' mph rack to 90% / return to 10% / yaw below 5°/s (ms)',
        ...[up,down,settle].map(t=>Math.round(t*dt*1000)));
}

// Full braking must leave enough lateral grip to turn into a bend without
// reversing the direction of steering or spinning the rear around.
for(const surfaceGrip of [1,.55])for(const direction of [1,-1]){
    const car={...dynamics(),angle:0,v:70*mph,surfaceGrip};
    const turn=direction>0?'right':'left';
    for(let i=0;i<720 && car.v>0;i++){
        integrate(car,k=>k==='stop'||k===turn,0,dt);
        assert(car.angle*direction>=0 && Math.abs(car.angle)<Math.PI/3);
    }
    assert(car.angle*direction>.2 && Math.hypot(car.v,car.slip)<.01);
}

// Use the same cones, surface transitions, collision checks and scoring as
// the driver. Only the canvas used for painting the station signs is mocked.
globalThis.location={search:'?city=proving'};
const {World}=await import('../drive/world.js');
const {spawn,drive,network}=await import('../drive/roads.js');
const {Run}=await import('../drive/practice.js');
const {guideX}=await import('../drive/proving-ground.js');
const {vehicle,engines}=await import('../drive/physics.js');
const {measure}=await import('../drive/handling-test.js');
const context=new Proxy({},{get:(target,k)=>target[k]??(()=>{})});
globalThis.document={createElement:()=>({getContext:()=>context})};
const world=new World();
await world.loadCircuit();
const {roads,drivingHeight:height,stations}=world;

// A simple pursuit driver chooses W, A and D every two physics ticks.
// Its commands depend on the painted guide and current vehicle state.
function driver(car,speed,target){
    let gas,turn;
    const keys=k=>k==='gas'?gas:k==='left'?turn<0:k==='right'?turn>0:false;
    return (tick,run)=>{
        if(tick%2===0){
            const look=Math.max(3.5,car.v*.42);
            const delta=target(look)-car.angle;
            const lock=steeringLock(car.v);
            const desired=2*2.78*Math.sin(delta)/(look*lock)-.1*car.yaw;
            const error=desired-car.steer;
            turn=Math.abs(error)<.04?0:Math.sign(error);
            gas=car.v<speed*mph;
        }
        const hit=drive(car,keys,roads,height,dt);
        assert(!hit,'unexpected contact');
        run.step(car,keys,hit);
    };
}

function gates(solve,index,speed){
    roads.resetCones();
    const run=new Run(index);
    const car=Object.assign(spawn(roads,...stations[index].spawn),{solve});
    const step=driver(car,speed,look=>Math.atan2(guideX(index,car.z-look)-car.x,look));
    for(let i=0;i<3600 && !run.done;i++){
        step(i,run);
        if(run.gate)assert(Math.abs(car.v-speed*mph)<.45,'outside test speed');
    }
    assert(run.done && run.gate===(index===1?12:10));
    assert.equal(run.missed,0);
    assert.equal(roads.coneHits,0);
    return run.time.toFixed(2);
}

// Approach tangentially from rest. Stay within the painted 36–44 m ring
// for a whole lap or report the point where the car first ran wide.
function circle(solve,z,speed){
    const car=Object.assign(spawn(roads,80,z+80,0),{solve});
    const run=new Run(3);
    const angle=()=>Math.atan2(z-car.z,120-car.x);
    let entered=false,total=0,n=0;
    const step=driver(car,speed,look=>{
        const t=angle()+look/40;
        if(!entered && t<0)return 0;
        return Math.atan2(120-40*Math.cos(t)-car.x,car.z-z+40*Math.sin(t));
    });
    for(let i=0;i<3600;i++){
        step(i,run);
        if(!entered && car.z>z)continue;
        entered=true;
        assert.equal(car.surfaceGrip,z<0?.55:1);
        const r=Math.hypot(car.x-120,car.z-z);
        if(r>44)return null;
        assert(r>=36,'cut the inside of the pad');
        total+=run.lateral;n++;
        if(angle()<0 && car.x<120 && car.z-z<.25)return total/n;
    }
    throw Error('skidpad timeout');
}

// Check what happens when the steering key is released while W stays
// down. The open-loop coasting trial alone can't catch a power slide.
const pad=network([['Pad',2,150,1,0,0,0,1000,0,-2000]]);
function turnAndRelease(solve,sign){
    const car=Object.assign(spawn(pad,0,0,0),{solve,v:40*mph});
    const input=key=>key==='gas'||key===(sign>0?'right':'left');
    const flat=()=>2;
    for(let i=0;i<36;i++)drive(car,input,pad,flat,dt);
    const start=car.angle;
    assert(sign*start>.12 && car.yaw*sign>.45,'steering must respond while accelerating');
    let settle=0;
    for(let i=0;i<90;i++){
        drive(car,key=>key==='gas',pad,flat,dt);
        if(Math.abs(car.yaw)>5*Math.PI/180)settle=i+1;
        assert(!car.drifting,'uncommanded power slide after steering release');
    }
    assert(settle*dt<.35,'delayed recovery with throttle held');
    assert(Math.abs(car.angle-start)<7*Math.PI/180,'too much turn after release');
}

// Measure the angle of the velocity relative to the nose. A tight turn
// with the rear still tracking, or a puff of smoke, should never pass.
function slide(solve,sign,speed,tap,{grip=1,assist=true,catchAt=0}={}){
    const car=Object.assign(spawn(pad,0,0,0),{solve,v:speed*mph,surfaceGrip:grip,cornerAssist:assist});
    const run=new Run(3),turn=sign>0?'right':'left',opposite=sign>0?'left':'right';
    const label=[speed,'mph',turn,tap?'tap':'power',grip,assist].join(' ');
    let entry=Infinity,peak=0,duration=0;
    for(let i=0;i<180;i++){
        const key=(!catchAt || i<catchAt) ? turn : i<catchAt+36 ? opposite : null;
        // Catch the slide by lifting while countersteering. With the
        // accelerator still down, the same correction should sustain it.
        const input=k=>(k==='gas' && (!catchAt || i<catchAt))||k===key||(tap && i===14 && k==='handbrake');
        const hit=drive(car,input,pad,()=>2,dt);
        assert(!hit && car.v>4,label+' spin or impact');
        run.step(car,input,hit);
        const beta=-sign*Math.atan2(car.slip,car.v)*180/Math.PI;
        peak=Math.max(peak,beta);
        if(beta>10 && car.rearSlip*sign<-.1 && car.drifting && car.skid>.15){
            entry=Math.min(entry,i+1);
            duration++;
        }
    }
    if(speed===20 && assist && !tap){
        assert(peak<5 && !run.driftTicks,label+' unexpected low-speed drift');
        return;
    }
    assert(entry<=(tap && speed>=30?65:95),label+' late entry '+entry);
    assert(peak>(speed===20?13:22) && peak<50,label+' peak '+peak);
    assert(duration>=(catchAt?35:speed===20?50:80),label+' short slide '+duration);
    if(catchAt)assert(!car.drifting && Math.abs(car.slip)<1,label+' failed to countersteer');
    for(let i=0;i<180;i++){
        drive(car,release,pad,()=>2,dt);
        run.step(car,release,false);
    }
    assert(!car.drifting && !car.manualSlide && Math.abs(car.yaw)<.06 && Math.abs(car.slip)<.2,label+' failed to recover');
    assert.match(run.report(),/^Drift /);
    // A collision can knock the car sideways for several ticks.
    car.drifting=true;
    run.step(car,release,true);
    run.step(car,release,false);
    assert.equal(run.driftTicks,0);
    return [entry,duration,Math.round(peak)];
}

// One Space tap followed by eight seconds of countersteering. Measure
// actual motion so a persistent HUD indicator or a spin cannot pass.
function holdDrift(solve,sign,{speed=35,grip=1,feather=false,inside=false,coast=false}={}){
    const car=Object.assign(spawn(pad,0,0,0),{solve,v:speed*mph,surfaceGrip:grip});
    const turn=sign>0?'right':'left',counter=sign>0?'left':'right';
    const label=[turn,speed,grip,feather?'feather':coast?'coast':inside?'inside':'steady'].join(' ');
    for(let i=0;i<75;i++){
        drive(car,k=>(k==='gas' && (!coast || i>=60))||k===turn||(i===14 && k==='handbrake'),pad,()=>2,dt);
    }
    assert(car.drifting,label+' did not break traction');
    const run=new Run(3);
    run.step(car,release,false);
    assert(run.report().includes(sign>0?'W + A':'W + D'),label+' countersteering hint');
    const start=car.angle;
    let sideways=0,steering=0,opposite=0,distance=0,heading=0;
    const ticks=inside?360:720;
    for(let i=0;i<ticks;i++){
        // Lift for 0.16 s once a second and vary the steering as the car loads up.
        const gas=!feather || i%90<76;
        const key=inside?turn:feather && i%90<20?null:counter;
        const hit=drive(car,k=>(k==='gas' && gas)||k===key,pad,()=>2,dt);
        const beta=-sign*Math.atan2(car.slip,car.v);
        assert(!hit && car.drifting && beta>.1 && beta<.9,label+' lost drift at tick '+i);
        assert(car.v>4 && car.handbrake<.05,label+' lost speed or pulled handbrake');
        if(beta>.21 && -sign*car.rearSlip>.15 && car.skid>.15)sideways++;
        if(key===counter){
            steering++;
            if(sign*car.lock<-.05)opposite++;
        }
        distance+=Math.hypot(car.v,car.slip)*dt;
        if(i===359)heading=sign*(car.angle-start);
    }
    assert(sideways>.8*ticks && heading>1 && distance>6*ticks*dt,label+' too little sideways motion');
    if(!inside)assert(opposite>.7*steering,label+' front wheels not countersteering');
    for(let i=0;i<180;i++)drive(car,release,pad,()=>2,dt);
    assert(!car.drifting && !car.driftTrim && Math.abs(car.yaw)<.06 && Math.abs(car.slip)<.2,label+' failed to recover');
    return heading;
}

// Lift both keys from an established drift. Measure the last out-of-bounds
// tick so a momentary zero crossing followed by a fishtail cannot pass.
function driftExit(solve,sign,grip,inside=false){
    const car=Object.assign(spawn(pad,0,0,0),{solve,v:35*mph,surfaceGrip:grip});
    const step=keys=>drive(car,keys,pad,()=>2,dt);
    for(let i=0;i<270;i++){
        const key=(inside || i<75 ? sign : -sign)>0?'right':'left';
        step(k=>k===key || k==='gas' || (i===14 && k==='handbrake'));
    }
    const deg=180/Math.PI,angle=()=>-sign*Math.atan2(car.slip,car.v)*deg;
    assert(car.drifting && angle()>15 && car.yaw*sign>0);
    const start=car.angle;
    let settle=0;
    for(let i=0;i<135;i++){
        step(release);
        assert(!car.driftTrim && !car.driftWidth && !car.transfer,'uncommanded drift hold');
        assert(angle()>-2,'snap into opposite slide');
        assert((car.angle-start)*sign*deg<8,'kept rotating into the corner');
        if(Math.abs(angle())>3 || Math.abs(car.yaw)*deg>5 || Math.abs(car.lock)*deg>3)settle=(i+1)*dt;
    }
    assert(settle<(grip<1?1.05:inside?.72:.64),'slow drift exit '+settle);
    return settle;
}

// Check both a lever tap and a timed countersteer with the throttle.
function wetSwitch(solve,action){
    const car=Object.assign(spawn(pad,0,0,0),{solve,v:35*mph,surfaceGrip:.55});
    const step=keys=>drive(car,keys,pad,()=>2,dt);
    for(let i=0;i<270;i++)
        step(k=>k==='gas'||k===(i<75?'right':'left')||(k==='handbrake' && i===14));
    assert(car.drifting && car.slip<0);
    if(typeof action==='number'){
        for(let i=0;i<action;i++)step(k=>k==='left');
        const link=action>=18 && action<=40;
        assert.equal(readyToSwitch(car),link);
        step(k=>k==='left'||k==='gas');
        assert.equal(!!car.transfer?.flick,link);
        if(!link)return;
        for(let i=0;i<135 && car.transfer;i++)step(k=>k==='left'||k==='gas');
        assert(car.drifting && car.slip>0 && car.yaw<0 && !car.braking,'wet throttle switch');
        return;
    }
    const entry=Math.hypot(car.v,car.slip);
    for(let i=0;i<135;i++){
        step(k=>k==='left'||(k==='gas' && (action!=='lift'||i<10))||
            (k==='handbrake' && (action==='hold'||i<9)));
        if(i===0)assert(car.transfer && !car.braking);
        if(i===30 && action!=='tap'){
            assert(!car.transfer);
            assert.equal(car.braking,action==='hold');
            return;
        }
        if(car.drifting && car.slip>0){
            assert.equal(action,'tap');
            assert(Math.hypot(car.v,car.slip)>=entry && car.yaw<0 && !car.braking);
            return;
        }
    }
    assert.fail('wet switch timed out');
}

// Drive the actual skidpad entry. Coast into the bend, tap Space once
// and unwind the steering. The approach must be clear of signposts.
function coastTap(solve,sign,speed,tapAt){
    const car=Object.assign(spawn(roads,...stations[3].spawn),{solve});
    const turn=sign>0?'right':'left';
    const run=new Run(3);
    for(let i=0;i<500 && car.v<speed*mph;i++){
        assert(!drive(car,k=>k==='gas',roads,height,dt));
    }
    assert(car.v>=speed*mph);
    for(let i=0;i<250;i++){
        const keys=k=>(i<42 && k===turn)||(i===tapAt && k==='handbrake');
        const hit=drive(car,keys,roads,height,dt);
        assert(!hit,'skidpad entry blocked '+[turn,speed,i,car.x,car.z]);
        run.step(car,keys,hit);
        if(car.drifting)assert(sign*car.slip<0,'tail should slide outward');
    }
    assert(run.peakAngle>13 && run.peakAngle<45 && run.driftTicks>8,
        [turn,speed,tapAt,'coasting tap',run.peakAngle,run.driftTicks].join(' '));
    assert(!car.drifting && Math.abs(car.slip)<.2 && car.v>2,'recover after coasting tap');
}

for(const id of Object.keys(engines)){
    const engine=await vehicle(id);
    try{
        const tight=Object.assign(spawn(pad,0,0,0),{solve:engine.solve});
        for(let i=0;i<270;i++){
            drive(tight,k=>k==='gas'||k==='left',pad,()=>2,dt);
            assert(!tight.drifting,'clean low-speed turns should not register a drift');
        }
        assert(tight.angle<-Math.PI/2);
        for(const sign of [-1,1]){
            turnAndRelease(engine.solve,sign);
            coastTap(engine.solve,sign,25,14);
            coastTap(engine.solve,sign,30,0);
            coastTap(engine.solve,sign,40,14);
            for(const tap of [false,true]){
                slide(engine.solve,sign,20,tap);
                const result=slide(engine.solve,sign,30,tap);
                if(sign===1)console.log(id,tap?'Space tap':'power','30 mph entry tick / duration ticks / peak °',...result);
                slide(engine.solve,sign,30,tap,{grip:.55});
                slide(engine.solve,sign,30,tap,{assist:false});
                slide(engine.solve,sign,45,tap);
            }
            slide(engine.solve,sign,35,true,{catchAt:75});
            const exit=driftExit(engine.solve,sign,1);
            const wetExit=driftExit(engine.solve,sign,.55);
            assert(wetExit>exit,'recovery should depend on tire grip');
            driftExit(engine.solve,sign,1,true);
            if(sign===1)console.log(id,'35 mph entry, dry / wet drift exit (s)',exit.toFixed(2),wetExit.toFixed(2));
            const wide=holdDrift(engine.solve,sign);
            const tightTurn=holdDrift(engine.solve,sign,{inside:true});
            assert(wide+.25<tightTurn,'countersteering should open the line');
            holdDrift(engine.solve,sign,{coast:true});
            holdDrift(engine.solve,sign,{speed:30,feather:true});
            holdDrift(engine.solve,sign,{speed:40,grip:.55});
        }
        for(const action of ['tap','lift','hold',14,18,27,40,48])wetSwitch(engine.solve,action);
        const held=Object.assign(spawn(roads,...stations[0].spawn),{solve:engine.solve});
        for(let i=0;i<180;i++)drive(held,k=>k==='gas'||k==='stop',roads,height,dt);
        assert(Math.abs(held.z-stations[0].spawn[1])<.05,'brake must hold the car at rest');
        assert.equal(held.wheelspin>4,id==='bay'||id==='jolt');
        const weave=gates(engine.solve,1,25),change=gates(engine.solve,2,40);
        const dry=circle(engine.solve,145,40),wet=circle(engine.solve,-75,30);
        assert(Math.abs(dry-.8)<.06 && Math.abs(wet-.45)<.04);
        assert.equal(circle(engine.solve,-75,40),null,'40 mph should exceed wet grip');
        console.log(id,'25 mph slalom / 40 mph lane change (s)',weave,change,
            '40 mph dry / 30 mph wet circle (mean g)',dry.toFixed(2),wet.toFixed(2));
    }finally{
        engine.dispose?.();
    }
    // The Compare dialog runs independent, untuned trials using this same path.
    const m=await measure(id);
    assert(m.turn>0 && m.turn<.13 && m.reversal>.05 && m.reversal<.22);
    assert(m.dry>41 && m.dry<52 && m.wet>m.dry*1.35);
    assert(m.acceleration>4 && m.acceleration<7);
    // With assist off, the rear can now rotate under power at 20 mph.
    assert(m.assisted>8 && m.assisted<11 && m.manual>m.assisted+1 && m.manual<18,'20 mph corner space');
    assert(m.samples.length===163 && m.samples.every(Number.isFinite) && Math.abs(m.samples.at(-1))<.2);
    console.log(id,'0–60 mph (s), 70–0 mph dry/wet (m), 90° turn assist on/off (m), turn/reversal (ms)',
        m.acceleration.toFixed(2),m.dry.toFixed(1),m.wet.toFixed(1),m.assisted.toFixed(1),m.manual.toFixed(1),
        Math.round(1000*m.turn),Math.round(1000*m.reversal));
}
