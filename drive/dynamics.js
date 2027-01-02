// Body axes point forward and right. Positive yaw turns right.
// Distances are in metres, angles in radians and time in seconds.
export const axle=1.39, halfTrack=.92, radius=.36;

export function dynamics(){
    return {steer:0,lock:0,yaw:0,slip:0,roll:0,pitch:0,load:0,braking:false,
        pitchTarget:0,rollTarget:0,heave:0,normal:1,suspension:null,
        altitude:0,verticalSpeed:0,airborne:false,airTime:0,landingSpeed:0,contactMask:15,
        frontSlip:0,rearSlip:0,rearScrub:0,skid:0,drifting:false,handbrake:0,wheelspin:0,slipPower:0,
        wheels:[-1,1,-1,1].map((side,i)=>({x:side*halfTrack,z:i<2?-axle:axle,angle:0,spin:0,
            grounded:true,travel:0,treadSpeed:0}))};
}

// A key gives no analogue feedback. Scale its travel with speed using
// the bicycle model (tan steer = wheelbase / radius) for a 1 g bend.
// Allow for tire compliance measured on the dry skidpad.
export const steeringLock=(v,surface=1)=>Math.min(.605,Math.atan2(2*axle*9.81*surface*(1.025+.00015*Math.min(v*v,500)),v*v));

export function steering(car,keys,dt){
    const direction=Number(keys('right'))-Number(keys('left'));
    // A keyboard is a spring-centred rack. A short press makes a fine
    // correction. A reversal takes ownership on the very next fixed step.
    if(direction*car.steer<0)car.steer=0;
    const rate=direction ? 9 : 14;
    car.steer+=Math.sign(direction-car.steer)*Math.min(Math.abs(direction-car.steer),rate*dt);
    // The usual speed limit assumes the car points along its path. Allow
    // extra rack travel during real rear breakaway, including the instant
    // the tail swings through centre with both driven wheels still spinning.
    // The key alone selects the direction and fraction of that travel.
    let travel=steeringLock(car.v,car.surfaceGrip);
    if(car.rearScrub>0){
        const angle=Math.abs(Math.atan2(car.slip,Math.max(3,car.v)));
        const spin=Math.min(1,Math.max(0,(car.wheelspin-5)/10));
        const swing=spin*Math.min(.2,Math.abs(car.yaw)*.26);
        travel+=car.rearScrub*Math.max(swing,Math.min(.5,angle-.058));
    }
    car.lock=car.steer*Math.min(.68,travel*(car.setup?.steering??100)/100);
}

// Jolt and the wheel meshes use the same Ackermann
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
    for(const [i,w] of car.wheels.entries()){
        const front=w.z<0;
        w.angle=front ? wheelAngle(car.lock,w.x) : 0;
        let speed=(car.v-w.x*car.yaw)*Math.cos(w.angle)+(car.slip-w.z*car.yaw)*Math.sin(w.angle);
        if(w.grounded && car.tread)speed=car.tread[i];
        else if(!front)speed=car.handbrake ? 0 : speed+car.wheelspin;
        if(!w.grounded){
            if(car.braking && !car.handbrake)speed=0;
            else if(front)speed=w.treadSpeed;
        }
        w.treadSpeed=speed;
        const r=wheelRadius(car.setup?.model===0,front);
        w.spin=(w.spin-speed*dt/r)%(2*Math.PI);
    }
}
