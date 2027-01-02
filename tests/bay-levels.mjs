import {vehicle} from '../drive/physics.js';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {playerContact,roadMeshHeight} from '../drive/road-contact.js';
import {Euler,Vector3} from '../vendor/three-0.187.0/three.core.js';
import {surface,terrain,drive,spawn} from '../drive/roads.js';
import {profiles,prepare,cutPortals} from '../drive/levels.js';
import {apron,garages,entrance} from '../drive/garages.js';
import {structures} from '../drive/structures.js';
import {lane,exits} from '../drive/routes.js';
import {Transit} from '../drive/transit.js';
const read=f=>gunzipSync(readFileSync(new URL('../drive/'+f+'.bin',import.meta.url)));
const bytes=read('height');
const data=new Int16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2);
for(let i=1;i<data.length;i++)data[i]+=data[i-1];
const [streets,buildings]=JSON.parse(read('city'));
const roads=prepare(streets,JSON.parse(read('levels')),terrain(data));
const ground=apron(surface(data,roads)),street=roadMeshHeight(ground),height=profiles(roads,street);

const {solve}=await vehicle('rapier');

// Include the rendered road adjustment at the coast, where the sea
// plane is at -0.31 m. The exporter checks entire cells and inland water.
for(const p of buildings){
    for(let i=1;i<p.length;i+=2){
        const x=p[i]/4,z=p[i+1]/4;
        if(ground(x,z)>8)continue;
        assert(street(x,z)>-.31,'submerged building at '+x+', '+z);
    }
}
console.log('Shoreline clearance passed for',buildings.length,'buildings');

// The terrain approximation used to dip over 20 cm below the triangles
// on Columbus Avenue. Check transformed wheels and bumpers at rest and
// as both axles cross grid seams, facing uphill, downhill and sideways.
const player=Object.assign(spawn(roads,2470.5,-4610.41,2.29),{x:2470.5,z:-4610.41});
assert(Math.abs(street(player.x,player.z)-ground(player.x,player.z))<.08);
for(const angle of [2.29,2.29-Math.PI,.72]){
    for(let i=-80;i<=80;i++){
        Object.assign(player,{angle,x:2470.5+i*.08,z:-4610.41+i*.07});
        const pose=playerContact(player,height);
        const rotation=new Euler(pose.grade,-angle,pose.roll,'YXZ');
        const gap=(x,y,z)=>{
            const p=new Vector3(x,y,z).applyEuler(rotation);
            return pose.y+p.y-street(player.x+p.x,player.z+p.z);
        };
        player.wheels.forEach((w,k)=>{
            const clearance=gap(w.x,pose.travel[k],w.z);
            assert(clearance>=-.002 && clearance<.06,'wheel gap '+clearance);
        });
        for(const z of [-2.32,2.32])for(const x of [-.92,0,.92])
            assert(gap(x,.11,z)>0,'bumper clipping at road seam');
    }
}
console.log('Player wheel contact and bumper clearance on Columbus Avenue passed');
let landings=0;
for(const s of roads.all)if(s.layer>0 && !s.bay){
    for(const [t,p] of [[0,s.nodes[0]],[s.len,s.nodes.at(-1)]])if(p.fixed && p.y===p.base){
        for(const d of [-.5,-.25,0,.25,.5]){
            const b=d*s.w,x=p.x-s.dz*b,z=p.z+s.dx*b;
            assert(Math.abs(height(x,z,{road:s})-street(x,z))<.001,"full-width ramp contact");
        }
        landings++;
    }
}
assert(landings>300);
console.log(landings,"full-width ramp landings checked");
const batches=structures(roads,street);
assert.ok(batches.length<250);
assert(batches.some(m=>m.pavement));
for(const mesh of batches)if(mesh.pavement){
    for(let i=0;i<mesh.position.length/3;i++){
        assert(Math.abs(mesh.uv[i*2]*18.432-mesh.position[i*3])<.002);
        assert(Math.abs(mesh.uv[i*2+1]*18.432+mesh.position[i*3+2])<.002);
    }
}
const shells=batches.filter(m=>m.shell);
assert.equal(shells.length,2);
assert.notEqual(shells[0].index.length,shells[1].index.length);
for(const g of garages){
    const floors=batches.filter(m=>m.garage===g && !m.shell);
    assert.deepEqual(floors.map(f=>f.floor),[-2,-1,0,1,2]);
    for(const mesh of floors){
        assert.ok(mesh.uv.every(v=>v>=0 && v<=1));
        assert.equal(mesh.color.length,mesh.position.length);
        assert.ok(mesh.index.every(i=>i<mesh.position.length/3));
    }
}
for(const mesh of batches)assert.ok(mesh.position.every(Number.isFinite));
const gas=k=>k==='gas';
function run(car,ticks,limit=14){
    car.solve=solve;
    for(let i=0;i<ticks;i++){
        const prev=car.y;
        const hit=drive(car,car.v<limit?gas:()=>false,roads,height,1/90);
        assert.ok(!hit,'unexpected contact at '+[car.x,car.z,car.y,car.road.name]);
        if(prev!=null)assert.ok(Math.abs(car.y-prev)<.6,'height jump at '+[car.x,car.z,prev,car.y]);
    }
}
for(const g of garages){
    const [x,z,angle]=entrance(g);
    const car=Object.assign(spawn(roads,x,z,angle),{x,z,angle});
    run(car,360);
    assert.equal(car.garage,g);
    assert.equal(car.level,0);
    car.angle+=Math.PI;
    run(car,230);
    assert.equal(car.garage,null);
    for(const dir of [-1,1])for(const side of [-1,1])for(let n=-2;n<=2;n++){
        const goal=n-dir*side;
        if(Math.abs(goal)>2)continue;
        const a=Object.assign(spawn(roads,x,z,angle),{x:g.x-dir*26,z:g.z+side*15,
            angle:dir*Math.PI/2,garage:g,level:n});
        run(a,450);
        assert.equal(a.level,goal);
        assert.ok(Math.abs(a.y-g.y-goal*4.8)<.001);
        assert.ok((a.x-g.x)*dir>17);
    }
    console.log(g.name,'entry, exit and all ramps in both directions passed');
}
// Even a tile that finishes with a translucent tree shadow must remove
// every terrain pixel across the ramp. No stripes inside the tunnel.
let cuts=0;
const brush={globalAlpha:.35,fillStyle:'rgba(0,0,0,.2)',save(){},restore(){},translate(){},rotate(){},
    fillRect(){
        assert.equal(this.globalCompositeOperation,'destination-out');
        assert.equal(this.fillStyle,'#000');
        assert.equal(this.globalAlpha,1);
        cuts++;
    }};
