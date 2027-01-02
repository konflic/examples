import assert from 'node:assert/strict';
import {keyboard} from '../drive/keyboard.js';
import {axle} from '../drive/dynamics.js';

globalThis.location={search:'?city=proving&station=5'};
const {World}=await import('../drive/world.js');
const {spawn,drive}=await import('../drive/roads.js');
const {Run}=await import('../drive/practice.js');
const {eightPoint,eightHalfWidth}=await import('../drive/proving-ground.js');
const {vehicle}=await import('../drive/physics.js');
const context=new Proxy({},{get:(target,k)=>target[k]??(()=>{})});
globalThis.document={createElement:()=>({getContext:()=>context})};
const world=new World();
await world.loadCircuit();
const {roads,drivingHeight:height,stations}=world;

// Follow the painted curve through three laps and into the next lobe
// so the last change of direction is measured in full.
const path=[],mph=.44704,dt=1/90,laps=3;
for(let i=0;i<=1800*laps+900;i++){
    const t=i*Math.PI/900,[x,z]=eightPoint(t),prev=path.at(-1);
    const d=prev?prev.d+Math.hypot(x-prev.x,z-prev.z):0;
    path.push({x,z,d});
}
const lobe=path[900].d;
const speed=car=>Math.hypot(car.v,car.slip);

// Pure pursuit at 15 Hz. Aim 7 m ahead and release the steering key
// as the rack catches up.
function follow(car,n,distance){
    let j=n;
    while(path[j].d<path[n].d+7)j++;
    const delta=Math.atan2(path[j].x-car.x,car.z-path[j].z)-car.angle;
    const desired=Math.atan(4*axle*Math.sin(delta)/distance(j));
    const caught=desired*car.lock>0 && Math.abs(car.lock)>=Math.abs(desired);
    return Math.abs(desired)<.003 || caught ? 0 : Math.sign(desired);
}

// The driver can only press W, A and D. Approach each bend at 34 mph,
// accelerate across the middle and coast back down for the next bend.
function lap(engine,power){
    const car=Object.assign(spawn(roads,...stations[4].spawn),{solve:engine.solve,setup:{power}});
    const run=new Run(4),links=[];
    const distance=i=>Math.hypot(path[i].x-car.x,path[i].z-car.z);
    const finish=2*laps*lobe+42;
    let n=0,last=0,turn=0,gas=true,worst=0,entrySpeed=0;
    const keys=k=>(k==='gas' && gas)||(k==='left' && turn<0)||(k==='right' && turn>0);
    assert(distance(0)<.01 && Math.abs(car.angle-stations[4].spawn[2])<.001);
    for(let ticks=0;ticks<18000;ticks++){
        // Advance locally so a shortcut cannot skip the other half of the 8.
        while(distance(n+1)<distance(n))n++;
        const {d}=path[n],crossing=(links.length+1)*lobe;
        worst=Math.max(worst,distance(n));
        assert(worst<1.25,'departed from the guide at '+d);
        if(d>finish)break;

        if(ticks%6===0){
            turn=follow(car,n,distance);
            gas=speed(car)<34*mph || Math.abs(d-crossing)<6;
        }

        const hit=drive(car,keys,roads,height,dt);
        run.step(car,keys,hit);
        const v=speed(car);
        assert(!hit && !car.braking && !car.handbrake && car.contactMask===15);
        assert(!car.drifting && !run.driftTicks,'unexpected drift at '+d);
        // A tuned motor can spin the rear wheels under acceleration.
        if(car.skid)assert(power>100 && car.wheelspin>1.5,'unexpected skid at '+d);
        assert(Math.abs(Math.atan2(car.slip,car.v))<.08 && Math.abs(car.rearSlip)<.03,
            'lost grip at '+d);
        if(d>50)assert(v>33*mph,'lost speed in a bend at '+d);

        if(last<crossing-6 && d>=crossing-6)entrySpeed=v;
        if(last<crossing+6 && d>=crossing+6){
            assert(entrySpeed>0 && v>entrySpeed+4*mph,'failed to accelerate across the middle');
            links.push((entrySpeed/mph).toFixed(1)+' → '+(v/mph).toFixed(1));
            entrySpeed=0;
        }
        last=d;
    }
    assert(path[n].d>=finish && links.length===2*laps,'incomplete figure eight');
    console.log(engine.id,power+'% torque · W/A/D only',laps,'laps',links.join(', '),'mph',
        'no lateral slides, max center error',worst.toFixed(2)+' m');
}

// Test driver only. Measure heading and curvature from adjacent paint
// samples so pursuit still works through the double-valued crossing.
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const direction=(a,b)=>Math.atan2(b.x-a.x,a.z-b.z);
const deg=180/Math.PI;
for(let i=1;i<path.length-1;i++){
    const a=path[i-1],p=path[i],b=path[i+1];
    p.heading=direction(a,b);
    p.curve=2*wrap(direction(p,b)-direction(a,p))/(b.d-a.d);
}

