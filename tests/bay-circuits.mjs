import {vehicle} from '../drive/physics.js';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {network,index,spawn,drive,surface} from '../drive/roads.js';
import {circuits,addCircuits,timeLap,stopwatch} from '../drive/circuits.js';
import {exits,lane} from '../drive/routes.js';

const {solve}=await vehicle('rapier');

const file=name=>readFileSync(new URL('../'+name,import.meta.url));
const roads=network(JSON.parse(gunzipSync(file('drive/city.bin')))[0]);
const bytes=gunzipSync(file('drive/height.bin'));
const data=new Int16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2);
for(let i=1;i<data.length;i++)data[i]+=data[i-1];
const height=surface(data,roads);
assert.equal(circuits.length,3);
const entrances=[];
for(const c of circuits){
    const from=roads.nearest(...c.entry[0]);
    assert(from && from.d<=from.s.w/2,c.name+' missing street connection');
    entrances.push(from.s);
    assert.deepEqual(c.path[0],c.path.at(-1));
}
addCircuits(roads,index);
for(const [i,c] of circuits.entries()){
    assert(file('bay-drive.html').toString().includes('value="course-'+i+'"'));
    const car=spawn(roads,...c.spawn);
    car.solve=solve;
    assert.equal(car.road.course,c);
    for(let n=0;n<280;n++){
        drive(car,k=>k==='gas',roads,height,1/90);
        timeLap(car,1/90);
    }
    assert(car.lap?.elapsed>0 && car.v>12 && !car.offroad,c.name);
    for(const s of c.sections){
        for(let d=0;d<s.len;d+=2){
            const x=s.x+s.dx*d,z=s.z+s.dz*d;
            const m=roads.nearest(x,z);
            assert(m.d<.01 && height(x,z)>.1);
            if(!s.link)assert(m.s.course===c && m.s.type<3);
        }
    }
    const entrance=entrances[i];
    assert(!exits(roads,lane(entrance,1)).some(o=>o.s.course));
    function pass(s){
        Object.assign(car,{x:s.x,z:s.z,road:{...s,course:c},v:15});
        timeLap(car,s.len/15);
    }
    const loop=c.sections.filter(s=>!s.link);
    pass(loop.at(-1));pass(loop[0]);
    assert(!c.best,'shortcut counted as a complete lap');
    for(const s of loop.slice(1))pass(s);
    pass(loop[0]);
    assert(Math.abs(c.best-c.length/15)<.01,c.name);
    console.log(c.name,Math.round(c.length),'m, access, launch and lap passed');
}
assert.equal(stopwatch(76.25),'1:16.25');
