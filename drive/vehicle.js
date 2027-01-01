import {axle,steering,handbrake,cornerThrottle,drifting,resistance} from './dynamics.js';

const limit=(v,m)=>Math.max(-m,Math.min(m,v));
const unit=v=>Math.max(0,Math.min(1,v));

// The raycast cars run on their own local tangent plane. The game resolves
// walls, traffic and terrain. Feed those velocity changes back before the
// next step so a collision or a hill affects the engine's next tire solve.
export function solver(engine){
    let previous;
    return (car,keys,grade,dt)=>{
        const {v,slip}=car,speed=Math.abs(v);
        const throttle=Number(keys('gas'))-Number(keys('reverse'));
        const hand=handbrake(car,keys,dt),foot=keys('stop');
        const lineLock=engine.poweredWheelspin && foot && throttle>0 && v>=-.15 && Math.hypot(v,slip)<.5 && !hand;
        const stop=foot || throttle*v<-.08;
        const power=(car.setup?.power??100)/100;
        const climb=unit((grade*throttle-.035)/.26)*unit((16-speed)/10);
        steering(car,keys,dt);
        const powerScale=cornerThrottle(car,keys,dt);
        const gas=stop && !lineLock ? 0 : throttle*power*(1+.34*climb)*(throttle<0?.75*unit(10+v):powerScale);
        const surface=(car.offroad?.55:car.runoff?.82:1)*(car.surfaceGrip??1);
        const grip=surface*car.normal*(car.setup?.grip??100)/100;
        const out=engine.step({gas,steer:car.lock,stop,hand,
            driftWidth:car.driftWidth,slide:car.manualSlide,transfer:!!car.transfer,grip,v,u:slip,yaw:car.yaw,reset:previous!==car});
        if(!Number.isFinite(out.v+out.u+out.yaw+out.rim))throw Error('Invalid vehicle velocity');
        previous=car;
        // The game uses a common drag law, grade force and hill hold.
        const drag=resistance(speed,gas,stop,car.offroad);
        const forward=out.v-9.81*grade/Math.hypot(1,grade)*dt;
        car.v=Math.sign(forward)*Math.max(0,Math.abs(forward)-drag*dt);
        if((stop && !lineLock && (car.v*v<=0 || Math.abs(car.v)<.08)) ||
            (!gas && speed<.02 && Math.abs(grade)<.12))car.v=0;
        car.slip=out.u;
        car.yaw=out.yaw;
        if(!gas && Math.hypot(car.v,car.slip)<.025)car.v=car.slip=car.yaw=0;
        car.angle+=car.yaw*dt;
        // Resolve body accelerations in the rotating frame for the shared
        // suspension, tire sounds, spinning rims, skid marks and smoke.
        const ax=(car.v-v)/dt-slip*car.yaw,ay=(car.slip-slip)/dt+v*car.yaw;
        car.pitchTarget=limit(ax*.0032,.041);
        car.rollTarget=limit(ay*.005,.065);
        car.load+=(limit(ax*.018,.21)-car.load)*(1-Math.exp(-dt*9));
        car.braking=stop||hand;
        const vf=out.u+axle*out.yaw,vr=out.u-axle*out.yaw;
        car.frontSlip=Math.atan2(vf*Math.cos(car.lock)-car.v*Math.sin(car.lock),Math.max(speed,3));
        car.rearSlip=Math.atan2(vr,Math.max(speed,3));
        const spin=out.rim-out.v;
        car.wheelspin=gas && !hand && Math.abs(spin)>.25 ? limit(spin,55) : 0;
        car.slipPower=Math.abs(ax*(hand?v:car.wheelspin))+Math.abs(ay*vr);
        const slide=unit((Math.abs(car.rearSlip)-.095)/.31);
        car.skid=Math.max(unit((Math.hypot(v,slip)-2)/5)*Math.max(slide,car.handbrake),unit((Math.abs(car.wheelspin)-1.5)/12));
        car.drifting=drifting(car);
    };
}
