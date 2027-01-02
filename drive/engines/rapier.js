import R from '../../vendor/rapier3d-compat-0.21.0/rapier.js';
import {axle,halfTrack,radius} from '../dynamics.js';

export const dt=1/90;
const mass=1400,motorForce=8750;
const ready=R.init();
export async function create(){
    await ready;
    const world=new R.World({x:0,y:-9.81,z:0});
    world.timestep=dt;
    world.createCollider(R.ColliderDesc.cuboid(400,1,400).setTranslation(0,-1,0));
    // The local plane solves horizontal motion and yaw. City suspension
    // already handles pitch, roll and flight on the actual road surface.
    const body=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(0,.62,0)
        .enabledRotations(false,true,false).setCanSleep(false));
    world.createCollider(R.ColliderDesc.cuboid(.9,.32,2.18).setMass(mass),body);
    const car=world.createVehicleController(body);
    car.indexUpAxis=1;
    car.setIndexForwardAxis=2;
    // Leave Rapier's springs, damping, travel and tire settings intact.
    // These softer springs need room for about 42 cm of static sag.
    for(const z of [axle,-axle])for(const x of [-halfTrack,halfTrack]){
        car.addWheel({x,y:0,z},{x:0,y:-1,z:0},{x:-1,y:0,z:0},.68,radius);
    }
    const stock=car.wheelFrictionSlip(0);
    const rolling=car.wheelSideFrictionStiffness(0);
    function advance(){
        car.updateVehicle(dt,R.QueryFilterFlags.EXCLUDE_DYNAMIC);
        world.step();
    }
    for(let j=0;j<180;j++)advance();
    const height=body.translation().y;
    return {
        reset(){
            body.setRotation({x:0,y:0,z:0,w:1},true);
            body.setTranslation({x:0,y:height,z:0},true);
            body.setLinvel({x:0,y:0,z:0},true);
            body.setAngvel({x:0,y:0,z:0},true);
        },
        sync(vx,vz,yaw){
            body.setLinvel({x:vx,y:body.linvel().y,z:vz},true);
            body.setAngvel({x:0,y:yaw,z:0},true);
        },
        tick({gas,angles,stop,hand,grip,surface,contactMask}){
            const p=body.translation();
            if(Math.abs(p.x)>200||Math.abs(p.z)>200)body.setTranslation({x:0,y:p.y,z:0},true);
            for(let i=0;i<4;i++){
                const rear=i>=2,down=!!(contactMask & (1<<i));
                const brake=stop ? (rear?2800:5100) : hand && rear ? 3400 : 0;
                if(!rear)car.setWheelSteering(i,angles[i]);
                car.setWheelEngineForce(i,down && rear && !stop && !hand ? gas*motorForce/2 : 0);
                car.setWheelBrake(i,down ? brake*dt*surface*grip : 0);
                const friction=down?Math.fround(stock*surface*grip):0;
                if(car.wheelFrictionSlip(i)!==friction)car.setWheelFrictionSlip(i,friction);
                // A handbrake locks only the rear axle, only while held.
                const side=rear && hand?0:rolling;
                if(car.wheelSideFrictionStiffness(i)!==side)car.setWheelSideFrictionStiffness(i,side);
            }
            advance();
            const {x,y,z,w}=body.rotation(),v=body.linvel();
            let contacts=0;
            for(let i=0;i<4;i++)if(contactMask & (1<<i))contacts+=+car.wheelIsInContact(i);
            const traction=(car.wheelForwardImpulse(2)+car.wheelForwardImpulse(3))/(mass*dt);
            return {x,y,z,w,vx:v.x,vz:v.z,spin:body.angvel().y,traction,contacts};
        },
        dispose:()=>world.free()
    };
}