// Aim for shallow slip along the straights and more angle in tight bends.
// Use direction of travel, since the nose can point well inside the bend.
function balance(car,n,side,beta){
    const p=path[n],v=speed(car);
    let j=n;
    while(path[j].d<p.d+7)j++;
    const curve=.25*p.curve+.75*path[j].curve;
    const offset=(car.x-p.x)*Math.cos(p.heading)+(car.z-p.z)*Math.sin(p.heading);
    const heading=wrap(car.angle+beta-p.heading);
    const demand=-curve*v*v+.42*offset+1.1*v*heading;
    const aim=side*Math.min(30,Math.max(side*beta<0?20:11,5*demand*side))/deg;

    // Anticipate which way the tail is moving. Pulse the opposite key
    // to check the rotation, letting go to allow more angle to build.
    const slip=Math.sin(car.rearSlip);
    const courseRate=(-10*slip**3/(Math.abs(slip)**3+.08)-1.4*beta)/v;
    const error=courseRate+3.2*(beta-aim)-car.yaw;
    const counter=Math.sign(beta+.16*(courseRate-car.yaw));
    if((Math.abs(aim-beta)>.16 && Math.abs(error)>.32) ||
        (Math.abs(beta)<.09 && Math.abs(error)>.12))return Math.sign(error);
    return counter*error>0?counter:0;
}

// Start from rest. One contiguous Space press, then keyboard decisions
// every 100 ms. Continue beyond the second crossover back to the entry.
function oneTap(engine){
    const car=Object.assign(spawn(roads,...stations[4].spawn),{solve:engine.solve});
    const distance=i=>Math.hypot(path[i].x-car.x,path[i].z-car.z);
    const run=new Run(4),input=keyboard(),gaps=[];
    const finish=2*lobe+98;
    let tap=Infinity,gas=true,turn=0,n=0,held=0,worst=0,side=1,change=0,lift=-100;
    let entry,drifts=0,prior=0,gap=0,slowest=Infinity,counters=0,lifts=0;
    for(let t=0;t<6000;t++){
        while(distance(n+1)<distance(n))n++;
        const {d}=path[n],beta=Math.atan2(car.slip,car.v);
        worst=Math.max(worst,distance(n));
        assert(worst<eightHalfWidth,'left the figure eight at '+d);
        if(d>=finish)break;
        if(d>=78 && tap===Infinity)tap=t+16;
        const offset=t-tap-21;
        if(tap===Infinity){
            if(t%6===0){
                turn=follow(car,n,distance);
                gas=speed(car)<16;
            }
        }else if(offset<0){
            turn=-1;
            gas=true;
        }else if(offset%9===0){
            const next=Math.floor((d+7)/lobe)%2?-1:1;
            if(next!==side){change=t;side=next;}
            turn=balance(car,n,side,beta);
            if(speed(car)>15 && t-lift>26 && t-change>80 && Math.abs(beta)>.18)lift=t;
            gas=t!==lift;
        }
        // Only key events, no direct writes to the car or its wheels.
        for(const [code,on] of [['KeyA',turn<0],['KeyD',turn>0],['Space',t>=tap && offset<0],['KeyW',gas]]){
            if(on)input.down(code);
            else input.up(code);
        }
        const hit=drive(car,input.pressed,roads,height,dt);
        run.step(car,input.pressed,hit);
        input.step();
        assert(!hit && !car.offroad && car.contactMask===15);
        if(car.handbrake)held++;
        if(offset<0)continue;
        assert(!car.handbrake && !car.braking);
        if(!gas)lifts++;
        if(turn*beta>0)counters++;
        slowest=Math.min(slowest,speed(car));
        if(!car.drifting){gap++;continue;}
        const sign=Math.sign(car.slip);
        if(!entry)entry=d;
        else if(gap){
            assert(prior!==sign && run.link,'unlinked drift at '+d);
            assert(Math.abs(d-(gaps.length+1)*lobe)<12,'transition outside crossover');
            gaps.push(gap);
        }
        prior=sign;gap=0;drifts++;
        assert.equal(run.driftTicks,drifts,'drift chain reset at '+d);
    }
    assert(path[n].d>=finish && path[n].d-entry>=2*lobe);
    assert(held===21 && lifts>90 && counters>900 && slowest>11);
    assert(gap===0 && gaps.length===2 && Math.max(...gaps)<=36);
    assert(drifts>3600 && run.peakAngle>20 && run.peakAngle<40);
    console.log('One tap · linked drift',(drifts*dt).toFixed(2)+' s, gaps',
        gaps.map(t=>(t*dt).toFixed(2)).join(' / ')+' s, peak',run.peakAngle.toFixed(1)+'°,',
        'min speed',(slowest/mph).toFixed(1)+' mph, max center error',worst.toFixed(2)+' m');
}

const engine=await vehicle();
try{lap(engine,100);lap(engine,125);oneTap(engine);}
finally{engine.dispose();}
