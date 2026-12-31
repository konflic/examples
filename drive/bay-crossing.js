// Adapt the two overlapping highway traces to one shared carriageway. Keep
// the other road indices stable because levels.bin refers to them by index.
// Coordinates in the street extract are decimeters, east and south.
export function bayCrossing(streets,tags,tunnels){
    const highway='Dwight D. Eisenhower Highway';
    const starts=new Map();
    streets.forEach(([name,,,,,,x],i)=>{if(name===highway)starts.set(x,i);});
    const old=[64056,64910,43255,66037,64142,64083,66541,43723,42875,43406];
    if(![...old,66348,69319].every(x=>starts.has(x)))return;
    for(const x of old)streets[starts.get(x)]=[];
    const add=(width,one,...points)=>{
        tags[streets.push([highway,9,width,one,0,0,...points])-1]=2;
    };
    // City ramps fork before the suspension span.
    add(11,1,42875,-28547,43072,-28709,43255,-28879);
    add(11,1,43255,-28879,42966,-28673,42438,-28275);
    add(18,0,43255,-28879,43723,-29391,64520,-53860);

    // Reconnect the missing bore to the eastbound island exit and the
    // westbound on-ramp. A single tunnel keeps both directions aligned.
    tunnels.push(['Yerba Buena Tunnel',9,18,0,0,0,64520,-53860,66348,-56008]);
    // Share the island approach too. The old inbound ramp climbed directly
    // through the outbound lane before the fork, leaving a step in the road.
    streets[starts.get(66348)]=[highway,9,18,0,0,0,66348,-56008,66541,-56289,67151,-56956];
    const inbound=starts.get(69319);
    streets[inbound]=[...streets[inbound].slice(0,-4),67314,-57336,67151,-56956];

    // The eastern span leaves the playable map before reaching Oakland.
    // Complete the missing return lane with a broad turnaround over the bay.
    const index=starts.get(69223);
    if(index===undefined || !starts.has(70087))return;
    const line=streets[index],end=line.indexOf(79299,6);
    if(end<0)return;
    const out=line.slice(0,end+2);
    streets[index]=out;
    const back=[],angle=Math.atan2(out.at(-1)-out.at(-3),out.at(-2)-out.at(-4));
    const r=360,cx=out.at(-2)+r*Math.sin(angle),cz=out.at(-1)-r*Math.cos(angle);
    for(let i=0;i<=24;i++){
        const a=angle+Math.PI*(.5-i/24);
        back.push(Math.round(cx+r*Math.cos(a)),Math.round(cz+r*Math.sin(a)));
    }
    for(let i=end-2;i>=12;i-=2){
        const a=Math.atan2(out[i+3]-out[i-1],out[i+2]-out[i-2]);
        back.push(Math.round(out[i]+2*r*Math.sin(a)),Math.round(out[i+1]-2*r*Math.cos(a)));
    }
    add(15,1,...back,70087,-60370);
}
