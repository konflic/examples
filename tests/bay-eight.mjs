import assert from 'node:assert/strict';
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

// Stock car from rest. One 0.30 s handbrake pull in the first bend,
// then only W/A/D. Drive through the crossing and finish both lobes.
function oneTap(engine){
    const car=Object.assign(spawn(roads,...stations[4].spawn),{solve:engine.solve});
    const distance=i=>Math.hypot(path[i].x-car.x,path[i].z-car.z);
    const run=new Run(4);
    let start=Infinity,gas=true,turn=0,hand=false,n=0,held=0,streak=0,best=0,peak=0,worst=0;
    const keys=k=>(k==='gas' && gas)||(k==='left' && turn<0)||(k==='right' && turn>0)||
        (k==='handbrake' && hand);
    for(let t=0;t<6000;t++){
        while(distance(n+1)<distance(n))n++;
        const {d}=path[n];
        worst=Math.max(worst,distance(n));
        assert(worst<eightHalfWidth,'left the figure eight at '+d);
        if(d>=2*lobe)break;
        if(d>=95 && start===Infinity)start=t+15;
        const offset=t-start-27;
        hand=t>=start && offset<0;
        if(hand)held++;
        if(start!==Infinity && (offset<6 || (offset<24 && Math.abs(car.rearSlip)>.035))){
            gas=true;
            turn=offset<0?-1:1;
        }else if(t%6===0 || offset===24){
            turn=follow(car,n,distance);
            gas=speed(car)<38*mph || Math.abs(d-lobe)<6;
        }
        const hit=drive(car,keys,roads,height,dt);
        run.step(car,keys,hit);
        assert(!hit && !car.airborne);
        if(offset===0)assert(car.lock>0 && !car.handbrake,'countersteer on release');
        if(offset>=0){
            streak=car.drifting ? streak+1 : 0;
            best=Math.max(best,streak);
            peak=Math.max(peak,Math.abs(Math.atan2(car.slip,car.v))*180/Math.PI);
        }
    }
    assert(n>=1800 && held===27 && best>90 && peak>15);
    console.log('Single tap, longest unbroken drift after release',(best*dt).toFixed(2)+' s',
        'peak',peak.toFixed(1)+'°, max center error',worst.toFixed(2)+' m');
}

const engine=await vehicle();
try{lap(engine,100);lap(engine,125);oneTap(engine);}
finally{engine.dispose();}
