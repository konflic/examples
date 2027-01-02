import {vehicle} from '../drive/physics.js';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';

const {solve}=await vehicle('rapier');

// Use a fresh module graph for each city, just as a page navigation does.
if(!process.argv[2]){
    const {cities}=await import('../drive/cities.js');
    for(const id of Object.keys(cities))if(id!=='sf'){
        const result=spawnSync(process.execPath,[process.argv[1],id],{stdio:'inherit'});
        assert.equal(result.status,0,id);
    }
}else{
    globalThis.location={search:'?city='+process.argv[2]};
    const {mapFolder,destinations,hand,region,sanFrancisco}=await import('../drive/cities.js');
    const {spawn,terrain,surface,drive}=await import('../drive/roads.js');
    const {roadMeshHeight}=await import('../drive/road-contact.js');
    const {prepare,profiles}=await import('../drive/levels.js');
    const {Traffic}=await import('../drive/traffic.js');
    const {circuits}=await import('../drive/circuits.js');
    const {garages}=await import('../drive/garages.js');
    assert(!sanFrancisco && !circuits.length && !garages.length);
    const read=f=>gunzipSync(readFileSync(new URL('../drive/'+mapFolder+f+'.bin',import.meta.url)));
    const bytes=read('height');
    const data=new Int16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2);
    for(let i=1;i<data.length;i++)data[i]+=data[i-1];
    const roads=prepare(JSON.parse(read('city'))[0],JSON.parse(read('levels')),terrain(data));
    const height=roads.height=profiles(roads,roadMeshHeight(surface(data,roads)));
    const starts=destinations(roads);
    assert(starts.length>=7);
    const traffic=new Traffic(roads);
    for(const start of starts){
        const car=spawn(roads,...start.spawn);
        car.solve=solve;
        assert.equal(car.road.name,start.name);
        assert(!car.road.layer && height(car.x,car.z)>0);
        const [x,z]=start.spawn;
        if(!car.road.one)assert(((car.x-x)*Math.cos(car.angle)+(car.z-z)*Math.sin(car.angle))*hand>0);
        for(let i=0;i<180;i++)drive(car,k=>k==='gas',roads,height,1/90);
        assert(Math.hypot(car.x-x,car.z-z)>5 && Number.isFinite(car.y),start.name);
    }
    const car=spawn(roads,...starts[0].spawn);
    traffic.step(car,1/90);
    assert(traffic.cars.length>0);
    console.log(region.name,starts.length,'driving starts and',traffic.cars.length,'traffic vehicles');
    await import('./bay-lines.mjs');
    await import('./bay-facades.mjs');
    await import('./bay-sites.mjs');
}
