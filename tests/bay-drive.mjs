import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {network,surface,parking,spawn,drive} from '../drive/roads.js';
import {goldenGate} from '../drive/bridge.js';

const file=name=>readFileSync(new URL('../'+name,import.meta.url));
const [streets,buildings]=JSON.parse(gunzipSync(file('drive/city.bin')));
const bytes=gunzipSync(file('drive/height.bin'));
const data=new Int16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2);
assert.equal(data.length,2049*2049);
for(let i=1;i<data.length;i++)data[i]+=data[i-1];
const roads=network(streets);
const {height,geometry}=goldenGate(roads,surface(data,roads));
assert(geometry.position.every(Number.isFinite));
assert(roads.all.reduce((sum,s)=>sum+s.len,0)>2000000);
assert(buildings.length>170000);
const steps=(car,ticks,...keys)=>{
    for(let i=0;i<ticks;i++) drive(car,k=>keys.includes(k),roads,height,1/90);
};
const starts=Array.from(file('bay-drive.html').toString().matchAll(/<option value="([-.,0-9]+)"/g),
    m=>spawn(roads,...m[1].split(',').map(Number)));
assert.equal(starts.length,7);
for(const car of starts){
    const {x,z,road}=car;
    assert(Number.isFinite(height(x,z)));
    steps(car,180,'gas');
    assert(Math.hypot(car.x-x,car.z-z)>7,road.name+' blocked at spawn');
    steps(car,110,'stop');
    assert.equal(Math.abs(car.v),0);
    steps(car,60,'reverse');
    assert(car.v<0);
}
const car=spawn(roads);
assert.equal(car.road.name,'California Street');
const start=height(car.x,car.z);
steps(car,900,'gas');
assert(car.v>30 && start-height(car.x,car.z)>20);
const bridge=spawn(roads,-3301,-5640,-.09);
assert.equal(bridge.road.name,'Golden Gate Bridge');
steps(bridge,2560,'gas');
assert(bridge.z<-6500 && height(bridge.x,bridge.z)>70);
const lane=network([['Straight',4,12,0,0,0,0,0,0,-2000]]);
const flat=()=>0;
const test=spawn(lane,0,-10,0);
for(let i=0;i<360;i++)drive(test,k=>k==='gas'||k==='left',lane,flat,1/90);
assert(test.angle<0 && Math.abs(test.x)<=5.35);
const s=lane.all[0],slot=parking(s)[0];
assert.deepEqual(parking(s),parking(s));
const blocked={...test,angle:0,v:12,x:slot.x,z:slot.z+3.9};
assert(drive(blocked,()=>false,lane,flat,1/90));
assert(blocked.v<0);
console.log('Bay Drive map, starts, hill, bridge, controls and collision checks passed');
