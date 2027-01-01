const hz=90;
const idle={gas:0,steer:0,stop:false,hand:false};
const abs=Math.abs;

export async function test(make){
    const results={};
    let step;
    const run=(n,command={})=>{
        const values=[];
        const keys={...idle,...command};
        for(let i=0;i<n;i++){
            const p=step(keys);
            if(!Number.isFinite(p.v+p.u+p.yaw+p.rim+p.contacts))throw Error('Non-finite telemetry');
            values.push(p);
        }
        return values;
    };
    const prepare=async()=>{
        step=await make();
        for(let i=0;i<8*hz;i++)if(step({...idle,gas:1}).v>=15)return;
        throw Error('Failed to reach 15 m/s');
    };
    const slide=p=>Math.atan2(abs(p.u),Math.max(1,p.v))*180/Math.PI;
    const peakSlide=trace=>Math.max(...trace.map(slide));
    const peakSlip=trace=>Math.max(...trace.map(p=>abs(p.rim-p.v)));
    step=await make();
    results.launch=run(3*hz,{gas:1}).at(-1).v;
    await prepare();
    const braking=run(4*hz,{stop:true});
    const stopped=braking.findIndex(p=>abs(p.v)<.15);
    results.stopMeters=stopped<0?null:braking.slice(0,stopped).reduce((s,p)=>s+p.v/hz,0);
    step=await make();
    const burn=run(2*hz,{stop:true,gas:1});
    results.heldSpeed=burn.at(-1).v;
    results.heldSpin=burn.at(-1).rim-burn.at(-1).v;
    await prepare();
    const curve=run(135,{gas:1,steer:.13});
    results.powerAngle=peakSlide(curve);
    results.powerSpin=peakSlip(curve);
    results.minContacts=Math.min(...curve.map(p=>p.contacts));
    // Measure lift-off separately from a short handbrake pull. A car can
    // recover from the latter but continue rotating after a powered turn.
    const coast=run(2*hz).at(-1);
    results.powerCoastAngle=slide(coast);
    results.powerCoastYaw=abs(coast.yaw);
    await prepare();
    run(27,{steer:.11});
    const lock=run(27,{steer:.11,hand:true});
    results.lockedRim=abs(lock.at(-1).rim);
    const exit=run(54,{gas:1});
    results.handAngle=peakSlide(lock.concat(exit));
    results.handSpin=peakSlip(exit.slice(18));
    results.handCoastAngle=peakSlide(run(180).slice(-9));
    step=await make();
    const batch=()=>{
        run(270,{gas:1});run(180,{stop:true});run(90);
    };
    for(let i=0;i<4;i++)batch();
    const timing=[];
    for(let i=0;i<9;i++){
        const start=performance.now();
        batch();
        timing.push((performance.now()-start)*1000/540);
    }
    results.stepMicros=timing.sort((a,b)=>a-b)[4];
    return Object.fromEntries(Object.entries(results).map(([k,v])=>[k,v===null?v:Number(v.toFixed(2))]));
}
