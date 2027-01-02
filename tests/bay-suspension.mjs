import {vehicle} from '../drive/physics.js';
import assert from 'node:assert/strict';
import {drive,network,spawn} from '../drive/roads.js';
import {suspend} from '../drive/suspension.js';
import {playerContact} from '../drive/road-contact.js';

const {solve}=await vehicle('rapier');

const roads=network([['Test road',2,100,0,0,0,0,2000,0,-2000]]);
const car=spawn(roads,0,0,0);
car.solve=solve;
car.x=0;
let bump=0;
const height=(x,z)=>x<0 && z<0?bump:0;
const step=()=>suspend(car,height,1/90);
step();
bump=.11;
step();
assert(car.heave<0 && car.pitch<0 && car.roll>0 && car.normal>1);
const pose=playerContact(car,height);
assert(pose.lift>=car.heave);
for(let i=0;i<20;i++)step();
bump=0;
step();
assert(car.heave>0 && car.normal<1);
for(let i=0;i<160;i++)step();
for(const v of [car.pitch,car.roll,car.heave,car.normal-1])assert(Math.abs(v)<.0001);
const run=(steps,...keys)=>{
    for(let i=0;i<steps;i++)drive(car,k=>keys.includes(k),roads,height,1/90);
};
run(150,'gas');
assert(car.pitch>.01 && car.load>0);
run(25,'stop');
assert(car.pitch<-.02 && car.load<0);
run(25,'right');
assert(car.roll>.01);
run(180);
assert(Math.abs(car.roll)<.001 && Math.abs(car.pitch-car.pitchTarget)<.001);
console.log('Single-wheel bump, damping, tire loading, acceleration squat, brake dive and body roll passed');

// A change of facet moves the wheels immediately. The body and horizon
// should follow a real hill, but only absorb a fraction on the first tick.
const hill=spawn(roads,0,0,0);
const flat=()=>0,slope=(x,z)=>.03*x-.034*z;
suspend(hill,flat,1/90);
suspend(hill,slope,1/90);
const {grade,roll}=playerContact(hill,slope);
assert(Math.abs(grade+hill.pitch)<grade*.1 && Math.abs(roll+hill.roll)<roll*.1);
const view=hill.suspension.view;
assert(view.grade>0 && view.grade<grade*.1 && view.roll>0 && view.roll<roll*.1);
for(let i=0;i<120;i++)suspend(hill,slope,1/90);
assert(Math.abs(view.grade-grade)<.0001 && Math.abs(view.roll-roll)<.0001);
assert(Math.abs(hill.pitch)<.0001 && Math.abs(hill.roll)<.0001);
const reset=spawn(roads,0,0,0);
suspend(reset,slope,1/90);
assert.deepEqual(reset.suspension.view,{grade,roll,angle:reset.angle});
reset.angle+=Math.PI/2;
suspend(reset,slope,1/90);
assert(Math.abs(reset.suspension.view.grade-roll)<.0001);
assert(Math.abs(reset.suspension.view.roll+grade)<.0001);

// A step taller than the suspension travel should not launch the body
// off the bump stop on the following tick.
const curb=spawn(roads,0,0,0);
suspend(curb,flat,1/90);
for(let i=0;i<2;i++)suspend(curb,()=>.28,1/90);
assert(curb.heave<0 && Math.abs(curb.suspension.bounce.velocity)<1);
console.log('Facet response, sustained grade, camera reset and bump stop passed');
