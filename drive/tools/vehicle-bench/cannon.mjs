import {World,Body,Box,Vec3,RaycastVehicle} from 'cannon-es';

export async function make(){
    const world=new World({gravity:new Vec3(0,-9.81,0)});
    const floor=new Body({shape:new Box(new Vec3(20000,1,20000)),position:new Vec3(0,-1,0)});
    world.addBody(floor);
    const chassis=new Body({mass:1400,shape:new Box(new Vec3(.9,.32,2.18)),position:new Vec3(0,.62,0)});
    const car=new RaycastVehicle({chassisBody:chassis,indexRightAxis:0,indexUpAxis:1,indexForwardAxis:2});
    for(const z of [1.39,-1.39])for(const x of [-.92,.92]){
        car.addWheel({chassisConnectionPointLocal:new Vec3(x,0,z),directionLocal:new Vec3(0,-1,0),
            axleLocal:new Vec3(-1,0,0),radius:.36,suspensionRestLength:.32,
            suspensionStiffness:30,dampingRelaxation:3.2,dampingCompression:2.4,
            maxSuspensionTravel:.23,frictionSlip:1.15,rollInfluence:.5});
    }
    car.addToWorld(world);
    const dt=1/90;
    for(let i=0;i<180;i++)world.step(dt);
    const angle=()=>.5*(car.wheelInfos[2].rotation+car.wheelInfos[3].rotation);
    return ({gas,steer,stop,hand})=>{
        const old=angle();
        for(let i=0;i<4;i++){
            const rear=i>=2;
            if(!rear)car.setSteeringValue(steer,i);
            car.applyEngineForce(rear && !hand ? -gas*4375 : 0,i);
            car.setBrake((rear?hand||(stop&&!gas):stop)?6000*dt:0,i);
        }
        world.step(dt);
        const speed=chassis.vectorToLocalFrame(chassis.velocity);
        return {v:speed.z,u:speed.x,yaw:chassis.angularVelocity.y,
            rim:-(angle()-old)*.36/dt,contacts:car.numWheelsOnGround};
    };
}
