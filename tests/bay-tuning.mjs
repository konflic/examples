import {vehicle} from '../drive/physics.js';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {atWorkshop,garages} from '../drive/garages.js';
import {unpack} from '../drive/supercar.js';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {catalog,buildPart,defaults,handlingVersion,settings,labels,fittings} from '../drive/parts.js';
import * as T from '../vendor/three-0.187.0/three.webgpu.js';
import {dynamics} from '../drive/dynamics.js';

const {solve}=await vehicle();

assert.equal(atWorkshop({}),false);
for(const garage of garages){
    const pad={garage,level:0,x:garage.x+27,z:garage.z};
    assert(atWorkshop(pad));
    for(const delta of [{level:1},{level:-1},{x:garage.x+18},{x:garage.x+36},{z:garage.z+5},{garage:null}])
        assert(!atWorkshop({...pad,...delta}));
}
const binary=gunzipSync(readFileSync(new URL('../drive/supercar.bin',import.meta.url)));
const groups=unpack(Uint8Array.from(binary).buffer);
for(const [id,g] of Object.entries(groups)){
    assert.ok(g.attributes.position.array.every(Number.isFinite),id);
    assert.ok(g.index.array.every(v=>v<g.attributes.position.count));
}
const bodySurface=groups.paint;
function checkFit(key,g,gt){
    g.computeBoundingBox();
    const {min,max}=g.boundingBox;
    if(key==='wheels'){
        assert.ok(min.x>=-.126 && max.x<=.127,'rim clears the sidewall');
        assert.ok(max.y>.35 && min.y<-.35,'tire reaches the road');
    }
    if(key==='spoiler'){
        assert.ok(min.x>-.95 && max.x<.95,'wing stays inside fenders');
        assert.ok(min.z>1.65 && max.z<2.35,'mounts over rear deck');
        assert.ok(min.y>(gt?.73:.88) && max.y<(gt?1.38:1.52),'wing height');
        const p=g.attributes.position;
        for(const side of [-1,1]){
            let anchored=false;
            for(let i=0;i<p.count;i++){
                if(side*p.getX(i)>.28 && p.getY(i)<(gt?.898:1.004))anchored=true;
            }
            assert.ok(anchored,'wing reaches deck on both sides');
        }
    }
    if(key==='bumpers'){
        assert.ok(min.y>.034,'ground clearance');
        assert.ok(max.x<1.09 && min.x> -1.09,'sill width');
        assert.ok(min.z> -2.5 && max.z<2.4,'overhang');
    }
}
const digest=values=>createHash('sha256').update(values).digest('hex');
for(const key of Object.keys(labels)){
    const parts=catalog[key],unique=new Set();
    assert.ok(parts.length>=50);
    for(const [i,part] of parts.entries()){
        if(['paint','glass'].includes(key)){
            unique.add(part.color);
            continue;
        }
        const g=buildPart(key,i,'#f77b12',{midEngine:true,bodySurface,deck:[bodySurface,groups.wing]});
        const {position,color,normal}=g.attributes;
        for(const a of [position,color,normal]){
            assert.equal(a.count,position.count);
            assert.ok(a.array.every(Number.isFinite));
        }
        assert.ok(g.index.array.every(v=>v<position.count));
        checkFit(key,g,true);
        unique.add(digest(position.array));
        if(key==='wheels'){
            for(let v=0;v<position.count;v++)
                assert.ok(Math.hypot(position.getY(v),position.getZ(v))<.365);
        }
        g.dispose();
    }
    assert.equal(unique.size,parts.length,key+' variants');
    console.log(key,unique.size,'unique choices');
}

assert.deepEqual(settings(null),defaults);
assert.deepEqual(settings({handlingVersion,paint:202,grip:5,glass:-2,wheels:'a',power:true}),defaults);
assert.equal(defaults.model,1,'original coupe is the default');
const build={model:0,paint:37,glass:13,wheels:25,spoiler:49,bumpers:40,graphics:22,power:127,grip:89,steering:111};
assert.deepEqual(settings(build),{...build,grip:100,steering:100,power:100},'keep cosmetics but retire the previous tune');
assert.deepEqual(settings(JSON.parse(JSON.stringify({...build,handlingVersion}))),build,'save new handling adjustments');
const wheel=new T.BufferGeometry();
const model={bodySurface,paint:new T.MeshPhongMaterial(),glass:new T.MeshPhongMaterial(),
    stockWing:new T.Group(),stockKit:new T.Group(),body:new T.Group(),wheels:Array.from({length:4},()=>new T.Mesh(wheel))};
