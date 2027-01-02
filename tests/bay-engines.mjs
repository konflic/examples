import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mock} from 'node:test';
import {vehicle} from '../drive/physics.js';
import {drive,network,spawn} from '../drive/roads.js';

// Exercise the same lazy loader as the game. Check the actual binary, so
// changing the engine label by itself cannot make this test pass.
const instantiate=mock.method(WebAssembly,'instantiate');
const player=await vehicle().finally(()=>instantiate.mock.restore());
const {id,solve}=player;
assert.equal(id,'jolt');
assert.equal(instantiate.mock.callCount(),1);
const wasm=readFileSync(new URL('../vendor/jolt-physics-1.1.2/jolt-physics.wasm.wasm',import.meta.url));
assert(wasm.equals(instantiate.mock.calls[0].arguments[0]),'unexpected physics runtime');

{
    // Measure Jolt directly before the game's grade and drag.
    const {createEngine}=await import('../drive/engines/index.js');
    const engine=await createEngine();
    let state;
    const start=v=>{state={reset:true,v};};
    function run(ticks,command){
        for(let i=0;i<ticks;i++){
            state=engine.step({...state,...command});
            assert.equal(state.contacts,4,id+' lost wheel contact on the plane');
            assert(Number.isFinite(state.v+state.u+state.yaw+state.traction+state.rim));
        }
        return state;
    }
    function stop(grip){
        start(26.8224);
        let distance=0;
        for(let j=0;j<800;j++){
            run(1,{stop:true,grip});
            distance+=state.v/90;
            if(state.v<.12)return distance;
        }
        assert.fail(id+' did not stop');
    }
    start(0);
    const dry=run(180,{gas:1});
    assert(dry.v>10 && dry.traction>0 && Math.abs(dry.rim-dry.v)<2);
    start(0);
    const lowGrip=run(180,{gas:1,grip:.7});
    assert(lowGrip.v>3 && lowGrip.v<=dry.v+.05,'lower grip must not amplify engine force');
    start(0);
    const reverse=run(90,{gas:-.75});
    assert(reverse.v<-2 && reverse.rim<0 && reverse.traction<0);
    const a=stop(1),b=stop(.55);
    assert(a>27 && a<43 && b>a*1.35 && b<78);

    for(const sign of [-1,1]){
        start(12);
        const turn=run(30,{steer:.12*sign});
        assert(turn.yaw*sign>.35 && turn.u*sign>.25);
        const coast=run(90,{});
        assert(Math.abs(coast.u)<.01 && Math.abs(coast.yaw)<.01);

        // A street impact can change all three velocities between ticks.
        // A new car must also shed the old suspension/rotation history.
        const hit=run(1,{v:3,u:2,yaw:-.7});
        assert(Math.abs(hit.v-3)<.2 && hit.u>1 && hit.yaw<-.4);
        start(19);
        const reset=run(1,{});
        assert(Math.abs(reset.v-19)<.01 && Math.abs(reset.rim-19)<.03);
        assert(Math.abs(reset.u)+Math.abs(reset.yaw)<.001);
        const locked=run(30,{hand:true});
        assert(locked.v<18.5 && locked.traction<0);
        assert(Math.abs(locked.rim)<.1,'handbrake did not lock the rear wheels');
        const rolling=run(45,{});
        assert(Math.abs(rolling.rim-rolling.v)<.1,'rear wheels stayed locked');
    }
    start(0);
    const burn=run(180,{gas:1,stop:true});
    assert(Math.abs(burn.v)<.35 && burn.rim>15,'rear wheels must spin against the held front brakes');
    const launch=run(1,{gas:1});
    assert(launch.v>burn.v && launch.traction>0);
    start(0);
    const parked=run(1,{});
    assert(Math.abs(parked.v)+Math.abs(parked.rim)<.001,'burnout survived a reset');

    // Lift the driven axle, then all four tires, then land without
    // resetting the controller. Throttle can propel only grounded wheels.
    start(15);
    run(15,{});
    const front=engine.step({...state,gas:1,surface:.55,contactMask:3});
    assert.equal(front.contacts,2);
    assert(Math.abs(front.traction)<1e-6 && front.v<=state.v+.001);
    const flying=engine.step({...front,gas:1,steer:.25,contactMask:0});
    assert.equal(flying.contacts,0);
    assert(Math.abs(flying.traction)<1e-6 && Math.abs(front.v-flying.v)<.001);
    state=flying;
    const landed=run(30,{gas:1});
    assert(landed.traction>0 && landed.v>flying.v+1);
    // At a crest on Hyde Street, one front tire can touch down well
    // before the rear axle. The free wheels must not steer the chassis.
    for(const first of [1,2]){
        start(39);
        for(const [contactMask,count] of [[15,30],[first,20],[0,75],[first,16],[3,12],[15,60]]){
            for(let i=0;i<count;i++){
                state=engine.step({...state,contactMask,gas:1});
                assert(Math.abs(state.yaw)<.01 && Math.abs(state.u)<.02);
                if(contactMask===15)assert(Math.abs(state.rim-state.v)<1);
            }
        }
    }

    // Stay on the local tangent plane across several origin shifts.
    start(28);
    let angle=0,lateral=0;
    for(let i=0;i<3600;i++){
        run(1,{gas:.4,v:28});
        angle+=state.yaw/90;
        lateral+=(Math.sin(angle)*state.v+Math.cos(angle)*state.u)/90;
        assert(Math.abs(lateral)<1,id+' drifted more than one metre on a straight kilometre');
    }
    engine.dispose();
    engine.dispose();
}
{
    // Accelerate from rest with the live car's drag, suspension and tire
    // effects. An unsteered launch must stay straight all the way to speed.
    const roads=network([['Straight',2,500,1,0,0,0,500,0,-2000]]);
    const straight=Object.assign(spawn(roads,0,0,0),{solve});
    for(let i=0;i<720;i++){
        assert(!drive(straight,k=>k==='gas',roads,()=>2,1/90));
        assert(!straight.drifting && straight.skid===0 && Math.abs(straight.x)<.5,
            'straight acceleration lost grip at tick '+i);
    }
    assert(straight.v>26 && straight.z< -100);

    // Include Bay Drive's actual contact resolution in a fast head-on
    // impact and two oblique wall scrapes. Brake, then reverse to escape.
    roads.boundaries=(car,check)=>check(-400,-100,400,-100,.1);
    for(const angle of [0,1.25,-1.25]){
        const car=Object.assign(spawn(roads,0,-80,0),{angle,v:40,solve});
        const step=key=>drive(car,k=>k===key,roads,()=>2,1/90);
        let hit=false;
        for(let i=0;i<240&&!hit;i++)hit=step('gas');
        assert(hit && car.z>-100,id+' missed the wall');
        for(let i=0;i<630;i++)step('stop');
        assert(Math.hypot(car.v,car.slip)<.08,id+' could not stop after the impact');
        for(let i=0;i<270;i++)step('reverse');
        assert(car.v<-2 && car.z>-97,id+' could not back out');
    }
    player.dispose();
    console.log(id,'passed drivetrain, direction, grip, braking, contact, impact, reset and long straight checks');
}
