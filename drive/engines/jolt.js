// Jolt uses +Z forward and -X right. The separate terrain suspension handles road heights.
// Reference https://github.com/jrouwe/JoltPhysics.js/blob/main/Examples/vehicle_wheeled.html
import {axle,halfTrack,radius} from '../dynamics.js';
import init from '../../vendor/jolt-physics-1.1.2/jolt-physics.wasm.js';

export const dt=1/90;
// Substep the tire constraints to keep the two driven wheels in sync.
const mass=1400,steps=3,gear=1.3,roadFriction=1.15**2/1.2;

const unit=x=>Math.max(0,Math.min(1,x));

// Start losing adhesion at 3.7° of rear slip, reaching full sliding
// friction at 10°. Wheelspin alone cannot start a slide. Once sliding,
// both rear tires must still overspeed the road to carry it through zero
// sideslip. No timer or handbrake latch keeps the rear loose.
function rearScrub(previous,v,angle,spin,coasting){
    const lateral=unit((angle-.065)/.11);
    const spinning=unit((spin/Math.max(8,v)-.24)/.28);
    const scrub=Math.max(lateral,Math.min(previous,spinning))*unit((v-4)/4);
    return coasting ? Math.min(scrub,unit((spin-2)/6)) : scrub;
}

export async function create(){
    // Separate WASM heap per engine. Resets reuse the car and all native vectors.
    const J=await init();
    const settings=new J.JoltSettings();
    settings.mMaxBodies=32;
    settings.mMaxBodyPairs=64;
    settings.mMaxContactConstraints=64;
    const pairs=new J.ObjectLayerPairFilterTable(2);
    pairs.EnableCollision(0,1);
    const layers=new J.BroadPhaseLayerInterfaceTable(2,2);
    for(let i=0;i<2;++i)layers.MapObjectToBroadPhaseLayer(i,new J.BroadPhaseLayer(i));
    settings.mBroadPhaseLayerInterface=layers;
    settings.mObjectLayerPairFilter=pairs;
    settings.mObjectVsBroadPhaseLayerFilter=new J.ObjectVsBroadPhaseLayerFilterTable(layers,2,pairs,2);
    const world=new J.JoltInterface(settings);
    const sys=world.GetPhysicsSystem(),bodies=sys.GetBodyInterface();
    sys.SetGravity(new J.Vec3(0,-9.81,0));

    const road=new J.PlaneShape(new J.Plane(new J.Vec3(0,1,0),0),null,1e5);
    const flat=new J.BodyCreationSettings(road,new J.RVec3(0,0,0),J.Quat.prototype.sIdentity(),J.EMotionType_Static,0);
    // Jolt geometric mean of surface and tread, with default tread peak 1.2.
    flat.mFriction=roadFriction;
    const floor=bodies.CreateBody(flat);
    bodies.AddBody(floor.GetID(),J.EActivation_DontActivate);
    const shape=new J.OffsetCenterOfMassShape(new J.BoxShape(new J.Vec3(.91,.25,2.18)),new J.Vec3(0,-.21,0));
    const cs=new J.BodyCreationSettings(shape,new J.RVec3(0,.8,0),J.Quat.prototype.sIdentity(),J.EMotionType_Dynamic,1);
    cs.mOverrideMassProperties=J.EOverrideMassProperties_CalculateInertia;
    cs.mMassPropertiesOverride.mMass=mass;
    cs.mAllowSleeping=false;
    cs.mLinearDamping=0;
    const body=bodies.CreateBody(cs);
    bodies.AddBody(body.GetID(),J.EActivation_Activate);

    const car=new J.VehicleConstraintSettings();
    car.mMaxPitchRollAngle=.45;
    const tires=[];
    for(let i=0;i<4;i++){
        const w=new J.WheelSettingsWV();
        w.mPosition=new J.Vec3(i%2?-halfTrack:halfTrack,-.13,i<2?axle:-axle);
        w.mMaxSteerAngle=0;
        w.mRadius=radius;
        w.mWidth=.235;
        // A rolling tire can transmit static friction at zero slip. Without
        // it, the two driven tires stutter independently during takeoff.
        w.mLongitudinalFriction.Clear();
        w.mLongitudinalFriction.AddPoint(0,1);
        w.mLongitudinalFriction.AddPoint(.06,1.2);
        w.mLongitudinalFriction.AddPoint(.2,1);
        // The lateral curve takes degrees. Retain more grip at the rear
        // past the peak so countersteering can arrest a slide.
        w.mLateralFriction.Clear();
        w.mLateralFriction.AddPoint(0,.32);
        w.mLateralFriction.AddPoint(1.4,1.2);
        w.mLateralFriction.AddPoint(20,i<2?1:1.15);
        w.mInertia=1.5;
        w.mAngularDamping=.05;
        w.mSuspensionMinLength=.16;
        w.mSuspensionMaxLength=.36;
        w.mSuspensionSpring.mFrequency=1.9;
        w.mSuspensionSpring.mDamping=.72;
        w.mMaxBrakeTorque=i<2?3000:1500;
        w.mMaxHandBrakeTorque=i<2?0:9000;
        car.mWheels.push_back(w);
        tires.push(w);
    }
    for(const axle of [0,2]){
        const bar=new J.VehicleAntiRollBar();
        bar.mLeftWheel=axle;
        bar.mRightWheel=axle+1;
        car.mAntiRollBars.push_back(bar);
    }
    const cfg=new J.WheeledVehicleControllerSettings();
    car.mController=cfg;
    const diff=new J.VehicleDifferentialSettings();
    diff.mLeftWheel=2;
    diff.mRightWheel=3;
    diff.mLimitedSlipRatio=1.4;
    diff.mEngineTorqueRatio=1;
    cfg.mDifferentials.push_back(diff);
    // One fixed ratio, with torque tapering near redline.
    // Near-zero idle removes automatic creep during the settling phase.
    cfg.mTransmission.mMode=J.ETransmissionMode_Manual;
    cfg.mTransmission.mGearRatios.clear();
    cfg.mTransmission.mGearRatios.push_back(gear);
    cfg.mTransmission.mReverseGearRatios.clear();
    cfg.mTransmission.mReverseGearRatios.push_back(-gear);
    cfg.mEngine.mMaxRPM=7000;
    cfg.mEngine.mMinRPM=.01;
    cfg.mEngine.mAngularDamping=.03;
    cfg.mEngine.mInertia=.12;
    cfg.mEngine.mNormalizedTorque.Clear();
    cfg.mEngine.mNormalizedTorque.AddPoint(0,1);
    cfg.mEngine.mNormalizedTorque.AddPoint(.8,1);
    cfg.mEngine.mNormalizedTorque.AddPoint(1,0);
    const driveRatio=diff.mDifferentialRatio*gear;
    cfg.mEngine.mMaxTorque=8750*radius/driveRatio;
    const vehicle=new J.VehicleConstraint(body,car);
    vehicle.SetVehicleCollisionTester(new J.VehicleCollisionTesterRay(1));
    sys.AddConstraint(vehicle);
    sys.AddStepListener(new J.VehicleConstraintStepListener(vehicle));
    const ctrl=J.castObject(vehicle.GetController(),J.WheeledVehicleController);
    const transmission=ctrl.GetTransmission(),engine=ctrl.GetEngine();
    const wheels=tires.map((_,i)=>vehicle.GetWheel(i));
    // Jolt tests against the local plane. A wheel over a crest may have
    // left the actual road, so it must transmit neither torque nor side force.
    let contact=15,locked=false,braking=false,powered=false,scrub=0,rearAngle=0;
    const friction=new J.WheeledVehicleControllerCallbacksJS();
    friction.OnTireMaxImpulseCallback=(index,ptr,load,longGrip,latGrip,slip,angle)=>{
        if(!(contact & 1<<index)){
            const result=J.wrapPointer(ptr,J.TireMaxImpulseCallbackResult);
            result.mLongitudinalImpulse=result.mLateralImpulse=0;
        }else if(index<2 && !braking && !(contact&12)){
            // Until the rear touches down, let the unpowered front wheels
            // freewheel. Spinning up just one at touchdown yaws the car.
            // Chassis drag still applies, as do steering and service brakes.
            const result=J.wrapPointer(ptr,J.TireMaxImpulseCallbackResult);
            result.mLongitudinalImpulse=0;
            // Build lateral force progressively on a glancing nose contact.
            // Full static grip here pivots the chassis about one tire.
            result.mLateralImpulse*=Math.min(1,Math.abs(angle)/.14);
        }else if(locked && index>=2){
            // A locked tire skids along its travel direction. Divide the
            // available friction between braking and resisting sideslip.
            const result=J.wrapPointer(ptr,J.TireMaxImpulseCallbackResult);
            result.mLongitudinalImpulse=load*longGrip*Math.cos(angle);
            result.mLateralImpulse=load*latGrip*Math.sin(angle);
        }else if(scrub && index>=2 && !braking){
            // Jolt supplies separate longitudinal and lateral limits, the
            // unsigned slip ratio and tire angle (radians). Blend towards
            // sliding grip. A spinning tire provides little side force at
            // shallow angles, but can still support a tighter, deeper drift.
            const result=J.wrapPointer(ptr,J.TireMaxImpulseCallbackResult);
            const lateral=Math.sin(angle)**4;
            const longitudinal=Math.max(.01,Math.min(.032,slip**4*.001));
            const share=lateral/(lateral+longitudinal);
            const thrust=powered ? .72/(1+Math.min(slip,2)*.25) : .12;
            const rolling=powered ? 0 : unit(1.25-slip*.72);
            result.mLongitudinalImpulse*=1-scrub*(1-thrust);
            result.mLateralImpulse*=1-scrub*(1-share)*(1-rolling);
        }else if(index<2 && !locked && angle>.12 && (scrub || rearAngle>.065)){
            // Fall off beyond the peak so a heavily scrubbing front axle
            // doesn't keep pivoting the car when the driver lifts off.
            const result=J.wrapPointer(ptr,J.TireMaxImpulseCallbackResult);
            result.mLateralImpulse*=1-Math.min(.42,(angle-.12)*.72);
        }
    };
    friction.SetWheeledVehicleController(ctrl);
    const advance=()=>world.Step(dt,steps);
    transmission.Set(1,1);
    for(let i=0;i<180;i++)advance();
    // Reset the whole settled suspension and drivetrain, including warm
    // start impulses, without rebuilding the WASM world at each restart.
    const settled=new J.StateRecorderImpl();
    sys.SaveState(settled);
    const linear=new J.Vec3(),angular=new J.Vec3(),center=new J.RVec3();
    function matchDrive(v,yaw){
        engine.SetCurrentRPM(Math.abs(v)*driveRatio*30/(radius*Math.PI));
        engine.ClampRPM();
        wheels[2].SetAngularVelocity((v+halfTrack*yaw)/radius);
        wheels[3].SetAngularVelocity((v-halfTrack*yaw)/radius);
    }
    return {
        reset(v){
            contact=15;scrub=0;
            settled.Rewind();
            if(!sys.RestoreState(settled))throw Error('Failed to restore Jolt vehicle');
            transmission.Set(v<0?-1:1,1);
            matchDrive(v,0);
            for(let i=0;i<2;i++)wheels[i].SetAngularVelocity(v/radius);
        },
        sync(vx,vz,yaw){
            const omega=body.GetAngularVelocity();
            angular.Set(omega.GetX(),yaw,omega.GetZ());
            linear.Set(vx,body.GetLinearVelocity().GetY(),vz);
            body.SetAngularVelocity(angular);
            body.SetLinearVelocity(linear);
        },
        lift(){contact=0;scrub=0;},
        tick({gas,angles,stop,hand,grip,surface,contactMask,v,u,yaw}){
            // Match tread speed at touchdown. Unloaded tires must not
            // store a launch impulse while the actual road falls away.
            const landed=contactMask & ~contact;
            // Both driven wheels share the differential and engine inertia.
            if((landed & 12) && !hand)matchDrive(v,yaw);
            for(let i=0;i<2;i++)if(landed & 1<<i){
                wheels[i].SetAngularVelocity((v+(i%2?-1:1)*halfTrack*yaw)/radius);
            }
            contact=contactMask;
            locked=hand;
            braking=stop;
            powered=gas>0 && !stop;
            const coasting=!powered && !hand;
            if(v>4 && !stop && (contact&12)===12){
                rearAngle=Math.abs(Math.atan2(u-axle*yaw,v));
                const left=radius*wheels[2].GetAngularVelocity()-v-halfTrack*yaw;
                const right=radius*wheels[3].GetAngularVelocity()-v+halfTrack*yaw;
                scrub=rearScrub(scrub,v,rearAngle,Math.min(left,right),coasting);
            }else rearAngle=scrub=0;
            // Throttle lift dissipates excess tread speed through engine
            // braking instead of converting it into a forward surge.
            engine.mAngularDamping=.03+(coasting ? scrub*2.3 : 0);
            const p=body.GetPosition();
            if(Math.abs(p.GetX())>200||Math.abs(p.GetZ())>200){
                center.Set(0,p.GetY(),0);
                bodies.SetPosition(body.GetID(),center,J.EActivation_Activate);
            }
            floor.SetFriction(roadFriction*(grip*surface)**2);
            if(gas && Math.sign(gas)!==transmission.GetCurrentGear())transmission.Set(Math.sign(gas),1);
            for(let i=0;i<2;i++)tires[i].mMaxSteerAngle=Math.abs(angles[i]);
            // Line lock releases the driven axle so the rear tires can spin.
            tires[2].mMaxBrakeTorque=tires[3].mMaxBrakeTorque=stop&&gas?0:1500;
            ctrl.SetDriverInput(hand?0:Math.abs(gas),Math.sign(angles[0]),+stop,+hand);
            advance();
            const q=body.GetRotation(),vel=body.GetLinearVelocity();
            const tread=wheels.map(w=>radius*w.GetAngularVelocity());
            const rim=.5*(tread[2]+tread[3]);
            let contacts=0,traction=0;
            for(let i=0;i<4;i++)if((contact & 1<<i) && wheels[i].HasContact()){
                contacts++;
                if(i>=2)traction+=wheels[i].GetLongitudinalLambda()*steps/(mass*dt);
            }
            return {x:q.GetX(),y:q.GetY(),z:q.GetZ(),w:q.GetW(),vx:vel.GetX(),vz:vel.GetZ(),
                spin:body.GetAngularVelocity().GetY(),rim,tread,traction,contacts,scrub};
        }
    };
}
