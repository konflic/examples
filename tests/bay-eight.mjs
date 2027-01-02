import assert from 'node:assert/strict';
import {axle} from '../drive/dynamics.js';

globalThis.location={search:'?city=proving&station=5'};
const {World}=await import('../drive/world.js');
const {spawn,drive}=await import('../drive/roads.js');
const {Run}=await import('../drive/practice.js');
const {eightPoint}=await import('../drive/proving-ground.js');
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
            // Pure pursuit at 15 Hz. The line to a point 7 m ahead gives
            // the desired curvature. Release the key as the rack catches up.
            let j=n;
            while(path[j].d<d+7)j++;
            const delta=Math.atan2(path[j].x-car.x,car.z-path[j].z)-car.angle;
            const desired=Math.atan(4*axle*Math.sin(delta)/distance(j));
            const caught=desired*car.lock>0 && Math.abs(car.lock)>=Math.abs(desired);
            turn=Math.abs(desired)<.003 || caught ? 0 : Math.sign(desired);
            gas=speed(car)<34*mph || Math.abs(d-crossing)<6;
        }

        const hit=drive(car,keys,roads,height,dt);
        run.step(car,keys,hit);
        const v=speed(car);
        assert(!hit && !car.braking && !car.handbrake && car.contactMask===15);
        assert(!car.drifting && !run.driftTicks && car.skid===0,'unexpected skid at '+d);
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
    console.log('Rapier',power+'% torque · W/A/D only',laps,'laps',links.join(', '),'mph',
        'no skids, max center error',worst.toFixed(2)+' m');
}

const engine=await vehicle();
try{lap(engine,100);lap(engine,125);}
finally{engine.dispose();}
