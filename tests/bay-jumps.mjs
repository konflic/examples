import assert from 'node:assert/strict';
import {createEngine} from '../drive/engines/index.js';
import {profiles} from '../drive/levels.js';
import {playerContact} from '../drive/road-contact.js';
import {drive,key,network,spawn} from '../drive/roads.js';
import {solver} from '../drive/vehicle.js';

const engine=await createEngine(),solve=solver(engine),dt=1/90;
const close=(a,b,tolerance=1e-6)=>assert(Math.abs(a-b)<tolerance,`${a} != ${b}`);
const coast=()=>false;

// Climb a 20% grade towards -Z, then continue on level pavement. Keep the
// road above sea level so a relative clearance can't pass for world height.
function ramp(v,start=16){
    const roads=network([['Ramp',2,20,1,0,0,0,500,0,-3000]]);
    const height=profiles(roads,(x,z)=>8-.2*Math.max(0,z));
    const car=Object.assign(spawn(roads,0,start,0),{v,solve});
    const step=(keys=coast)=>drive(car,keys,roads,height,dt);
    return {roads,height,car,step};
}

// Check each axle in isolation. Turning unloaded front wheels cannot yaw
// the car, and spinning unloaded rear wheels cannot propel it.
for(const contactMask of [3,12]){
    const a=engine.step({reset:true,v:20,gas:1,steer:.25,contactMask});
    assert.equal(a.contacts,2);
    if(contactMask===3){
        assert(a.yaw>0 && a.v<=20);
        close(a.traction,0);
    }else{
        close(a.yaw,0);
        assert(a.traction>0 && a.v>20);
    }
}

// A spinning body rotates beneath its momentum during a jump.
{
    const yaw=.7,t=yaw*dt;
    const a=engine.step({reset:true,v:24,u:-3,yaw,steer:-.3,stop:true,contactMask:0});
    close(a.v*Math.cos(t)-a.u*Math.sin(t),24);
    close(a.v*Math.sin(t)+a.u*Math.cos(t),-3);
    close(a.yaw,yaw);
    assert.equal(a.contacts,0);
    close(a.traction,0);
}

{
    const {car,height,step}=ramp(36);
    let peak=0,duration=0,impact=0,partial=false;
    for(let i=0;i<350;i++){
        const {airborne,airTime,bodyY,verticalSpeed,v,angle,safeX,safeZ}=car;
        const command=airTime<.2?'gas':airTime<.4?'stop':airTime<.6?'handbrake':null;
        step(k=>airborne && command!==null && (k===command || k==='right'));
        const mask=car.wheels.reduce((bits,w,j)=>bits | (Number(w.grounded)<<j),0);
        assert.equal(car.contactMask,mask);
        if(!duration && mask && mask!==15)partial=true;
        if(car.airborne){
            assert.equal(mask,0);
            assert(car.wheels.every(w=>w.travel<-.085));
            assert.equal(car.skid+car.slipPower,0);
            assert(!car.drifting);
            close(car.airTime,airTime+dt);
            const pose=playerContact(car,height);
            close(pose.y+pose.lift,car.bodyY,.015);
            peak=Math.max(peak,car.altitude);
            duration=Math.max(duration,car.airTime);
            if(!airborne){
                assert(car.verticalSpeed>4 && partial,'expected axle lift before takeoff');
                continue;
            }
            close(car.verticalSpeed,verticalSpeed-9.81*dt);
            close(car.bodyY,bodyY+verticalSpeed*dt-9.81*dt*dt/2);
            close(car.v,v);
            close(car.angle,angle);
            assert.deepEqual([car.safeX,car.safeZ],[safeX,safeZ]);
            if(command)assert(car.wheels.slice(0,2).every(w=>w.angle>0));
            if(command==='gas')assert(car.wheelspin>0);
            if(command==='stop')assert(car.wheels.every(w=>w.treadSpeed===0));
            if(command==='handbrake')assert.equal(car.wheels[2].treadSpeed,0);
        }else if(airborne){
            assert.equal(car.wheelspin,0,'no free-spinning tread on landing');
            assert.equal(car.airTime,0);
            assert(verticalSpeed<0 && car.landingSpeed>0);
            close(car.landingSpeed,-verticalSpeed,.15);
            impact=Math.max(impact,car.landingSpeed);
        }else assert.equal(car.landingSpeed,0);
    }
    assert(peak>1.5 && duration>1 && impact>4);
    assert.equal(car.contactMask,15);
    close(car.bodyY,8,.01);
    close(car.verticalSpeed,0,.01);
    assert(car.safeZ< -50,'safe position must resume following the car after landing');
    const speed=car.v;
    for(let i=0;i<45;i++)step(k=>k==='stop');
    assert(car.v<speed-3,'braking must resume after touchdown');
    console.log(`Jumped ${peak.toFixed(2)} m for ${duration.toFixed(2)} s, landed at ${impact.toFixed(2)} m/s and settled`);
}

{
    const {car,step}=ramp(7,5);
    for(let i=0;i<180;i++){
        step();
        assert(!car.airborne && car.contactMask && car.altitude<.1);
    }
    assert(car.z< -3,'slow car must have crossed the crest');
}

{
    const {car,roads,height,step}=ramp(36);
    for(let i=0;i<100;i++)step(k=>car.airborne && k==='gas');
    assert(car.airborne && car.wheelspin>0);
    const reset=Object.assign(spawn(roads,car.safeX,car.safeZ,car.angle),{solve});
    drive(reset,coast,roads,height,dt);
    assert.equal(reset.contactMask,15);
    assert(!reset.airborne && !reset.airTime && !reset.landingSpeed && !reset.wheelspin);
    close(reset.bodyY,height(reset.x,reset.z),.1);
    close(reset.verticalSpeed,0,.2);
}

// Use the same obstacle and change only approach speed. Both cars are
// airborne at the obstacle. Only the higher jump clears the smaller objects.
function hits(kind,speed){
    const {roads,car,step}=ramp(speed);
    const z=-16;
    if(kind==='barrier')roads.barrier(-5,z,5,z,.16,8);
    else if(kind==='parked' || kind==='bench'){
        const top=kind==='parked'?1.5:.94;
        roads.solids.set(key(0,-1),{walls:[],obstacles:[-1,z,1,z,.8],
            ranges:[-1,8,z-1,1,8+top,z+1,0],items:new Map([[0,{range:0,kind}]])});
    }else{
        const actor={x:0,y:8,z,dx:1,dz:0,width:2,length:4,vx:0,vz:0};
        if(kind==='train')roads.transit=[{...actor,length:19,rail:true}];
        else roads.traffic=[{...actor,height:kind==='bus'?3.2:1.5}];
    }
    for(let i=0;i<200 && car.z>z-4;i++){
        const air=car.airborne;
        if(step()){
            assert(air,'expected impact while in flight');
            return true;
        }
    }
    assert(car.z<=z-4);
    return false;
}
for(const kind of ['barrier','parked','bench','sedan','bus','train']){
    assert(hits(kind,25),kind+' missed the low jump');
    assert.equal(hits(kind,38),kind==='bus'||kind==='train',kind+' clearance');
}
engine.dispose();
console.log('Partial wheel contact, airborne controls, slow crest, reset and obstacle clearances passed');
