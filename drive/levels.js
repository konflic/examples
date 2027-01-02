import {approaches,extendDecks,separate,sinkTunnels} from './grades.js';
import {sanFrancisco} from './cities.js';
import {bayCrossing} from './bay-crossing.js';
import {clamp,key,cell,index,network,collisionBottom} from './roads.js';
import {locateGarage,garageHeight,garages} from './garages.js';

// Keep an explicit profile per road. Terrain samples alone cannot distinguish
// a bridge, a ramp and the street underneath.
export function profiles(roads,ground){
    const nodes=new Map(),edges=[],deck=roads.all.filter(s=>s.layer);
    const id=(x,z)=>x*10*200000+z*10;
    function node(x,z,layer){
        const k=id(x,z);
        if(nodes.has(k))return nodes.get(k);
        const base=ground(x,z);
        const n={x,z,base,y:base+8+5*Math.max(0,layer-1),links:[]};
        nodes.set(k,n);
        return n;
    }
    for(const s of deck){
        const n=Math.ceil(s.len/12);
        const landing=s.bay?ground(s.X,s.Z):0;
        s.nodes=[];s.step=s.len/n;
        for(let i=0;i<=n;i++){
            const t=i*s.step,x=i===n?s.X:s.x+s.dx*t,z=i===n?s.Z:s.z+s.dz*t;
            const p=node(x,z,s.layer);
            if(s.bore)p.bore=true;
            else p.deck=true;
            if(s.bay){
                const u=t/s.len;
                p.y=27+(landing-27)*u+19*Math.sin(Math.PI*u);
                p.fixed=true;
            }
            if(s.tunnel && !s.bore){
                const d=s.from+t;
                const dip=s.name==='Yerba Buena Tunnel'?0:Math.min(10,d*.15,(s.total-d)*.15);
                p.y=s.first+(s.last-s.first)*d/s.total-dip;
                p.fixed=true;
            }
            if(i){
                const a=s.nodes.at(-1);
                a.links.push(p);p.links.push(a);edges.push([a,p,s.step]);
            }
            s.nodes.push(p);
        }
    }
    for(const s of roads.all)if(!s.layer){
        for(const k of [id(s.x,s.z),id(s.X,s.Z)]){
            const p=nodes.get(k);
            if(p){p.fixed=true;p.y=p.base;}
        }
    }
    for(const p of nodes.values())if(p.links.length===1 && !p.fixed){
        p.fixed=true;p.y=p.base;
    }
    sinkTunnels(nodes);
    // Propagate grades from surface connections across splits and merges.
    for(let i=0;i<32;i++){
        for(const [a,b,d] of edges){
            if(!b.fixed)b.y=Math.min(b.y,a.y+d*.123);
            if(!a.fixed)a.y=Math.min(a.y,b.y+d*.123);
        }
        for(const n of nodes.values())if(!n.fixed){
            const avg=n.links.reduce((sum,p)=>sum+p.y,0)/n.links.length;
            n.y+=.21*(avg-n.y);
        }
    }
    separate(roads,nodes,ground);
    for(const s of deck){
        // Blend the whole road cross-section into the rendered terrain at
        // landings. Using just the center sample leaves steps on hillsides.
        s.elevation=(t,side=0)=>{
            const u=clamp(t/s.step,0,s.nodes.length-1);
            const i=Math.min(s.nodes.length-2,Math.floor(u));
            const a=s.nodes[i],b=s.nodes[i+1],f=u-i;
            const y=a.y+(b.y-a.y)*f;
            if(s.tunnel || s.bay)return y;
            const clearance=(a.y-a.base)*(1-f)+(b.y-b.base)*f;
            if(clearance>=3)return y;
            const x=a.x+(b.x-a.x)*f-s.dz*side,z=a.z+(b.z-a.z)*f+s.dx*side;
            const land=ground(x,z),blend=clamp(clearance/3,0,1);
            return land+Math.max(0,clearance+(y-land-clearance)*blend);
        };
    }
    roads.barriers=new Map();
    roads.barrier=(x,z,X,Z,r,y,Y=y,top=1)=>{
        index(roads.barriers,{x,z,X,Z,r,y,Y,top},x,z,X,Z,4);
    };
    roads.locate=car=>{
        if(locateGarage(car))return true;
        const g=garages.find(g=>Math.abs(car.x-g.x+28)<10 && (car.z-g.z)*g.side>=24 &&
            (car.z-g.z)*g.side<g.depth-4);
        if(!g)return false;
        car.offroad=false;car.road=g;car.y=ground(car.x,car.z);
        return true;
    };
    roads.boundaries=(car,segment)=>boundaries(roads,car,segment);
    return (x,z,a)=>{
        if(a?.garage)return garageHeight(a.garage,x,z,a.level);
        const s=a?.road||a?.path?.s;
        if(!s?.layer)return ground(x,z);
        const t=(x-s.x)*s.dx+(z-s.z)*s.dz;
        const u=clamp(t,0,s.len);
        const end=s.nodes[u===0?0:s.nodes.length-1];
        if(t!==u && end.fixed && end.y===end.base && !s.tunnel)return ground(x,z);
        return s.elevation(u,(z-s.z)*s.dx-(x-s.x)*s.dz);
    };
}

