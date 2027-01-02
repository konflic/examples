import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {network,spawn,drive} from '../drive/roads.js';
import {rollWheels,radius} from '../drive/dynamics.js';
import {vehicle} from '../drive/physics.js';
import {Tracks} from '../drive/tracks.js';

// A broad, level test surface without parked cars or intersections.
const roads=network([['Test surface',2,200,0,0,0,0,1000,0,-2000]]);
const {solve}=await vehicle();
const carAt=v=>({...spawn(roads,0,0,0),v,solve});
const flat=()=>0;
const run=(car,ticks,...keys)=>{
    for(let i=0;i<ticks;i++)drive(car,k=>keys.includes(k),roads,flat,1/90);
};
const slide=(side='right')=>{
    const car=carAt(18);
    run(car,16,side,'gas');
    run(car,27,side,'handbrake');
    assert(car.skid>.6 && Math.abs(car.rearSlip)>.2);
    assert(car.wheels.slice(2).every(w=>Math.abs(w.treadSpeed)<.01));
    return car;
};
const left=slide('left'),right=slide();
assert(right.yaw>0 && right.slip< -1.9 && right.lock>0);
assert(Math.abs(left.slip+right.slip)<.01);
assert(Math.abs(left.angle+right.angle)<.01);
const coast=slide(),counter=slide();
run(right,9,'gas');
run(coast,9);
run(counter,9,'left','gas');
// The chassis keeps rotating after the rear wheels unlock. Compare a
// powered catch against coasting and staying on throttle without steering.
assert(!right.handbrake && right.lock===0 && right.drifting);
assert(!coast.wheelspin && coast.lock===0 && coast.yaw>0);
assert(counter.drifting && counter.lock<0 && counter.yaw<coast.yaw && counter.angle<coast.angle);
run(right,81,'gas');
run(coast,81);
run(counter,81,'left','gas');
assert(counter.drifting && Math.abs(counter.slip)<Math.abs(right.slip));
assert(counter.v>right.v && right.v>coast.v);
for(const car of [right,coast,counter]){
    run(car,180,...(car===coast?[]:['gas']));
    assert(!car.drifting && Math.abs(car.slip)<.01 && Math.abs(car.yaw)<.01);
}

const ordinary=carAt(10);
run(ordinary,36,'right');
assert(!ordinary.drifting && ordinary.yaw>0);
const brake=carAt(18);
run(brake,20,'stop');
assert(brake.load<0 && brake.v<16 && !brake.drifting);
run(brake,180,'stop');
assert.equal(brake.v,0);

const rolling=carAt(9);
rollWheels(rolling,1/90);
assert(rolling.wheels.every(w=>Math.abs(w.spin+9/90/radius)<1e-8));
rolling.v=-9;
rollWheels(rolling,1/90);
assert(rolling.wheels.every(w=>Math.abs(w.spin)<1e-8));
rolling.v=9;
run(rolling,12,'right');
const [outside,inside,back]=rolling.wheels;
assert(inside.angle>outside.angle && outside.angle>0 && back.angle===0);
assert(Math.abs(outside.spin)>Math.abs(inside.spin));
run(rolling,12,'handbrake');
const before=rolling.wheels.map(w=>w.spin);
run(rolling,8,'handbrake');
assert.notEqual(outside.spin,before[0]);
assert.notEqual(inside.spin,before[1]);
assert.equal(back.spin,before[2]);
assert.equal(rolling.wheels[3].spin,before[3]);
run(rolling,20);
assert.notEqual(back.spin,before[2]);

const model=JSON.parse(readFileSync(new URL('../drive/coupe.json',import.meta.url)));
assert(model['wheel.black'] && model['wheel.alloy']);
for(const [verts,indices] of Object.values(model)){
    assert(verts.every(Number.isFinite));
    assert(indices.every(i=>i>=0 && i<verts.length/3));
}
const tracks=new Tracks();
for(let i=0;i<400;i++)tracks.step({...left,z:i},flat);
assert.equal(tracks.geometry.drawRange.count,tracks.geometry.index.count);
tracks.clearTracks();
tracks.step(left,flat);
assert(!tracks.visible && tracks.geometry.drawRange.count===0);
console.log('Drift entry, grip recovery, countersteer, wheel rotation and skid marks passed');

const {TireSmoke}=await import('../drive/smoke.js');
const smoke=new TireSmoke();
function emit(car,n){
    for(let i=0;i<n;i++)smoke.step(car,flat,1/90);
    smoke.update();
}
emit(carAt(18),90);
assert(!smoke.visible);
emit(slide(),75);
assert(smoke.visible && smoke.geometry.drawRange.count>0);
assert(smoke.geometry.attributes.position.array.every(Number.isFinite));
emit(carAt(0),100);
assert(!smoke.visible);
emit({...carAt(9),wheelspin:6},50);
assert(smoke.visible);
smoke.clearSmoke();
assert(!smoke.visible && smoke.geometry.drawRange.count===0);
console.log('Smoke onset, decay, wheelspin and reset passed');

