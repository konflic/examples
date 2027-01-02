import {axle,steering,drifting,resistance} from './dynamics.js';

const limit=(v,m)=>Math.max(-m,Math.min(m,v));
const unit=v=>Math.max(0,Math.min(1,v));

// Rapier runs on a local tangent plane. The game resolves
// walls, traffic and terrain. Feed those velocity changes back before the
// next step so a collision or a hill affects the engine's next tire solve.
export function solver(engine){
    let previous;
    return (car,keys,grade,dt)=>{
        const {v,slip,contactMask}=car,speed=Math.abs(v);
        const airborne=!contactMask;
        const throttle=Number(keys('gas'))-Number(keys('reverse'));
        const hand=keys('handbrake'),foot=keys('stop');
        car.handbrake=Number(hand);
        const lineLock=!airborne && foot && throttle>0 && v>=-.15 && Math.hypot(v,slip)<.5 && !hand;
        const stop=foot || throttle*v<-.08;
        const power=(car.setup?.power??100)/100;
        const climb=unit((grade*throttle-.035)/.26)*unit((16-speed)/10);
        steering(car,keys,dt);
        const surface=(car.offroad?.55:car.runoff?.82:1)*(car.surfaceGrip??1);
        const grip=(car.setup?.grip??100)/100;
        // Loose surfaces transmit less drive force. Keep the low gear
        // available on climbs without changing friction on paved hills.
        const drive=surface+(1-surface)*climb;
        const gas=hand || (stop && !lineLock) ? 0 : throttle*power*drive*(1+.34*climb)*(throttle<0?.75*unit(10+v):1);
        const out=engine.step({gas,steer:car.lock,stop,hand,grip,surface,v,u:slip,yaw:car.yaw,contactMask,reset:previous!==car});
        if(!Number.isFinite(out.v+out.u+out.yaw+out.traction))throw Error('Invalid vehicle velocity');
        previous=car;
        // The game uses a common drag law, grade force and hill hold.
        const drag=airborne ? 0 : resistance(speed,gas,stop,car.offroad);
        const forward=airborne ? out.v : out.v-9.81*grade/Math.hypot(1,grade)*dt;
        car.v=Math.sign(forward)*Math.max(0,Math.abs(forward)-drag*dt);
        if(!airborne && (lineLock || (stop && (car.v*v<=0 || Math.abs(car.v)<.08)) ||
            (!gas && speed<.02 && Math.abs(grade)<.12)))car.v=0;
        car.slip=out.u;
        car.yaw=out.yaw;
        if(!airborne && (lineLock || (!gas && Math.hypot(car.v,car.slip)<(stop?.08:.025))))car.v=car.slip=car.yaw=0;
        car.angle+=car.yaw*dt;
        // Resolve body accelerations in the rotating frame for the shared
        // suspension, tire sounds, spinning rims, skid marks and smoke.
        const ax=(car.v-v)/dt-slip*car.yaw,ay=(car.slip-slip)/dt+v*car.yaw;
        car.pitchTarget=limit(ax*.0032,.041);
        car.rollTarget=limit(ay*.005,.065);
        car.load+=(limit(ax*.018,.21)-car.load)*(1-Math.exp(-dt*9));
        car.braking=stop||hand;
        const vf=out.u+axle*out.yaw,vr=out.u-axle*out.yaw;
        car.frontSlip=contactMask&3 ? Math.atan2(vf*Math.cos(car.lock)-car.v*Math.sin(car.lock),Math.max(speed,3)) : 0;
        car.rearSlip=contactMask&12 ? Math.atan2(vr,Math.max(speed,3)) : 0;
        // Cosmetic wheel speed never feeds an impulse back into the chassis.
        if(lineLock || !(contactMask&12))car.wheelspin=gas*24;
        else if(car.offroad)car.wheelspin=gas*4;
        else car.wheelspin=0;
        const scrub=lineLock?Math.abs(gas*car.wheelspin)*6.25:Math.abs(out.traction*(hand?v:car.wheelspin));
        car.slipPower=contactMask&12 ? scrub+Math.abs(ay*vr) : 0;
        const slide=unit((Math.abs(car.rearSlip)-.095)/.31);
        car.skid=contactMask&12 ? Math.max(unit((Math.hypot(v,slip)-2)/5)*Math.max(slide,car.handbrake),unit((Math.abs(car.wheelspin)-1.5)/12)) : 0;
        car.drifting=drifting(car);
    };
}
