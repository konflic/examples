// The menu can read a preference without starting a physics world.
export const engines={bay:'Bay Drive',jolt:'Jolt',rapier:'Rapier',cannon:'Cannon-es'};
export const wetGrip=.55;
const key='bay-drive.physics.v1';
export function preference(){
    try{
        const id=localStorage.getItem(key);
        if(Object.hasOwn(engines,id))return id;
    }catch{}
    return 'bay';
}
export function remember(id){
    try{localStorage.setItem(key,id);}catch{}
}
export function engineOptions(select,id){
    for(const [value,name] of Object.entries(engines))select.add(new Option(name,value,false,id===value));
}

// The native model has no extra runtime. Each third-party world is created
// on demand. A controller outlives a car reset but never another selection.
export async function vehicle(id){
    if(id==='bay')return {id};
    if(!Object.hasOwn(engines,id))throw Error('Unknown vehicle controller');
    const [{createEngine},{solver}]=await Promise.all([import('./engines/index.js'),import('./vehicle.js')]);
    const engine=await createEngine(id);
    // Validate the runtime before changing the player's active controller.
    // The regular solver resets wheel history on its first car step.
    try{
        const probe=engine.step({v:0,u:0,yaw:0,reset:true});
        if(!Number.isFinite(probe.v+probe.u+probe.yaw+probe.rim))throw Error('Vehicle initialization failed');
    }catch(error){
        engine.dispose();
        throw error;
    }
    return {id,poweredWheelspin:engine.poweredWheelspin,solve:solver(engine),dispose:()=>engine.dispose()};
}
