// Take the stock car around candidate routes with the same fixed-step
// physics, terrain and lap gates as the game. Store measured times only.
import {readFileSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
const [city,file,dest]=process.argv.slice(2);
globalThis.location={search:'?city='+city};
const {cities,mapFolder}=await import('../cities.js');
if(!Object.hasOwn(cities,city) || !!file!==!!dest)
    throw Error('Usage: node drive/tools/drive-laps.mjs CITY [CANDIDATES OUTPUT]');
const {terrain,drive,surface,spawn,index,clamp}=await import('../roads.js');
const {lapKeys}=await import('./lap-driver.mjs');
const {vehicle}=await import('../physics.js');
const {roadMeshHeight}=await import('../road-contact.js');
const {structures}=await import('../structures.js');
const {apron}=await import('../garages.js');
const {addCircuits}=await import('../circuits.js');
const {prepare,profiles}=await import('../levels.js');
const {racePath,Trial}=await import('../road-path.js');
const read=f=>gunzipSync(readFileSync(new URL('../'+mapFolder+f+'.bin',import.meta.url)));
const bytes=read('height');
const data=new Int16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2);
for(let i=1;i<data.length;i++)data[i]+=data[i-1];
const roads=prepare(JSON.parse(read('city'))[0],JSON.parse(read('levels')),terrain(data));
addCircuits(roads,index);
const ground=roadMeshHeight(apron(surface(data,roads)));
const height=profiles(roads,ground);
structures(roads,ground);
// With just a city id, re-drive the shipped routes and retain the original
// localStorage identifier for each event when the reference time changes.
const outputFile=dest??new URL('../'+mapFolder+'races.json',import.meta.url);
const catalog=JSON.parse(readFileSync(file??outputFile));
const controller=await vehicle('rapier');
function run(track,pace,lookAhead=6.6,lane=0){
    const start=track.point(0),angle=Math.atan2(start.dx,-start.dz);
    const car=Object.assign(spawn(roads,start.x,start.z,angle),start,{angle,solve:controller.solve});
    const trial=new Trial(track);
    // Brake to the tightest upcoming corner. A short lookahead controls
    // steering through the rack using left/right button pulses.
    const turns=track.legs.map((l,i)=>{
        const n=track.legs[(i+1)%track.legs.length];
        const a=Math.acos(Math.min(1,l.dx*n.dx+l.dz*n.dz));
        return Math.min(32,pace*(4.4+3.1/Math.max(.01,a)**1.4));
    });
    for(let step=0;step<track.length*12;step++){
        const d=trial.distance;
        let limit=32*pace;
        // Do not accelerate while the rear axle is still clearing a
        // corner. The closest point can jump to the exit leg early.
        for(let i=track.index(d-5);i<turns.length;i++){
            const l=track.legs[i],ahead=l.at+l.len-d;
            if(ahead>120)break;
            limit=Math.min(limit,Math.sqrt(turns[i]**2+Math.max(0,ahead-9)*11.5));
        }
        const offset=lane*clamp((car.v-12)/7,0,1);
        const keys=lapKeys(car,track,d,limit,step,lookAhead,offset);
        if(drive(car,keys,roads,height,1/90))return 'hit';
        trial.step(car,1/90);
        if(trial.finished)return Math.round(trial.elapsed*1000);
        if(trial.missed || car.offroad || car.road.layer || car.garage || car.y<.15)return 'miss';
        if(step%6===0){
            const {gap}=track.nearest(car,d-12,d+12);
            if(gap>3.32)return 'wide';
        }
    }
    return 'slow';
}
const output=[];
for(const entry of catalog){
    const {name,length,candidates=[{path:entry.path,score:0}]}=entry;
    const fails={};
    const starts=output.map(r=>racePath(roads,r.path).point(0));
    for(const c of candidates)c.rank=score(c);
    candidates.sort((a,b)=>a.rank-b.rank);
    function score(c){
        const p=racePath(roads,c.path)?.point(0);
        return !p?100:c.score+starts.reduce((total,s)=>total+Math.max(0,2000-Math.hypot(p.x-s.x,p.z-s.z))/3000,0);
    }
    for(const {path} of candidates){
        const track=racePath(roads,path);
        if(!track)continue;
        const results=[.77,.87,.96].map(p=>run(track,p));
        if(!entry.candidates && !results.some(Number.isFinite)){
            // Try either side of the centreline on faster stretches, then
            // a slower approach with a shorter preview for tight junctions.
            for(const [pace,look,lane] of [[.77,6.6,-1.1],[.77,6.6,1.1],[.65,5.5],[.71,6.6],[.81,5.6],[.76,4.6]]){
                results.push(run(track,pace,look,lane));
                if(Number.isFinite(results.at(-1)))break;
            }
        }
        const best=Math.min(...results.filter(Number.isFinite));
        if(!Number.isFinite(best)){
            for(const r of results)fails[r]=(fails[r]||0)+1;
            continue;
        }
        console.log(city,name,Math.round(track.length),best,results);
        const recordId=entry.recordId??entry.best;
        output.push({name,length,best,path,recordId:recordId!==best?recordId:undefined});
        break;
    }
    if(output.at(-1)?.name!==name)console.log('FAIL',name,fails);
}
controller.dispose();
if(output.length!==10)throw Error('Missing clean time trials');
writeFileSync(outputFile,JSON.stringify(output)+'\n');
