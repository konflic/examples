import assert from 'node:assert/strict';
import {Run} from '../drive/practice.js';

// Replay measured motion without reading the player's keys or activating
// a special handling mode. Only ticks in a slide count toward drift time.
const run=new Run(4);
function sample(slip,v=12,hit=false,handbrake=false){
    run.step({x:0,z:-250,yaw:0,v,slip,handbrake,drifting:slip!==0},null,hit);
}
sample(-4,12,false,true);
assert.match(run.report(),/Release Space/);
sample(-5);
assert.match(run.report(),/Countersteer A/);
assert.doesNotMatch(run.report(),/Release Space/);
for(let i=0;i<54;i++)sample(0);
assert.equal(run.driftTicks,2);
assert.equal(run.link,null);
sample(8,15);
assert.deepEqual(run.link,{entry:13,exit:17});
assert.equal(run.driftTicks,3);
assert.match(run.report(),/Last switch  29 → 38 mph\nCountersteer D/);
sample(6);
assert.deepEqual(run.link,{entry:13,exit:17});
sample(0);
sample(-5);
assert.deepEqual(run.link,{entry:Math.hypot(12,6),exit:13});
assert.equal(run.driftTicks,5);

// A same-side restart, prolonged straight, stop or hit breaks the chain.
sample(0);
sample(-3);
assert.equal(run.driftTicks,1);
assert.equal(run.link,null);
assert.equal(run.peakAngle,Math.atan2(3,12)*(180/Math.PI));
for(let i=0;i<55;i++)sample(0);
sample(4);
assert.equal(run.driftTicks,1);
assert.equal(run.link,null);
sample(0,0);
sample(-5);
assert.equal(run.driftTicks,1);
assert.equal(run.link,null);
sample(0);
sample(8,15);
assert(run.link);
sample(5,12,true);
sample(5);
assert.equal(run.driftTicks,0);
assert.equal(run.link,null);
sample(0);
sample(-4);
assert.equal(run.driftTicks,1);
assert.equal(run.link,null);
assert.equal(new Run(4).driftTicks,0);
console.log('Manual drift timing, countersteer hints, linked slide speeds and resets passed');
