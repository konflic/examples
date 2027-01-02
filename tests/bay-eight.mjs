import assert from 'node:assert/strict';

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
// past the final crossing to verify that the new drift actually holds.
const path=[],mph=.44704,dt=1/90,laps=3;
for(let i=0;i<=1800*laps+900;i++){
    const t=i*Math.PI/900,[x,z]=eightPoint(t),prev=path.at(-1);
    const d=prev?prev.d+Math.hypot(x-prev.x,z-prev.z):0;
    path.push({x,z,d});
}
const lobe=path[900].d;
const speed=car=>Math.hypot(car.v,car.slip);
const angle=car=>-Math.atan2(car.slip,car.v)*180/Math.PI;

// Use only keyboard inputs on the live proving ground. Drive the two
// bends of each lobe on W/A/D. With stock torque, pull Space once on
// approach to each crossing. With the garage's 125% motor torque tune,
// drive the entire run on W/A/D. Change sides under power in both cases.
function lap(engine,power){
    const stock=power===100,approach=stock?11:18,entry=stock?86:90;
    const car=Object.assign(spawn(roads,...stations[4].spawn),{solve:engine.solve,setup:{power}});
    const run=new Run(4),links=[],bends=Array(4*laps).fill(0);
    const distance=i=>Math.hypot(path[i].x-car.x,path[i].z-car.z);
    const finish=2*laps*lobe+42;
    let n=0,last=0,turn=0,gas=true,lever=0,worst=0,ticks=0,sliding=0;
    let lastDrift=0,previousSide=0,entrySpeed=0,counter=0,hold=0,streak=0,switched=-1;
    const keys=k=>(k==='gas' && gas)||(k==='left' && turn<0)||(k==='right' && turn>0)||
        (k==='handbrake' && lever>0);
    assert.match(run.report(),/countersteer/i);
    assert(distance(0)<.01 && Math.abs(car.angle-stations[4].spawn[2])<.001);
    for(;ticks<18000;ticks++){
        // Advance locally so a shortcut cannot skip the other half of the 8.
        while(distance(n+1)<distance(n))n++;
        const {d}=path[n],part=Math.floor(d/lobe),local=d%lobe,side=part%2?1:-1;
        worst=Math.max(worst,distance(n));
        assert(worst<eightHalfWidth,engine.id+' left the lane at '+d);
        if(d>finish)break;

        if(stock && last<lobe-approach && local>=lobe-approach)lever=24;
        if(ticks%6===0){
            // Look 11 m ahead and aim the nose into the bend. As it rotates,
            // unwind and countersteer. With the handbrake, reverse 5 m
            // before the crossing. Under power alone start earlier and
            // wait for the back to step out before reversing the steering.
            let j=n;
            while(path[j].d<d+11)j++;
            const delta=Math.atan2(path[j].x-car.x,car.z-path[j].z)-car.angle;
            const bend=(local>=entry && local<entry+42)||(local>=entry+125 && local<entry+167);
            const crossing=local>=lobe-approach || (part>0 && local<8);
            if(!stock && local>=lobe-approach && side*angle(car)>5)switched=part;
            const flip=stock ? local>lobe-5 : switched===part;
            const aim=crossing?(flip?-45:45):bend?30:0;
            const error=Math.atan2(Math.sin(delta),Math.cos(delta))+side*aim*Math.PI/180;
            const steer=.8*error-.12*car.yaw-.6*car.lock;
            turn=Math.abs(steer)<.01?0:Math.sign(steer);
            gas=crossing || speed(car)<(stock?16.5:16);
        }

        const hit=drive(car,keys,roads,height,dt);
        const previous=run.link;
        run.step(car,keys,hit);
        const beta=angle(car),v=speed(car);
        if(!stock)assert(!car.handbrake && !car.braking);
        assert(!hit && Math.abs(beta)<40 && (d<50 || v>10),engine.id+' crash, spin or stall');
        // Check sustained physical slip in every bend independently of
        // the practice timer. Straight time counts against the total.
        if(car.drifting && beta*side>10 && car.rearSlip*side<-.1 && local>=86 && local<280){
            assert(!car.handbrake);
            const bend=2*part+Number(local>=200);
            bends[bend]=Math.max(bends[bend],++streak);
        }else streak=0;
        if(run.link && run.link!==previous){
            const crossing=(links.length+1)*lobe;
            assert(Math.abs(d-crossing)<15 && previousSide*beta<0 && ticks-lastDrift<=55,
                engine.id+' missed the change of side at '+crossing);
            assert(car.drifting && Math.abs(beta)>10 && beta*car.rearSlip<0 && car.yaw*beta>0);
            assert(!car.braking && v>=entrySpeed,'lost speed during the switch');
            assert.deepEqual(run.link,{entry:entrySpeed,exit:v});
            assert.match(run.report(),/Last switch/);
            links.push((entrySpeed/mph).toFixed(1)+' → '+(v/mph).toFixed(1));
            hold=24;
        }
        if(hold){
            assert(car.drifting && beta*(links.length%2?1:-1)>6,'failed to hold the new slide');
            hold--;
        }
        if(car.drifting){
            sliding++;
            if(turn*beta<0 && car.lock*beta<0)counter++;
            lastDrift=ticks;previousSide=Math.sign(beta);entrySpeed=v;
        }
        last=local;
        if(lever)lever--;
    }
    assert(path[n].d>=finish && links.length===2*laps && !hold,engine.id+' incomplete figure eight');
    assert(bends.every(t=>t>=60),engine.id+' missed power slide in a bend '+bends);
    assert(counter>sliding*.15 && sliding>ticks*.15,engine.id+' insufficient drift or countersteer');
    console.log(engines[engine.id],stock?'stock':'125% torque · W/A/D only',laps,'laps',links.join(', '),'mph',
        (100*sliding/ticks).toFixed(1)+'% drifting','max center error',worst.toFixed(2)+' m');
}

for(const id of Object.keys(engines)){
    const engine=await vehicle(id);
    try{lap(engine,100);lap(engine,125);}
    finally{engine.dispose();}
}
