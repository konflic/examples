// Body axes: forward and right. Positive yaw turns right. Forces are divided
// by vehicle mass, so the units here are metres, seconds and radians.
export const axle=1.39, halfTrack=.92, radius=.36;
const limit=(v,m)=>Math.max(-m,Math.min(m,v));
const unit=v=>Math.max(0,Math.min(1,v));
const approach=(a,b,rate,dt)=>a+(b-a)*(1-Math.exp(-rate*dt));

export function dynamics(){
    return {steer:0,lock:0,yaw:0,slip:0,roll:0,pitch:0,load:0,braking:false,
        pitchTarget:0,rollTarget:0,heave:0,normal:1,suspension:null,
        frontSlip:0,rearSlip:0,skid:0,drifting:false,handbrake:0,pull:0,wheelspin:0,
        wheels:[-1,1,-1,1].map((side,i)=>({x:side*halfTrack,z:i<2?-axle:axle,angle:0,spin:0}))};
}

export function integrate(car,keys,grade,dt){
    const throttle=Number(keys('gas'))-Number(keys('reverse'));
    const direction=Number(keys('right'))-Number(keys('left'));
    const {v,slip,yaw}=car,speed=Math.abs(v),grip=car.offroad ? .55 : 1;
    const brake=keys('stop'),opposing=throttle*v<0;
    // Even a single touch tick gives the lever time to engage. Longer
    // holds release immediately into the normal pressure decay.
    if(keys('handbrake')){
        if(!car.pull)car.pull=.24;
        car.pull=Math.max(dt,car.pull-dt);
    }else car.pull=Math.max(0,car.pull-dt);
    car.handbrake=approach(car.handbrake,Number(car.pull>0),24,dt);
    const hand=car.handbrake;
    car.braking=brake||opposing||hand>.15;
    car.steer=approach(car.steer,direction,direction?8:11,dt);

    // Bicycle model. Each axle sees a different sideways velocity as the
    // chassis rotates. A minimum rolling speed keeps slip stable at a crawl.
    const rolling=Math.max(3,speed);
    const frontVelocity=slip+axle*yaw,rearVelocity=slip-axle*yaw;
    const beta=Math.atan2(slip,rolling);
    const steering=.54*(car.setup?.steering??100)/100/(1+.007*speed*speed);
    // Self-align the rack as the tail steps out. Keyboard countersteer still
    // has extra lock available to catch the slide.
    const assist=unit((Math.abs(beta)-.035)/.24)*unit((v-3)/5);
    car.lock=limit(car.steer*(steering+.22*assist)+assist*beta*.94,.62);
    const cs=Math.cos(car.lock),sn=Math.sin(car.lock);
    const frontSlip=Math.atan2(frontVelocity*cs-v*sn,rolling);
    const rearSlip=Math.atan2(rearVelocity,rolling);

    // Load moves aft under power and forward under braking. Acceleration
    // and cornering share the available rubber at each axle.
    const capacity=12.4*car.normal*grip*(car.setup?.grip??100)/100;
    const rearCap=capacity*(.5+car.load);
    const frontCap=capacity-rearCap;
    const braking=brake ? .98 : opposing ? .86 : 0;
    // Give the low gear more torque on climbs. A loose surface has
    // less lateral bite than straight-line traction. Keep both bounded
    // and let excess torque spin the rear wheels, even at walking pace.
    const climbing=unit((grade*throttle-.035)/.26)*unit((16-speed)/10);
    const torque=throttle<0 ? 4.7*unit(10+v) : 6.25*(car.setup?.power??100)/100;
    const drive=braking ? 0 : throttle*torque*(1+.34*climbing);
    // Reverse unloads the driven axle more than a forward start.
    const bite=car.offroad ? 1+(throttle<0 ? .79 : .53)*climbing : 1;
    const traction=rearCap*bite;
    const power=limit(drive,traction*.94)*(1-hand);
    const frontX=-Math.sign(v)*frontCap*braking;
    const rearX=power-Math.sign(v)*rearCap*Math.max(braking,hand*.98);
    const frontY=-Math.tanh(frontSlip*10)*Math.sqrt(Math.max(0,frontCap**2-frontX**2));
    const rearY=-Math.tanh(rearSlip*12)*Math.sqrt(Math.max(0,rearCap**2-(rearX/bite)**2))*(1-.82*hand);
    const side=frontY*cs+frontX*sn;
    const longitudinal=rearX+frontX*cs-frontY*sn;
    car.load=approach(car.load,limit(longitudinal*.018,.21),9,dt);

    const drag=(drive ? .24 : 1.18)+speed*speed*.0037+(car.offroad ? .22+speed*.13 : 0);
    const downhill=-9.81*grade/Math.hypot(1,grade);
    let forward=v+(longitudinal+downhill)*dt;
    forward=Math.sign(forward)*Math.max(0,Math.abs(forward)-drag*dt);
    if((car.braking && forward*v<=0) || (!drive && speed<.02))forward=0;
    const lateral=slip+(side+rearY)*dt;
    const dynamic=yaw+((side-rearY)*axle/1.76-yaw*(.35+.7*assist))*dt;
    // At walking speed blend into the rolling constraint. The dynamic
    // solution takes over before a handbrake turn.
    const blend=unit((Math.hypot(v,slip)-1)/3);
    const slow=forward*Math.tan(car.lock)/(2*axle);
    car.yaw=slow+(dynamic-slow)*blend;
    const turn=car.yaw*dt;
    car.angle+=turn;
    // Reproject momentum into the new body frame, including during a spin.
    car.v=forward*Math.cos(turn)+lateral*Math.sin(turn);
    car.slip=axle*slow*(1-blend)+(lateral*Math.cos(turn)-forward*Math.sin(turn))*blend;
    car.pitchTarget=limit(longitudinal*.0032,.041);
    car.rollTarget=limit((side+rearY)*.005,.065);

    car.frontSlip=frontSlip;car.rearSlip=rearSlip;
    const slide=unit((Math.abs(rearSlip)-.095)/.31);
    car.skid=unit((Math.hypot(v,slip)-2)/5)*Math.max(slide,hand);
    car.drifting=v>4 && Math.abs(beta)>(car.drifting ? .105 : .18);
    const spin=(drive*(1-hand)-power)*climbing*1.8;
    car.wheelspin=approach(car.wheelspin,limit(power*slide*1.6+spin,13),12,dt);
}

export function wheelRadius(midEngine,front){
    return midEngine?(front?.331:.355):radius;
}

export function rollWheels(car,dt){
    const tangent=Math.tan(car.lock);
    for(const w of car.wheels){
        const front=w.z<0;
        // Ackermann steering: inside wheel turns tighter and travels less.
        w.angle=front ? Math.atan2(tangent,1-w.x*tangent/(2*axle)) : 0;
        let speed=(car.v-w.x*car.yaw)*Math.cos(w.angle)+(car.slip-w.z*car.yaw)*Math.sin(w.angle);
        if(!front)speed=(speed+car.wheelspin)*Math.max(0,1-1.25*car.handbrake);
        const r=wheelRadius(car.setup?.model===0,front);
        w.spin=(w.spin-speed*dt/r)%(2*Math.PI);
    }
}