const {tireMix}=await import('../drive/tire-audio.js');
const sound=state=>tireMix({...carAt(18),...state});
for(const state of [{},{v:1,handbrake:1},{offroad:true,rearSlip:.6},{frontSlip:.08,rearSlip:.07}]){
    assert.equal(sound(state).squeal,0);
    assert.equal(sound(state).scrub,0);
}
const slow=sound({v:8,rearSlip:.27}),fast=sound({v:30,rearSlip:.27});
const light=sound({v:30,rearSlip:.15}),hard=sound({v:30,rearSlip:.46});
assert(fast.squeal>slow.squeal && fast.rate>slow.rate);
assert(light.squeal<fast.squeal && fast.squeal<hard.squeal && hard.rate>light.rate);
assert(sound({frontSlip:.25}).scrub>0 && sound({wheelspin:7}).squeal>0);
assert(sound({handbrake:1}).squeal>0 && sound({handbrake:1}).rate<hard.rate);
const a=tireMix(slide()),b=tireMix(slide('left'));
for(const k of Object.keys(a))assert(Math.abs(a[k]-b[k])<.001*Math.max(1,a[k]));
assert(tireMix(slide()).squeal>.1 && tireMix(counter).squeal===0 && tireMix(coast).squeal===0);
console.log('Tire scrub, speed, grip loss, spin, lock and recovery passed');

tracks.clearTracks();
const grassCar={...carAt(6),x:0,offroad:true};
function grassStep(z,grassAt){
    grassCar.z=z;
    tracks.step(grassCar,flat,grassAt);
}
grassStep(0,()=>true);grassStep(-1,()=>true);
assert.equal(tracks.cursor,1);
const marks=tracks.geometry.attributes.color;
const rollingAlpha=marks.getW(0);
assert(rollingAlpha>.2 && rollingAlpha===marks.getW(4));
grassCar.wheelspin=7;
grassStep(-2,()=>true);
assert(marks.getW(10)>rollingAlpha);
grassStep(-3,()=>false);
grassStep(-4,x=>x<0);
assert.equal(tracks.cursor,2,'no stripe across a paved path');
grassStep(-5,x=>x<0);
assert(marks.getW(16)>0 && marks.getW(20)===0);
tracks.step({...grassCar,z:-6,offroad:false},flat,()=>true);
assert.equal(tracks.cursor,3,'no rolling marks on asphalt');
console.log('Grass tracks, wheelspin depth, individual tires and surface transitions passed');

// Front brake hold, rear slip, frictional heating, then launch. Both cars
// should lay exactly two stationary patches until the chassis moves.
for(const model of [0,1]){
    const c=carAt(0);
    c.setup={model};
    const x=c.x,z=c.z;
    smoke.clearSmoke();tracks.clearTracks();
    for(let i=0;i<180;i++){
        run(c,1,'stop','gas');
        smoke.step(c,flat,1/90);tracks.step(c,flat);
    }
    assert(c.x===x && c.z===z && c.v===0);
    assert(c.wheels.slice(0,2).every(w=>!w.spin));
    assert(c.wheels.slice(2).every(w=>Math.abs(w.spin)>.01));
    assert(c.wheelspin>15 && c.slipPower>60 && tireMix(c).squeal>.15);
    smoke.update();
    assert(smoke.visible && smoke.heat>.8 && tracks.cursor===1);
    const spinning=c.wheelspin;
    for(let i=0;i<360;i++){
        run(c,1,'gas');
        smoke.step(c,flat,1/90);tracks.step(c,flat);
        // Jolt keeps wheel angular momentum when the brake is released.
        if(i===45)assert(c.v>1 && c.wheelspin>0 && c.wheelspin<spinning && c.skid>0);
    }
    smoke.update();
    assert(c.v>9 && c.wheelspin===0 && tireMix(c).squeal===0);
    assert(!smoke.visible && tracks.cursor>1,'expected exit marks and smoke to clear once rolling');
}
const parked=carAt(0);
run(parked,90,'gas','handbrake');
assert(!parked.v && !parked.wheelspin && !parked.slipPower);
assert.equal(tireMix(parked).squeal,0);
const ordinaryLaunch=carAt(0);
let peak=0;
for(let i=0;i<270;i++){
    run(ordinaryLaunch,1,'gas');
    peak=Math.max(peak,ordinaryLaunch.skid);
}
assert.equal(peak,0,'no marks on a clean dry launch');
console.log('Line lock, tread speed, burnout smoke, tire patches and rolling recovery passed');

// Full throttle on dry pavement must never trigger the old automatic
// power slide, even if a steering key stays down for several seconds.
for(const v of [15,18,25,30])for(const side of ['left','right']){
    const c=carAt(v);
    for(let i=0;i<225;i++){
        run(c,1,'gas',side);
        assert(!c.drifting && !c.skid && !c.wheelspin);
    }
    assert(Math.abs(c.angle)>.5 && c.v>v);
    run(c,45,'gas');
    assert(Math.abs(c.slip)<.01 && Math.abs(c.yaw)<.01);
}
console.log('Full throttle turning and straightening at 15–30 m/s passed');
