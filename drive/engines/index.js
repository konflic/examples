// Fixed 90 Hz, SI units, front steering in radians.
import {wheelAngle,halfTrack} from '../dynamics.js';
import {create,dt} from './jolt.js';

export async function createEngine(){
    let solver=await create();
    // Jolt's local +Z points forward and -X points right.
    let sin=0,cos=1;
    return {
        step({gas=0,steer=0,stop=false,hand=false,grip=1,surface=1,v=0,u=0,yaw=0,reset=false,contactMask=15}={}){
            if(reset){
                sin=0;cos=1;
                solver.reset(v);
            }
            // While the car is free of the terrain, keep the same world
            // momentum even as its local axes turn.
            if(!contactMask){
                solver.lift();
                const c=Math.cos(yaw*dt),s=Math.sin(yaw*dt);
                return {v:v*c+u*s,u:u*c-v*s,yaw,rim:v,traction:0,contacts:0};
            }
            solver.sync(v*sin-u*cos,v*cos+u*sin,-yaw);
            const angles=[wheelAngle(steer,-halfTrack),wheelAngle(steer,halfTrack)];
            const out=solver.tick({gas,angles,stop,hand,grip,surface,contactMask,v,u,yaw});
            // Project the nose onto the ground before resolving the updated
            // velocities so a pitching chassis cannot add lateral speed.
            const {x,y,z,w,vx,vz,traction,rim,tread,contacts,scrub}=out;
            const fx=2*(x*z+w*y),fz=1-2*(x*x+y*y),len=Math.hypot(fx,fz);
            sin=fx/len;cos=fz/len;
            return {v:vx*sin+vz*cos,u:vz*sin-vx*cos,yaw:-out.spin,traction,rim,tread,contacts,scrub};
        },
        dispose(){
            // Release the private Jolt WASM instance and all its native objects.
            solver=null;
        }
    };
}
