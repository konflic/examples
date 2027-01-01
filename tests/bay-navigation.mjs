import assert from 'node:assert/strict';
import {network} from '../drive/roads.js';
import {Guide,route,snapRoad} from '../drive/navigation.js';
import {Trial,racePath} from '../drive/road-path.js';
import {Ribbon} from '../drive/guidance.js';

const roads=network([
    ['East only',5,10,1,1,1,0,0,1000,0],
    ['South',5,10,0,1,1,1000,0,1000,1000],
    ['West',5,10,0,1,1,1000,1000,0,1000],
    ['North',5,10,0,1,1,0,1000,0,0],
    ['Flyover',9,10,1,0,0,500,-200,500,1300]
],{4:1});
roads.height=(x,z,a)=>a.road.layer?12:3;
const pick=(x,z)=>snapRoad(roads,x,z,4);
const forward=route(roads,pick(10,0),pick(75,0));
assert.equal(forward.length,65);
const back=route(roads,pick(75,0),pick(10,0));
assert.equal(back.length,335);
assert.equal(route(roads,pick(10,0),pick(50,50)),null);
const guide=new Guide(roads);
const car={x:10,z:0,y:3};
assert(guide.plan(car,pick(98,100)));
guide.update({...car,x:37},1);
assert.equal(guide.distance,27);
guide.update({...car,x:0,z:85},2);
assert.equal(guide.track.length,113);
assert(guide.update({...car,x:97,z:100},3));
assert(!guide.track);

const ribbon=new Ribbon();
ribbon.show(route(roads,pick(50,-10),pick(50,120)),0,roads.height,false);
const p=ribbon.geometry.attributes.position;
const count=ribbon.geometry.drawRange.count;
assert(count>0 && count<p.count);
for(let i=0;i<count;i++)assert(p.getY(i)>12 && p.getY(i)<12.2);
const loop=racePath(roads,[0,0,1000,0,1000,1000,0,1000]);
const trial=new Trial(loop);
const at=d=>{
    const point=loop.point(d);
    trial.step({...point,v:10,angle:Math.atan2(point.dx,-point.dz)},.1);
};
at(1);at(99);at(220);at(400);
assert(!trial.finished);
for(let d=1;d<=400;d++)at(d);
assert(trial.finished);
const finish=trial.elapsed;
at(15);
assert.equal(finish,trial.elapsed);
console.log('One-way routing, bridge isolation, rerouting, elevated ribbon, lap gates and finish passed');

// A finished lap must save once and survive a fresh event catalog load.
const {events,Drives}=await import('../drive/events.js');
const saved=new Map();
globalThis.localStorage={getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)};
globalThis.fetch=async()=>({ok:true,json:async()=>[
    {name:'Square',best:45000,path:[0,0,1000,0,1000,1000,0,1000]},
    {name:'Disconnected',best:82000,path:[0,0,99,99,105,141]}
]});
const catalog=await events(roads);
assert.equal(catalog.length,1);
const [race]=catalog;
assert.equal(race.benchmark,45);
assert.equal(race.pb,0);
for(const dt of [.1,.12]){
    const state={trial:new Trial(race.track),race,notify(){}};
    for(let i=1;i<=400;i++){
        const point=race.track.point(i);
        Drives.prototype.step.call(state,{...point,v:10,angle:Math.atan2(point.dx,-point.dz)},dt);
    }
    assert(state.trial.finished);
    assert(Math.abs((await events(roads))[0].pb-40)<.001);
}
console.log('Reference time, personal record persistence and stale event isolation passed');
