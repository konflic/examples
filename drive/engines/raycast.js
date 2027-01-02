import {axle,halfTrack,radius} from '../dynamics.js';

export const dt=1/90;
const mass=1400;
const motorForce=8750; // N at the driven axle
const inertia=5.5; // kg m² for the driven pair and reflected driveline
const coupling=dt*radius**2/inertia;
const limit=(v,m)=>Math.max(-m,Math.min(m,v));

// Native raycast wheels infer rotation from road speed. Solve the rear
// axle's excess tread speed separately, so torque beyond contact grip
// spins the tires. Apply the bounded longitudinal impulse
// at the contact patch and let Rapier solve lateral forces with the remaining grip.
export function rearAxle(load,{gas,stop,hand,grip,bite,v,u,yaw,spin,sin,cos}){
    const mu=1.15*grip;
    const capacity=Math.max(0,load)*mu*(hand?1:bite);
    const hold=gas>0 && stop && !hand;
    const motor=gas*motorForce*(hold?1.36:1);
    const side=Math.abs(u-axle*yaw);
    const slip=side/Math.max(3,Math.abs(v));
    // A small correction still needs lateral force at full throttle. Build
    // that demand from sideways speed at the contact patch (m/s), reserving
    // a larger fraction of the available grip on wet roads and crests.
    // Widen the stable range at speed. Once the rear steps out, the rolling
    // response fades smoothly and sliding friction takes over.
    const speed=Math.abs(v);
    const onset=Math.max(.015,(.0009+.00002*Math.max(0,speed-25))*speed);
    const rolling=Math.tanh(side/.11)*Math.exp(-((slip/onset)**2));
    const corner=(.65+Math.max(0,1-grip))*rolling;
    const budget=capacity/Math.hypot(1,2.4*slip+corner);
    const demand=motor+spin/coupling;
    const force=hand ? -limit(v*mass/dt,capacity*Math.abs(v)/Math.max(1,Math.hypot(side,v)))
        : stop && !hold ? 0 : limit(demand,budget);
    const excess=(demand-force)*coupling;
    const wheelspin=hand || !gas && stop ? 0 : limit(excess/(1+dt*(gas?4:12)),36);
    // Wider rear tires have more lateral grip while rolling. As drive
    // force rises, a friction ellipse progressively uses up that reserve.
    // Locked tires oppose the contact velocity on both axes.
    const share=capacity>0 ? force/capacity : 0;
    const lateral=hand ? side/Math.max(1,Math.hypot(side,v)) : 1.23*Math.max(0,1-share**2)**.68;
    const impulse=hold?0:force*dt;
    return {mu:mu*lateral,traction:force/mass,wheelspin,
        impulse:{x:sin*impulse,y:0,z:cos*impulse}};
}

export function commands(i,load,{stop,hand,gas,grip,v,u,yaw,angles,contactMask=15},rear){
    const back=i>=2,steer=angles[i]??0;
    if(!(contactMask & (1<<i)))return {brake:0,mu:0,steer};
    // The undriven front tires set the steady cornering limit. Calibrate
    // their lateral grip on the dry skidpad without adding motor torque.
    const mu=back ? rear.mu : 1.23*grip;
    // The rear impulse already includes the handbrake. With line lock
    // only the front brakes are active.
    if(!stop || (back && (hand || gas)))return {brake:0,mu,steer};
    const force=Math.min(Math.max(0,load)*mu,back?2800:5100);
    if(!gas && !hand && force>0){
        // Native combined impulses give longitudinal demand half weight.
        // Leave the steering axle some lateral grip in an emergency stop.
        const side=back?u-axle*yaw:(u+axle*yaw)*Math.cos(steer)-v*Math.sin(steer);
        const slip=Math.max(0,Math.abs(side)-Math.abs(halfTrack*yaw*Math.sin(steer))-.35);
        const lock=.2*mass*Math.min(Math.abs(v),(back?4:1.3)*slip);
        if(lock>force*dt)return {brake:lock,mu:mu*.5*(1+force*dt/lock),steer};
    }
    return {brake:force*dt,mu,steer};
}
