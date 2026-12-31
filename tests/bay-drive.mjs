import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {network,surface,parking,spawn,drive,chaseDistance,key} from '../drive/roads.js';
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
assert.equal(starts.length,9);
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
assert(test.angle<0 && Math.abs(test.x)>6 && test.offroad);
const field=network([['Path',2,6,0,0,0,0,0,0,-2000]]);
const free=spawn(field,0,-10,0);
free.angle=Math.PI/2;
for(let i=0;i<420;i++)drive(free,k=>k==='gas',field,flat,1/90);
assert(free.x>15 && free.offroad);
const walls=new Float32Array([20,-30,20,0,0]);
field.solids.set(key(0,-1),{walls,obstacles:[]});
assert(chaseDistance(field,16,-10,-Math.PI/2,8)<4);
Object.assign(free,{x:16,v:12});
let impact=false;
for(let i=0;i<24;i++)if(drive(free,()=>false,field,flat,1/90))impact=true;
assert(impact && free.v<0 && free.x<18);
const corner=spawn(field,0,-80,0);
corner.v=19;
for(let i=0;i<24;i++)drive(corner,k=>k==='right',field,flat,1/90);
assert(corner.yaw>0 && corner.slip<0 && corner.roll>0);

const s=lane.all[0],slot=parking(s)[0];
assert.deepEqual(parking(s),parking(s));
const blocked={...test,angle:0,v:12,steer:0,yaw:0,slip:0,x:slot.x,z:slot.z+4.5};
assert(drive(blocked,()=>false,lane,flat,1/90));
assert(blocked.v<0);
console.log('Bay Drive map, starts, hill, bridge, controls and collision checks passed');

// Regression for the station shell that used to span several blocks of
// Stockton. Probe the full lane width, including the intersection exit.
const stockton=roads.all.filter(s=>s.name==='Stockton Street' && s.z> -3200 && s.z< -2840);
assert(stockton.length>=6);
for(const s of stockton){
    const nearby=buildings.filter(p=>p[1]>9600 && p[1]<13800 && p[2]< -10000 && p[2]> -14700);
    for(let i=0;i<20;i++)for(const offset of [-.49,0,.49]){
        const x=4*(s.x+s.dx*s.len*i/20-s.dz*s.w*offset);
        const z=4*(s.z+s.dz*s.len*i/20+s.dx*s.w*offset);
        for(const p of nearby){
            let inside=false;
            for(let u=1,v=p.length-2;u<p.length;v=u,u+=2){
                if((p[u+1]>z)!==(p[v+1]>z) && x<p[u]+(p[v]-p[u])*(z-p[u+1])/(p[v+1]-p[u+1]))inside=!inside;
            }
            assert(!inside,'Stockton blocked at '+x/4+', '+z/4);
        }
    }
}
console.log('Stockton station and approach lanes clear');
