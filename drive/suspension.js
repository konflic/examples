import {axle,halfTrack} from './dynamics.js';

const clamp=(x,low,high)=>Math.max(low,Math.min(high,x));

// Fit a plane through the four tire patches. Limit body roll over gutters
// and allow the individual wheels to take up small changes at a crest.
export function contact(car,model,height,dx=car.dx,dz=car.dz){
    const {x,z}=car,{axle,track}=model;
    const h=(u,v)=>height(x+u*dx-v*dz,z+u*dz+v*dx,car);
    const a=h(-axle,-track),b=h(-axle,track),c=h(axle,-track),d=h(axle,track);
    const grade=clamp((c+d-a-b)/(4*axle),-.43,.43);
    const maxRoll=model.maxRoll??.098;
    const camber=clamp((b+d-a-c)/(4*track),-maxRoll,maxRoll);
    const y=Math.max((a+b+c+d)*.25,h(0,0)-.074,
        a+axle*grade+track*camber-.075,b+axle*grade-track*camber-.075,
        c-axle*grade+track*camber-.075,d-axle*grade-track*camber-.075);
    return {y,grade,camber,tires:[a,b,c,d]};
}

const player={axle,track:halfTrack,maxRoll:.36};
export function playerPlane(car,height,dx=Math.sin(car.angle),dz=-Math.cos(car.angle)){
    const fit=contact(car,player,height,dx,dz);
    const grade=Math.atan(fit.grade),roll=Math.atan(fit.camber*Math.cos(grade));
    return {y:fit.y,grade,roll};
}

const gravity=9.81, droop=.095, compression=.072;
const mode=road=>({road,travel:0,velocity:0});

// Heights of the chassis datum that would put each contact patch exactly
// on the mesh. Use the same YXZ rotation as the model, including in flight.
export function supports(car,height,pitch,roll){
    const dx=Math.sin(car.angle),dz=-Math.cos(car.angle);
    const cg=Math.cos(pitch),sg=Math.sin(pitch),cr=Math.cos(roll),sr=Math.sin(roll);
    function support(forward,right){
        const u=forward*cg-right*sr*sg,v=right*cr;
        return height(car.x+u*dx-v*dz,car.z+u*dz+v*dx,car)-forward*sg-right*sr*cg;
    }
    const tires=car.wheels.map(w=>support(-w.z,w.x));
    let floor=Math.max(...tires)-compression;
    for(const end of [-2.32,2.32]){
        for(const x of [-halfTrack,0,halfTrack])floor=Math.max(floor,support(end,x)-.09);
    }
    return {tires,floor,up:cg*cr};
}

// Angular modes store world angular velocity. During free flight the
// ground below must have no influence on the attitude of the chassis.
function tilt(state,road,bias,frequency,air,dt){
    const shift=road-state.road;
    if(air){
        state.velocity=clamp(state.velocity,-.42,.42)*Math.exp(-2*dt);
    }else{
        const relative=clamp(.15*shift/dt-state.velocity,-2.8,2.8);
        state.velocity+=((bias-state.travel)*frequency**2+1.6*frequency*relative)*dt;
        state.velocity=clamp(state.velocity,-1.85,1.85);
    }
    const next=state.travel+state.velocity*dt-shift;
    // Allow time to rotate onto a landing slope instead of snapping to it.
    state.travel=clamp(road+next,-.51,.51)-road;
    state.road=road;
    return state.travel;
}

function init(car,fit){
    const {y,grade,roll}=fit;
    const velocity=car.v*Math.tan(grade)+car.slip*Math.tan(roll)/Math.cos(grade);
    car.verticalSpeed=velocity;
    car.bodyY=y;
    return {bounce:{road:y,velocity},pitch:mode(grade),roll:mode(roll),
        view:{grade,roll,angle:car.angle}};
}

