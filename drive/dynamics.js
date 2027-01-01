// Body axes: forward and right. Positive yaw turns right. Forces are divided
// by vehicle mass, so the units here are metres, seconds and radians.
export const axle=1.39, halfTrack=.92, radius=.36;
const limit=(v,m)=>Math.max(-m,Math.min(m,v));
const unit=v=>Math.max(0,Math.min(1,v));
const approach=(a,b,rate,dt)=>a+(b-a)*(1-Math.exp(-rate*dt));
// Effective inertia of two driven wheels and the reflected driveline.
// Convert a force per unit car mass into a change in tread speed.
const coupling=1400*radius**2/5.5;

export function dynamics(){
    return {steer:0,lock:0,yaw:0,slip:0,roll:0,pitch:0,load:0,braking:false,
        cornerAssist:true,manualSlide:false,powerHold:0,leverDown:false,driftTrim:0,
        driftWidth:0,driftPower:1,counterLift:0,transfer:null,
        pitchTarget:0,rollTarget:0,heave:0,normal:1,suspension:null,
        frontSlip:0,rearSlip:0,skid:0,drifting:false,handbrake:0,pull:0,coastPull:0,wheelspin:0,slipPower:0,
        wheels:[-1,1,-1,1].map((side,i)=>({x:side*halfTrack,z:i<2?-axle:axle,angle:0,spin:0}))};
}

// Keep full parking lock available at walking pace. At road speed the
// steering angle needed for a given lateral acceleration falls with v².
export const steeringLock=v=>.62/(1+.008*v*v);
const feather=car=>unit((.75-car.driftPower)/.43)*unit((.55-car.counterLift)/.1);
const steeringInput=keys=>Number(keys('right'))-Number(keys('left'));

export function steering(car,keys,dt){
    const direction=steeringInput(keys);
    const {v,slip}=car,speed=Math.abs(v);
    // At speed there is less rack travel to cover. Close it sooner and
    // recenter faster than turn-in. The cubic keeps small taps precise.
    const fast=unit((speed-6)/20);
    const rate=(direction?12:20)+4*fast;
    car.steer=approach(car.steer,direction,rate,dt);
    const travel=car.steer*(.8+.2*car.steer*car.steer);
    const lock=steeringLock(speed)*(car.setup?.steering??100)/100;
    // Align toward the velocity during a slide. Give the driver extra
    // lock under power or rear-wheel lockup, fading out on lift-off.
    const beta=Math.atan2(slip,Math.max(3,speed));
    // At low speed the centre of the car moves sideways in a normal
    // tight turn. Only countersteer when the rear is actually sliding.
    const align=Math.max(unit((v-8)/6),unit((Math.abs(car.rearSlip)-.03)/.08));
    const moving=v>0?Math.hypot(v,slip):0;
    const assist=unit((Math.abs(beta)-.035)/.24)*unit((moving-3)/4)*align;
    // During deliberate oversteer, full keyboard lock would add to the
    // rack's own correction and swing the car into the opposite turn.
    // Steer relative to the direction of travel while the rear is loose.
    car.driftWidth=0;
    const sliding=car.manualSlide && car.drifting && !keys('stop') && !keys('reverse') && !car.leverDown;
    // Let brief gaps between steering taps survive an already feathered
    // slide. Releasing both controls from steady power should catch it now.
    const recovering=sliding && !direction && !keys('gas') && car.handbrake<.1 &&
        (!feather(car) || car.driftTrim<=.2);
    // Feathering the throttle opens the line. Sustained power gradually
    // loads up the rear tires again for a tighter, higher-angle slide.
    car.driftPower=sliding && !recovering ? unit(car.driftPower+(keys('gas')?dt:-dt*5)) : 1;
    if(!sliding || recovering)car.driftTrim=0;
    else car.driftTrim=keys('gas') ? .38 : Math.max(0,car.driftTrim-dt);
    if(car.transfer){
        // Aim across the front axle's direction of travel until the rear
        // breaks away on the new side. Unwind earlier on the wet pad.
        const {dir,flick}=car.transfer;
        const front=Math.atan2(slip+axle*car.yaw,v);
        const grip=Math.max(.5,car.surfaceGrip??1);
        const damping=.09/grip;
        // A throttle reversal starts with the rear unloaded. Use a
        // smaller steering correction than a powered handbrake tap.
        if(flick){
            car.driftWidth=.95;
            car.driftPower=0;
        }
        const aim=flick ? .10+.05*(1-grip) : .18;
        car.lock=limit(front+limit(aim*dir-damping*car.yaw,.06),.62);
    }else if(recovering){
        // Catch the rear axle's slip, including its velocity from yaw.
        // Unwind as the rear tracks again. Damping keeps the wheel from
        // continuing to countersteer as the chassis swings back.
        const rear=Math.atan2(slip-axle*car.yaw,v);
        const target=limit(1.1*rear-.04*car.yaw,.62);
        car.lock+=limit(target-car.lock,7*dt);
    }else if(car.driftTrim || (sliding && direction*beta>0)){
        const inside=-Math.sign(beta);
        const counter=Math.max(0,-inside*travel);
        // Keep turning at low speed. Unwind progressively above 28° of
        // sideslip and as yaw builds, leaving room for manual corrections.
        const slow=.11*counter*unit((13-v)/6);
        const unwind=.5*Math.abs(beta)+.12*unit((Math.abs(beta)-.49)/.2);
        // Reduce side force only for shallow slides. Restore it as yaw
        // builds so the rear can catch before a spin.
        const width=counter*feather(car);
        car.driftWidth=width*unit((.51-Math.abs(beta)-.13*Math.max(0,inside*car.yaw))/.16);
        const tight=inside*(.44+slow-unwind)+.09*travel-.1*car.yaw;
        const ease=inside*(.16-.6*Math.abs(beta))-.14*car.yaw;
        const trim=tight+(ease-tight)*width;
        // Torque cuts immediately on lift. Preserve steering over a brief
        // throttle tap, then ease back towards rolling with the slide.
        const power=unit(car.driftTrim/.25);
        car.lock=limit(beta+power*trim+(1-power)*travel*.035,.62);
    }else{
        const extra=.22*unit(8*car.load+Math.abs(car.wheelspin)/4+car.handbrake);
        const catchSlide=travel*beta<0?unit((Math.abs(beta)-.27)/.26):0;
        car.lock=limit(travel*(lock+extra*assist)*(1-.88*catchSlide)+assist*beta*.94,.62);
    }
    return assist;
}

