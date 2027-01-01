import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';

if(!process.argv[2]){
    const {cities}=await import('../drive/cities.js');
    for(const id of Object.keys(cities)){
        const run=spawnSync(process.execPath,[process.argv[1],id],{stdio:'inherit'});
        assert.equal(run.status,0,id);
    }
    process.exit(0);
}
globalThis.location={search:'?city='+process.argv[2]};
const {mapFolder,region,sanFrancisco}=await import('../drive/cities.js');
const {index,terrain,surface}=await import('../drive/roads.js');
const {prepare,profiles}=await import('../drive/levels.js');
const {roadMeshHeight,playerContact}=await import('../drive/road-contact.js');
const {goldenGate}=await import('../drive/bridge.js');
const {addCircuits}=await import('../drive/circuits.js');
const {apron}=await import('../drive/garages.js');
const {dynamics}=await import('../drive/dynamics.js');
const {suspend}=await import('../drive/suspension.js');

const read=f=>gunzipSync(readFileSync(new URL('../drive/'+mapFolder+f+'.bin',import.meta.url)));
const bytes=read('height');
const data=new Int16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2);
for(let i=1;i<data.length;i++)data[i]+=data[i-1];
const roads=prepare(JSON.parse(read('city'))[0],JSON.parse(read('levels')),terrain(data));
addCircuits(roads,index);
const street=roadMeshHeight(apron(surface(data,roads)));
const height=profiles(roads,sanFrancisco?goldenGate(roads,street).height:street);

// Keep speed, lane and heading fixed to isolate terrain motion from driver
// inputs and impacts. Take 100 m passes across the extract at 22.5 m/s.
const sections=roads.all.filter(s=>!s.layer && s.len>110 && s.type>=4 && s.type<=7);
const peaks=[],count=200;
assert(sections.length>=count);
for(let i=0;i<count;i++){
    const s=sections[Math.floor(i*sections.length/count)];
    const car={...dynamics(),road:s,angle:Math.atan2(s.dx,-s.dz),v:22.5};
    let last;
    const peak=[0,0,0,0];
    for(let tick=0;tick<400;tick++){
        const t=5+tick*car.v/90;
        car.x=s.x+s.dx*t;car.z=s.z+s.dz*t;
        suspend(car,height,1/90);
        const {grade,roll}=playerContact(car,height);
        const pose=[grade,grade+car.pitch,roll+car.roll,car.suspension.view.grade];
        // Let the suspension take up the initial speed on a slope.
        if(tick>=30)for(let k=0;k<peak.length;k++)
            peak[k]=Math.max(peak[k],Math.abs(pose[k]-last[k])*180/Math.PI);
        last=pose;
    }
    peaks.push(peak);
}
const values=peaks[0].map((_,k)=>peaks.map(row=>row[k]).sort((a,b)=>a-b)[Math.floor(count*.95)]);
const [road,pitch,roll,view]=values;
console.log(region.name,'95th percentile of peak degrees per tick (road, pitch, roll, camera)',values.map(v=>v.toFixed(3)));
assert(road<.35 && pitch<.22 && roll<.18 && view<.17);
assert(pitch<road*.8 && view<road*.65,'body or camera follows road facets too closely');
