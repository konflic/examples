import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {surface,terrain,drive,spawn} from '../drive/roads.js';
import {profiles,prepare} from '../drive/levels.js';
import {apron,garages,entrance} from '../drive/garages.js';
import {structures} from '../drive/structures.js';
import {Transit} from '../drive/transit.js';
const read=f=>gunzipSync(readFileSync(new URL('../drive/'+f+'.bin',import.meta.url)));
const bytes=read('height');
const data=new Int16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2);
for(let i=1;i<data.length;i++)data[i]+=data[i-1];
const [streets]=JSON.parse(read('city'));
const roads=prepare(streets,JSON.parse(read('levels')),terrain(data));
const ground=apron(surface(data,roads)),height=profiles(roads,ground);
const batches=structures(roads,ground);
assert.ok(batches.length<250);
const shells=batches.filter(m=>m.shell);
assert.equal(shells.length,2);
assert.notEqual(shells[0].index.length,shells[1].index.length);
for(const g of garages){
    const floors=batches.filter(m=>m.garage===g && !m.shell);
    assert.deepEqual(floors.map(f=>f.floor),[-2,-1,0,1,2]);
    for(const mesh of floors){
        assert.ok(mesh.uv.every(v=>v>=0 && v<=1));
        assert.equal(mesh.color.length,mesh.position.length);
        assert.ok(mesh.index.every(i=>i<mesh.position.length/3));
    }
}
for(const mesh of batches)assert.ok(mesh.position.every(Number.isFinite));
const gas=k=>k==='gas';
function run(car,ticks,limit=14){
    for(let i=0;i<ticks;i++){
        const prev=car.y;
        const hit=drive(car,car.v<limit?gas:()=>false,roads,height,1/90);
        assert.ok(!hit,'unexpected contact at '+[car.x,car.z,car.y,car.road.name]);
        if(prev!=null)assert.ok(Math.abs(car.y-prev)<.6,'height jump at '+[car.x,car.z,prev,car.y]);
    }
}
for(const g of garages){
    const [x,z,angle]=entrance(g);
    const car=Object.assign(spawn(roads,x,z,angle),{x,z,angle});
    run(car,360);
    assert.equal(car.garage,g);
    assert.equal(car.level,0);
    car.angle+=Math.PI;
    run(car,230);
    assert.equal(car.garage,null);
    for(const dir of [-1,1])for(const side of [-1,1])for(let n=-2;n<=2;n++){
        const goal=n-dir*side;
        if(Math.abs(goal)>2)continue;
        const a=Object.assign(spawn(roads,x,z,angle),{x:g.x-dir*26,z:g.z+side*15,
            angle:dir*Math.PI/2,garage:g,level:n});
        run(a,450);
        assert.equal(a.level,goal);
        assert.ok(Math.abs(a.y-g.y-goal*4.8)<.001);
        assert.ok((a.x-g.x)*dir>17);
    }
    console.log(g.name,'entry, exit and all ramps in both directions passed');
}
for(const s of roads.all)if(s.tunnel && !s.from){
    const a=spawn(roads,s.x+s.dx*2,s.z+s.dz*2,Math.atan2(s.dx,-s.dz));
    const x=a.x,z=a.z;
    run(a,Math.floor((s.total/14+1.5)*90));
    assert.ok(Math.hypot(a.x-x,a.z-z)>s.total-4);
    console.log(s.name,'passed',a.x,a.z,a.road.name);
}
// A crossing street remains driveable over a tunnel. Overhead traffic
// and vehicles below the surface cannot collide with the player.
const crossing=spawn(roads,2851,-3579,1.42);
assert.equal(crossing.road.name,'California Street');
const below=roads.all.find(s=>s.tunnel && s.name==='Stockton Tunnel' && s.from>0);
const lower=height(crossing.x,crossing.z,{road:below});
assert.ok(ground(crossing.x,crossing.z)>lower+6);
roads.traffic=[{x:crossing.x+5,z:crossing.z,y:lower,dx:1,dz:0,length:4,width:2}];
run(crossing,220);
assert.equal(crossing.road.name,'California Street');
roads.traffic=[];
const bay=roads.all.filter(s=>s.bay);
assert.equal(bay.length,2);
for(const s of bay){
    const a=spawn(roads,s.x+s.dx*s.len/2,s.z+s.dz*s.len/2,Math.atan2(s.dx,-s.dz));
    a.road=s;
    run(a,1800,35);
    assert.equal(a.road.layer,s.layer);
    assert.ok(a.y>40);
}
const transit=new Transit(roads,shape=>{
    assert.ok(shape.position.every(Number.isFinite));
    return {position:{set(){}},rotation:{set(){}}};
});
for(const line of transit.lines){
    const count=line.cars.length;
    const a=line.cars[Math.floor(count/2)];
    const [x,z]=line.path.at(a.offset+line.run*0.5);
    transit.update({x,z},ground,0);
    const start=a.x;
    assert.ok(roads.transit.includes(a));
    transit.update({x,z},ground,8);
    assert.ok(Number.isFinite(a.y));
    assert.notEqual(a.x,start);
}
console.log('Both bridge decks and',transit.lines.length,'rail lines passed');
