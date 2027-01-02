import assert from 'node:assert/strict';
import {keyboard} from '../drive/keyboard.js';
import {solver} from '../drive/vehicle.js';
import {axle,halfTrack,dynamics,steering,steeringLock,wheelAngle} from '../drive/dynamics.js';

const dt=1/90,mph=.44704;
const right=k=>k==='right',release=()=>false;

// Opposite keys may overlap on a keyboard. Preserve the most recent
// direction, even across a duplicate keydown or an entire sub-frame tap.
const input=keyboard();
const active=()=>['left','right','gas','handbrake'].filter(input.pressed);
input.down('KeyD');input.down('KeyW');input.step();
input.down('ArrowLeft');input.down('KeyD');
assert.deepEqual(active(),['left','gas']);
input.step();
assert.deepEqual(active(),['left','gas']);
input.up('ArrowLeft');
assert.deepEqual(active(),['right','gas']);
input.down('Space');input.up('Space');input.down('KeyA');input.up('KeyA');
assert.deepEqual(active(),['left','gas','handbrake']);
input.step();
assert.deepEqual(active(),['right','gas']);
input.down('ArrowRight');input.up('KeyD');input.step();
assert.deepEqual(active(),['right','gas']);
input.clear();
assert.deepEqual(active(),[]);

// Inspect requests at the physics boundary. Neither a slide nor a turn
// may cut throttle, change steering direction or inject a timed command.
let command;
const probe=solver({step(args){
    command=args;
    return {v:args.v,u:args.u,yaw:args.yaw,rim:args.v,traction:0};
}});
const sliding={...dynamics(),v:16,slip:-6,yaw:1,angle:0};
for(const [direction,gas,hand] of [['right',true,false],['right',true,true],
    ['left',true,false],['left',false,false],['left',true,false],['right',false,false]]){
    probe(sliding,k=>k===direction || (gas && k==='gas') || (hand && k==='handbrake'),0,dt);
    assert(sliding.drifting);
    assert.equal(command.gas,Number(gas && !hand));
    assert.equal(command.hand,hand);
    assert.equal(command.steer,sliding.lock);
    assert(command.steer*(direction==='right'?1:-1)>0);
}

// Steering is identical at the same speed regardless of yaw, side velocity,
// drift detection, rear grip or throttle. Sweep both keys and neutral.
for(const speed of [0,10,40,70]){
    const cars=[{...dynamics(),v:speed*mph},
        ...[-1,1].map(side=>({...dynamics(),v:speed*mph,slip:8*side,yaw:-side,
            rearSlip:.45*side,drifting:true,handbrake:1,wheelspin:16}))];
    for(const dir of ['right','left','right','both','left','']){
        for(let i=0;i<24;i++){
            for(const car of cars){
                const keys=k=>k===dir || (dir==='both' && ['left','right'].includes(k)) ||
                    (car.drifting && (k==='gas'||k==='handbrake'));
                steering(car,keys,dt);
                assert.equal(car.lock,cars[0].lock);
                if(dir==='right'||dir==='left')assert(car.lock*(dir==='right'?1:-1)>0);
                else if(i>=6)assert.equal(car.lock,0);
            }
        }
    }
}

// Use the same cones, surface transitions, collision checks and scoring as
// the driver. Only the canvas used for painting the station signs is mocked.
globalThis.location={search:'?city=proving'};
const {World}=await import('../drive/world.js');
const {spawn,drive,network}=await import('../drive/roads.js');
const {Run}=await import('../drive/practice.js');
const {guideX}=await import('../drive/proving-ground.js');
const {vehicle}=await import('../drive/physics.js');
const {measure}=await import('../drive/handling-test.js');
const context=new Proxy({},{get:(target,k)=>target[k]??(()=>{})});
globalThis.document={createElement:()=>({getContext:()=>context})};
const world=new World();
await world.loadCircuit();
const {roads,drivingHeight:height,stations}=world;

// A simple pursuit driver chooses W, A and D each physics tick.
// Its commands depend on the painted guide and current vehicle state.
function driver(car,speed,target){
    let gas,turn;
    const keys=k=>k==='gas'?gas:k==='left'?turn<0:k==='right'?turn>0:false;
    return run=>{
        const look=Math.max(3.5,car.v*.42);
        const delta=target(look)-car.angle;
        const desired=2*2.78*Math.sin(delta)/look;
        turn=Math.abs(desired)<.003 || (desired*car.lock>0 && Math.abs(car.lock)>Math.abs(desired)) ? 0 : Math.sign(desired);
        gas=car.v<speed*mph;
        const hit=drive(car,keys,roads,height,dt);
        assert(!hit,'unexpected contact at '+[car.x,car.z]);
        run.step(car,keys,hit);
    };
}

