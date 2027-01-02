export const wetGrip=.55;

// Keep the WebAssembly runtime out of the location picker.
export async function vehicle(){
    const [{createEngine},{solver}]=await Promise.all([import('./engines/index.js'),import('./vehicle.js')]);
    const engine=await createEngine();
    // Validate the runtime before starting the drive.
    // The regular solver resets wheel history on its first car step.
    try{
        const probe=engine.step({v:0,u:0,yaw:0,reset:true});
        if(!Number.isFinite(probe.v+probe.u+probe.yaw+probe.rim+probe.traction))throw Error('Vehicle initialization failed');
    }catch(error){
        engine.dispose();
        throw error;
    }
    return {id:'rapier',solve:solver(engine),dispose:()=>engine.dispose()};
}
