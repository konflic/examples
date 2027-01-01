import {vehicle,wetGrip} from './physics.js';
import {drive,network,spawn} from './roads.js';

const dt=1/90, mph=.44704, degrees=180/Math.PI;
const flat=()=>2;
const gas=k=>k==='gas',stop=k=>k==='stop';
const fullRight=k=>k==='gas'||k==='right';

// Open-loop inputs, no driving AI or teleporting during a measurement.
// Use a separate flat strip so the player's tune, cones, current speed
// and tire history cannot affect the comparison.
export async function measure(id){
    const engine=await vehicle(id);
    const roads=network([['Test surface',2,150,1,0,0,0,1000,0,-4500]]);
    const start=(speed=0,grip=1)=>Object.assign(spawn(roads,0,0,0),{
        solve:engine.solve,v:speed*mph,surfaceGrip:grip
    });
    function launch(){
        const car=start();
        for(let i=1;i<=15*90;i++){
            drive(car,gas,roads,flat,dt);
            if(car.v>=60*mph)return i*dt;
        }
        return null;
    }
    function brake(grip){
        const car=start(70,grip);
        for(let i=0;i<12*90;i++){
            drive(car,stop,roads,flat,dt);
            if(Math.hypot(car.v,car.slip)<.05)return -car.z;
        }
        return null;
    }
    // Measure the forward space used by the car centre. A sliding car
    // can point down the side street while still travelling straight.
    function corner(assisted){
        const car=start(20);
        car.cornerAssist=assisted;
        for(let i=0;i<8*90;i++){
            drive(car,fullRight,roads,flat,dt);
            if(car.angle+Math.atan2(car.slip,car.v)>=Math.PI/2)return -car.z;
        }
        return null;
    }
    try{
        const acceleration=launch(),dry=brake(1),wet=brake(wetGrip);
        const car=start(40),samples=[0];
        let turn=null,reversal=null;
        for(let i=0;i<162;i++){
            const command=i<36?'right':i<72?'left':'';
            drive(car,k=>k===command,roads,flat,dt);
            const yaw=car.yaw*degrees;
            samples.push(yaw);
            if(i<36 && turn===null && yaw>=10)turn=(i+1)*dt;
            if(i>=36 && reversal===null && samples[36]>0 && yaw<=0)reversal=(i-35)*dt;
        }
        return {acceleration,dry,wet,turn,reversal,samples,assisted:corner(true),manual:corner(false)};
    }finally{
        engine.dispose?.();
    }
}