function gates(solve,index,speed){
    roads.resetCones();
    const run=new Run(index);
    const car=Object.assign(spawn(roads,...stations[index].spawn),{solve});
    const step=driver(car,speed,look=>Math.atan2(guideX(index,car.z-look)-car.x,look));
    for(let i=0;i<3600 && !run.done;i++){
        step(run);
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
        step(run);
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

const pad=network([['Pad',2,500,1,0,0,0,1000,0,-2000]]);
const flat=()=>2;

// Keep W down well after releasing the steering key. With a saturated
// rear axle the car used to start rotating *after* the wheels centred.
function corrections(solve){
    const crest=(x,z)=>Math.abs(z)<10 ? -z*z/1000 : (50-10*Math.abs(z))/500;
    for(const [speed,power,grip,ticks,road,fromCoast] of [
        [50,100,1,5,crest], [60,125,1,4,flat], [35,100,.8,9,flat],
        [85,100,.55,9,flat], [70,125,.55,18,flat], [90,100,1,14,flat],
        [110,100,1,18,flat,true]
    ])for(const side of ['KeyA','KeyD']){
        const car=Object.assign(spawn(pad,0,speed*mph,0),{solve,v:speed*mph,setup:{power},surfaceGrip:grip});
        const kb=keyboard(),sign=side==='KeyD'?1:-1;
        const step=()=>{
            assert(!drive(car,kb.pressed,pad,road,dt));
            kb.step();
            assert(!car.drifting && Math.abs(car.rearSlip)<.075 && Math.abs(Math.atan2(car.slip,car.v))<.09,
                'unexpected slide at '+[speed,power,grip,ticks,side]);
        };
        if(!fromCoast)kb.down('KeyW');
        for(let i=0;i<90 && car.z>4;i++)step();
        if(fromCoast)kb.down('KeyW');
        kb.down(side);
        for(let i=0;i<ticks;i++)step();
        assert(sign*car.lock>0 && sign*car.yaw>0);
        kb.up(side);
        for(let i=0;i<180;i++){
            step();
            if(i>=45)assert(Math.abs(car.yaw)<.02,'kept rotating after steering release');
        }
        assert(car.angle*sign>0 && car.angle*sign<.14 && car.lock===0);
        if(road===crest)assert(car.z< -10);
    }
}

function rack(solve){
    // Outside front wheel centre path at walking speed, after settling.
    const parking={...dynamics(),v:0,angle:0};
    for(let i=0;i<60;i++){
        parking.v=.8;
        solve(parking,right,0,dt);
    }
    const diameter=2*Math.hypot(axle+parking.slip/parking.yaw,parking.v/parking.yaw+halfTrack);
    console.log('Outside front wheel center diameter (m)',diameter.toFixed(2));
    assert(diameter>10 && diameter<12);
    let prior=Infinity;
    for(const speed of [10,40,70]){
        const car={...dynamics(),v:speed*mph};
        const lock=steeringLock(car.v);
        assert(lock>0 && lock<prior);
        prior=lock;
        let up=0,down=0;
        while(car.lock<lock*.9 && up<90){
            steering(car,right,dt);
            if(!up)assert(car.lock>0 && car.lock<.15*lock,'one-tick steering precision');
            up++;
        }
        while(car.lock>0 && down<90){steering(car,release,dt);down++;}
        assert(up*dt<.25 && down*dt<.09 && down<up);

        const coast={...dynamics(),v:speed*mph,angle:0};
        for(let i=0;i<36;i++)solve(coast,right,0,dt);
        assert(coast.yaw>.26);
        let settle=0;
        while(Math.abs(coast.yaw)>5*Math.PI/180 && settle<90){
            solve(coast,release,0,dt);
            settle++;
        }
        assert(settle*dt<.34);
    }
}

function countersteer(solve,sign,grip){
    const car=Object.assign(spawn(pad,0,0,0),{solve,v:35*mph,surfaceGrip:grip});
    const turn=sign>0?'right':'left',counter=sign>0?'left':'right';
    function step(n,...inputs){
        for(let i=0;i<n;i++){
            const hit=drive(car,k=>inputs.includes(k),pad,flat,dt);
            assert(!hit);
            for(const w of car.wheels){
                assert.equal(w.angle,w.z>0 ? 0 : wheelAngle(car.lock,w.x));
                if(w.z>0)continue;
                if(inputs.includes(turn))assert(w.angle*sign>0);
                if(inputs.includes(counter))assert(w.angle*sign<0);
            }
            assert.equal(car.braking,inputs.includes('handbrake')||inputs.includes('stop'));
        }
    }
    step(16,turn,'gas');
    step(10,turn,'gas','handbrake');
    step(49,turn,'gas');
    assert(car.drifting && car.slip*sign<0 && car.yaw*sign>0);
    const original=car.yaw*sign;
    step(1,counter,'gas');
    assert(car.yaw*sign>0 && car.drifting,'yaw must retain inertia after steering reverses');
    step(10,counter,'gas');
    assert(car.lock*sign<-.13 && car.drifting);
    step(7,'gas');
    assert.equal(car.lock,0);
    assert(car.drifting,'wheels should centre while the body is still sliding');
    step(1,counter);
    assert(car.lock*sign<0);
    step(22,counter,'gas');
    assert(car.yaw*sign<original,'countersteer should slow the original turn');
    step(1,turn,'handbrake');
    assert.equal(car.handbrake,1);
    step(1,counter);
    assert.equal(car.handbrake,0);
    step(7);
    assert.equal(car.lock,0);
}

// A single handbrake pull can start a sustained stock-power slide. Use
// short opposite-lock corrections, then lift completely and let the tires
// settle the chassis with the rack centred.
function sustain(solve,turn,counter){
    const car=Object.assign(spawn(pad,0,0,0),{solve,v:35*mph});
    for(let i=0;i<75;i++){
        drive(car,k=>k==='gas'||k===turn||(k==='handbrake' && i>=16 && i<26),pad,flat,dt);
    }
    const sign=turn==='right'?1:-1;
    for(let i=0;i<360;i++){
        drive(car,k=>k==='gas'||(k===counter && i%40<11),pad,flat,dt);
        assert(car.drifting && car.slip*sign<0 && car.v>12 && !car.braking);
        assert(car.lock*sign<=0 && Math.abs(Math.atan2(car.slip,car.v))<.55);
    }
    for(let i=0;i<90;i++){
        drive(car,release,pad,flat,dt);
        if(i>=6)assert.equal(car.lock,0);
    }
    assert(!car.drifting && Math.abs(car.yaw)<.03 && Math.abs(car.slip)<.1);
}

{
    const engine=await vehicle();
    try{
        corrections(engine.solve);
        rack(engine.solve);
        sustain(engine.solve,'right','left');
        sustain(engine.solve,'left','right');
        for(const sign of [-1,1])for(const surfaceGrip of [1,.55]){
            countersteer(engine.solve,sign,surfaceGrip);
            const car={...dynamics(),angle:0,v:70*mph,surfaceGrip};
            const turn=sign>0?'right':'left';
            for(let i=0;i<720 && car.v>0;i++){
                engine.solve(car,k=>k==='stop'||k===turn,0,dt);
                assert(car.angle*sign>=0 && Math.abs(car.angle)<Math.PI/3);
            }
            assert(car.angle*sign>.2 && Math.hypot(car.v,car.slip)<.01);
        }
        const held=Object.assign(spawn(roads,...stations[0].spawn),{solve:engine.solve});
        for(let i=0;i<180;i++)drive(held,k=>k==='gas'||k==='stop',roads,height,dt);
        assert(Math.abs(held.z-stations[0].spawn[1])<.05,'brake must hold the car at rest');
        assert(held.wheelspin>15);
        const weave=gates(engine.solve,1,25),change=gates(engine.solve,2,40);
        const dry=circle(engine.solve,145,40),wet=circle(engine.solve,-75,30);
        assert(Math.abs(dry-.8)<.06 && Math.abs(wet-.45)<.04);
        assert.equal(circle(engine.solve,-75,40),null,'40 mph should exceed wet grip');
        console.log(engine.id,'25 mph slalom / 40 mph lane change (s)',weave,change,
            '40 mph dry / 30 mph wet circle (mean g)',dry.toFixed(2),wet.toFixed(2));
    }finally{
        engine.dispose?.();
    }
    // Repeat with a fresh car and stock tuning.
    const m=await measure();
    assert(m.turn>0 && m.turn<.055 && m.reversal>.05 && m.reversal<.14);
    assert(m.dry>41 && m.dry<52 && m.wet>m.dry*1.35);
    assert(m.acceleration>4 && m.acceleration<7);
    assert(m.corner>8 && m.corner<21,'20 mph full-power corner space');
    assert(m.samples.length===163 && m.samples.every(Number.isFinite) && Math.abs(m.samples.at(-1))<.2);
    console.log(engine.id,'0–60 mph (s), 70–0 mph dry/wet (m), 90° turn (m), turn/reversal (ms)',
        m.acceleration.toFixed(2),m.dry.toFixed(1),m.wet.toFixed(1),m.corner.toFixed(1),
        Math.round(1000*m.turn),Math.round(1000*m.reversal));
}
