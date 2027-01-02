import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const file=path=>readFileSync(new URL('../'+path,import.meta.url));
const catalog=JSON.parse(file('drive/rings.json'));
const visits=[],requests=[];
globalThis.location={search:'',assign:url=>visits.push(url)};
const {cities,venues,selected,stationNames}=await import('../drive/cities.js');
assert.equal(selected,null,'The worker default must not select SF for the player');

// Exercise the real entry point without WebGPU or a worker.
function node(){
    return {
        children:[],classList:{add(){}},setAttribute(name,value){this[name]=value;},remove(){},after(){},
        prepend(child){this.children.unshift(child);},
        append(...children){this.children.push(...children);},add(child){this.children.push(child);},
        replaceChildren(...children){this.children=children;},
        get childElementCount(){return this.children.length;}
    };
}
const elements={};
const listeners={},saved=new Map();
globalThis.window={addEventListener:(name,fn)=>listeners[name]=fn};
globalThis.localStorage={getItem:key=>saved.get(key),setItem:(key,value)=>saved.set(key,value)};
globalThis.Option=class {constructor(label,value){this.label=label;this.value=value;}};
globalThis.document={
    body:node(),createElement:node,createElementNS:node,
    getElementById:id=>elements[id]??=node()
};
globalThis.fetch=async url=>{
    requests.push(url);
    return {ok:true,json:async()=>catalog};
};
globalThis.matchMedia=query=>({matches:query.includes('coarse')});
await import('../drive/start.js?touch');
assert.equal(document.body.children[0],elements.loading);
assert.match(elements.loadStatus.textContent,/desktop/);
assert.deepEqual(requests,[]);

globalThis.matchMedia=query=>({matches:query.includes('fine')});
await import('../drive/start.js');
await new Promise(resolve=>setImmediate(resolve));
assert.equal(document.body.children[0],elements.picker);
assert.deepEqual(requests,['drive/rings.json']);
assert.deepEqual(elements.startPhysics.children.map(o=>o.value),['rapier','cannon']);
const active=()=>elements.startPhysics.children.filter(o=>o['aria-pressed']==='true').map(o=>o.value);
assert.deepEqual(active(),['rapier']);
const {preference,remember,vehicle}=await import('../drive/physics.js');
for(const id of ['bay','jolt','toString']){
    saved.set('bay-drive.physics.v1',id);
    assert.equal(preference(),'rapier','Stale selections should default to Rapier');
    listeners.pageshow();
    assert.deepEqual(active(),['rapier']);
    await assert.rejects(vehicle(id),/Unknown vehicle controller/);
}
for(const button of elements.startPhysics.children){
    button.onclick();
    assert.deepEqual(active(),[button.value]);
    assert.equal(preference(),button.value);
}
remember('rapier');
listeners.pageshow();
assert.deepEqual(active(),['rapier'],'Back should restore the latest engine selection');
assert.deepEqual(requests,['drive/rings.json'],'Choosing an engine must not load a world');
for(const button of elements.freeDrive.children){
    assert(file(button.children[0].src).length>0,'Missing city preview');
    button.onclick();
}
for(const button of elements.rings.children)button.onclick();
const ids=[...Object.keys(cities),...catalog.map(v=>v.id)];
assert.deepEqual(visits,ids.map(id=>'?city='+id));
assert.equal(elements.practiceMenu.children.length,5);
assert.equal(stationNames[4],'Figure eight');
for(const [i,button] of elements.practiceMenu.children.entries()){
    assert.equal(button['data-station'],String(i+1));
    assert.equal(button.children[1].textContent,stationNames[i]);
    assert.match(button.children[2].children[0].d,/^M/);
    button.onclick();
    assert.equal(visits.at(-1),'?city=proving&station='+(i+1));
    location.search=visits.at(-1);
    const route=await import('../drive/cities.js'+location.search);
    assert.equal(route.practice,true);
    assert.equal(route.initialStation,i);
}
for(const suffix of ['','&station=','&station=0','&station=6','&station=-1','&station=2.5','&station=abc']){
    location.search='?city=proving'+suffix;
    const route=await import('../drive/cities.js'+location.search);
    assert.equal(route.initialStation,0,'Invalid or missing station should use the brake strip');
}
ids.push('proving');

for(const id of [...ids,'','unknown','toString']){
    location.search='?city='+id+'&station=3';
    const route=await import('../drive/cities.js?case='+id);
    assert.equal(route.selected,ids.includes(id)?id:null);
    assert.equal(route.circuit,Object.hasOwn(venues,id));
    assert.equal(route.initialStation,id==='proving'?2:0);
}
console.log('Desktop launch, engine selection, city previews, circuit and proving ground links passed');
