// Isolated Jolt Physics 1.1.2 experiment. +Z forward, -X right. SI units.
// Reference https://github.com/jrouwe/JoltPhysics.js/blob/main/Examples/vehicle_wheeled.html
import init from 'jolt-physics';

export async function make(combined=false){
    // Separate WASM heap per run, so abandoning a trial frees the whole world.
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
    flat.mFriction=1.15**2/1.2;
    bodies.AddBody(bodies.CreateBody(flat).GetID(),J.EActivation_DontActivate);
    const shape=new J.OffsetCenterOfMassShape(new J.BoxShape(new J.Vec3(.91,.25,2.18)),new J.Vec3(0,-.21,0));
    const cs=new J.BodyCreationSettings(shape,new J.RVec3(0,.8,0),J.Quat.prototype.sIdentity(),J.EMotionType_Dynamic,1);
    cs.mOverrideMassProperties=J.EOverrideMassProperties_CalculateInertia;
    cs.mMassPropertiesOverride.mMass=1400;
    cs.mAllowSleeping=false;
    cs.mLinearDamping=.01;
    const body=bodies.CreateBody(cs);
    bodies.AddBody(body.GetID(),J.EActivation_Activate);

    const car=new J.VehicleConstraintSettings();
    const tires=[],radius=.36,lock=.62;
    for(let i=0;i<4;i++){
        const w=new J.WheelSettingsWV();
        w.mPosition=new J.Vec3(i%2?-.92:.92,-.13,i<2?1.39:-1.39);
        w.mMaxSteerAngle=i<2?lock:0;
        w.mRadius=radius;
        w.mWidth=.235;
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
    // Single fixed ratio and flat motor torque below redline for the 8750 N test.
    // Near-zero idle removes automatic creep during the settling phase.
    cfg.mTransmission.mMode=J.ETransmissionMode_Manual;
    cfg.mTransmission.mGearRatios.clear();
    cfg.mTransmission.mGearRatios.push_back(1.8);
    cfg.mEngine.mMaxRPM=7000;
    cfg.mEngine.mMinRPM=.01;
    cfg.mEngine.mAngularDamping=.03;
    cfg.mEngine.mInertia=.12;
    cfg.mEngine.mNormalizedTorque.Clear();
    cfg.mEngine.mNormalizedTorque.AddPoint(0,1);
    cfg.mEngine.mNormalizedTorque.AddPoint(.8,1);
    cfg.mEngine.mNormalizedTorque.AddPoint(1,0);
    cfg.mEngine.mMaxTorque=8750*radius/(diff.mDifferentialRatio*cfg.mTransmission.mGearRatios.at(0));
    const vehicle=new J.VehicleConstraint(body,car);
    vehicle.SetVehicleCollisionTester(new J.VehicleCollisionTesterRay(1));
    sys.AddConstraint(vehicle);
    sys.AddStepListener(new J.VehicleConstraintStepListener(vehicle));
    const ctrl=J.castObject(vehicle.GetController(),J.WheeledVehicleController);
    if(combined){
        // Arcade combined slip, blending independent and coupled impulse limits.
        // The Jolt defaults let longitudinal and lateral constraints saturate independently.
        const coupling=new J.WheeledVehicleControllerCallbacksJS();
        coupling.OnTireMaxImpulseCallback=(index,ptr,load,longGrip,latGrip,slip,angle)=>{
            const impulse=J.wrapPointer(ptr,J.TireMaxImpulseCallbackResult);
            const sx=slip/.1,sy=Math.tan(angle)/.06;
            const force=Math.hypot(sx,sy);
            if(force>1){
                const kx=.65,ky=.36;
                impulse.mLongitudinalImpulse=load*longGrip*(kx+(1-kx)*sx/force);
                impulse.mLateralImpulse=load*latGrip*(ky+(1-ky)*sy/force);
            }
        };
        coupling.SetWheeledVehicleController(ctrl);
    }
    ctrl.GetTransmission().Set(1,1);
    const wheels=tires.map((_,i)=>vehicle.GetWheel(i));
    const dt=1/90;
    for(let i=0;i<90;i++)world.Step(dt,1);

    return function step({gas=0,steer=0,stop=false,hand=false}={}){
        // Front line lock: keep the front brakes on, let the driven wheels run.
        tires[2].mMaxBrakeTorque=tires[3].mMaxBrakeTorque=stop&&gas?0:1500;
        ctrl.SetDriverInput(hand?0:+gas,Math.max(-1,Math.min(1,steer/lock)),+stop,+hand);
        world.Step(dt,1);
        const q=body.GetRotation();
        const x=2*(q.GetX()*q.GetZ()+q.GetW()*q.GetY());
        const z=1-2*(q.GetX()**2+q.GetY()**2),len=Math.hypot(x,z);
        const vel=body.GetLinearVelocity(),vx=vel.GetX(),vz=vel.GetZ();
        const v=(x*vx+z*vz)/len,u=(x*vz-z*vx)/len;
        const yaw=-body.GetAngularVelocity().GetY();
        const rim=.5*radius*(wheels[2].GetAngularVelocity()+wheels[3].GetAngularVelocity());
        const contacts=wheels.reduce((n,w)=>n+Number(w.HasContact()),0);
        return {v,u,yaw,rim,contacts};
    }
}