// A short lift while countersteering unloads the rear. Get back on
// power to link the opposite slide. Shorter lifts still feather the
// throttle, and releasing both keys settles the car.
export const readyToSwitch=car=>car.counterLift>=.2-1e-6 && car.counterLift<=.45;

export function handbrake(car,keys,dt){
    const pressed=keys('handbrake');
    const tap=pressed && !car.leverDown;
    const braking=keys('stop') || keys('reverse');
    const powering=keys('gas') && !braking;
    const canLink=car.drifting && car.manualSlide && car.v>6 && car.handbrake<.1 && !car.transfer;
    const counter=canLink && !pressed && !braking && steeringInput(keys)*car.slip>0;
    const flick=counter && readyToSwitch(car);
    car.counterLift=counter && !powering && (car.driftTrim || car.counterLift) ? car.counterLift+dt : 0;
    if((tap || flick) && canLink && powering){
        car.transfer={dir:Math.sign(car.slip),time:0,held:0,flick};
    }
    if(car.transfer){
        const transfer=car.transfer;
        transfer.time+=dt;
        transfer.held=pressed ? transfer.held+dt : 0;
        const caught=car.drifting && transfer.dir*car.slip<0;
        if(caught || !powering || car.v<5 || transfer.time>1.5 || transfer.held>.24)car.transfer=null;
    }else if(tap){
        car.pull=.24;
        // Off throttle, allow time for yaw to build before the rear
        // tires grip again. A simultaneous turn and tap also needs the
        // time it takes the steering rack to wind up.
        const turn=steeringInput(keys);
        const slow=unit((17-car.v)/6);
        const windup=unit(1-2*turn*car.steer);
        car.coastPull=turn && car.v>6 ? .14*slow+.13*windup : 0;
    }
    car.leverDown=pressed;
    if(car.coastPull && (keys('gas') || keys('reverse') || keys('stop')))car.coastPull=0;
    const engaged=(pressed && !car.transfer) || car.pull>0 || car.coastPull>0;
    if(car.pull>0)car.pull=Math.max(0,car.pull-dt);
    else car.coastPull=Math.max(0,car.coastPull-dt);
    car.handbrake=approach(car.handbrake,Number(engaged),24,dt);
    return engaged;
}

