import {hand} from './cities.js';
import {cell,key,index,SIZE} from './roads.js';
import {facadeDistance} from './trees.js';

const goods=new Map(),items=new Map(),access=new Map();

// Keep small objects off service lanes, paths, tracks and garage openings.
export function loadLayout(ways,fixtures,shops){
    for(const p of ways){
        if(!['drive','path','rail'].includes(p[0]))continue;
        const radius=p[0]==='drive'?2.4:p[0]==='rail'?1.65:1.04;
        for(let i=3;i<p.length;i+=2){
            const x=p[i-2],z=p[i-1],u=p[i]-x,v=p[i+1]-z;
            index(access,{x,z,u,v,radius},x,z,p[i],p[i+1],6);
        }
    }
    for(const [kind,x,z] of fixtures){
        if(kind==='access')index(access,{x,z,u:0,v:0,radius:3.3},x,z,x,z,8);
        else index(items,{kind,x,z},x,z,x,z,14);
    }
    for(const [sign,x,z] of shops)index(goods,{sign,x,z},x,z,x,z,22);
}

export function shopAt(x,z,reach){
    let best=reach*reach,result;
    for(const p of goods.get(key(cell(x),cell(z)))||[]){
        const d=(p.x-x)**2+(p.z-z)**2;
        if(d<best){result=p.sign;best=d;}
    }
    return result;
}

export function blocksAccess(x,z,r){
    for(const p of access.get(key(cell(x),cell(z)))||[]){
        const u=x-p.x,v=z-p.z;
        const t=Math.max(0,Math.min(1,(p.u*u+p.v*v)/(p.u**2+p.v**2||1)));
        if((u-t*p.u)**2+(v-t*p.v)**2<(r+p.radius)**2)return true;
    }
    return false;
}

// A reservation includes objects whose centers sit just outside this tile.
// Run major features before filler at both detail levels. A rejected item
// contributes no shadow or invisible collider.
export function streetLayout(i,j,roads,footprints,driveway){
    const used=[],parking=[],controls=new Map();
    // A wide cross street can extend past a nearer, narrower road.
    function onRoad(x,z,pad,except){
        for(const s of roads.grid.get(key(cell(x),cell(z)))||[]){
            if(s.tunnel || s===except)continue;
            const a=x-s.x,b=z-s.z,t=Math.max(0,Math.min(s.len,a*s.dx+b*s.dz));
            if((a-s.dx*t)**2+(b-s.dz*t)**2<(s.w/2+pad)**2)return true;
        }
        return false;
    }
    const near=(x,z)=>Math.abs(x-(i+.5)*SIZE)<=SIZE/2+8 && Math.abs(z-(j+.5)*SIZE)<=SIZE/2+8;
    const free=(x,z,r)=>!used.some(p=>(p.x-x)**2+(p.z-z)**2<(p.r+r)**2);
    function reserve(x,z,r,loading=0){
        if(!near(x,z))return;
        used.push({x,z,r});
        if(loading)parking.push({x,z,r:loading});
    }
    function clear(x,z,r,spacing=r){
        return near(x,z) && free(x,z,spacing) && !driveway(x,z,r) && !blocksAccess(x,z,r)
            && facadeDistance(footprints,x,z)>r+.42;
    }
    function sidewalk(x,z,r,spacing=r,loading=0){
        if(!clear(x,z,r,spacing) || onRoad(x,z,Math.min(.86,r+.16)))return false;
        reserve(x,z,spacing,loading);
        return true;
    }
    function bay(p,s){
        const {x,z}=p;
        // Only loading zones and other vehicles occupy the parking lane.
        if(!near(x,z)||driveway(x,z,3)||parking.some(p=>(p.x-x)**2+(p.z-z)**2<(p.r+2.42)**2))return false;
        for(const t of [-1.65,0,1.65]){
            const u=x+s.dx*t,v=z+s.dz*t;
            if(blocksAccess(u,v,1.05) || facadeDistance(footprints,u,v)<1.17)return false;
            if(onRoad(u,v,1.22,s))return false;
        }
        parking.push({x,z,r:2.42});
        return true;
    }
    // Reserve curb space around crossing controls before adding furniture.
    for(const s of roads.grid.get(key(i,j))||[])if(!s.layer){
        for(const side of [-1,1]){
            const control=side>0?s.endControl:s.startControl;
            if(!control)continue;
            // Slide the pole back along the approach on wide or oblique crossings.
            for(let back=8;back<=Math.min(18,s.len-7);back++){
                const t=side>0?s.len-back:back,d=(s.w*.5+1.23)*side*hand;
                const x=s.x+s.dx*t-s.dz*d,z=s.z+s.dz*t+s.dx*d;
                if(onRoad(x,z,.35) || driveway(x,z,.5) || facadeDistance(footprints,x,z)<1.02)continue;
                controls.set(control,[x,z]);
                reserve(x,z,1.55);
                break;
            }
        }
    }
    return {reserve,free,clear,sidewalk,onRoad,bay,controls,fixtures:items.get(key(i,j))||[]};
}

// Place the real street item on the sidewalk corresponding to its mapped
// side. Park furniture stays at the mapped point and faces the nearest road.
export function snapFixture({kind,x,z},roads){
    const n=roads.nearest(x,z,null);
    if(!n)return;
    const {s,d,t}=n;
    const side=(z-s.z)*s.dx-(x-s.x)*s.dz>0?1:-1;
    const dx=s.dx*side,dz=s.dz*side;
    if(d>s.w/2+4.5){
        if(!['picnic','bench','bike','bin','lamp'].includes(kind))return;
        return {kind,x,z,dx,dz};
    }
    if(s.type>=8 || kind==='picnic' || (s.a && t<10) || (s.b && t>s.len-10))return;
    const out=s.w/2+(['lamp','hydrant','bin'].includes(kind)?.72:1.27);
    return {kind,x:n.px-dz*out,z:n.pz+dx*out,dx,dz};
}

// Fill the remaining gaps only after transit, trees, traffic controls and
// mapped fixtures have claimed space. A placement must fit at both ends.
export function curbSites(streets,layout,height,visit){
    for(const s of streets){
        if(!s.start || s.type>=8 || !s.name || s.len<6)continue;
        const left=Math.max(2,12-s.start.distance),right=s.len-Math.max(2,12-s.end.distance);
        const count=Math.floor((right-left)/(s.type>=5?7:10));
        for(const side of [-1,1])for(let n=0;n<count;n++){
            const t=left+(n+.5)*(right-left)/count;
            const dx=s.dx*side,dz=s.dz*side,d=s.w/2+1.24;
            const x=s.x+s.dx*t-dz*d,z=s.z+s.dz*t+dx*d;
            const seed=Math.abs(Math.imul(s.seed,137)+n*31+side*7);
            const shop=shopAt(x,z,20);
            const mix=shop===undefined?(s.type<5?['bed','bench','post']:['rack','news','bed','bench']):
                ['board','rack','news','bed','board','bench'];
            const kind=mix[seed%mix.length],r=kind==='board'?.5:kind==='bed'?1.23:1.02;
            if(!layout.free(x,z,2.35))continue;
            const y=height(x,z);
            if(y<.3 || !layout.clear(x,z,r+.3))continue;
            if([-1,0,1].some(sign=>{
                const u=x+sign*dx*r,v=z+sign*dz*r;
                return Math.abs(height(u,v)-y)>.16 || layout.onRoad(u,v,.62) || blocksAccess(u,v,.55);
            }))continue;
            layout.reserve(x,z,2.35);
            visit(x,y,z,dx,dz,kind,seed);
        }
    }
}
