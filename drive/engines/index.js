// Fixed 90 Hz, SI units, front steering in radians. A flat local physics
// scene handles tires and springs while Bay Drive owns world position,
// hills and collisions. Feed the corrected velocities back every tick.
import {wheelAngle,halfTrack} from '../dynamics.js';
import {dt,rearAxle} from './raycast.js';
import {create} from './rapier.js';

export async function createEngine(){
    let solver=await create();
    // Rapier's local +Z points forward. Positive yaw turns toward +X.
    let sin=0,cos=1,spin=0;
    return {
        step({gas=0,steer=0,stop=false,hand=false,grip=1,bite=1,v=0,u=0,yaw=0,reset=false,contactMask=15}={}){
            if(reset){
                sin=spin=0;cos=1;
                solver.reset();
            }
            // While the car is free of the terrain, keep the same world
            // momentum even as its local axes turn. Pedals only spin or
            // lock the wheels. Resume the local tire solver on touchdown.
            if(!contactMask){
                const c=Math.cos(yaw*dt),s=Math.sin(yaw*dt);
                const forward=v*c+u*s;
                spin=rearAxle(0,{gas,stop,hand,grip,bite,v,u,yaw,sin,cos,spin}).wheelspin;
                return {v:forward,u:u*c-v*s,yaw,rim:hand?0:forward+spin,traction:0,contacts:0};
            }
            solver.sync(v*sin+u*cos,v*cos-u*sin,yaw);
            const angles=[wheelAngle(steer,-halfTrack),wheelAngle(steer,halfTrack)];
            const out=solver.tick({gas,angles,stop,hand,grip,bite,v,u,yaw,sin,cos,spin,contactMask});
            const {x,y,z,w,vx,vz,traction,contacts}=out;
            // Use the horizontal projection of the nose, not the pitched
            // body axes, so suspension travel cannot add speed or slip.
            const fx=2*(x*z+w*y),fz=1-2*(x*x+y*y),len=Math.hypot(fx,fz);
            sin=fx/len;cos=fz/len;
            spin=out.wheelspin;
            const forward=vx*sin+vz*cos;
            return {v:forward,u:vx*cos-vz*sin,yaw:out.spin,rim:hand?0:forward+spin,traction,contacts};
        },
        dispose(){
            solver?.dispose?.();
            solver=null;
        }
    };
}