// Keep assistance for brief corrections and slow turns. A sustained
// full-throttle turn at speed, or a handbrake pull, requests a slide.
export function cornerThrottle(car,keys,dt){
    const turn=steeringInput(keys)*car.steer;
    const powering=keys('gas') && !keys('stop') && !keys('reverse');
    // At 25 mph, winding up the rack adds ~0.15 s to the hold time.
    const hold=car.cornerAssist ? .31 : .1;
    const committed=powering && turn>.85 && car.v>(car.cornerAssist ? 11 : 7);
    car.powerHold=committed ? Math.min(hold,car.powerHold+dt) : 0;
    if(car.transfer || car.handbrake>.1 || car.powerHold>=hold)car.manualSlide=true;
    else if(!car.drifting && car.handbrake<.1 && Math.abs(car.rearSlip)<.1)car.manualSlide=false;
    if(!car.cornerAssist || car.manualSlide || car.v<4)return 1;
    const demand=unit((Math.abs(car.steer)-.25)/.75);
    // Let torque back in as the car straightens, even if the driver
    // released the steering key much faster than the chassis can settle.
    const lateral=unit(Math.abs(car.v*car.yaw)/9.81);
    return 1-.83*unit((car.v-4)/4)*Math.max(demand*demand,lateral);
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

export function integrate(car,keys,grade,dt){
    const throttle=Number(keys('gas'))-Number(keys('reverse'));
    const {v,slip,yaw}=car,speed=Math.abs(v);
    const grip=(car.offroad ? .55 : car.runoff ? .82 : 1)*(car.surfaceGrip??1);
    const brake=keys('stop'),opposing=throttle*v<0;
    handbrake(car,keys,dt);
    const hand=car.handbrake;
    car.braking=brake||opposing||hand>.15;
    const assist=steering(car,keys,dt);

    // Bicycle model. Each axle sees a different sideways velocity as the
    // chassis rotates. A minimum rolling speed keeps slip stable at a crawl.
    const rolling=Math.max(3,speed);
    const frontVelocity=slip+axle*yaw,rearVelocity=slip-axle*yaw;
    const cs=Math.cos(car.lock),sn=Math.sin(car.lock);
    const frontSlip=Math.atan2(frontVelocity*cs-v*sn,rolling);
    const rearSlip=Math.atan2(rearVelocity,rolling);

    // Load moves aft under power and forward under braking. Acceleration
    // and cornering share the available rubber at each axle.
    const capacity=12.4*car.normal*grip*(car.setup?.grip??100)/100;
    const rearCap=capacity*(.5+car.load);
    const frontCap=capacity-rearCap;
    // At walking pace the foot brake can hold the front axle against
    // engine torque. The parking brake still locks the driven wheels.
    const burnout=brake && throttle>0 && v>=0 && Math.hypot(v,slip)<.5 && hand<.1;
    const braking=burnout ? 0 : brake ? .8+.05*unit((18-speed)/12) : opposing ? .72 : 0;
    // Give the low gear more torque on climbs. A loose surface has
    // less lateral bite than straight-line traction. Keep both bounded
    // and let excess torque spin the rear wheels, even at walking pace.
    const climbing=unit((grade*throttle-.035)/.26)*unit((16-speed)/10);
    const torque=throttle<0 ? 4.7*unit(10+v) : 6.25*(car.setup?.power??100)/100;
    const powerScale=cornerThrottle(car,keys,dt);
    const drive=braking ? 0 : throttle*torque*(burnout ? 1.36 : (1+.34*climbing)*powerScale);
    // Reverse unloads the driven axle more than a forward start.
    const bite=car.offroad ? 1+(throttle<0 ? .79 : .53)*climbing : 1;
    const traction=rearCap*bite;
    // Increased rear slip angle leaves less longitudinal grip. Once the
    // tread breaks free, sliding rubber develops less force on both axes.
    const slide=unit((Math.abs(rearSlip)-.095)/.31);
    const spinning=unit(Math.abs(car.wheelspin)/9);
    const gripLoss=.12*spinning*(1-climbing);
    const budget=traction*(.94-gripLoss)*Math.sqrt(1-.68*slide)*(1-.66*car.driftWidth);
    // Solve the impulse needed to roll without slipping. If the combined
    // demand is too high, the surplus torque accelerates the rear wheels.
    // When grip returns their angular momentum pushes the car forward.
    const demand=drive*(1-hand);
    const spin=braking ? 0 : car.wheelspin*Math.max(0,1-1.25*hand);
    const power=limit(demand+spin/(coupling*dt),budget*(1-hand));
    const next=spin+(demand-power)*coupling*dt;
    car.wheelspin=limit(next/(1+dt*(drive?4:10)),Math.max(4,32-speed*.57));
    if(Math.abs(car.wheelspin)<.01)car.wheelspin=0;
    // Equal lateral reserves require Ff² - Fr² = frontCap² - rearCap².
    // Split the requested braking force accordingly, easing front bias
    // as the wheels turn so the driver can still steer under braking.
    const frontBrake=braking ? Math.min(.94*frontCap,(.5*braking-car.load*cs*cs/braking)*capacity) : 0;
    const frontX=burnout ? -Math.min(frontCap,power+speed/dt) : -Math.sign(v)*frontBrake;
    const rearX=power-Math.sign(v)*Math.max(braking*capacity-frontBrake,rearCap*hand*.98);
    const frontY=-Math.tanh(frontSlip*13)*Math.sqrt(Math.max(0,frontCap**2-frontX**2));
    const lateralGrip=(1-.82*hand)*(1-.4*spinning)*(1-.97*car.driftWidth)*(1-.20*feather(car));
    const rearY=-Math.tanh(rearSlip*15)*Math.sqrt(Math.max(0,rearCap**2-(rearX/bite)**2))*lateralGrip;
    const side=frontY*cs+frontX*sn;
    const longitudinal=rearX+frontX*cs-frontY*sn;
    car.load=approach(car.load,limit(longitudinal*.018,.21),9,dt);

    const drag=resistance(speed,drive,braking,car.offroad);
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
    // Frictional work per second and per kg at the rear contact patches.
    // A locked wheel slips at road speed even with zero engine torque.
    const treadSlip=(v+car.wheelspin)*Math.max(0,1-1.25*hand)-v;
    car.slipPower=Math.abs(rearX*treadSlip)+Math.abs(rearY*rearVelocity);
    car.skid=Math.max(unit((Math.hypot(v,slip)-2)/5)*Math.max(slide,hand),unit((Math.abs(car.wheelspin)-1.5)/12));
    car.drifting=drifting(car);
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
