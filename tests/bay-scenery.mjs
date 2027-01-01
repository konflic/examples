import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {streetSign,stopSign} from '../drive/streetscape.js';
import {Batch,building} from '../drive/architecture.js';
import {blocksAccess,loadLayout,shopAt,snapFixture,streetLayout} from '../drive/layout.js';
import {network,index} from '../drive/roads.js';
import {circuits,addCircuits} from '../drive/circuits.js';
import {trackside} from '../drive/trackside.js';
import {harbor} from '../drive/harbor.js';
import {loadPlaces,busStops,sidewalk,groves} from '../drive/places.js';

const file=name=>JSON.parse(gunzipSync(readFileSync(new URL('../drive/'+name+'.bin',import.meta.url))));
const [ways,buses,fixtures,shops]=file('places');
assert(ways.filter(p=>p[0]==='lot').length>1000);
assert(ways.filter(p=>p[0]==='path').length>10000);
assert(buses.length>3000);
assert(ways.every(p=>p.length%2===1 && p.slice(1).every(Number.isFinite)));
assert(fixtures.length>10000 && shops.length>7000);
loadPlaces([ways,buses,fixtures,shops]);
const [sign,sx,sz]=shops[0];
assert.equal(shopAt(sx,sz,1),sign);
const [,ax,az]=ways.find(p=>p[0]==='drive');
assert(blocksAccess(ax,az,.4));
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
for(const angle of [0,Math.PI/4,.7,-1.23]){
    const m=new TestBatch(),dx=Math.cos(angle),dz=Math.sin(angle);
    streetSign(m,'Unnamed',0,2.67,0,dx,dz);
    assert.equal(m.p.length,0,'no empty name plates');
    streetSign(m,'Broadway',0,2.67,0,dx,dz);
    streetSign(m,'Stockton Street',0,3.3,0,-dz,dx);
    stopSign(m,0,2.05,0,dx,dz);
    check(m);
    let labeled=0;
    for(let i=0;i<m.uv.length/2;i++)if(m.uv[2*i]<.95){
        const [x,y,z]=m.p.slice(i*3,i*3+3);
        const along=x*dx+z*dz;
        const clearance=y<2.6?-along:y<3.09?Math.abs(z*dx-x*dz):Math.abs(along);
        assert(clearance>Math.SQRT2*.09+.02,'text clears square post');
        labeled++;
    }
    assert.equal(labeled,20,'two double-sided street names and one stop face');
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

// A crown can reach a façade in the adjacent tile even with a clear trunk.
const {canopyScale,treeMargin}=await import('../drive/trees.js');
const footprints=new Map();
const block=[12,161,10,170,10,170,15,165,15,165,23,161,23,161,10];
index(footprints,block,161,10,170,23,treeMargin);
assert.equal(canopyScale(footprints,163,12,2),0);
assert.equal(canopyScale(footprints,159.6,12,3),0);
const narrowed=canopyScale(footprints,158,12,3.2);
assert(narrowed>=.48 && narrowed*3.2<2);
assert.equal(canopyScale(footprints,169,21,2.4),1,'concave footprint leaves the courtyard clear');
assert.equal(canopyScale(footprints,157,6,3),1,'diagonal corner clearance');
assert.equal(canopyScale(footprints,2304,-128,3),0,'garage');
console.log('Tree placement, cross-tile canopies and courtyard clearance passed');

// Use an isolated block outside the map, with a service lane and a
// cross street wide enough to cover the default traffic light position.
const blockRoads=network([
    ['Shops',4,12,0,1,2,96000,96000,97400,96000],
    ['Avenue',6,22,0,2,2,97400,95400,97400,96600]
]);
loadLayout([['drive',9650,9600,9650,9625]],[],[]);
const layout=streetLayout(60,60,blockRoads,new Map(),()=>false);
const street=blockRoads.all[0];
const [poleX,poleZ]=layout.controls.get(street.endControl);
assert(poleX<9740-11 && poleZ>9606);
assert(!layout.sidewalk(9731,9607,.36),'wide cross street');
assert(!layout.sidewalk(9650,9607,.36),'service access');
const lamp=snapFixture({kind:'lamp',x:9624,z:9603},blockRoads);
assert.equal(lamp.z,9606.72);
assert(layout.sidewalk(lamp.x,lamp.z,.32));
assert(!layout.sidewalk(lamp.x,lamp.z,.32),'duplicate fixture');
const bay=x=>layout.bay({x,z:9604.78},street);
assert(bay(9624),'parking beside sidewalk lamp');
assert(!bay(9625),'overlapping cars');
assert(!bay(9646),'front of parked car would block access');
layout.reserve(9670,9608,3.8,5.25);
assert(!bay(9673),'shelter loading zone');
assert(bay(9683));
console.log('Mapped fixtures, curb placement, traffic poles and service access passed');

// Both tree populations use the same clearance envelope at either LOD.
const {treeForm,growTree,woodTree,treeline}=await import('../drive/trees.js');
const kinds=new Set(),forms=new Map();
for(let seed=0;seed<4096;seed++){
    const style=treeForm(seed,7);
    if(!forms.has(style.id))forms.set(style.id,style);
}
assert.equal(forms.size,56);
const geometry=new Set();
for(const form of forms.values()){
    const mesh=new TestBatch();
    // Normalize dimensions and jitter. A different palette, placement or
    // overall scale alone does not count as a new form.
    growTree(mesh,0,0,0,{...form,h:8,r:2,rng:()=>.5},1,0);
    geometry.add(mesh.p.map(v=>v.toFixed(2)).join());
}
assert.equal(geometry.size,forms.size);
for(let seed=0;seed<512;seed++){
    const form=treeForm(seed,7,seed%2===1);
    kinds.add(form.kind);
    for(const lod of [0,1]){
        const mesh=new TestBatch();
        const scale=.48+seed%10*.05;
        growTree(mesh,0,0,0,treeForm(seed,7,seed%2===1),scale,lod);
        check(mesh);
        for(let i=0;i<mesh.p.length;i+=3)
            assert(Math.hypot(mesh.p[i],mesh.p[i+2])<=form.r*scale+.001,form.kind+' exceeds crown clearance');
    }
    for(const [draw,detail,budget] of [[woodTree,1,25],[woodTree,0,16],[treeline,0,7]]){
        const compact=new TestBatch(),tree=treeForm(seed,12,true);
        draw(compact,0,0,0,tree,detail);
        check(compact);
        assert(compact.p.length/3<=budget,'grove vertex budget');
        for(let i=0;i<compact.p.length;i+=3)
            assert(Math.hypot(compact.p[i],compact.p[i+2])<=tree.r+.001,'grove exceeds crown clearance');
    }
}
assert.equal(kinds.size,7);
console.log('Crown clearance and distinct geometry checked for',forms.size,'forms in',kinds.size,'families');

// A mixed tile with a sports field, a lake, a service lane, a major
// road, a building and an area reserved for fixtures. Only the trees
// in the near mesh may create contacts. Both meshes must agree on sites.
function planting(lod){
    const mesh=new TestBatch(),sites=[],footprints=new Map();
    const house=[15,9640,9660,9665,9660,9665,9680,9640,9680];
    index(footprints,house,9640,9660,9665,9680,treeMargin);
    const layout=streetLayout(60,60,blockRoads,footprints,(x,z,r)=>z+r>=9740);
    const sample=(u,v)=>u<18?3:v<45?1:2;
    const clear=(x,z)=>x<9690 || z>9640;
    let ranges=0,last=0;
    mesh.finish=()=>{if(mesh.p.length>last)ranges++;last=mesh.p.length;};
    const c={beginPath(){},ellipse(x,z,r){sites.push([x,z,r]);},fill(){}};
    groves({mesh,c,x:9600,z:9600,sample,height,lod,clear,layout,footprints,shadow(){}});
    check(mesh);
    assert(sites.length>130 && ranges<=25 && ranges>0,'trees should share spatial batches');
    assert.equal(mesh.obstacles.length,lod?0:sites.length*5);
    for(const [x,z,r] of sites){
        assert(x>=9618 && z+r<9740 && clear(x,z));
        assert(!blocksAccess(x,z,r) && !layout.onRoad(x,z,r+1));
        assert(canopyScale(footprints,x,z,r)>.999);
    }
    return sites;
}
const planted=planting(0);
assert.deepEqual(planted,planting(1));
console.log(planted.length,'grove trees passed placement and LOD checks');

const streetFront={grid:new Map(),nearest:(x,z)=>({d:z+9,px:x,pz:-9,s:{w:10,type:3}})};
let crowns=0,pitched=0,relief=0;
for(let i=0;i<50;i++){
    const x=i*31,h=i%2?12:65;
    const footprint=[h,x,0,x+24,0,x+24,16,x,16];
    for(const lod of [0,1,2]){
        const mesh=new TestBatch();
        mesh.walls=[];
        building(mesh,footprint,height,lod,streetFront);
        check(mesh);
        assert(mesh.uv.every(Number.isFinite));
        const top=Math.max(...mesh.p.filter((_,k)=>k%3===1));
        if(lod===2 && top>h+4)h===12?pitched++:crowns++;
        if(!lod)for(let k=0;k<mesh.p.length;k+=3){
            if(mesh.p[k+2]<-.17 && mesh.p[k+1]>10 && mesh.p[k+1]<h+2 && mesh.uv[k/3*2]!==.97)relief++;
        }
    }
}
assert(pitched && crowns && relief);
console.log('Stepped crowns, pitched roofs, window relief and all building detail levels passed');
