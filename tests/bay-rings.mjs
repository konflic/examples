import {vehicle} from '../drive/physics.js';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';

const {solve}=await vehicle('rapier');

const catalog=JSON.parse(readFileSync(new URL('../drive/rings.json',import.meta.url)));
const id=process.argv[2];
globalThis.location={search:id?'?city='+id:''};
const {cities,venues,cityId,circuit}=await import('../drive/cities.js');
if(!id){
    assert.equal(catalog.length,10);
    assert.deepEqual(catalog.map(v=>v.id).sort(),Object.keys(venues).sort());
    // As in the browser, each destination gets its own module graph.
    for(const v of catalog){
        assert(!Object.hasOwn(cities,v.id));
        assert.equal(venues[v.id].name,v.name);
        const run=spawnSync(process.execPath,[process.argv[1],v.id],{stdio:'inherit'});
        assert.equal(run.status,0,v.name);
    }
    console.log('All 10 circuits passed selection, geometry, launch, timing and personal records');
}else{
    assert(circuit && cityId===id);
    const {World}=await import('../drive/world.js');
    const {Drives}=await import('../drive/events.js');
    const {drive,spawn,chaseDistance}=await import('../drive/roads.js');
    const saved=new Map();
    globalThis.localStorage={getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)};
    globalThis.fetch=async url=>{
        assert.equal(url,'drive/rings.json','A circuit should not load a city map');
        return {ok:true,json:async()=>catalog};
    };
    const context=new Proxy({},{get:(target,k)=>target[k]??(()=>{})});
    globalThis.document={createElement:()=>({getContext:()=>context}),getElementById:()=>({})};
    const world=new World();
    const {spans}=await world.loadCircuit();
    const {track,roads,venue}=world;
    assert.equal(venue.id,id);
    assert(Math.abs(track.length-venue.length)<1);
    assert(Number.isInteger(venue.best) && venue.best>0);
    assert.equal(roads.all.length,venue.path.length/2);
    const start=track.point(0),finish=track.point(track.length);
    assert(Math.hypot(start.x-finish.x,start.z-finish.z)<.001);
    assert(start.dx*finish.dx+start.dz*finish.dz>.999);
    checkGeometry(spans,roads,venue);
    // The full sector, middle distance and skyline share one index
    // buffer. Approaching again must restore every nearby triangle.
    const wooded=spans.filter(s=>s.forestStarts);
    assert(wooded.length>0);
    for(const {forestStarts:[middle,far],index} of wooded){
        assert(middle%3===0 && far%3===0 && middle<=far && far<=index.length);
    }
    const sector=wooded.find(s=>s.forestStarts[0]>0 && s.forestStarts[1]<s.index.length);
    world.addStructures([sector]);
    world.sky={position:{set(){}}};
    const {geometry}=world.structures[0],{center,radius}=geometry.boundingSphere;
    for(const [d,offset] of [[0,0],[400,sector.forestStarts[0]],[800,sector.forestStarts[1]],[0,0]]){
        world.stream({x:center.x+radius+d,z:center.z});
        assert.equal(geometry.drawRange.start,offset);
        assert.equal(geometry.drawRange.count,sector.index.length-offset);
    }

    const heading=p=>Math.atan2(p.dx,-p.dz);
    const car=spawn(roads,start.x,start.z,heading(start));
    car.solve=solve;
    for(let i=0;i<180;i++){
        assert(!drive(car,k=>k==='gas',roads,world.drivingHeight,1/90),'obstacle on the grid');
        assert(!car.offroad);
    }
    assert(car.v>8);
    const fenceDistance=chaseDistance(roads,start.x,start.z,heading(start)-Math.PI/2,20);
    assert(Math.abs(fenceDistance-venue.width/2-track.runoff+.47)<.02);

    const session=()=>new Drives(world,[],{},()=>car,()=>{},()=>{});
    const race=session();
    const at=(d,v,dt)=>{
        const p=track.point(d);
        race.step({...p,v,angle:heading(p)},dt);
    };
    assert.equal(race.race.benchmark,venue.best/1000);
    at(0,0,1);
    assert.equal(race.trial.elapsed,0);
    at(2,20,.1);
    at(track.length*.5,20,.1);
    assert(race.trial.missed);
    at(track.length,20,.1);
    assert.equal(race.lap,1,'shortcut recorded');
    assert.equal(saved.size,0);
    race.start(race.race);
    // A faster second lap must replace the record. A slower third must keep it.
    for(const [i,speed] of [24,30,20].entries()){
        const n=Math.ceil(track.length/2),dt=track.length/speed/n;
        for(let j=1;j<=n;j++)at(track.length*j/n,speed,dt);
        assert.equal(race.lap,i+2);
        assert.equal(race.trial.elapsed,0);
        assert(Math.abs(race.last-track.length/speed)<1e-6);
        const best=track.length/(i?30:24);
        assert(Math.abs(session().race.pb-best)<1e-6);
        assert.equal(saved.size,1);
        assert(race.race.key.endsWith('.'+id));
    }
    // The painted runoff continues across the finish. Approach sideways
    // and check the gate against travel direction, including reverse.
    const side=venue.width/2+1;
    Object.assign(car,{x:start.x-start.dz*side,z:start.z+start.dx*side,v:0,slip:0,angle:heading(start)});
    drive(car,()=>false,roads,world.drivingHeight,1/90);
    assert(car.runoff && !car.offroad);
    race.trial.distance=track.length-1;
    race.trial.elapsed=500;
    const crossing={...car,v:1,angle:heading(start)-Math.PI/2};
    race.step({...crossing,slip:-5},.01);
    assert.equal(race.lap,4);
    race.step({...crossing,slip:5},.01);
    assert.equal(race.lap,5);
    console.log(venue.name,venue.length,'m');
}

