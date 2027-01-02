import R from '../../vendor/rapier3d-compat-0.21.0/rapier.js';
import {axle,halfTrack,radius} from '../dynamics.js';
import {commands,rearAxle,dt} from './raycast.js';

const ready=R.init();
export async function create(){
    await ready;
    const world=new R.World({x:0,y:-9.81,z:0});
    world.timestep=dt;
    world.createCollider(R.ColliderDesc.cuboid(400,1,400).setTranslation(0,-1,0));
    const body=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(0,.62,0).setCanSleep(false));
    world.createCollider(R.ColliderDesc.cuboid(.9,.32,2.18).setMass(1400),body);
    const car=world.createVehicleController(body);
    car.indexUpAxis=1;
    car.setIndexForwardAxis=2;
    let i=0;
    for(const z of [axle,-axle])for(const x of [-halfTrack,halfTrack]){
        car.addWheel({x,y:0,z},{x:0,y:-1,z:0},{x:-1,y:0,z:0},.32,radius);
        car.setWheelSuspensionStiffness(i,30);
        car.setWheelSuspensionRelaxation(i,3.2);
        car.setWheelSuspensionCompression(i,2.4);
        car.setWheelMaxSuspensionTravel(i,.23);
        car.setWheelFrictionSlip(i,1.15);
        i++;
    }
    function advance(){
        car.updateVehicle(dt,R.QueryFilterFlags.EXCLUDE_DYNAMIC);
        world.step();
    }
    for(let j=0;j<180;j++)advance();
    const height=body.translation().y;
    let fresh=true;
    return {
        reset(){
            body.setRotation({x:0,y:0,z:0,w:1},true);
            body.setTranslation({x:0,y:height,z:0},true);
            body.setLinvel({x:0,y:0,z:0},true);
            body.setAngvel({x:0,y:0,z:0},true);
            fresh=true;
        },
        sync(vx,vz,yaw){
            const omega=body.angvel();
            body.setLinvel({x:vx,y:body.linvel().y,z:vz},true);
            body.setAngvel({x:omega.x,y:yaw,z:omega.z},true);
        },
        tick(input){
            const p=body.translation();
            if(Math.abs(p.x)>200||Math.abs(p.z)>200)body.setTranslation({x:0,y:p.y,z:0},true);
            const loadAt=i=>!(input.contactMask & (1<<i)) ? 0 : fresh?1400*9.81/4:car.wheelSuspensionForce(i);
            const rear=rearAxle(loadAt(2)+loadAt(3),input);
            const {impulse,traction,wheelspin}=rear;
            const center=body.translation();
            body.applyImpulseAtPoint(impulse,{x:center.x,y:0,z:center.z},true);
            for(let i=0;i<4;i++){
                const {steer,brake,mu}=commands(i,loadAt(i),input,rear);
                if(i<2)car.setWheelSteering(i,steer);
                car.setWheelFrictionSlip(i,mu);
                car.setWheelBrake(i,brake);
            }
            fresh=false;
            advance();
            const {x,y,z,w}=body.rotation(),v=body.linvel();
            let contacts=0;
            for(let i=0;i<4;i++)if(input.contactMask & (1<<i))contacts+=+car.wheelIsInContact(i);
            return {x,y,z,w,vx:v.x,vz:v.z,spin:body.angvel().y,traction,wheelspin,contacts};
        },
        dispose:()=>world.free()
    };
}
