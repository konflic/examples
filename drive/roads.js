import {sanFrancisco,hand} from './cities.js';
import {suspend} from './suspension.js';
import {shove} from './impacts.js';
import {junctions} from './signals.js';
import {dynamics,rollWheels} from './dynamics.js';

export const SIZE = 160;
export const key = (i,j) => i*1000+j;
export const clamp = (v,a,b) => Math.min(b,Math.max(a,v));
export const cell = v => Math.floor(v/SIZE);
export function random(seed) {
    return () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
}

export function terrain(data) {
    return (x,z) => {
        const u = clamp(1024+x/8,0,2047.99), v = clamp(1024+z/8,0,2047.99);
        const i = Math.floor(u), j = Math.floor(v), n = j*2049+i;
        const a = u-i, b = v-j;
        return ((data[n]*(1-a)+data[n+1]*a)*(1-b)+(data[n+2049]*(1-a)+data[n+2050]*a)*b)*.1;
    };
}

// Flatten the road camber without erasing its longitudinal grade. Blend back
// to the shared DEM at junctions, where projecting onto one street creates seams.
export function surface(data,roads) {
    const raw=terrain(data),cache=new Map();
    function project(x,z){
        // The elevation raster contains the outline of the eastern span
        // just above sea level. The bridge has its own elevated mesh.
        if(sanFrancisco && x>7300 && z< -5800)return {y:-2,weight:0};
        const y=raw(x,z), n=roads.nearest(x,z,null);
        if(!n)return {y,weight:0};
        const along=clamp(Math.min(n.t,n.s.len-n.t)/12,0,1);
        const edge=n.d-n.s.w/2,across=clamp(1-edge/6,0,1);
        return {y:y+.87*along*across*(raw(n.px,n.pz)-y),weight:clamp((16-edge)/10,0,1)};
    }
    // Adjacent vertices can project onto different streets. Filter those
    // projections together, before both the tile builder and tires use them.
    // Cache only DEM grid points so neighboring tiles reuse the same samples.
    function sample(x,z){
        if(x%8 || z%8)return project(x,z);
        const id=x*65536+z;
        if(!cache.has(id)){
            if(cache.size>=16384)cache.clear();
            cache.set(id,project(x,z));
        }
        return cache.get(id);
    }
    function row(x,z){
        return sample(x-8,z).y+2*sample(x,z).y+sample(x+8,z).y;
    }
    return (x,z)=>{
        const {y,weight}=sample(x,z);
        if(!weight || y<=0)return y;
        // A symmetric kernel preserves a constant grade. Fade out at the
        // shoreline and bound displacement beside cliffs and bridge landings.
        const smooth=(row(x,z-8)+2*row(x,z)+row(x,z+8))/16;
        return y+weight*Math.min(1,y)*clamp(smooth-y,-.5,.5);
    };
}

export function index(grid,item,x,z,X=x,Z=z,pad=0) {
    for(let i=cell(Math.min(x,X)-pad);i<=cell(Math.max(x,X)+pad);i++)
        for(let j=cell(Math.min(z,Z)-pad);j<=cell(Math.max(z,Z)+pad);j++){
            const id = key(i,j);
            if(!grid.has(id)) grid.set(id,[]);
            grid.get(id).push(item);
        }
}

export function network(streets,tags={}) {
    const grid = new Map(), all = [];
    for(const [street,[name,type,w,one,a,b,...pts]] of streets.entries()) {
        for(let i=2;i<pts.length;i+=2){
            const x=pts[i-2]/10, z=pts[i-1]/10, X=pts[i]/10, Z=pts[i+1]/10;
            const len=Math.hypot(X-x,Z-z);
            if(len<.1) continue;
            const seg={name,type,w,one,x,z,X,Z,len,dx:(X-x)/len,dz:(Z-z)/len,
                a:i===2?a:0,b:i===pts.length-2?b:0,seed:all.length+1};
            if(tags[street]){
                seg.layer=tags[street];seg.street=street;
                seg.bay=name==='Dwight D. Eisenhower Highway' && len>1000 && x<6600;
                seg.type=Math.max(8,type);
            }
            index(grid,seg,x,z,X,Z,32);
            all.push(seg);
        }
    }
    junctions(all);
    function nearest(x,z,car) {
        let best=Infinity, result;
        for(const s of grid.get(key(cell(x),cell(z)))||[]){
            if(car===null && s.layer)continue;
            const t=clamp((x-s.x)*s.dx+(z-s.z)*s.dz,0,s.len);
            const px=s.x+t*s.dx, pz=s.z+t*s.dz;
            const d=(x-px)**2+(z-pz)**2;
            let score=d;
            if(car && s.layer){
                if(d>(s.w/2+.7)**2)continue;
                const gap=Math.abs(s.elevation(t,(z-pz)*s.dx-(x-px)*s.dz)-car.y);
                if(gap>1.8)continue;
                // Stay on a deck through crossings, but release at its end.
                const end=t===0 || t===s.len;
                score+=gap*gap*4-(car.road?.layer && !end?100:0);
                if(end && car.road===s && d<.01)score-=.02;
                if(!car.road?.layer && gap>.75)continue;
            }
            if(score<best){
                best=score;
                result={s,t,px,pz,d:Math.sqrt(d)};
            }
        }
        return result;
    }
    return {grid,all,nearest,solids:new Map()};
}