function checkGeometry(spans,roads,venue){
    assert(spans.some(s=>s.pavement));
    const caps=new Map();
    for(const {position,color,uv,index} of spans){
        assert(position.every(Number.isFinite) && color.every(Number.isFinite) && uv.every(Number.isFinite));
        assert.equal(color.length,position.length);
        assert.equal(uv.length*3,position.length*2);
        assert(index.length && index.length%3===0 && index.every(i=>i<position.length/3));
        // Index the rendered concrete barrier caps by metre along X.
        for(let i=0;i<position.length;i+=3)if(position[i+1]===Math.fround(2.88)){
            const bin=Math.floor(position[i]);
            if(!caps.has(bin))caps.set(bin,[]);
            caps.get(bin).push([position[i],position[i+2]]);
        }
    }
    // Deduplicate segments across cells. Each wall must have exactly one
    // successor and visible cap vertices on both sides of the collision line.
    const next=new Map();
    for(const b of new Set([...roads.barriers.values()].flat())){
        const {x,z,X,Z,r}=b;
        for(const t of [0,.5,1]){
            const p=roads.nearest(x+(X-x)*t,z+(Z-z)*t);
            assert(!p || p.d-r>venue.width/2,'barrier or paddock on the racing surface');
        }
        if(r!==.19)continue;
        const sides=new Set();
        for(let k=Math.floor(x-.22);k<=Math.floor(x+.22);k++){
            for(const [u,v] of caps.get(k)||[]){
                if(Math.abs(Math.hypot(u-x,v-z)-r)<.02)
                    sides.add(Math.sign((X-x)*(v-z)-(Z-z)*(u-x)));
            }
        }
        assert(sides.has(-1) && sides.has(1),'collision wall out of alignment with visible barrier');
        const point=[x,z].join();
        assert(!next.has(point),'branching barrier');
        next.set(point,[X,Z].join());
    }
    for(let i=0;i<2;i++){
        const start=next.keys().next().value;
        let p=start;
        do{
            const q=next.get(p);
            assert(next.delete(p),'broken barrier loop');
            p=q;
        }while(p!==start);
    }
    assert.equal(next.size,0,'extra barrier loop');
}
