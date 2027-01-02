import {World,Body,Box,Vec3,RaycastVehicle} from '../../vendor/cannon-es-0.20.0/cannon-es.js';
import {axle,halfTrack,radius} from '../dynamics.js';
import {commands,rearAxle,dt} from './raycast.js';

export function create(){
    const world=new World({gravity:new Vec3(0,-9.81,0)});
    const floor=new Body({shape:new Box(new Vec3(400,1,400)),position:new Vec3(0,-1,0)});
    world.addBody(floor);
    const body=new Body({mass:1400,shape:new Box(new Vec3(.9,.32,2.18)),
        position:new Vec3(0,.62,0),linearDamping:0});
    const car=new RaycastVehicle({chassisBody:body,indexRightAxis:0,indexUpAxis:1,indexForwardAxis:2});
    for(const z of [axle,-axle])for(const x of [-halfTrack,halfTrack]){
        car.addWheel({chassisConnectionPointLocal:new Vec3(x,0,z),directionLocal:new Vec3(0,-1,0),
            axleLocal:new Vec3(-1,0,0),radius,suspensionRestLength:.32,
            suspensionStiffness:30,dampingRelaxation:3.2,dampingCompression:2.4,
            maxSuspensionTravel:.23,frictionSlip:1.15,rollInfluence:.5});
    }
    car.addToWorld(world);
    for(let i=0;i<180;i++)world.step(dt);
    const height=body.position.y,tires=car.wheelInfos;
    return {
        reset(){
            body.quaternion.set(0,0,0,1);
            body.position.set(0,height,0);
            body.velocity.setZero();
            body.angularVelocity.setZero();
            body.updateInertiaWorld(true);
            for(const w of tires){
                w.rotation=w.deltaRotation=0;
                w.suspensionForce=1400*9.81/4;
            }
        },
        sync(vx,vz,yaw){
            body.velocity.x=vx;body.velocity.z=vz;
            body.angularVelocity.y=yaw;
        },
        tick(input){
            const p=body.position;
            if(Math.abs(p.x)>200||Math.abs(p.z)>200)p.x=p.z=0;
            const rear=rearAxle(tires[2].suspensionForce+tires[3].suspensionForce,input);
            const {impulse,traction,wheelspin}=rear;
            body.applyImpulse(new Vec3(impulse.x,0,impulse.z),new Vec3(0,-p.y,0));
            for(let i=0;i<4;i++){
                const w=tires[i];
                const {steer,brake,mu}=commands(i,w.suspensionForce,input,rear);
                if(i<2)car.setSteeringValue(steer,i);
                w.frictionSlip=mu;
                car.setBrake(brake,i);
            }
            world.step(dt);
            const {x,y,z,w}=body.quaternion;
            return {x,y,z,w,vx:body.velocity.x,vz:body.velocity.z,spin:body.angularVelocity.y,
                traction,wheelspin,contacts:car.numWheelsOnGround};
        }
    };
}
