import {mapFolder,sanFrancisco} from '../drive/cities.js';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {building,wallGrade} from '../drive/architecture.js';
import {facade} from '../drive/facades.js';
import {surface,terrain} from '../drive/roads.js';
import {roadMeshHeight} from '../drive/road-contact.js';
import {prepare,profiles} from '../drive/levels.js';
import {apron} from '../drive/garages.js';

const read=f=>gunzipSync(readFileSync(new URL('../drive/'+mapFolder+f+'.bin',import.meta.url)));
const bytes=read('height');
const data=new Int16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2);
for(let i=1;i<data.length;i++)data[i]+=data[i-1];
const [streets,polys]=JSON.parse(read('city'));
const roads=prepare(streets,JSON.parse(read('levels')),terrain(data));
const height=roadMeshHeight(apron(surface(data,roads)));
profiles(roads,height);

// The maximum along a straight wall can lie on the diagonal of a cell.
const ridge=roadMeshHeight((x,z)=>x+z===8?4:0);
assert.deepEqual(wallGrade(1,1,7,7,ridge),{low:1,high:4});
const materials=new Set(),towers=new Set();
let windows=0,clearance=Infinity;
const mesh={
    p:[],idx:[],vertex(){},box(){},
    quad(a,b,c,d,color,light,uv){
        if(!uv)return;
        windows++;
        assert(uv.every(t=>t>=0 && t<=1));
        const grade=wallGrade(a[0],a[2],b[0],b[2],height);
        clearance=Math.min(clearance,a[1]-grade.high);
        assert(a[1]-grade.high>.1,'buried window at '+a.join());
    }
};
for(const poly of polys){
    for(let i=1;i<poly.length;i++)poly[i]*=.25;
    const style=facade(...poly.slice(0,3));
    materials.add(style.id);
    if(poly[0]>=51)towers.add(style.id);
    mesh.idx.length=0;
    building(mesh,poly,height,1,roads);
}
if(sanFrancisco)assert.equal(materials.size,16);
else assert(materials.size>=8);
if(sanFrancisco)assert.equal(towers.size,8);
assert(windows>polys.length*3);
console.log(polys.length,'buildings,',windows,'window panels, minimum terrain clearance',clearance.toFixed(3),'m');
