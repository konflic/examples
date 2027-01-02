// Body axes point forward and right. Positive yaw turns right.
// Distances are in metres, angles in radians and time in seconds.
export const axle=1.39, halfTrack=.92, radius=.36;
const unit=x=>Math.max(0,Math.min(1,x));

export function dynamics(){
    return {steer:0,lock:0,yaw:0,slip:0,roll:0,pitch:0,load:0,braking:false,
        pitchTarget:0,rollTarget:0,heave:0,normal:1,suspension:null,
        frontSlip:0,rearSlip:0,skid:0,drifting:false,handbrake:0,wheelspin:0,slipPower:0,
        wheels:[-1,1,-1,1].map((side,i)=>({x:side*halfTrack,z:i<2?-axle:axle,angle:0,spin:0}))};
}

// The same travel is available in both directions, including at full
// throttle. Keep enough lock at road speed to catch an oversteering car.
export const steeringLock=v=>.62/(1+.0017*v*v);

export function steering(car,keys,dt){
    const direction=Number(keys('right'))-Number(keys('left'));
    // A keyboard is a spring-centred rack. A short press makes a fine
    // correction. A reversal takes ownership on the very next fixed step.
    if(direction*car.steer<0)car.steer=0;
    const rate=direction ? 6-2*unit(Math.abs(car.v)/24) : 14;
    car.steer+=Math.sign(direction-car.steer)*Math.min(Math.abs(direction-car.steer),rate*dt);
    const travel=car.steer*(.6+.4*car.steer*car.steer);
    car.lock=travel*Math.min(.68,steeringLock(car.v)*(car.setup?.steering??100)/100);
}

// Both the physics adapters and the wheel meshes use these Ackermann
// angles. The inside tire follows a tighter arc than the outside tire.
export function wheelAngle(lock,x){
    const tangent=Math.tan(lock);
    return Math.atan2(tangent,1-x*tangent/(2*axle));
}

// At parking speeds the centre of the chassis arcs sideways even when
// the rear tires are rolling cleanly. Require slip at the rear axle too.
export function drifting(car){
    return car.v>4 && Math.abs(car.rearSlip)>(car.drifting?.06:.1) &&
        Math.abs(Math.atan2(car.slip,car.v))>(car.drifting?.105:.18);
}

// Deceleration in m/s². Power tapers with speed. On lift-off use engine
// braking, and let the brake system set the net tire force when engaged.
export function resistance(speed,drive,braking,offroad){
    const drivetrain=drive ? .00325*speed*speed : braking ? 0 : .94;
    return .24+.00045*speed*speed+drivetrain+(offroad ? .22+speed*.13 : 0);
}

export function wheelRadius(midEngine,front){
    return midEngine?(front?.331:.355):radius;
}

export function rollWheels(car,dt){
    for(const w of car.wheels){
        const front=w.z<0;
        w.angle=front ? wheelAngle(car.lock,w.x) : 0;
        let speed=(car.v-w.x*car.yaw)*Math.cos(w.angle)+(car.slip-w.z*car.yaw)*Math.sin(w.angle);
        if(!front)speed=car.handbrake ? 0 : speed+car.wheelspin;
        const r=wheelRadius(car.setup?.model===0,front);
        w.spin=(w.spin-speed*dt/r)%(2*Math.PI);
    }
}
