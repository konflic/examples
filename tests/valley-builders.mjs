import assert from 'node:assert/strict';
import {jobs} from '../valley/jobs.js';
import {clearOpeningRoute,createSite,drive,operate,routeTo,taskList,tile} from '../valley/site.js';
import {orders} from '../valley/orders.js';

assert.equal(new Set(jobs.map(j=>j.id)).size,16);
for(const job of jobs){
    const s=createSite(job);
    let actions=0;
    while(!s.won && actions<250){
        const o=orders(job,s),v=s.vehicles[o.vehicle];
        const candidates=o.choices.map(a=>({a,path:routeTo(job,s,v,a)})).filter(c=>c.path);
        assert.ok(candidates.length,job.title+' / '+job.stages[s.stage].title+' / '+o.hint+' / '+JSON.stringify(o.choices));
        candidates.sort((a,b)=>a.path.steps.length-b.path.steps.length);
        const {a,path}=candidates[0];
        s.active=v.id;
        for(const d of path.steps)assert.ok(drive(job,s,v,d));
        v.facing=path.facing;
        assert.ok(operate(job,s,v,a));
        assert.ok(Object.values(s.stock).every(n=>n>=0));
        actions++;
    }
    assert.ok(s.won,job.title);assert.equal(taskList(job,s).length,0);
    if(job.id==='flood')for(const [x,y] of job.watercourse) {
        const t=tile(job,s,x,y);assert.ok(t.ground==='water'||t.build.includes('pipe'));
    }
    clearOpeningRoute(job,s);
    if(job.visitor!=='water')assert.ok(Object.values(s.vehicles).every(v=>!job.route.some(([x,y])=>v.x===x && v.y===y)),job.title+' visitor route');
    console.log(job.title+' completed in '+actions+' tool actions');
}

const bridge=jobs.find(j=>j.id==='footbridge'), farm=jobs.find(j=>j.id==='farmbridge');
assert.equal(tile(farm,createSite(farm),8,2).ground,'water');
assert.ok(tile(farm,createSite(farm,[bridge.id]),8,2).build.includes('deck'));

const yard=jobs[0],state=createSite(yard),loader=state.vehicles.loader,truck=state.vehicles.tipper;
const scoop=orders(yard,state).choices[0];
assert.ok(operate(yard,state,loader,scoop));
const transfer=orders(yard,state).choices[0];
assert.equal(operate(yard,state,loader,transfer),false,'a sideways bucket may not load the tipper');
loader.facing=0;assert.ok(operate(yard,state,loader,transfer));
const drop=orders(yard,state).choices[0];
assert.equal(operate(yard,state,truck,drop),false,'a truck cannot tip remotely');
assert.equal(truck.amount,1);
