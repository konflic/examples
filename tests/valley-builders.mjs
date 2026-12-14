import assert from 'node:assert/strict';
import {jobs} from '../valley/jobs.js';
import {actionsAt,bays,clearOpeningRoute,createSite,drive,isParked,operate,parkingSpot,routeTo,switchVehicle,taskList,tile,upgradeSite} from '../valley/site.js';
import {orders} from '../valley/orders.js';

assert.equal(new Set(jobs.map(j=>j.id)).size,20);
for(const job of jobs){
    assert.ok(job.width>=22 && job.height>=16);
    const s=createSite(job);
    let actions=0;
    while(!s.won && actions<250){
        const o=orders(job,s),v=s.vehicles[o.vehicle];
        const candidates=o.choices.map(a=>({a,path:routeTo(job,s,v,a)})).filter(c=>c.path);
        assert.ok(candidates.length,job.title+' / '+job.stages[s.stage].title+' / '+o.hint+' / '+JSON.stringify(o.choices));
        candidates.sort((a,b)=>a.path.steps.length-b.path.steps.length);
        const {a,path}=candidates[0];
        if(s.active!==v.id)assert.ok(switchVehicle(s,v.id),'Fleet handover in '+job.title);
        assert.ok(Object.values(s.vehicles).every(machine=>machine===v||isParked(machine)));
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

const yard=jobs.find(j=>j.id==='driveway'),state=createSite(yard),loader=state.vehicles.loader,truck=state.vehicles.tipper;
const scoop=orders(yard,state).choices[0];
assert.ok(operate(yard,state,loader,scoop));
const transfer=orders(yard,state).choices[0];
assert.ok(drive(yard,state,loader,0));loader.facing=1;
assert.equal(operate(yard,state,loader,transfer),false,'a sideways bucket may not load the tipper');
loader.facing=0;assert.ok(operate(yard,state,loader,transfer));
const drop=actionsAt(yard,state,truck,...yard.stages[0].tasks[0].cells[0])[0];
assert.equal(operate(yard,state,truck,drop),false,'a truck cannot tip remotely');
assert.equal(truck.amount,1);
function useLoader(a){
    const path=routeTo(yard,state,loader,a);
    for(const d of path.steps)assert.ok(drive(yard,state,loader,d));
    loader.facing=path.facing;assert.ok(operate(yard,state,loader,a));
}
for(let i=1;i<3;i++){
    useLoader(scoop);useLoader(transfer);
}
assert.equal(truck.amount,3);
useLoader(scoop);
assert.ok(!actionsAt(yard,state,loader,truck.x,truck.y).some(a=>a.kind==='transfer'));
if(isParked(loader))assert.ok(drive(yard,state,loader,3));
assert.equal(switchVehicle(state,'tipper'),false);
const park=parkingSpot(yard,state,loader);
for(const d of routeTo(yard,state,loader,park).steps)assert.ok(drive(yard,state,loader,d));
assert.ok(operate(yard,state,loader,park));assert.ok(switchVehicle(state,'tipper'));
assert.equal(loader.amount,1);assert.equal(truck.amount,3);

for(const road of [yard,jobs.find(j=>j.id==='quarry')]){
    const cells=road.stages[0].tasks[0].cells;
    assert.equal(cells.length,18);
    for(let i=1;i<cells.length;i++)assert.equal(Math.abs(cells[i][0]-cells[i-1][0])+Math.abs(cells[i][1]-cells[i-1][1]),1);
    // Loading an older road preserves work, cargo and the player's active machine.
    for(const layout of [1,2])for(let stage=0;stage<=3;stage++){
        const old=createSite(road);old.layout=layout;old.stage=stage;old.won=stage===3;
        const v=old.vehicles[old.active];v.x=7;v.y=3;
        if(layout===1)for(const m of Object.values(old.vehicles))if(m!==v){m.x=6;m.y=3;}
        old.stock.gravel=road===yard&&stage===0?(layout===2?11:2):0;
        if(road===yard&&stage===0){v.amount=1;v.load='gravel';}
        const [x,y]=cells[12],k=x+','+y;
        old.edits[k]={...tile(road,old,x,y),prop:null,pile:'soil',units:2};
        const migrated=upgradeSite(road,old);
        assert.deepEqual([v.x,v.y],[7,3]);assert.equal(migrated.stage,stage);
        for(const m of Object.values(migrated.vehicles))if(m!==v)assert.deepEqual([m.x,m.y],bays[m.id]);
        const t=tile(road,migrated,x,y);
        assert.equal(migrated.stock.soil,2);
        if(!stage&&road===yard){assert.equal(migrated.stock.gravel,17);assert.equal(v.amount,1);}
        if(!stage&&road!==yard)assert.equal(t.prop,'boulder');
        if(stage===1)assert.equal(t.pile,'gravel');
        if(stage===2)assert.equal(t.ground,'loose-gravel');
        if(stage===3)assert.equal(t.ground,'road');
        const snapshot=structuredClone(migrated);assert.deepEqual(upgradeSite(road,migrated),snapshot);
    }
}