// Both the collision solver and street builder use the same parking spaces.
export function parking(s) {
    if(s.type<3 || s.type>7 || s.w<10 || s.len<32) return [];
    const slots=[], rand=random(s.seed*713);
    for(const side of [-1,1]){
        for(let t=15.9;t<s.len-14;t+=7.8){
            if(rand()>.51) continue;
            const d=side*(s.w/2-1.22);
            slots.push({x:s.x+s.dx*t-s.dz*d,z:s.z+s.dz*t+s.dx*d,side:s.one?1:side*hand,t,color:rand()});
        }
    }
    return slots;
}

export function spawn(roads,x=2587,z=-3537,heading=1.414) {
    const match=roads.nearest(x,z);
    if(!match)throw new RangeError('Choose a starting position on a mapped street');
    const {s,px,pz}=match;
    const dir=Math.sin(heading)*s.dx-Math.cos(heading)*s.dz>0?1:-1;
    const angle=Math.atan2(dir*s.dx,-dir*s.dz);
    const d=s.course||s.one?0:hand*clamp(s.w/2-3.6,0,2.45);
    return {x:px+Math.cos(angle)*d,z:pz+Math.sin(angle)*d,angle,v:0,road:s,...dynamics(),
        safeX:px,safeZ:pz,offroad:false};
}

// Keep car.y on its mapped road for layer selection. Once clear of the
// surface the tyres can hang 9.5 cm below the chassis datum.
const raised=car=>car.airborne || car.altitude>.1;
export function collisionBottom(car){
    return raised(car) ? (car.bodyY??car.y+(car.altitude??0))-.095 : car.y;
}

export function clearsVehicle(car,other){
    if(!raised(car))return Math.abs(other.y-car.y)>2.6;
    // Transit models carry roof equipment above the passenger compartment.
    const height=other.height??(other.rail ? (other.length===19?4.64:3.5) : 1.8);
    const bottom=collisionBottom(car);
    return bottom>other.y+height || bottom+1.7<other.y;
}

