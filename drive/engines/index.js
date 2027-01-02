// Fixed 90 Hz, SI units, front steering in radians.
import {wheelAngle,halfTrack} from '../dynamics.js';
import {create,dt} from './rapier.js';

export async function createEngine(){
    let solver=await create();
    // Rapier's local +Z points forward. Positive yaw turns toward +X.
    let sin=0,cos=1;
    return {
        step({gas=0,steer=0,stop=false,hand=false,grip=1,surface=1,v=0,u=0,yaw=0,reset=false,contactMask=15}={}){
            if(reset){
                sin=0;cos=1;
                solver.reset();
            }
            // While the car is free of the terrain, keep the same world
            // momentum even as its local axes turn.
            if(!contactMask){
                const c=Math.cos(yaw*dt),s=Math.sin(yaw*dt);
                return {v:v*c+u*s,u:u*c-v*s,yaw,traction:0,contacts:0};
            }
            solver.sync(v*sin+u*cos,v*cos-u*sin,yaw);
            const angles=[wheelAngle(steer,-halfTrack),wheelAngle(steer,halfTrack)];
            const out=solver.tick({gas,angles,stop,hand,grip,surface,contactMask});
            const {y,w,vx,vz,traction,contacts}=out;
            sin=2*w*y;cos=1-2*y*y;
            return {v:vx*sin+vz*cos,u:vx*cos-vz*sin,yaw:out.spin,traction,contacts};
        },
        dispose(){
            solver?.dispose();
            solver=null;
        }
    };
}
