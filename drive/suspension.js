import {axle,halfTrack} from './dynamics.js';

const clamp=(x,low,high)=>Math.max(low,Math.min(high,x));
const mode=road=>({road,travel:0,velocity:0});

// A moving spring seat drives each mode. Velocity is in world space,
// travel is relative to the contact plane. Limit the damper impulse at
// sharp terrain seams and shed outward velocity at the bump stops.
function spring(state,road,bias,frequency,damping,min,max,dt){
    const shift=road-state.road;
    const relative=clamp(shift/dt-state.velocity,-2.8,2.8);
    const acceleration=(bias-state.travel)*frequency**2+2*damping*frequency*relative;
    state.velocity+=acceleration*dt;
    const next=state.travel+state.velocity*dt-shift;
    state.travel=clamp(next,min,max);
    if(next!==state.travel)state.velocity=shift/dt;
    state.road=road;
    return state.travel;
}

// Resolve the four contact heights into bounce, pitch and roll. Opposite
// diagonal displacements are taken up by independent wheel travel.
export function suspend(car,height,dt){
    const dx=Math.sin(car.angle),dz=-Math.cos(car.angle);
    const h=w=>height(car.x-w.z*dx-w.x*dz,car.z-w.z*dz+w.x*dx,car);
    const [a,b,c,d]=car.wheels.map(h);
    const y=(a+b+c+d)*.25;
    const pitch=Math.atan((a+b-c-d)/(4*axle));
    const roll=Math.atan((b+d-a-c)/(4*halfTrack));
    const s=car.suspension??={bounce:mode(y),pitch:mode(pitch),roll:mode(roll)};
    const before=s.bounce.velocity;
    car.heave=spring(s.bounce,y,0,11.8,.56,-.052,.076,dt);
    car.pitch=spring(s.pitch,pitch,car.pitchTarget,13.2,.62,-.053,.053,dt);
    car.roll=spring(s.roll,roll,car.rollTarget,14.4,.61,-.072,.072,dt);
    // Compression increases normal force. Rebound unloads the tires as the
    // chassis crests a hill. Filter single-tick changes in the terrain mesh.
    const load=clamp((s.bounce.velocity-before)/(dt*9.81),-.22,.18);
    car.normal+=(1+load-car.normal)*(1-Math.exp(-dt*17));
}
