// Fixed 90 Hz, SI units, front steering in radians. A flat local physics
// scene handles tires and springs while Bay Drive owns world position,
// hills and collisions. Feed the corrected velocities back every tick.
export async function createEngine(id){
    let solver;
    switch(id){
        case 'cannon': solver=(await import('./cannon.js')).create();break;
        case 'rapier': solver=await (await import('./rapier.js')).create();break;
        case 'jolt': solver=await (await import('./jolt.js')).create();break;
        default: throw Error('Unknown vehicle engine: '+id);
    }
    // Local +Z points forward in each engine. Positive yaw turns toward
    // +X in Cannon and Rapier. Jolt's right wheels are on the -X side.
    const right=id==='jolt'?-1:1;
    let sin=0,cos=1;
    return {
        poweredWheelspin:id==='jolt',
        step({gas=0,steer=0,stop=false,hand=false,driftWidth=0,slide=false,transfer=false,grip=1,v,u,yaw,reset=false}={}){
            if(reset){
                sin=0;cos=1;
                solver.reset(v??0);
            }
            if(v!==undefined){
                const side=(u??0)*right;
                solver.sync(v*sin+side*cos,v*cos-side*sin,(yaw??0)*right);
            }
            const {x,y,z,w,vx,vz,spin,rim,contacts}=solver.tick({gas,steer,stop,hand,driftWidth,slide,transfer,grip,v,u,yaw});
            // Use the horizontal projection of the nose, not the pitched
            // body axes, so suspension travel cannot add speed or slip.
            const fx=2*(x*z+w*y),fz=1-2*(x*x+y*y),len=Math.hypot(fx,fz);
            sin=fx/len;cos=fz/len;
            return {v:vx*sin+vz*cos,u:right*(vx*cos-vz*sin),yaw:right*spin,rim,contacts};
        },
        dispose(){
            solver?.dispose?.();
            // The Jolt instance owns its entire WASM heap. Release the
            // closure even if the caller hangs on to the old controller.
            solver=null;
        }
    };
}
