import assert from 'node:assert/strict';
import {dynamics} from '../drive/dynamics.js';
import {Tracks} from '../drive/tracks.js';
import {TireSmoke} from '../drive/smoke.js';
import {tireMix} from '../drive/tire-audio.js';

const flat=()=>0;
const sliding=()=>({...dynamics(),x:0,z:0,angle:0,v:18,skid:.9,slipPower:60,wheelspin:8,rearSlip:.3});
const tracks=new Tracks();
const {color,position}=tracks.geometry.attributes;
for(const offroad of [false,true])for(const lifted of [2,3]){
    const car={...sliding(),offroad};
    const step=z=>{
        car.z=z;
        tracks.step(car,flat,()=>true);
    };
    tracks.clearTracks();
    step(0);step(-1);
    assert.equal(tracks.cursor,1);
    // The brief loss of contact happens between two mark samples.
    car.wheels[lifted].grounded=false;
    step(-1.1);
    car.wheels[lifted].grounded=true;
    step(-2);
    assert.equal(tracks.cursor,2);
    for(let i=8;i<16;i++)assert.equal(color.getW(i)>0,i<12 ? lifted===3 : lifted===2);

    car.wheels[2].grounded=car.wheels[3].grounded=false;
    step(-3);
    assert.equal(tracks.prev,null);
    car.airborne=true;
    step(-12);
    car.airborne=false;
    car.wheels[2].grounded=car.wheels[3].grounded=true;
    step(-16);
    assert.equal(tracks.cursor,2,'no stripe from takeoff to landing');
    step(-17);
    assert.equal(tracks.cursor,3);
    for(let i=16;i<24;i++)assert(position.getZ(i)<-14 && color.getW(i)>0);
}

for(const lifted of [2,3]){
    const car=sliding(),smoke=new TireSmoke();
    car.wheels[lifted].grounded=false;
    for(let i=0;i<30;i++)smoke.step(car,flat,1/90);
    const count=smoke.cursor,heat=smoke.heat;
    assert(count>0 && smoke.pool.slice(0,count).every(p=>lifted===2 ? p.x>0 : p.x<0));
    car.wheels[2].grounded=car.wheels[3].grounded=false;
    smoke.step(car,flat,1/90);
    smoke.update();
    assert(smoke.visible && smoke.heat<heat,'old puffs should fade after takeoff');
    for(let i=0;i<120;i++)smoke.step(car,flat,1/90);
    smoke.update();
    assert(!smoke.visible && smoke.cursor===count && smoke.credit===0);
}

const car=sliding(),both=tireMix(car);
assert.deepEqual(tireMix({...car,wheels:undefined}),both);
car.wheels[2].grounded=false;
assert(tireMix(car).squeal>0 && tireMix(car).squeal<both.squeal);
car.wheels[3].grounded=false;
car.handbrake=1;
assert.equal(tireMix(car).squeal,0);
car.frontSlip=.32;
assert(tireMix(car).scrub>0,'front tires can still scrub with both rears off the road');
car.wheels[0].grounded=car.wheels[1].grounded=false;
assert.equal(tireMix(car).scrub,0);
assert.equal(tireMix({...car,airborne:true,wheels:undefined}).squeal,0);
console.log('Independent tire marks, airborne smoke decay and axle contact audio passed');
