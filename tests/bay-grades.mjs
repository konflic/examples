import {vehicle} from '../drive/physics.js';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';

const {solve}=await vehicle('rapier');

if(!process.argv[2]){
    const {cities}=await import('../drive/cities.js');
    for(const id of Object.keys(cities)){
        const result=spawnSync(process.execPath,[process.argv[1],id],{stdio:'inherit'});
        assert.equal(result.status,0,id);
    }
    process.exit();
}
globalThis.location={search:'?city='+process.argv[2]};
const {mapFolder,region}=await import('../drive/cities.js');
const {terrain,surface,drive,spawn,index}=await import('../drive/roads.js');
const {roadMeshHeight}=await import('../drive/road-contact.js');
const {apron}=await import('../drive/garages.js');
const {addCircuits}=await import('../drive/circuits.js');
const {prepare,profiles}=await import('../drive/levels.js');
const {structures}=await import('../drive/structures.js');
const {crossings}=await import('../drive/grades.js');
const {racePath}=await import('../drive/road-path.js');
const {snapRoad,route}=await import('../drive/navigation.js');
const read=f=>gunzipSync(readFileSync(new URL('../drive/'+mapFolder+f+'.bin',import.meta.url)));
const bytes=read('height');
const data=new Int16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2);
for(let i=1;i<data.length;i++)data[i]+=data[i-1];
const roads=prepare(JSON.parse(read('city'))[0],JSON.parse(read('levels')),terrain(data));
addCircuits(roads,index);
const ground=roadMeshHeight(apron(surface(data,roads)));
const height=roads.height=profiles(roads,ground);
structures(roads,ground);
let overlaps=0,clear=0,starts=0,bores=0;
crossings(roads,(a,u,b,v)=>{
    const y=ground(a.x+u*a.dx,a.z+u*a.dz);
    const gap=Math.abs((a.layer?a.elevation(u):y)-(b.layer?b.elevation(v):y));
    assert(Number.isFinite(gap));
    overlaps++;
    if(gap>=4.2)clear++;
});
assert(clear>overlaps*.92);
for(const s of roads.all)if(s.bore){
    if(!s.from)bores++;
    for(let i=1;i<s.nodes.length;i++){
        const a=s.nodes[i-1],b=s.nodes[i];
        assert(Math.abs(a.y-b.y)<=.206*s.step,'steep tunnel on '+s.name);
        for(const p of [a,b])if(p.portal)assert.equal(p.base,p.y);
    }
    // Exercise the first straight before the driver must steer. The six
    // original bores also have full-length drives in bay-levels.mjs.
    if(s.from || !s.nodes[0].portal || s.len<6)continue;
    const angle=Math.atan2(s.dx,-s.dz);
    const car=Object.assign(spawn(roads,s.x,s.z,angle),{x:s.x,z:s.z,angle,road:s,solve,v:8,y:s.elevation(0)});
    const target=Math.min(14,s.len-1);
    const progress=()=>(car.x-s.x)*s.dx+(car.z-s.z)*s.dz;
    for(let n=0;n<200 && progress()<target;n++){
        const prev=car.y;
        assert(!drive(car,k=>k==='gas',roads,height,1/90),'portal collision on '+s.name);
        assert(Math.abs(prev-car.y)<.6);
    }
    assert(progress()>=target && !car.offroad && car.road.tunnel);
    starts++;
}
assert(starts>=10);
const events=JSON.parse(readFileSync(new URL('../drive/'+mapFolder+'races.json',import.meta.url)));
assert.equal(events.length,10);
assert.equal(new Set(events.map(r=>r.name)).size,10);
const grids=[];
for(const r of events){
    const t=racePath(roads,r.path);
    assert(t && Math.abs(t.length/r.length-1)<.145);
    assert(r.best>t.length*1000/41 && r.best<t.length*1000/7);
    const p=t.point(0);
    assert(!grids.some(q=>Math.hypot(p.x-q.x,p.z-q.z)<15));
    grids.push(p);
}
let trips=0;
const snap=p=>snapRoad(roads,p.x,p.z,1);
for(const [i,p] of grids.entries()){
    const trip=route(roads,snap(p),snap(grids[(i+1)%grids.length]));
    if(!trip)continue;
    for(let j=1;j<trip.legs.length;j++){
        const a=trip.legs[j-1],b=trip.legs[j];
        assert(Math.hypot(a.x+a.dx*a.len-b.x,a.z+a.dz*a.len-b.z)<.001);
    }
    trips++;
}
console.log(region.name,{bores,starts,clear,overlaps,trips});
assert(trips>=5);
