// Both raycast controllers take drive force (N) and maximum brake impulse
// (N s). Bound straight-line forces by the previous wheel contact load.
export const dt=1/90;
const unit=x=>Math.min(1,Math.max(0,x));
const motorForce=4375; // N per driven wheel
export function commands(rear,load,{gas,stop,hand,grip,v=0,u=0,yaw=0,steer=0,driftWidth=0,slide=false,transfer=false}){
    let mu=1.15*grip,driveDemand=0;

    // The raycast solver retains full lateral authority even with its brake
    // impulse clamped. Reserve grip for a locked or spinning rear axle in
    // corners, restoring lateral grip as sideslip grows. A shallow,
    // countersteered slide needs less side impulse than a tight one.
    if(rear && v>0 && (hand || (slide && gas>0))){
        const turning=Math.min(1,Math.abs(steer)*10+Math.abs(yaw)*2+Math.abs(u));
        const angle=Math.abs(Math.atan2(u,v));
        const fade=transfer ? 0 : unit(hand ? (angle-.1)/.16 : (angle-.28)/.31);
        const moving=unit((v-3)/3);
        const corner=moving*turning*(1-fade);
        if(hand)mu*=1-.96*corner;
        else{
            // While switching sides the rear tires are still driven even
            // as the slip angle passes through zero. Give drive priority
            // over scrub for that interval, capped by motor and contact load.
            const sliding=transfer ? 1 : Math.max(driftWidth,unit((angle-.16)/.12));
            mu*=1-(.66-.18*sliding)*corner;
            mu+=(.145*1.15*grip-mu)*driftWidth;
            // Both controllers scale the combined impulse to the wheel's
            // grip limit. Once sliding, request drive in proportion to the
            // lateral impulse so tire scrub can't crowd out all propulsion.
            if(sliding && corner && load*mu>0){
                const sideImpulse=.2*1400*Math.abs(u-1.39*yaw);
                const rolling=(transfer?1.8:1.14)*corner*sliding;
                const ratio=gas*Math.min(rolling+(7-rolling)*driftWidth**2,motorForce/(load*mu));
                driveDemand=sideImpulse*ratio/dt;
            }
        }
    }
    // Avoid snapping back to full lateral grip on a brief throttle lift.
    if(rear && !gas && !hand && !stop)mu*=1-.97*driftWidth;
    const brake=rear ? hand || (stop && !gas) : stop;
    const force=Math.min(Math.max(0,load)*mu,brake?(rear?2800:5100):Math.abs(gas)*motorForce);
    if(stop && !gas && !hand && force>0){
        // In a combined turn and stop the lateral constraint would otherwise
        // consume almost the entire tire budget and leave no braking.
        // Match the native lateral impulse scale (0.2 * mass * slip).
        // Both solvers give longitudinal demand half weight, so reduce
        // the friction limit toward half as we request wheel lock.
        const side=rear?u-1.39*yaw:(u+1.39*yaw)*Math.cos(steer)-v*Math.sin(steer);
        const slip=Math.max(0,Math.abs(side)-Math.abs(.92*yaw*Math.sin(steer))-.35);
        // Reserve more of the front tires for steering.
        const lock=.2*1400*Math.min(Math.abs(v),(rear?4:2.5)*slip);
        if(lock>force*dt)return {drive:0,brake:lock,mu:mu*.5*(1+force*dt/lock)};
    }
    return {drive:rear && !brake ? Math.sign(gas)*Math.max(force,driveDemand) : 0,brake:brake?force*dt:0,mu};
}
