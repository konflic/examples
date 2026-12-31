import {mapFolder,sanFrancisco} from '../drive/cities.js';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {terrain,cell,key,network} from '../drive/roads.js';
import {prepare} from '../drive/levels.js';
import {streetLines,overhead,markings} from '../drive/lines.js';
import {railLines,embeddedRails} from '../drive/places.js';

const read=f=>gunzipSync(readFileSync(new URL('../drive/'+mapFolder+f+'.bin',import.meta.url)));
const bytes=read('height');
const data=new Int16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2);
for(let i=1;i<data.length;i++)data[i]+=data[i-1];
const height=terrain(data);
const roads=prepare(JSON.parse(read('city'))[0],JSON.parse(read('levels')),height);
streetLines(roads.all);

let zebras=0,strokes=0;
const finite=(...args)=>assert(args.every(Number.isFinite));
const ctx={
    save(){},restore(){},beginPath(){},setLineDash(){},
    moveTo:finite,lineTo:finite,stroke(){strokes++},
    fillRect(x,z,w,h){finite(x,z,w,h);if(w===2.1)zebras++;}
};
const junctions=new Set();
for(const s of roads.all){
    if(s.layer || s.type<3)continue;
    assert(s.start && s.end && Number.isFinite(s.phase));
    const before=strokes;
    markings(ctx,s);
    for(const e of [s.start,s.end]){
        if(e.next)assert(e.next.next===e);
        if(e.crossing)junctions.add(e.dir===1?[s.x,s.z].join():[s.X,s.Z].join());
    }
    if(!s.one && s.len>Math.max(0,10-s.start.distance)+Math.max(0,10-s.end.distance))
        assert(strokes>=before+2,'missing centerline on '+s.name);
}
assert(junctions.size>1000 && zebras>10000);
if(sanFrancisco)assert(junctions.size>10000 && zebras>200000);
// A zebra centered on a reversed segment boundary must be drawn once.
const split=network([['Folsom Street',6,13,0,2,0,0,0,80,0],['Folsom Street',6,13,0,0,0,400,0,80,0]]);
streetLines(split.all);
zebras=0;
for(const s of split.all)markings(ctx,s);
assert.equal(zebras,14);

// Assemble the city just as the worker does, with alternating detail
// levels. Exclude support arms so every contact endpoint needs a mate.
const ends=new Map(),wired=new Set(),layout={sidewalk:()=>false};
const mesh={finish(){},quad(a,b,c,d){
    finite(...a,...b,...c,...d);
    if(c[1]===b[1])return;
    for(const p of [a,b]){
        const id=p.map(Math.fround).join();
        ends.set(id,(ends.get(id)||0)+1);
    }
}};
for(const [id,streets] of roads.grid)for(const s of streets)if(s.wired){
    const owns=(x,z)=>key(cell(x),cell(z))===id;
    const before=ends.size;
    overhead(mesh,s,owns,height,layout,id&1);
    if(ends.size>before)wired.add(s);
}
assert.equal(wired.size,roads.all.filter(s=>s.wired).length);
if(sanFrancisco)assert([...wired].some(s=>s.name==='Folsom Street' && s.x===4384.7 && s.len<10));
for(const [id,n] of ends)assert(n>=2,'loose wire at '+id);

const [ways]=JSON.parse(read('places'));
const grid=railLines(ways),tracks=new Map();
const center=([x,z,X,Z])=>[Math.round(5*(x+X)),Math.round(5*(z+Z))].join();
for(const [id,lines] of grid){
    embeddedRails(ctx,lines);
    for(const [a,b] of lines){
        assert(Math.abs(Math.hypot(a[0]-a[2],a[1]-a[3])-1.44)<1e-6);
        tracks.set(center(a)+' '+center(b),[a,b]);
    }
}
for(const [route,path] of roads.rail){
    let prev;
    for(let i=1;i<path.length;i++){
        const id=[path[i-1],path[i]].map(p=>p.map(x=>Math.round(x*10)).join()).join(' ');
        const pair=tracks.get(id);
        assert(pair,'missing '+route+' rails at '+id);
        if(prev)assert(prev===pair[0],'rail seam on '+route+' at '+id);
        prev=pair[1];
    }
}
console.log(junctions.size,'surface junction nodes,',wired.size,'wired sections,',ends.size,
    'contact points,',tracks.size,'rail spans and',roads.rail.length,'transit paths checked');
