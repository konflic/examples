import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const file=path=>readFileSync(new URL('../'+path,import.meta.url));
const catalog=JSON.parse(file('drive/rings.json'));
const visits=[],requests=[];
globalThis.location={search:'',assign:url=>visits.push(url)};
const {cities,venues,selected}=await import('../drive/cities.js');
assert.equal(selected,null,'The worker default must not select SF for the player');

// Exercise the real entry point without WebGPU or a worker.
function node(){
    return {
        children:[],classList:{add(){}},setAttribute(){},remove(){},after(){},
        prepend(child){this.children.unshift(child);},
        append(child){this.children.push(child);},add(child){this.children.push(child);},
        replaceChildren(...children){this.children=children;},
        get childElementCount(){return this.children.length;}
    };
}
const elements={};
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
assert.deepEqual(elements.startPhysics.children.map(o=>o.value),['bay','jolt','rapier','cannon']);
for(const button of elements.freeDrive.children){
    assert(file(button.children[0].src).length>0,'Missing city preview');
    button.onclick();
}
for(const button of elements.rings.children)button.onclick();
elements.openPractice.onclick();
const ids=[...Object.keys(cities),...catalog.map(v=>v.id),'proving'];
assert.deepEqual(visits,ids.map(id=>'?city='+id));

for(const id of [...ids,'','unknown','toString']){
    location.search='?city='+id;
    const route=await import('../drive/cities.js?case='+id);
    assert.equal(route.selected,ids.includes(id)?id:null);
    assert.equal(route.circuit,Object.hasOwn(venues,id));
}
console.log('Desktop launch, city previews, circuit choices and direct links passed');
