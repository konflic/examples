import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {network,spawn,drive} from '../drive/roads.js';
import {Traffic} from '../drive/traffic.js';
import {vehicles,vehicleGeometry} from '../drive/vehicles.js';

const file=name=>readFileSync(new URL('../'+name,import.meta.url));
const roads=network(JSON.parse(gunzipSync(file('drive/city.bin')))[0]);
assert(vehicles.length>=30);
const shapes=new Set();
for(let i=0;i<vehicles.length;i++){
    const g=vehicleGeometry(i);
    assert(g.position.every(Number.isFinite));
    assert(Math.max(...g.index)<g.position.length/3);
    shapes.add(g.position.join(','));
}
assert.equal(shapes.size,vehicles.length);
for(const m of file('bay-drive.html').toString().matchAll(/<option value="([-.,0-9]+)"/g)){
    const car=spawn(roads,...m[1].split(',').map(Number)),traffic=new Traffic(roads);
    let transitions=0;
    for(let n=0;n<600;n++){
        const prev=new Map(traffic.cars.map(a=>[a,[a.x,a.z,a.path]]));
        traffic.step(car,1/30);
        for(const a of traffic.cars){
            if(prev.has(a)){
                const [x,z,p]=prev.get(a);
                if(p!==a.path)transitions++;
                assert(Math.hypot(a.x-x,a.z-z)<1,'discontinuous motion');
            }
            assert(!a.path.s.one || a.path.dir===1);
            for(const b of traffic.cars)if(a.slot<b.slot && Math.abs(a.x-b.x)<2){
                assert(Math.hypot(a.x-b.x,a.z-b.z)>1.9,'overlapping traffic centers');
            }
        }
    }
    assert(transitions>50);
    assert(new Set(traffic.cars.map(a=>a.id)).size>=30);
    assert(traffic.cars.filter(a=>a.speed>1).length>=30);
}
const test=network([['Road',4,9,0,0,0,0,0,0,-2000]]);
const car=spawn(test,0,-10,0);
car.v=15;
const other={length:4,width:2,x:car.x,z:-14,dx:0,dz:-1,vx:0,vz:-4};
test.traffic=[other];
assert(drive(car,()=>false,test,()=>0,1/90));
// Momentum transfers to the struck car. The coupe slows without bouncing
// backward off a moving vehicle as it would off a rigid barrier.
assert(other.wait>0 && other.braking && other.kickZ< -4);
assert(car.v>4 && car.v<7 && other.speed<4);
console.log('Traffic models, motion, lane transitions, spacing and impact passed');