// Three overlapping circles approximate the coupe. Walls are segments, posts
// are points and vehicles are capsules. Resolve the incoming component of
// relative velocity along the contact normal, preserving tangential momentum.
function contacts(car,roads,dt){
    const dx=Math.sin(car.angle),dz=-Math.cos(car.angle);
    const bottom=collisionBottom(car);
    let vx=dx*car.v-dz*car.slip,vz=dz*car.v+dx*car.slip,impact=0;
    car.x+=vx*dt;car.z+=vz*dt;
    function segment(x,z,X,Z,r,other=null,tile=null,k=0){
        if(car.x<Math.min(x,X)-r-2.4 || car.x>Math.max(x,X)+r+2.4 ||
           car.z<Math.min(z,Z)-r-2.4 || car.z>Math.max(z,Z)+r+2.4)return;
        const u=X-x,w=Z-z,len=u*u+w*w;
        for(let t=-1.24;t<=1.25;t+=1.24){
            const a=car.x+t*dx-x,b=car.z+t*dz-z;
            const f=len?clamp((a*u+b*w)/len,0,1):0;
            const ax=a-f*u,az=b-f*w,d2=ax*ax+az*az;
            if(d2>=(r+.96)**2 || d2<1e-10)continue;
            const d=Math.sqrt(d2),nx=ax/d,nz=az/d;
            const item=tile?.items?.get(k);
            if(item){
                // Save the mesh top before damage expands its culling bounds.
                item.top??=tile.ranges?.[item.range+4];
                if(raised(car) && bottom>item.top)continue;
            }
            const light=item && ['bin','papers','meter','cone','hydrant','bench'].includes(item.kind);
            if(light && item.hit)continue;
            if(!light){car.x+=nx*(r+.961-d);car.z+=nz*(r+.961-d);}
            const closing=((other?.vx||0)-vx)*nx+((other?.vz||0)-vz)*nz;
            if(closing<=0)continue;
            if(item)roads.knock?.(tile,item,-nx,-nz,Math.max(2,closing));
            if(closing>2 && closing>impact)
                roads.onImpact?.(x+f*u,z+f*w,closing,-nx,-nz,item?.kind || (Math.fround(r)===Math.fround(.17)?'tree':'metal'));
            impact=Math.max(impact,closing);
            const impulse=closing*(light ? .12 : other ? .78 : 1.13);
            vx+=nx*impulse;vz+=nz*impulse;
            car.yaw*=light ? .92 : .45;
            if(other && !other.rail){
                const kick=Math.min(10,closing*.46);
                shove(other,-nx*kick,-nz*kick,(nx*other.dz-nz*other.dx)*kick*(f-.5)*1.5);
                other.speed=(other.speed??Math.hypot(other.vx,other.vz))*.46;
            }
        }
    }
    function check(list,tile){
        for(let k=0;k<list.length;k+=5)segment(list[k],list[k+1],list[k+2],list[k+3],list[k+4],null,tile,k);
    }
    const id=key(cell(car.x),cell(car.z));
    const local=roads.solids.get(id);
    roads.boundaries?.(car,segment);
    if(!car.garage && !car.road?.layer){
        if(local)check(local.walls);
        if(roads.rails && car.z< -5340 && car.x< -3100 && bottom<=car.y+1.15)check(roads.rails);
        for(let i=cell(car.x-4);i<=cell(car.x+4);i++)for(let j=cell(car.z-4);j<=cell(car.z+4);j++){
            const tile=roads.solids.get(key(i,j));
            if(tile)check(tile.obstacles,tile);
        }
        if(!roads.knock && bottom<=car.y+1.8)for(const s of roads.grid.get(id)||[]){
            if(Math.abs((car.x-s.x)*s.dz-(car.z-s.z)*s.dx)>s.w/2+3)continue;
            s.parked??=parking(s);
            for(const p of s.parked)segment(p.x-1.3*s.dx,p.z-1.3*s.dz,p.x+1.3*s.dx,p.z+1.3*s.dz,.92);
        }
    }
    for(const a of roads.transit||[]){
        if(clearsVehicle(car,a))continue;
        const h=(a.length-a.width)*.5;
        segment(a.x-a.dx*h,a.z-a.dz*h,a.x+a.dx*h,a.z+a.dz*h,a.width/2,a);
    }
    for(const a of roads.traffic||[]){
        if(clearsVehicle(car,a))continue;
        const half=a.length/2-a.width/2;
        segment(a.x-a.dx*half,a.z-a.dz*half,a.x+a.dx*half,a.z+a.dz*half,a.width/2,a);
    }
    if(impact){
        car.v=dx*vx+dz*vz;
        car.slip=dx*vz-dz*vx;
    }
    return impact>2;
}

export function drive(car,keys,roads,height,dt) {
    car.y??=height(car.x,car.z,car);
    if(!roads.locate?.(car)){
        const near=roads.nearest(car.x,car.z,car);
        const paved=near && near.d<=near.s.w/2;
        car.runoff=!!roads.runoff && !paved && !!near && near.d<=near.s.w/2+roads.runoff;
        car.offroad=!paved && !car.runoff;
        if(near){
            car.road=near.s;
            if(paved && !raised(car)){car.safeX=near.px;car.safeZ=near.pz;}
        }
        car.y=height(car.x,car.z,car);
    }
    const dx=Math.sin(car.angle),dz=-Math.cos(car.angle);
    const grade=(height(car.x+dx*2,car.z+dz*2,car)-height(car.x-dx*2,car.z-dz*2,car))/4;
    car.solve(car,keys,grade,dt);
    const hit=contacts(car,roads,dt);
    suspend(car,height,dt);
    rollWheels(car,dt);
    return hit;
}

// Retract the chase camera before it crosses a façade or circuit fence.
export function chaseDistance(roads,x,z,angle,distance){
    if(distance<=0)return distance;
    const dx=-Math.sin(angle),dz=Math.cos(angle);
    const X=x+distance*dx,Z=z+distance*dz;
    function clip(x0,z0,x1,z1,margin){
        const ax=x0-x,az=z0-z,u=x1-x0,v=z1-z0;
        const det=dx*v-dz*u;
        if(Math.abs(det)<.00001)return;
        const d=(ax*v-az*u)/det,t=(ax*dz-az*dx)/det;
        if(t>=0 && t<=1 && d>0)distance=Math.min(distance,d-margin);
    }
    for(let i=cell(Math.min(x,X));i<=cell(Math.max(x,X));i++){
        for(let j=cell(Math.min(z,Z));j<=cell(Math.max(z,Z));j++){
            const id=key(i,j);
            if(roads.runoff)for(const b of roads.barriers.get(id)||[])clip(b.x,b.z,b.X,b.Z,b.r+.28);
            const walls=roads.solids.get(id)?.walls;
            if(!walls)continue;
            for(let k=0;k<walls.length;k+=5)clip(walls[k],walls[k+1],walls[k+2],walls[k+3],.4);
        }
    }
    return Math.max(.5,distance);
}
