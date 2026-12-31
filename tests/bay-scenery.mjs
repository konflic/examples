import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Batch} from '../drive/architecture.js';
import {network,index} from '../drive/roads.js';
import {circuits,addCircuits} from '../drive/circuits.js';
import {trackside} from '../drive/trackside.js';
import {harbor} from '../drive/harbor.js';
import {loadPlaces,busStops,sidewalk} from '../drive/places.js';

const file=name=>JSON.parse(gunzipSync(readFileSync(new URL('../drive/'+name+'.bin',import.meta.url))));
const [ways,buses]=file('places');
assert(ways.filter(p=>p[0]==='lot').length>1000);
assert(ways.filter(p=>p[0]==='path').length>10000);
assert(buses.length>3000);
assert(ways.every(p=>p.length%2===1 && p.slice(1).every(Number.isFinite)));
loadPlaces([ways,buses]);
const roads=network(file('city')[0]);
addCircuits(roads,index);
class TestBatch extends Batch {
    obstacles=[];
    finish(){}
    movable(){}
}
const height=()=>3;
function check(m){
    assert(m.p.length && m.p.every(Number.isFinite));
    assert(m.c.length===m.p.length && m.c.every(Number.isFinite));
    assert(m.uv.length===m.p.length*2/3);
    assert(m.idx.every(i=>i>=0 && i<m.p.length/3));
    assert(m.obstacles.every(Number.isFinite));
}
let count=0;
for(const c of circuits){
    const m=new TestBatch();
    trackside(m,c,()=>true,height,()=>{},0,roads);
    if(c===circuits[1])harbor(m,5200,1100,()=>true,height,0);
    check(m);
    // Sample all barriers and supports against both the main track and driveways.
    for(let i=0;i<m.obstacles.length;i+=5){
        const [x,z,X,Z,r]=m.obstacles.slice(i,i+5);
        for(let k=0;k<=10;k++){
            const t=k/10,a=x+t*(X-x),b=z+t*(Z-z);
            const p=roads.nearest(a,b);
            if(p?.s.course)assert(p.d-r>p.s.w*.5,c.name+' blocked at '+a+', '+b);
        }
        count++;
    }
}
const m=new TestBatch();
for(let i=4;i<8;i++)sidewalk(m,0,0,i*3,1,0,1,i,15+i);
check(m);
let shelters=0;
for(let i=14;i<24;i++)for(let j=-27;j<-17;j++)
    shelters+=busStops(m,i,j,roads,height,()=>{}).length;
assert(shelters>30);
check(m);
console.log(ways.length,'map features,',shelters,'downtown shelters,',count,'trackside contacts checked');