export function prepare(streets,[bridges,tunnels,rail,links=[],extra={}],ground){
    streets=streets.slice();
    const tags={...bridges};
    tunnels=tunnels.slice();
    if(sanFrancisco)bayCrossing(streets,tags,tunnels);
    links=links.slice();
    for(const [i,level] of Object.entries(extra)){
        if(level>0)tags[i]=level;
        else {links.push(streets[i]);streets[i]=[];}
    }
    extendDecks(streets,tags);
    const original=streets.length+tunnels.length;
    tunnels.push(...approaches(streets,tags,links));
    for(const line of tunnels)tags[streets.push(line)-1]=-1;
    const roads=network(streets,tags);
    roads.rail=rail;
    roads.tracks=new Map();
    for(const [route,points] of rail)for(let i=1;i<points.length;i++){
        const a=points[i-1],b=points[i];
        index(roads.tracks,[route,[a,b]],...a,...b,10);
    }
    roads.onTrack=(x,z,r)=>{
        const local=roads.tracks.get(key(cell(x),cell(z)));
        if(!local)return false;
        for(const [,[a,b]] of local){
            const dx=b[0]-a[0],dz=b[1]-a[1];
            const t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1);
            if((x-a[0]-dx*t)**2+(z-a[1]-dz*t)**2<r*r)return true;
        }
        return false;
    };
    const bores=tunnels.map(()=>[]),offset=streets.length-tunnels.length;
    for(const s of roads.all)if(s.layer<0)bores[s.street-offset].push(s);
    for(const parts of bores){
        if(!parts.length)continue;
        const first=ground(parts[0].x,parts[0].z),last=ground(parts.at(-1).X,parts.at(-1).Z);
        const total=parts.reduce((sum,s)=>sum+s.len,0);
        let start=0;
        for(const s of parts){
            Object.assign(s,{first,last,total,from:start,tunnel:true,bore:s.street>=original});
            start+=s.len;
        }
    }
    return roads;
}

export function boundaries(roads,car,segment){
    // Enclosed levels keep their walls even if the wheels lift off a ramp.
    // Testing a tall tunnel wall against a street above it would block traffic.
    const bottom=car.garage || car.road?.tunnel ? car.y : collisionBottom(car);
    for(const b of roads.barriers?.get(key(cell(car.x),cell(car.z)))||[]){
        const dx=b.X-b.x,dz=b.Z-b.z;
        const t=clamp(((car.x-b.x)*dx+(car.z-b.z)*dz)/(dx*dx+dz*dz||1),0,1);
        const y=b.y+(b.Y-b.y)*t;
        if(bottom>=y-1.6 && bottom<=y+b.top)segment(b.x,b.z,b.X,b.Z,b.r);
    }
}

// Cut the terrain only around the portals. Streets crossing the buried
// part of a bore keep their original surface and their own traffic.
export function cutPortals(c,streets,ground){
    // Decoration and shadow passes may leave a translucent fill style.
    // Always erase with a fully opaque brush, including at the tile seams.
    c.save();c.globalAlpha=1;c.fillStyle='#000';c.globalCompositeOperation='destination-out';
    for(const s of streets)if(s.tunnel || s.bay){
        c.save();c.translate(s.x,s.z);c.rotate(Math.atan2(s.dz,s.dx));
        if(s.bay){
            // The final few metres of deck touch the hillside across the
            // portal. Keep the terrain out of the approach lane.
            c.fillRect(s.len-12,-s.w/2,12.1,s.w);
        }else{
            // Cut up to the roof, not a whole extra 12 m road segment.
            // Sample across the bore too, as the hillside can be oblique.
            const count=Math.ceil(s.w),w=s.w/count;
            for(let i=0;i<s.nodes.length-1;i++){
                const p=s.nodes[i],q=s.nodes[i+1];
                if(Math.min(p.base-p.y,q.base-q.y)>12)continue;
                const n=Math.ceil(s.step),size=s.step/n;
                for(let j=0;j<n;j++){
                    const d=(j+.5)*size,t=i*s.step+d,y=s.elevation(t);
                    for(let k=0;k<count;k++){
                        const b=(k+.5)*w-s.w/2;
                        if(ground(p.x+s.dx*d-s.dz*b,p.z+s.dz*d+s.dx*b)>y+6.05)continue;
                        c.fillRect(t-size/2-.14,b-w/2-.12,size+.28,w+.24);
                    }
                }
            }
        }
        c.restore();
    }
    c.restore();
}
