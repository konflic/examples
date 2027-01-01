import assert from 'node:assert/strict';
import {Atlas,MapView} from '../drive/atlas.js';

const view=new MapView();
view.center(540,-820,6);
for(const [u,v] of [[.2,.7],[1,1],[0,0],[.5,.5]]){
    const [x,z]=view.point(u,v);
    view.scale(1.6,u,v);
    const [X,Z]=view.point(u,v);
    assert(Math.hypot(X-x,Z-z)<1e-8);
}
view.center(-1e6,1e6,70);
assert.equal(view.zoom,48);
assert.deepEqual(view.point(0,1),[-8700,8700]);
view.scale(.0001);
assert.deepEqual(view.point(.5,.5),[0,0]);
assert.equal(view.zoom,1);

const canvas={clientWidth:800,getBoundingClientRect:()=>({left:10,top:50,width:800,height:800}),
    setPointerCapture(){},addEventListener(key,fn){this[key]=fn;}};
globalThis.document={getElementById:()=>({})};
const picks=[];
const atlas=new Atlas(canvas,null,[],null,(...args)=>picks.push(args));
atlas.request=()=>{};
atlas.view.center(440,0,6);
const e={pointerId:1,isPrimary:true,button:0,clientX:210,clientY:650,deltaY:-80,deltaMode:0};
let handled=false;
canvas.wheel({...e,preventDefault:()=>handled=true});
assert(handled && atlas.view.zoom>6);
const click=()=>{canvas.onpointerdown(e);canvas.onpointerup(e);};
click();
assert.deepEqual(picks[0].slice(0,2),[-285,725]);
canvas.onpointerdown(e);
canvas.onpointermove({...e,clientX:510});
canvas.onpointerup(e);
canvas.onpointerdown(e);
canvas.onlostpointercapture();
canvas.onpointerup(e);
assert.equal(picks.length,1);
click();
assert(picks[1][0]<picks[0][0]);
console.log('Map bounds, pointer zoom, pan, cancellation and selection passed');
