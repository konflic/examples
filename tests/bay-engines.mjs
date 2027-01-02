import assert from 'node:assert/strict';
import {createEngine} from '../drive/engines/index.js';
import {solver} from '../drive/vehicle.js';
import {drive,network,spawn} from '../drive/roads.js';

for(const id of ['unknown','bay','jolt'])await assert.rejects(createEngine(id),/Unknown vehicle engine/);
for(const id of ['cannon','rapier']){
    const engine=await createEngine(id);
    // Measure the native drivers alone, before the game's grade and drag.
    let state;
    const start=v=>{state={reset:true,v};};
    function run(ticks,command){
        for(let i=0;i<ticks;i++){
            state=engine.step({...state,...command});
            assert.equal(state.contacts,4,id+' lost wheel contact on the plane');
            assert(Number.isFinite(state.v+state.u+state.yaw+state.rim+state.traction));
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
    start(0);
    const wet=run(180,{gas:1,grip:.55});
    assert(dry.v>10 && wet.v>3 && wet.v<dry.v*.8);
    start(0);
    assert(run(90,{gas:-.75}).v<-2);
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
        assert(Math.abs(hit.v-3)<.2 && hit.u>1.7 && hit.yaw<-.4);
        start(19);
        const reset=run(1,{});
        assert(Math.abs(reset.v-19)<.01 && Math.abs(reset.rim-19)<.03);
        assert(Math.abs(reset.u)+Math.abs(reset.yaw)<.001);
        const locked=run(30,{hand:true});
        assert(locked.v<18.5 && locked.rim===0 && locked.traction<0);
    }
    start(0);
    const burn=run(180,{gas:1,stop:true});
    assert(Math.abs(burn.v)<.35);
    assert(burn.rim>18,id+' rear wheels should spin under power with the front brakes held');
    const launch=run(1,{gas:1});
    assert(launch.v>burn.v && launch.rim>launch.v && launch.traction>0);
    start(0);
    assert.equal(run(1,{}).rim,0,id+' carried wheelspin across a reset');

    // Stay on the local tangent plane across several origin shifts.
    start(28);
    let angle=0,lateral=0;
    for(let i=0;i<3600;i++){
        run(1,{gas:.4,v:28});
        angle+=state.yaw/90;
        lateral+=(Math.sin(angle)*state.v+Math.cos(angle)*state.u)/90;
    }
    assert(Math.abs(lateral)<1,id+' drifted more than one metre on a straight kilometre');
    // Include Bay Drive's actual contact resolution in a fast head-on
    // impact and two oblique wall scrapes. Brake, then reverse to escape.
    const roads=network([['Straight',2,500,1,0,0,0,500,0,-2000]]);
    roads.boundaries=(car,check)=>check(-400,-100,400,-100,.1);
    const solve=solver(engine);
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
    engine.dispose();
    engine.dispose();
    console.log(id,'passed direction, reverse, grip, braking, impact, reset and long straight checks');
}
