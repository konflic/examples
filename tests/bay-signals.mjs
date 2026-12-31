import assert from 'node:assert/strict';
import {network,spawn} from '../drive/roads.js';
import {Traffic} from '../drive/traffic.js';
import {lane} from '../drive/routes.js';
import {phase,stopLine,lampHead,updateLights} from '../drive/signals.js';
import {Batch} from '../drive/architecture.js';
import {collide,displace} from '../drive/impacts.js';
import {knock} from '../drive/damage.js';
import * as T from '../vendor/three-0.187.0/three.webgpu.js';

const roads=network([
    ['West',5,12,0,0,2,-1200,0,0,0],
    ['Median',5,12,0,2,2,0,0,80,0],
    ['East',5,12,0,2,0,80,0,1400,0],
    ['North',4,10,0,0,2,0,-1000,0,0],
    ['South',4,10,0,2,0,80,0,80,1000],
    // Complete the test block so the signal approach is a through route.
    ['Return',4,12,0,0,0,1400,0,1400,1500,-1200,1500,-1200,0]
]);
const [west,median,east,north,south]=roads.all;
const light=west.endControl;
assert(light.signal && !median.startControl);
const mesh=new Batch();mesh.lights=[];
lampHead(mesh,0,0,0,1,0,light.offset);
const color=new T.Float32BufferAttribute(mesh.c,3);
const seen=new Set();
for(let t=0;t<72;t+=.25){
    const c=phase(light.offset,t),cross=phase(north.endControl.offset,t);
    seen.add(c);
    assert.equal(c,phase(east.startControl.offset,t));
    assert.equal(cross,phase(south.startControl.offset,t));
    assert(c==='red' || cross==='red');
    updateLights(mesh.lights,color,t);
    assert.equal(mesh.lights[0].state,c);
    for(const [i,name] of ['green','amber','red'].entries()){
        const a=mesh.lights[0].first+i*72;
        assert.equal(Math.max(...color.array.slice(a,a+72))>.9,c===name);
    }
}
assert.equal(seen.size,3);
const driver=spawn(roads,-110,0,1.57);
function setup(time){
    const traffic=new Traffic(roads);
    traffic.clock=100;
    traffic.time=36-light.offset+time;
    for(const t of [70,51])traffic.cars.push({slot:traffic.cars.length,length:4,width:1.9,
        speed:11,path:lane(west,1),t,x:t-120,z:2.38,dx:1,dz:0,wait:0,
        next:lane(median,1),random:()=>0});
    return traffic;
}
const traffic=setup(23);
const [a,b]=traffic.cars;
for(let i=0;i<800;i++)traffic.step(driver,1/90);
assert.equal(a.speed,0);
assert(a.braking && Math.abs(a.x+2+stopLine)<.01);
assert(b.x<a.x-5 && b.speed<.1);
for(let i=0;i<850;i++)traffic.step(driver,1/90);
assert(a.x>0 && b.x>0);
const amber=setup(14.1);
amber.cars[0].t=105;
for(let i=0;i<200;i++)amber.step(driver,1/90);
assert(amber.cars[0].x>0 && amber.cars[1].x< -12);

const hit={x:0,z:0,dx:1,dz:0,vx:12,vz:0,length:4,width:2,speed:12};
const victim={...hit,x:2.9,dx:0,dz:1,vx:0,speed:0};
collide(hit,victim);
displace(victim,.1);
assert(victim.x>3 && victim.wait>0 && victim.dx!==0);
const g=new T.BufferGeometry();
g.setAttribute('position',new T.Float32BufferAttribute([0,0,0,0,1,0,0,1,.1],3));
g.computeBoundingBox();
const tile={mesh:{geometry:g},obstacles:new Float32Array([0,0,0,0,.2]),ranges:new Float32Array(7),moving:[]};
knock(tile,{start:0,end:9,x:0,y:0,z:0,kind:'cone',k:0,range:0},1,0,10);
for(let i=0;i<90;i++)tile.moving=tile.moving.filter(move=>move(1/90));
assert(!tile.moving.length && tile.obstacles[0]>1 && g.attributes.position.getY(1)<.25);
for(const slope of [-.22,.19]){
    const ground=(x,z)=>slope*x+.03*z;
    const pos=g.attributes.position;
    pos.array.set([0,0,0,0,1,0,0,1,.1]);
    tile.obstacles.set([0,0,0,0,.2]);
    knock(tile,{start:0,end:9,x:0,y:0,z:0,kind:'bin',k:0,range:0},1,0,9,ground);
    for(let i=0;i<80;i++)tile.moving=tile.moving.filter(move=>move(1/90));
    const gap=[0,1,2].map(i=>pos.getY(i)-ground(pos.getX(i),pos.getZ(i)));
    assert(Math.abs(Math.min(...gap))<1e-5,'fallen bin touches hillside');
}
console.log('Signal coordination, displayed lamps, queues, amber decisions and impacts passed');
