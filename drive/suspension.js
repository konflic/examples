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

const mode=road=>({road,travel:0,velocity:0});

// Travel is relative to the tires, velocity is in world space. Heave needs
// the road's full vertical speed on a sustained climb. For rotation, damp
// mostly against the chassis so a change of facet can't kick it into a nod.
function spring(state,road,bias,frequency,damping,follow,min,max,dt){
    const shift=road-state.road;
    const speed=shift/dt;
    const relative=clamp(follow*speed-state.velocity,-2.8,2.8);
    const acceleration=(bias-state.travel)*frequency**2+2*damping*frequency*relative;
    state.velocity+=acceleration*dt;
    const next=state.travel+state.velocity*dt-shift;
    state.travel=clamp(next,min,max);
    // At a stop, discard outward motion without injecting the speed of a
    // sudden step into the next frame.
    if(next!==state.travel)state.velocity=clamp(state.velocity,Math.min(0,speed),Math.max(0,speed));
    state.road=road;
    return state.travel;
}

// Resolve the four contact heights into bounce, pitch and roll. Opposite
// diagonal displacements are taken up by independent wheel travel.
export function suspend(car,height,dt){
    const {y,grade:pitch,roll}=playerPlane(car,height);
    const s=car.suspension??={bounce:mode(y),pitch:mode(pitch),roll:mode(roll),
        view:{grade:pitch,roll,angle:car.angle}};
    const before=s.bounce.velocity;
    car.heave=spring(s.bounce,y,0,11.8,.68,1,-.052,.076,dt);
    car.pitch=spring(s.pitch,pitch,car.pitchTarget,13.2,.8,.15,-.053,.053,dt);
    car.roll=spring(s.roll,roll,car.rollTarget,14.4,.8,.15,-.072,.072,dt);
    // Express the previous hill in the new car axes before smoothing it.
    // This keeps the horizon steady when the driver slides across a slope.
    const view=s.view,turn=car.angle-view.angle,c=Math.cos(turn),u=Math.sin(turn);
    const grade=view.grade*c+view.roll*u,camber=view.roll*c-view.grade*u;
    const blend=1-Math.exp(-dt*5.5);
    view.grade=grade+(pitch-grade)*blend;
    view.roll=camber+(roll-camber)*blend;
    view.angle=car.angle;
    // Compression increases normal force. Rebound unloads the tires as the
    // chassis crests a hill. Filter single-tick changes in the terrain mesh.
    const load=clamp((s.bounce.velocity-before)/(dt*9.81),-.22,.18);
    car.normal+=(1+load-car.normal)*(1-Math.exp(-dt*17));
}
