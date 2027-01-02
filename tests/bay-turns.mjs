import assert from 'node:assert/strict';

globalThis.location={search:'?city=proving&station=4'};
const {World}=await import('../drive/world.js');
const {spawn,drive}=await import('../drive/roads.js');
const {vehicle}=await import('../drive/physics.js');
const {Run}=await import('../drive/practice.js');
const context=new Proxy({},{get:(target,k)=>target[k]??(()=>{})});
globalThis.document={createElement:()=>({getContext:()=>context})};
const world=new World();
await world.loadCircuit();
const {roads,drivingHeight:height}=world;
const engine=await vehicle();
const mph=.44704,dt=1/90,tau=2*Math.PI;

// Drive a complete circle on the dry skidpad. Pulse W to hold speed
// without writing to the velocity or overriding the steering rack.
function circle(speed,sign){
    const target=speed*mph;
    const turn=sign>0?'right':'left';
    const x=120-sign*Math.max(4,target**2/9.81);
    const car=Object.assign(spawn(roads,120,145,0),{x,z:145,angle:0,v:target,solve:engine.solve});
    const outside=car.wheels[sign>0?0:1];
    const panel=new Run(3);
    // Half the stock tire's 250 mm width in drive/tools/car.py.
    const edge=-sign*.125;
    let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
    let distance=0,time=0,curve=0;
    for(let i=0;i<3600;i++){
        const before=car.angle+Math.atan2(car.slip,car.v);
        const gas=Math.hypot(car.v,car.slip)<target;
        const keys=k=>k===turn || (gas && k==='gas');
        assert(!drive(car,keys,roads,height,dt));
        panel.step(car,keys,false);
        assert.equal(car.surfaceGrip,1);
        assert(!car.drifting && car.contactMask===15);
        if(i<90)continue; // let yaw rate and tire slip settle
        const v=Math.hypot(car.v,car.slip);
        assert(Math.abs(v-target)<.15,'could not hold test speed');
        time+=dt;
        distance+=v*dt;
        curve+=sign*(car.angle+Math.atan2(car.slip,car.v)-before);

        const c=Math.cos(car.angle),s=Math.sin(car.angle);
        const x=car.x+outside.x*c-outside.z*s+edge*Math.cos(car.angle+outside.angle);
        const z=car.z+outside.x*s+outside.z*c+edge*Math.sin(car.angle+outside.angle);
        minX=Math.min(minX,x);maxX=Math.max(maxX,x);
        minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z);
        if(curve>=tau){
            assert(Math.abs((maxX-minX)-(maxZ-minZ))<.2,'oval path');
            const curb=(maxX-minX+maxZ-minZ)/4,radius=distance/curve;
            assert(Math.abs(panel.turn.center-radius)<.02*radius,'center readout');
            assert(Math.abs(panel.turn.outer-curb)<.02*curb,'tire readout');
            panel.step(car,keys,true);
            assert.equal(panel.turn,null);
            return {curb,radius,speed:distance/time};
        }
    }
    assert.fail('incomplete lap');
}

try{
    // Mustang GT Fastback reference measurements and sources are in
    // drive/tools/vehicle-bench/README.md. Ford quotes a diameter.
    for(const speed of [2,10,20,30,40,47]){
        const left=circle(speed,-1),right=circle(speed,1);
        assert(Math.abs(left.curb-right.curb)<.05,'asymmetric steering');
        for(const m of [left,right]){
            const g=m.speed**2/(9.81*m.radius);
            if(speed===2)assert(Math.abs(m.curb-11.5/2)<.1,'parking circle');
            if(speed>=20)assert(Math.abs(g-.99)<.05,'dry cornering grip');
            console.log(speed,'mph',m===left?'left':'right','center radius',m.radius.toFixed(2),'m, outside tire',
                m.curb.toFixed(2),'m, lateral acceleration',g.toFixed(2),'g');
        }
    }
}finally{
    engine.dispose();
}