// Vertical motion uses world metres. Each spring supports a quarter of
// the weight at rest and can push, but never pull the car down a hill.
export function suspend(car,height,dt){
    const fit=playerPlane(car,height);
    const {y,grade:pitch,roll}=fit;
    const s=car.suspension??=init(car,fit);
    const air=car.airborne;
    car.pitch=tilt(s.pitch,pitch,car.pitchTarget,13.2,air,dt);
    car.roll=tilt(s.roll,roll,car.rollTarget,14.4,air,dt);
    const {tires,floor,up}=supports(car,height,pitch+car.pitch,roll+car.roll);
    const before=car.verticalSpeed;
    // Sample the tangent across both axles. Differencing the highest
    // point under a bumper would turn a mesh seam into a launch ramp.
    const roadSpeed=car.v*Math.tan(pitch)+car.slip*Math.tan(roll)/Math.cos(pitch);
    let support=0;
    for(let i=0;i<4;i++){
        const w=car.wheels[i];
        if(w.grounded){
            const previous=w.support??tires[i];
            const relative=clamp((tires[i]-previous)/dt-before,-2.8,2.8);
            const travel=clamp(previous-car.bodyY,-droop,compression);
            support+=Math.max(0,gravity*(1+travel/droop)+15*relative)*.25;
        }
        w.support=tires[i];
    }
    const acceleration=support-gravity;
    car.bodyY+=dt*(before+.5*acceleration*dt);
    car.verticalSpeed+=acceleration*dt;
    car.heave=clamp(car.bodyY-y,-compression,droop);
    // A hard landing can use all the travel in one tick. Resolve the
    // remaining displacement at the bump stops and absorb closing speed
    // relative to the landing surface, including on a downhill slope.
    const bottomed=car.bodyY<floor;
    if(bottomed){
        car.bodyY=floor;
        if(car.verticalSpeed<roadSpeed){
            const impact=roadSpeed-car.verticalSpeed;
            car.verticalSpeed=roadSpeed+(air?Math.min(1.05,Math.max(0,impact-2)*.12):0);
        }
    }
    const ceiling=car.road?.tunnel ? 5.6 : car.garage && car.level<2 ? 4.46 : Infinity;
    if(car.bodyY>y+ceiling-1.6){
        car.bodyY=Math.max(floor,y+ceiling-1.6);
        car.verticalSpeed=Math.min(roadSpeed,car.verticalSpeed);
    }

    let mask=0;
    for(let i=0;i<4;i++){
        const w=car.wheels[i],delta=tires[i]-car.bodyY;
        w.grounded=delta>=-droop;
        w.travel=clamp(delta*up,-droop,compression);
        if(w.grounded)mask|=1<<i;
    }
    // Discard free-spinning tread speed on contact. It must not trigger
    // a skid or a burst of tire noise on a straight landing.
    if(!(car.contactMask&12) && (mask&12))car.wheelspin=0;
    car.contactMask=mask;
    // A nose or tail strike also starts landing. Restore angular damping
    // even if the bumper holds the closest wheel clear for a few ticks.
    car.airborne=mask===0 && !bottomed;
    car.airTime=car.airborne ? car.airTime+dt : 0;
    car.landingSpeed=air && !car.airborne ? Math.max(0,roadSpeed-before) : 0;
    car.altitude=Math.max(0,car.bodyY-y);
    s.bounce.velocity=car.verticalSpeed;
    s.bounce.road=y;
    s.grade=pitch;s.camber=roll;
    if(!(mask&12)){
        car.skid=car.slipPower=car.rearSlip=0;
        car.drifting=false;
    }
    if(!(mask&3))car.frontSlip=0;
    const load=clamp((car.verticalSpeed-before)/(dt*gravity),-.22,.18);
    car.normal+=(1+load-car.normal)*(1-Math.exp(-dt*17));

    // Express the previous hill in the new car axes before smoothing it.
    const view=s.view,turn=car.angle-view.angle,c=Math.cos(turn),u=Math.sin(turn);
    const grade=view.grade*c+view.roll*u,camber=view.roll*c-view.grade*u;
    const blend=1-Math.exp(-dt*5.5);
    view.grade=grade+((car.airborne?pitch+car.pitch:pitch)-grade)*blend;
    view.roll=camber+((car.airborne?roll+car.roll:roll)-camber)*blend;
    view.angle=car.angle;
}
