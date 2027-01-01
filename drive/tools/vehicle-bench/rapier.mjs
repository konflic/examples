import R from '@dimforge/rapier3d-compat';
const ready=R.init();
export async function make(){
    await ready;
    const world=new R.World({x:0,y:-9.81,z:0});
    const dt=world.timestep=1/90;
    world.createCollider(R.ColliderDesc.cuboid(20000,1,20000).setTranslation(0,-1,0));
    const body=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(0,.62,0));
    world.createCollider(R.ColliderDesc.cuboid(.9,.32,2.18).setMass(1400),body);
    const car=world.createVehicleController(body);
    car.indexUpAxis=1;
    car.setIndexForwardAxis=2;
    let i=0;
    for(const z of [1.39,-1.39])for(const x of [-.92,.92]){
        car.addWheel({x,y:0,z},{x:0,y:-1,z:0},{x:-1,y:0,z:0},.32,.36);
        car.setWheelSuspensionStiffness(i,30);
        car.setWheelSuspensionRelaxation(i,3.2);
        car.setWheelSuspensionCompression(i,2.4);
        car.setWheelMaxSuspensionTravel(i,.23);
        car.setWheelFrictionSlip(i,1.15);
        i++;
    }
    const tick=()=>{car.updateVehicle(dt,R.QueryFilterFlags.EXCLUDE_DYNAMIC);world.step()};
    for(let i=0;i<180;i++)tick();
    const angle=()=>.5*(car.wheelRotation(2)+car.wheelRotation(3));
    return ({gas,steer,stop,hand})=>{
        const old=angle();
        for(let i=0;i<4;i++){
            const rear=i>=2;
            if(!rear)car.setWheelSteering(i,steer);
            car.setWheelEngineForce(i,rear && !hand?gas*4375:0);
            car.setWheelBrake(i,(rear?hand||(stop&&!gas):stop)?6000*dt:0);
        }
        tick();
        const {x,y,z,w}=body.rotation(),V=body.linvel();
        const v=2*(x*z+w*y)*V.x+2*(y*z-w*x)*V.y+(1-2*(x*x+y*y))*V.z;
        const u=(1-2*(y*y+z*z))*V.x+2*(x*y+w*z)*V.y+2*(x*z-w*y)*V.z;
        return {v,u,yaw:body.angvel().y,rim:(angle()-old)*.36/dt,contacts:[0,1,2,3].filter(i=>car.wheelIsInContact(i)).length};
    };
}
