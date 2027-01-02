import {vehicle} from '../drive/physics.js';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {network,spawn,drive} from '../drive/roads.js';
import {Traffic} from '../drive/traffic.js';
import {vehicles,vehicleGeometry} from '../drive/vehicles.js';

const {solve}=await vehicle('rapier');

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
            assert(a.next,'traffic stranded at '+a.path.s.name);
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
car.solve=solve;
car.v=15;
const other={length:4,width:2,x:car.x,z:-14,dx:0,dz:-1,vx:0,vz:-4};
test.traffic=[other];
assert(drive(car,()=>false,test,()=>0,1/90));
// Momentum transfers to the struck car. The coupe slows without bouncing
// backward off a moving vehicle as it would off a rigid barrier.
assert(other.wait>0 && other.braking && other.kickZ< -4);
assert(car.v>4 && car.v<7 && other.speed<4);
console.log('Traffic models, motion, lane transitions, spacing and impact passed');

const {contact,placeVehicle,roadMeshHeight}=await import('../drive/road-contact.js');
const triangle=roadMeshHeight((x,z)=>x*z/8);
assert.equal(triangle(2,2),0);
assert.equal(triangle(7,6),5);
const model=vehicleGeometry(0);
const hill=(x,z)=>5+.17*x-.04*z;
const pose=contact({x:0,z:0,dx:1,dz:0},model,hill);
assert(Math.abs(pose.grade-.17)<1e-6 && Math.abs(pose.camber+.04)<1e-6);
const cliff=contact({x:0,z:0,dx:1,dz:0},model,(x,z)=>z);
assert(Math.abs(cliff.camber)<.1);
const axes=[];
placeVehicle(axes,0,[1,0,0,0,1,0,0,0,1],0,0,0,.8,-.6,.24,.079);
for(let i=0;i<9;i+=3)for(let j=i;j<9;j+=3){
    const dot=axes[i]*axes[j]+axes[i+1]*axes[j+1]+axes[i+2]*axes[j+2];
    assert(Math.abs(dot-(i===j?1:0))<1e-6,'rigid orientation');
}
for(let id=0;id<vehicles.length;id++){
    for(let lod=0;lod<3;lod++){
        const g=vehicleGeometry(id,lod);
        const output=[];
        placeVehicle(output,0,g.position,0,5,0,1,0,.17,-.04,g,contact({x:0,z:0,dx:1,dz:0},g,hill).tires,.55);
        assert(output.every(Number.isFinite));
        assert.equal(g.wheels.length,4);
        for(const [j,w] of g.wheels.entries()){
            let gap=Infinity;
            for(let k=w.start;k<(g.wheels[j+1]?.start??output.length);k+=3)
                gap=Math.min(gap,output[k+1]-hill(output[k],output[k+2]));
            assert(Math.abs(gap)<.04,'tire contact '+id+' / '+lod);
        }
        assert.equal(g.lamps.length,2);
        for(const l of g.lamps)assert(l.start+36<g.color.length);
        if(lod===2)assert(g.index.length<vehicleGeometry(id).index.length*.49);
    }
}
console.log('Traffic wheel contact, grade, roll, lamps and all detail tiers passed');

// Two consecutive wide turns end in a cul-de-sac. The other branch
// comes back to the main loop, but only through a narrow one-way alley.
const loop=network([
    ['Loop',5,12,1,0,0,0,0,1200,0,1200,1200,0,1200,0,0],
    ['Doomed',4,12,0,0,0,1200,0,2400,0,2600,700,3100,700],
    ['Branch',4,12,1,0,0,1200,1200,1200,2200,0,2200],
    ['Narrow',4,8,1,0,0,0,2200,0,1200]
]);
const fleet=new Traffic(loop);
const viewer=spawn(loop,-1,50,0);
viewer.x=-70;
const observed=new Set();
for(let i=0;i<1800;i++){
    fleet.step(viewer,1/30);
    for(const a of fleet.cars){
        assert(a.next);
        for(const p of [a.path,a.next]){
            assert.notEqual(p.s.name,'Doomed');
            if(a.length>=6)assert.equal(p.s.name,'Loop');
            if(p.s.one)assert.equal(p.dir,1);
            observed.add(p.s.name);
        }
    }
}
assert(fleet.cars.some(a=>a.body==='bus'));
assert(observed.has('Narrow'));
console.log('Traffic avoided multi-block dead ends and buses bypassed narrow exits');