const fit=fittings(model);
fit(defaults);fit(build);
assert.equal(model.glass.opacity,catalog.glass[13].opacity);
assert.equal(model.body.children.length,3);
assert.equal(model.stockWing.visible,false);
assert.equal(model.stockKit.visible,false);
const custom=model.wheels[0].geometry;
assert.notEqual(custom,wheel);
assert.ok(model.wheels.every(m=>m.geometry===custom));
fit({...build,paint:0});assert.equal(model.wheels[0].geometry,custom);
fit(defaults);
assert.equal(model.stockWing.visible,true);
assert.equal(model.stockKit.visible,true);
assert.equal(model.body.children.length,0);
assert.ok(model.wheels.every(m=>m.geometry===wheel));
function run(changes,steer=false){
    const c={...dynamics(),v:0,angle:0,setup:{...defaults,...changes}};
    for(let i=0;i<140;i++)solve(c,k=>k==='gas'||(steer && k==='right'),0,1/90);
    return c;
}
assert.ok(run({power:70}).v<run({power:130}).v);
// A clean launch is motor limited. Compare grip while braking from
// the same 20 m/s and check the migrated build behaves like stock.
function brake(setup){
    const c={...dynamics(),v:20,angle:0,setup};
    for(let i=0;i<45;i++)solve(c,k=>k==='stop',0,1/90);
    return c.v;
}
const stockSpeed=brake(defaults);
assert.ok(brake({grip:70})>stockSpeed && brake({grip:130})<stockSpeed);
assert.equal(brake(settings(build)),stockSpeed);
assert.ok(run({steering:70},true).lock<run({steering:130},true).lock);

// Replay both failing keyboard sequences from the dry brake strip.
// The first build spun its rear wheels continuously. The second kept
// rotating through 75 degrees after a 200 ms steering correction.
function replay(grip,inputs){
    const setup=settings({...build,grip,power:130,steering:130});
    const c={...dynamics(),v:0,angle:0,setup};
    for(const [ticks,gas,turn] of inputs)for(let i=0;i<ticks;i++){
        solve(c,k=>k==='gas'?gas:k==='right'&&turn,0,1/90);
        assert(!c.drifting && !c.skid && !c.wheelspin);
    }
    assert(Math.abs(c.yaw)<.001 && Math.abs(c.slip)<.001);
    return c;
}
const straight=replay(70,[[720,true,false]]);
assert(straight.v>30 && Math.abs(straight.angle)<.0001);
const corrected=replay(100,[[225,true,false],[90,false,false],[18,true,true],[180,true,false]]);
assert(corrected.angle>0 && corrected.angle<.14);

const coupe=JSON.parse(readFileSync(new URL('../drive/coupe.json',import.meta.url)));
for(const name of ['wing.paint','wing.trim','paint','glass','led','lens','amber','seam',
    'cabin.leather','cabin.graphite','cabin.piping','cabin.suede','steer.rubber','steer.satin'])
    assert.ok(coupe[name]?.[0].length>0);
const leatherY=coupe['cabin.leather'][0].filter((v,i)=>i%3===1);
assert.ok(Math.min(...leatherY)<500 && Math.max(...leatherY)>1250,'full-height seats');
const rimX=coupe['steer.rubber'][0].filter((v,i)=>i%3===0);
assert.ok(Math.min(...rimX)<-150 && Math.max(...rimX)>150,'wheel centered on steering pivot');
console.log('Build validation, stock restoration, steering, torque, grip and detailed coupe passed');

// Axle-specific radii must be applied before the spin wraps at a full turn.
const rolling={...dynamics(),setup:{...defaults,model:0},v:8};
const {rollWheels,wheelRadius}=await import('../drive/dynamics.js');
for(let i=0;i<1000;i++)rollWheels(rolling,1/90);
for(const w of rolling.wheels){
    const target=-8*1000/90/wheelRadius(true,w.z<0);
    assert.ok(Math.abs(Math.cos(w.spin)-Math.cos(target))<1e-10);
}
const shell=new T.BufferGeometry();
shell.setAttribute('position',new T.Float32BufferAttribute(coupe.paint[0].map(v=>v*.001),3));
shell.setIndex(coupe.paint[1]);shell.computeVertexNormals();
for(const key of ['bumpers','spoiler','graphics']){
    const unique=new Set();
    for(let i=0;i<50;i++){
        const g=buildPart(key,i,'#ff5900',{bodySurface:shell});
        assert.ok(g.attributes.position.count>0 && g.attributes.position.array.every(Number.isFinite));
        checkFit(key,g,false);
        unique.add(digest(g.attributes.position.array));
    }
    assert.equal(unique.size,50);
}
console.log('Both axle radii and body-specific kit and graphics fit checks passed');
