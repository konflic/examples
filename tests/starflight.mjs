import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const {routes,createFlight}=runInNewContext(readFileSync(new URL('../starflight-routes.js', import.meta.url),'utf8')+
    '\n({routes:starflightRoutes,createFlight})');

// Use the same proportional steering as touch input. Change target at each altitude.
const paths=[
    [[0,250],[115,285],[235,215]],
    [[0,165],[250,325],[490,205]],
    [[0,203],[185,300],[430,186],[735,333]],
    [[0,215],[140,166],[255,318],[550,180],[908,315]],
    [[0,250],[265,177],[760,319],[1260,245]],
    [[0,265],[218,190],[474,245],[615,390],[810,230],[1050,360],[1340,308],[1645,190],[1830,250],[1970,383],[2140,245]]
];
function fly(route,path,checkpoint) {
    const flight=createFlight(route,checkpoint);
    const {ship,items}=flight;
    let result;
    for(let i=0;i<10000 && !result;i++) {
        const target=path.findLast(([y])=>ship.y>=y)[1];
        result=flight.step(1/120, Math.max(-1,Math.min(1,(target-ship.x)/50)));
    }
    assert.equal(result,'won',route.title+' at '+ship.x+', '+ship.y+' hit '+result);
    assert.ok(items.every(item=>item.taken),route.title+' missed '+JSON.stringify(items.filter(i=>!i.taken)));
    return flight.checkpoint;
}
routes.forEach((route,i)=>{
    const checkpoint=fly(route,paths[i]);
    if(route.checkpoint) {
        assert.equal(checkpoint.y,route.checkpoint);
        fly(route,paths[i],checkpoint);
    }
    console.log(route.title+' passed');
});

// Flying straight ahead must not bypass a required delivery or rescue.
for(const [i,expected] of [[1,'rings'],[2,'rock'],[3,'rescue'],[5,'planet']]) {
    const flight=createFlight(routes[i]);
    let outcome;
    for(let n=0;n<10000 && !outcome;n++) outcome=flight.step(1/120,0);
    assert.equal(outcome,expected);
}
