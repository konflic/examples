// Jolt uses +Z forward and -X right. Settings follow the vehicle bench.
// Reference https://github.com/jrouwe/JoltPhysics.js/blob/main/Examples/vehicle_wheeled.html
import init from '../../vendor/jolt-physics-1.1.2/jolt-physics.wasm.js';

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
    flat.mFriction=1.15**2/1.2;
    const floor=bodies.CreateBody(flat);
    bodies.AddBody(floor.GetID(),J.EActivation_DontActivate);
    const shape=new J.OffsetCenterOfMassShape(new J.BoxShape(new J.Vec3(.91,.25,2.18)),new J.Vec3(0,-.21,0));
    const cs=new J.BodyCreationSettings(shape,new J.RVec3(0,.8,0),J.Quat.prototype.sIdentity(),J.EMotionType_Dynamic,1);
    cs.mOverrideMassProperties=J.EOverrideMassProperties_CalculateInertia;
    cs.mMassPropertiesOverride.mMass=1400;
    cs.mAllowSleeping=false;
    cs.mLinearDamping=0;
    const body=bodies.CreateBody(cs);
    bodies.AddBody(body.GetID(),J.EActivation_Activate);

    const car=new J.VehicleConstraintSettings();
    car.mMaxPitchRollAngle=.45;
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
    cfg.mTransmission.mReverseGearRatios.clear();
    cfg.mTransmission.mReverseGearRatios.push_back(-1.8);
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
    // Default constraints can deliver full lateral force with a locked
    // rear axle. Spend some of that capacity on braking or wheelspin.
    // As the locked wheel slides sideways the impulse aligns with the
    // slide, which also makes the tail catchable at a large slip angle.
    const coupling=new J.WheeledVehicleControllerCallbacksJS();
    let locked=false,powered=false,width=0;
    coupling.OnTireMaxImpulseCallback=(index,ptr,load,longGrip,latGrip,slip,angle)=>{
        if(index<2 || !(locked || powered || width))return;
        const impulse=J.wrapPointer(ptr,J.TireMaxImpulseCallbackResult);
        const recover=locked ? (angle-.25)/.45 : (angle-.16)/.24;
        const bite=locked ? .05 : .15;
        // Keep some drive available as the rear slides out on the wider
        // line. The lateral limit also covers the short lift between turns.
        const lateral=bite+(1-bite)*Math.max(0,Math.min(1,recover));
        impulse.mLateralImpulse=load*latGrip*(lateral+(.03-lateral)*width);
        if(powered)impulse.mLongitudinalImpulse=load*longGrip*(.85-.54*width);
    };
    coupling.SetWheeledVehicleController(ctrl);
    const transmission=ctrl.GetTransmission(),engine=ctrl.GetEngine();
    const wheels=tires.map((_,i)=>vehicle.GetWheel(i));
    // Three internal steps prevent alternating tire impulses from slowly
    // pulling the car to one side on a long, straight acceleration run.
    const advance=()=>world.Step(1/90,3);
    transmission.Set(1,1);
    for(let i=0;i<180;i++)advance();
    const origin=new J.RVec3(0,body.GetPosition().GetY(),0);
    const identity=new J.Quat(0,0,0,1);
    const linear=new J.Vec3(),angular=new J.Vec3(),center=new J.RVec3();
    const driveRatio=diff.mDifferentialRatio*cfg.mTransmission.mGearRatios.at(0);
    return {
        reset(v){
            linear.Set(0,0,v);
            angular.Set(0,0,0);
            bodies.SetPositionRotationAndVelocity(body.GetID(),origin,identity,linear,angular);
            vehicle.ResetWarmStart();
            transmission.Set(v<0?-1:1,1);
            engine.SetCurrentRPM(Math.abs(v)*driveRatio*30/(radius*Math.PI));
            engine.ClampRPM();
            for(const w of wheels){
                w.SetAngularVelocity(v/radius);
                w.SetRotationAngle(0);
                w.SetSteerAngle(0);
            }
        },
        sync(vx,vz,yaw){
            const omega=body.GetAngularVelocity();
            angular.Set(omega.GetX(),yaw,omega.GetZ());
            linear.Set(vx,body.GetLinearVelocity().GetY(),vz);
            body.SetAngularVelocity(angular);
            body.SetLinearVelocity(linear);
        },
        tick({gas,steer,stop,hand,grip,slide,driftWidth}){
            locked=hand;
            width=driftWidth;
            powered=slide && gas>0 && !hand && !stop;
            const p=body.GetPosition();
            if(Math.abs(p.GetX())>200||Math.abs(p.GetZ())>200){
                center.Set(0,p.GetY(),0);
                bodies.SetPosition(body.GetID(),center,J.EActivation_Activate);
            }
            floor.SetFriction((1.15*grip)**2/1.2);
            if(gas && Math.sign(gas)!==transmission.GetCurrentGear())transmission.Set(Math.sign(gas),1);
            // Line lock releases the driven axle so the rear tires can spin.
            tires[2].mMaxBrakeTorque=tires[3].mMaxBrakeTorque=stop&&gas?0:1500;
            ctrl.SetDriverInput(hand?0:Math.abs(gas),Math.max(-1,Math.min(1,steer/lock)),+stop,+hand);
            advance();
            const q=body.GetRotation(),vel=body.GetLinearVelocity();
            const rim=.5*radius*(wheels[2].GetAngularVelocity()+wheels[3].GetAngularVelocity());
            let contacts=0;
            for(const w of wheels)contacts+=+w.HasContact();
            return {x:q.GetX(),y:q.GetY(),z:q.GetZ(),w:q.GetW(),vx:vel.GetX(),vz:vel.GetZ(),
                spin:body.GetAngularVelocity().GetY(),rim,contacts};
        }
    };
}
