import assert from 'node:assert/strict';
import {axle,steeringLock} from '../drive/dynamics.js';

globalThis.location={search:'?city=proving&station=5'};
const {World}=await import('../drive/world.js');
const {spawn,drive}=await import('../drive/roads.js');
const {Run}=await import('../drive/practice.js');
const {eightPoint,eightHalfWidth}=await import('../drive/proving-ground.js');
const {vehicle,engines}=await import('../drive/physics.js');
const context=new Proxy({},{get:(target,k)=>target[k]??(()=>{})});
globalThis.document={createElement:()=>({getContext:()=>context})};
const world=new World();
await world.loadCircuit();
const {roads,drivingHeight:height,stations}=world;

// Follow the same painted curve through both lobes, then drive far enough
// past the second crossing to verify that the new drift actually holds.
const path=[],mph=.44704,dt=1/90;
for(let i=0;i<=2000;i++){
    const t=i*Math.PI/900,[x,z]=eightPoint(t),prev=path.at(-1);
    const d=prev?prev.d+Math.hypot(x-prev.x,z-prev.z):0;
    path.push({x,z,d,t});
}
const lobe=path[900].d;
const speed=car=>Math.hypot(car.v,car.slip)/mph;
const angle=car=>-Math.atan2(car.slip,car.v)*180/Math.PI;

function lap(engine){
    const car=Object.assign(spawn(roads,...stations[4].spawn),{solve:engine.solve});
    const run=new Run(4),links=[];
    assert.match(run.report(),/Space/);
    const distance=i=>Math.hypot(path[i].x-car.x,path[i].z-car.z);
    assert(distance(0)<.01 && Math.abs(car.angle-stations[4].spawn[2])<.001);
    let n=0,last=0,turn=0,gas=true,lever=0,worst=0,transfer,catchUntil=0;
    const keys=k=>k==='gas'?gas:k==='left'?turn<0:k==='right'?turn>0:k==='handbrake' && lever>0;
    for(let tick=0;tick<6000;tick++){
        // Advance locally so a shortcut at the intersection cannot skip a lobe.
        while(distance(n+1)<distance(n))n++;
        const {d}=path[n],local=d%lobe,side=d<lobe || d>=2*lobe?-1:1;
        worst=Math.max(worst,distance(n));
        assert(worst<eightHalfWidth,engine.id+' outside the painted lane at '+d);
        if(d>2*lobe+42)break;

        // Steer with A/D toward a target 7 m ahead. Approach the crossover
        // from the outside so there's room for the tail to swing through.
        if(tick%3===0){
            let j=n;
            while(path[j].d<d+7)j++;
            const wide=local<lobe-16 ? -side*Math.max(0,path[j].d%lobe-lobe+26)*.24 : 0;
            const [x,z]=eightPoint(path[j].t,wide);
            const delta=Math.atan2(x-car.x,car.z-z)-car.angle;
            const target=4*axle*Math.sin(delta)/(7*steeringLock(car.v))-.16*car.yaw;
            turn=Math.abs(target-car.steer)<.045?0:Math.sign(target-car.steer);
            gas=speed(car)<33;
        }
        // Two bends per lobe. Tap Space for 100 ms and countersteer at 14°.
        for(const at of [100,221]){
            if(local>=at && local<at+14){
                if(last%lobe<at)lever=9;
                gas=true;
                turn=car.drifting && Math.abs(angle(car))>14 ? -side : side;
            }else if(local>=at+14 && local<at+26){
                gas=false;
                if(car.drifting)turn=0;
            }
        }
        // Start sliding 16 m before the intersection. Tap again 5 m out
        // with W still held, and countersteer once the new slide develops.
        for(const crossing of [lobe,2*lobe]){
            if(d<crossing-16 || d>=crossing+26)continue;
            const from=crossing===lobe?-1:1;
            if(last<crossing-16)lever=9;
            if(last<crossing-5 && d>=crossing-5){
                assert(car.drifting && angle(car)*from>10,'missing entry drift');
                transfer={from,entry:speed(car),start:tick,crossing};
                lever=9;
            }
            gas=d<crossing+10;
            if(d<crossing-5)turn=from;
            else if(gas)turn=car.drifting && angle(car)*from<-13?from:-from;
            else if(car.drifting)turn=0;
        }
        const hit=drive(car,keys,roads,height,dt);
        run.step(car,keys,hit);
        assert(!hit && Math.abs(angle(car))<45,engine.id+' crash or spin');
        if(transfer){
            const {entry,start,from,crossing}=transfer;
            assert(car.transfer && !car.braking && gas,'unexpected braking or aborted switch');
            assert(speed(car)>=entry-.05,'lost speed during the switch');
            if(car.drifting && angle(car)*from<-10){
                assert(Math.abs(d-crossing)<12 && tick-start<110,'late switch');
                assert(speed(car)>=entry && car.yaw*from<0 && car.rearSlip*from>.1);
                assert(Math.abs(run.link.entry/mph-entry)<.001);
                assert(Math.abs(run.link.exit/mph-speed(car))<.001);
                assert.match(run.report(),/Last switch/);
                links.push(entry.toFixed(1)+' → '+speed(car).toFixed(1)+' mph');
                catchUntil=tick+36;
                transfer=null;
            }
        }else if(tick<=catchUntil && links.length){
            const direction=links.length===1?1:-1;
            assert(car.drifting && angle(car)*direction>10,'failed to hold the new slide');
        }
        if(lever)lever--;
        last=d;
    }
    assert(path[n].d>=2*lobe+42 && links.length===2,engine.id+' incomplete figure eight');
    console.log(engines[engine.id],links.join(', '),'max center error',worst.toFixed(2)+' m');
}

for(const id of Object.keys(engines)){
    const engine=await vehicle(id);
    try{lap(engine);}
    finally{engine.dispose?.();}
}
