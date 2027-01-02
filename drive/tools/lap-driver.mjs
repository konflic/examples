import {axle} from '../dynamics.js';

// Offline reference driver. Pulse the same keys as a player, using the
// measured rack angle to track a point just ahead of the car.
export function lapKeys(car,track,d,limit,step,lookAhead=5.5,offset=0){
    const look=Math.max(lookAhead,car.v*.48);
    const aim=track.point((d+look)%track.length);
    const delta=Math.atan2(aim.x-offset*aim.dz-car.x,car.z-aim.z-offset*aim.dx)-car.angle;
    const target=4*axle*Math.sin(delta)/look;
    // Let go to unwind the steering. Pressing the other key reverses it.
    const unwind=target*car.lock>0 && Math.abs(car.lock)>Math.abs(target);
    const steer=unwind || Math.abs(target)<.003 ? 0 : Math.sign(target);
    // Feather the throttle on corner exits until the chassis settles.
    const turning=car.v>5 && Math.abs(car.yaw)>.22;
    const gas=car.v<limit-.35 && (!turning || step%2===0);
    const brake=car.v>limit+.5;
    return key=>key==='gas'?gas:key==='stop'?brake:key==='left'?steer<0:key==='right'?steer>0:false;
}
