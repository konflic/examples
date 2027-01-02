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
        open:false,showModal(){this.open=true;},close(){this.open=false;},
        prepend(child){this.children.unshift(child);},
        append(...children){this.children.push(...children);},add(child){this.children.push(child);},
        replaceChildren(...children){this.children=children;},
        get childElementCount(){return this.children.length;}
    };
}
const elements={};
globalThis.document={
    body:node(),createElement:node,createElementNS:node,
    getElementById:id=>elements[id]??=node()
};
globalThis.fetch=async url=>{
    requests.push(url);
    return {ok:true,json:async()=>catalog};
};
const desktop={matches:false};
globalThis.matchMedia=query=>{
    assert.match(query,/min-width: 1024px/);
    assert.match(query,/min-height: 600px/);
    assert.match(query,/any-pointer: fine/);
    return desktop;
};
await import('../drive/start.js');
const required=elements.desktopRequired;
assert(required.open);
let prevented=false;
required.oncancel({preventDefault(){prevented=true;}});
assert(prevented,'Escape should not bypass the desktop requirement');
assert.deepEqual(requests,[]);

function resize(matches){
    desktop.matches=matches;
    desktop.onchange();
    assert.equal(required.open,!matches);
}
resize(true);
await new Promise(resolve=>setImmediate(resolve));
assert.equal(document.body.children[0],elements.picker);
assert(document.body.children.includes(required));
resize(false);
resize(true);
assert.deepEqual(requests,['drive/rings.json']);
assert.equal(elements.picker.role,'main');
assert.doesNotMatch(file('bay-drive.html').toString(),/id="(?:enginePicker|physics|startPhysics|testPhysics|compare|comparison)"/);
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
console.log('Desktop launch, city previews, circuit and proving ground links passed');
