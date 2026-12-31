import {waterways} from '../drive/water.js';
import {mapFolder} from '../drive/cities.js';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {terrain,surface,cell,index,key} from '../drive/roads.js';
import {prepare,profiles} from '../drive/levels.js';
import {apron,reserved} from '../drive/garages.js';
import {roadMeshHeight} from '../drive/road-contact.js';
import {streetLines} from '../drive/lines.js';
import {loadLayout,streetLayout,curbSites,blocksAccess} from '../drive/layout.js';
import {facadeDistance,treeMargin} from '../drive/trees.js';
import {curbGroup} from '../drive/streetscape.js';
import {Batch} from '../drive/architecture.js';

const read=f=>gunzipSync(readFileSync(new URL('../drive/'+mapFolder+f+'.bin',import.meta.url)));
const bytes=read('height');
const data=new Int16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2);
for(let i=1;i<data.length;i++)data[i]+=data[i-1];
const [streets,polys,parks]=JSON.parse(read('city'));
const wet=waterways(parks.filter(p=>p[0]));
const [ways,,fixtures,shops]=JSON.parse(read('places'));
const roads=prepare(streets,JSON.parse(read('levels')),terrain(data));
const height=roadMeshHeight(apron(surface(data,roads)));
profiles(roads,height);
streetLines(roads.all);
loadLayout(ways,fixtures,shops);
const footprints=new Map();
for(const p of polys){
    let x=Infinity,z=Infinity,X=-Infinity,Z=-Infinity;
    for(let i=1;i<p.length;i+=2){
        const u=p[i]/=4,v=p[i+1]/=4;
        x=Math.min(x,u);z=Math.min(z,v);X=Math.max(X,u);Z=Math.max(Z,v);
    }
    index(footprints,p,x,z,X,Z,treeMargin);
}
const kinds=new Set();
let count=0;
for(const [id,segments] of roads.grid){
    const i=Math.round(id/1000),j=id-i*1000;
    const layout=streetLayout(i,j,roads,footprints,(x,z,r)=>reserved(x,z,r)||roads.onTrack(x,z,1.7+r)||wet(x,z,r)||height(x,z)<0);
    curbSites(segments,layout,height,(x,y,z,dx,dz,kind,seed)=>{
        if(key(cell(x),cell(z))!==id)return;
        count++;
        assert(!wet(x,z));
        for(const t of [-1,0,1]){
            const d=kind==='board'?.45:kind==='bed'?1.2:.95;
            const u=x+t*dx*d,v=z+t*dz*d,n=roads.nearest(u,v,null);
            assert(!n || n.d>n.s.w/2+.38,'road overlap at '+[u,v]);
            assert(facadeDistance(footprints,u,v)>.4);
            assert(!blocksAccess(u,v,.28));
        }
        if(kinds.has(kind) || kind==='post' || kind==='bench')return;
        const m=new Batch();
        m.obstacles=[];m.movable=()=>{};
        curbGroup(m,x,y,z,dx,dz,kind,seed);
        assert(m.p.length && m.p.every(Number.isFinite));
        assert.equal(m.obstacles.length,5);
        kinds.add(kind);
    });
}
assert.equal(kinds.size,4);
console.log(count,'potential curb groups checked against terrain, roads, access and building footprints');