cutPortals(brush,roads.all.filter(s=>s.bore),street);
assert(cuts>100);
// Original straight bores are driven end to end. Curved underground roads
// have separate grade and entrance checks in bay-grades.mjs.
for(const s of roads.all)if(s.tunnel && !s.bore && !s.from){
    const a=spawn(roads,s.x+s.dx*2,s.z+s.dz*2,Math.atan2(s.dx,-s.dz));
    const x=a.x,z=a.z;
    run(a,Math.floor((s.total/14+1.5)*90));
    assert.ok(Math.hypot(a.x-x,a.z-z)>s.total-4);
    console.log(s.name,'passed',a.x,a.z,a.road.name);
}
// A crossing street remains driveable over a tunnel. Overhead traffic
// and vehicles below the surface cannot collide with the player.
const crossing=spawn(roads,2851,-3579,1.42);
assert.equal(crossing.road.name,'California Street');
const below=roads.all.find(s=>s.tunnel && s.name==='Stockton Tunnel' && s.from>0);
const lower=height(crossing.x,crossing.z,{road:below});
assert.ok(ground(crossing.x,crossing.z)>lower+6);
roads.traffic=[{x:crossing.x+5,z:crossing.z,y:lower,dx:1,dz:0,length:4,width:2}];
run(crossing,220);
assert.equal(crossing.road.name,'California Street');
roads.traffic=[];
const bay=roads.all.filter(s=>s.bay);
assert.equal(bay.length,1);
assert(!bay[0].one);
const span=bay[0],bore=roads.all.find(s=>s.name==='Yerba Buena Tunnel');
assert(exits(roads,lane(span,1)).some(path=>path.s===bore));
assert(exits(roads,lane(bore,-1)).some(path=>path.s===span));
// Drive through the landing at speed, without snapping or changing roads by hand.
for(const dir of [1,-1]){
    const t=dir===1?10:span.len+bore.len-20;
    const a=spawn(roads,span.x+t*span.dx,span.z+t*span.dz,Math.atan2(span.dx*dir,-span.dz*dir));
    let inside=false,onDeck=false;
    for(let i=0;i<11000;i++){
        run(a,1,34);
        assert(!a.offroad && a.y>20);
        inside||=a.road===bore;
        onDeck||=a.road===span && a.y>50;
        const along=(a.x-span.x)*span.dx+(a.z-span.z)*span.dz;
        if(dir>0?along>span.len+bore.len+18:along<6)break;
        assert(i<10999,'failed to cross the bay and island');
    }
    assert(inside && onDeck);
}
// Neither the missing bore nor the map boundary should strand a driver.
let route=lane(bore,1),turned=false;
for(let i=0;i<100;i++){
    const choices=exits(roads,route).filter(p=>p.s.name===span.name || p.s===bore);
    assert(choices.length,'gap on highway at '+route.s.X+','+route.s.Z);
    const align=p=>route.dx*p.dx+route.dz*p.dz;
    route=choices.sort((a,b)=>align(b)-align(a))[0];
    assert(route.s.X<8100);
    if(route.s.x>7900)turned=true;
    if(route.s===bore)break;
}
assert(turned && route.s===bore && route.dir===-1,'complete east span return route');
// Follow mapped highway branches using steering, gas and collision response.
// A rail across a fork should fail even if the routing graph is connected.
const approaches=[8679,8687,13266,8675,17875,20049,22232,10888,8608,21763];
for(const id of approaches){
    const paths=[];
    let next=lane(roads.all.filter(s=>s.street===id).at(-1),1),total=0;
    while(paths.length<55){
        paths.push({...next,from:total});
        total+=next.s.len;
        if(!next.s.layer)break;
        const options=exits(roads,next);
        next=options.find(p=>!p.s.name) || options[0];
        assert(next,'dead end after '+id);
    }
    const start=paths[0],distance=Math.max(1,start.s.len-65);
    const x=start.x+start.dx*distance,z=start.z+start.dz*distance;
    const angle=Math.atan2(start.dx,-start.dz);
    const car=Object.assign(spawn(roads,x,z,angle),{x,z,road:start.s,angle,solve});
    let index=0;
    for(let i=0;i<20000;i++){
        const a=paths[index],d=(car.x-a.x)*a.dx+(car.z-a.z)*a.dz;
        if(d>a.s.len-.15 && index+1<paths.length)index++;
        if(!a.s.layer && d>=Math.min(4,a.s.len-.4))break;
        const goal=Math.min(a.from+d+10,total);
        const target=paths.find(p=>p.from+p.s.len>=goal)||paths.at(-1);
        const heading=Math.atan2(target.x+target.dx*(goal-target.from)-car.x,car.z-target.z-target.dz*(goal-target.from));
        const turn=Math.sin(heading-car.angle)-car.yaw*.19;
        const controls=k=>k==='gas'?car.v<10:k==='left'?turn<-.025:k==='right'&&turn>.025;
        const last=car.y;
        assert(!drive(car,controls,roads,height,1/90),'obstructed exit '+id);
        assert(!car.offroad && (last===undefined || Math.abs(car.y-last)<.2),'disconnected exit '+id);
    }
    assert(!car.road.layer && index===paths.length-1,'did not reach surface street from '+id);
}
console.log(approaches.length,'freeway exits driven to street level');
const transit=new Transit(roads,shape=>{
    assert.ok(shape.position.every(Number.isFinite));
    return {position:{set(){}},rotation:{set(){}}};
});
for(const line of transit.lines){
    const count=line.cars.length;
    const a=line.cars[Math.floor(count/2)];
    const [x,z]=line.path.at(a.offset+line.run*0.5);
    transit.update({x,z},ground,0);
    const start=a.x;
    assert.ok(roads.transit.includes(a));
    transit.update({x,z},ground,8);
    assert.ok(Number.isFinite(a.y));
    assert.notEqual(a.x,start);
}
console.log('Shared Bay Bridge deck and',transit.lines.length,'rail lines passed');
