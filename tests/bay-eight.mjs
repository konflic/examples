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
const path=[],mph=.44704,dt=1/90,laps=3;
for(let i=0;i<=1800*laps+900;i++){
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
    assert.match(run.report(),/countersteer/i);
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

// Start with a power slide from rest, then score three complete flying
// laps. The driver has only W, A and D. Never let a raised drift flag
// hide a straight section or a slide that fails to change sides.
function continuous(engine){
    const car=Object.assign(spawn(roads,...stations[4].spawn),{solve:engine.solve});
    const run=new Run(4),gate=145,finish=gate+2*lobe*laps;
    let n=0,gas=true,turn=0,side=-1,entry=0,lift=0,change=0,caught=0;
    let ticks=0,sliding=0,sideways=0,reversals=0,gap=0,previous=0,worst=0;
    const keys=k=>(k==='gas' && gas)||(k==='left' && turn<0)||(k==='right' && turn>0);
    const distance=i=>Math.hypot(path[i].x-car.x,path[i].z-car.z);
    const unit=x=>Math.max(0,Math.min(1,x));
    for(let i=0;i<18000;i++){
        while(distance(n+1)<distance(n))n++;
        const {d}=path[n],local=d%lobe;
        if(d>finish)break;
        worst=Math.max(worst,distance(n));
        assert(worst<eightHalfWidth,engine.id+' left the lane at '+d);
        const v=Math.hypot(car.v,car.slip),beta=angle(car);
        if(d>=gate){
            ticks++;
            assert(v>10 && Math.abs(beta)<40,'stall or spin');
            if(Math.abs(beta)>10 && Math.abs(car.rearSlip)>.1)sideways++;
            if(car.drifting){
                if(gap){
                    assert(previous*beta<0,'straightened without changing sides');
                    reversals++;
                    gap=0;
                }
                previous=beta;
                sliding++;
            }else{
                gap++;
                assert(car.transfer?.flick && gap<=40 && Math.min(local,lobe-local)<18,
                    engine.id+' lost the drift at '+d);
            }
        }

        // Aim along the velocity vector in a slide. Look farther down the
        // straights and alternate countersteer and neutral in the bends.
        if(!entry && d>=85)entry=i;
        if(i%(entry?8:3)===0){
            const edge=Math.min(local,lobe-local);
            const look=entry?13+unit((70-edge)/40)*15:8;
            let j=n;
            while(path[j].d<d+look)j++;
            const bearing=Math.atan2(path[j].x-car.x,car.z-path[j].z);
            gas=v<13.7;
            if(entry){
                const heading=car.angle+Math.atan2(car.slip,car.v);
                const lateral=2*v*v*Math.sin(bearing-heading)/distance(j);
                const target=unit(1-side*lateral/9),counter=unit(-side*car.steer);
                if(target>.92 || counter<target-.04)turn=-side;
                else if(counter>target+.04)turn=0;
                if(lift>=15)gas=true;
                else if(car.driftPower>.34)gas=false;
            }else{
                const target=4*axle*Math.sin(bearing-car.angle)/(look*steeringLock(car.v))-.16*car.yaw;
                turn=Math.abs(target-car.steer)<.045?0:Math.sign(target-car.steer);
            }
        }
        if(entry && (i-entry<40 || (i-entry<72 && beta*side<19))){
            gas=true;
            turn=side;
        }
        // Lift for 22 ticks in countersteer, then reapply and catch the
        // next slide. No changes to the car's pose, velocity or grip.
        const approach=(reversals+1)*lobe-d;
        if(!change && approach<=5){
            change=i;
            side=-side;
        }
        if(change){
            gas=i-change>=22;
            turn=beta*side>-4?-side:side;
            if(car.drifting && beta*side>11){change=0;caught=i;}
        }else if(approach<7)gas=true;
        if(caught && i-caught<60)turn=-side;
        lift=gas?0:lift+1;
        const hit=drive(car,keys,roads,height,dt);
        run.step(car,keys,hit);
        assert(!hit && !car.braking && !car.handbrake,'impact or braking');
    }
    assert(path[n].d>=finish && reversals===2*laps && !gap,'incomplete run');
    assert(sliding/ticks>.98 && sideways/ticks>.96,'insufficient physical slip');
    assert(run.driftTicks>=sliding,'practice timer lost the linked drifts');
    console.log(engines[engine.id],laps,'laps on W/A/D',reversals,'switches',
        (100*sliding/ticks).toFixed(2)+'% drifting','max center error',worst.toFixed(2)+' m');
}

for(const id of Object.keys(engines)){
    const engine=await vehicle(id);
    try{lap(engine);continuous(engine);}
    finally{engine.dispose?.();}
}
