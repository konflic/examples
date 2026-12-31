import {cell,clamp,key,random} from './roads.js';
import {lane,exits} from './routes.js';
import {vehicles} from './vehicles.js';

function offset(s){
    if(s.one)return 0;
    return clamp(s.w/2-3.34,1.52,2.38);
}
function nextLane(roads,a){
    const choices=exits(roads,a.path).filter(o=>o.s.type>=3 && o.s.w>=8 && (a.length<6 || o.s.w>=11 || o.s.type>=8));
    let best=-Infinity,chosen;
    for(const o of choices){
        const alignment=o.dx*a.path.dx+o.dz*a.path.dz;
        const score=alignment+a.random()*1.55;
        if(alignment>-.7 && score>best){best=score;chosen=o;}
    }
    return chosen;
}

// Lane coordinates are offset from the same centerlines as the road paint.
// Blend positions before and after the shared endpoint to round corners.
function place(a){
    const {path:p,t,prev,next}=a;
    const d=offset(p.s);
    a.x=p.x+t*p.dx-d*p.dz;a.z=p.z+t*p.dz+d*p.dx;
    a.dx=p.dx;a.dz=p.dz;
    const tail=p.s.len-t;
    const other=t<tail?prev:next;
    if(!other)return;
    const radius=Math.min(8,p.s.len*.5,other.s.len*.5);
    const dist=Math.min(t,tail);
    if(dist>=radius)return;
    const mix=.5*(1-dist/radius);
    const side=offset(other.s);
    const u=t<tail?other.s.len:0;
    const x=other.x+u*other.dx-side*other.dz,z=other.z+u*other.dz+side*other.dx;
    const extra=(t<tail?-1:1)*(radius-dist)*.5;
    const line=t<tail?t:t-p.s.len;
    a.x+=mix*(x-a.x+line*p.dx+extra*(other.dx-p.dx));
    a.z+=mix*(z-a.z+line*p.dz+extra*(other.dz-p.dz));
    const dx=p.dx*(1-mix)+other.dx*mix,dz=p.dz*(1-mix)+other.dz*mix;
    const norm=Math.hypot(dx,dz);
    a.dx=dx/norm;a.dz=dz/norm;
}

export const fleetSize=64;
export class Traffic {
    constructor(roads){
        this.roads=roads;
        this.cars=roads.traffic=[];
        this.random=random(7839);
        this.clock=0;
        this.serial=0;
    }
    populate(car){
        const {cars,roads,random:rand}=this;
        if(this.center && Math.hypot(car.x-this.center.x,car.z-this.center.z)>720)cars.length=0;
        const pool=[];
        const seen=new Set();
        for(let i=cell(car.x)-3;i<=cell(car.x)+3;i++)for(let j=cell(car.z)-3;j<=cell(car.z)+3;j++){
            for(const s of roads.grid.get(key(i,j))||[]){
                if(s.type<3 || s.w<8 || s.len<32 || seen.has(s))continue;
                seen.add(s);
                pool.push(s);
            }
        }
        const fresh=!cars.length;
        this.center={x:car.x,z:car.z};
        if(!pool.length)return;
        const used=new Set(cars.map(a=>a.slot));
        // Seed both directions of the opening street before filling nearby blocks.
        for(let slot=0;slot<fleetSize;slot++){
            if(used.has(slot))continue;
            const id=slot%vehicles.length,model=vehicles[id];
            for(let attempt=0;attempt<48;attempt++){
                const along=fresh && slot<4 && attempt<8;
                const s=pool[along?0:Math.floor(rand()*pool.length)];
                let path=lane(s,s.one||rand()<.5?1:-1);
                let t=12+rand()*(s.len-24);
                if(along){
                    const d=slot%2?70+rand()*74:36+rand()*68;
                    const n=roads.nearest(car.x+Math.sin(car.angle)*d,car.z-Math.cos(car.angle)*d);
                    if(!n || n.s.type<3 || n.s.len<28)continue;
                    const forward=n.s.dx*Math.sin(car.angle)-n.s.dz*Math.cos(car.angle)>0?1:-1;
                    path=lane(n.s,n.s.one?1:slot%2?forward:-forward);
                    t=path.dir>0?n.t:n.s.len-n.t;
                    if(t<10 || t>path.s.len-10)continue;
                }
                if(model.length>6 && path.s.w<11 && path.s.type<8)continue;
                const a={...model,id,slot,path,t,random:random(++this.serial*3719),speed:7+rand()*4,wait:0};
                a.next=nextLane(roads,a);
                if(!a.next)continue;
                place(a);
                const d=Math.hypot(a.x-car.x,a.z-car.z);
                if(d<(fresh?32:195) || d>490)continue;
                if(cars.some(b=>Math.hypot(a.x-b.x,a.z-b.z)<16))continue;
                a.vx=a.dx*a.speed;a.vz=a.dz*a.speed;
                cars.push(a);
                break;
            }
        }
    }
    step(car,dt){
        const {cars}=this;
        this.clock-=dt;
        if(this.clock<=0){
            this.clock=.75;
            for(let i=cars.length-1;i>=0;i--){
                const a=cars[i],d=Math.hypot(a.x-car.x,a.z-car.z);
                if(d>545 || (!a.next && d>175))cars.splice(i,1);
            }
            if(cars.length<fleetSize)this.populate(car);
        }
        // Compute all desired speeds from the same instant, then integrate.
        for(const a of cars){
            const s=a.path.s,remaining=s.len-a.t;
            const limit=s.type>=8?21:s.type>=5?13:10;
            a.wait=Math.max(0,a.wait-dt);
            let target=a.wait?0:limit*(.86+(a.slot%5)*.045);
            const turn=a.next && a.dx*a.next.dx+a.dz*a.next.dz<.8;
            if(turn)target=Math.min(target,5+Math.max(0,remaining-7)*.4);
            if(!a.next)target=Math.min(target,Math.sqrt(Math.max(0,9*(remaining-5))));
            for(let i=-1;i<cars.length;i++){
                const b=i<0?car:cars[i];
                if(a===b)continue;
                const x=b.x-a.x,z=b.z-a.z;
                if(Math.abs(x)>46 || Math.abs(z)>46)continue;
                const forward=x*a.dx+z*a.dz;
                if(i>=0 && a.next && a.next.s===b.next?.s && a.path.s!==b.path.s){
                    const other=b.path.s.len-b.t;
                    if(other<remaining || (other===remaining && a.slot>b.slot))
                        target=Math.min(target,Math.max(0,(remaining-a.length/2-5)*.8));
                }
                if(forward<=0)continue;
                const cross=Math.abs(a.dx*z-a.dz*x);
                const gap=forward-(a.length+(b.length||4.5))*.5;
                const align=i<0?1:a.dx*b.dx+a.dz*b.dz;
                if(cross<(a.width+(b.width||2))*.5+.32 && align>-.55){
                    target=Math.min(target,Math.max(0,(gap-2.4)*.85));
                }
                // Yield to the vehicle closer to the crossing, including
                // intersections split across several short map segments.
                if(i<0 || Math.abs(align)>.8)continue;
                const det=a.dx*b.dz-a.dz*b.dx;
                const own=(x*b.dz-z*b.dx)/det;
                const other=(x*a.dz-z*a.dx)/det;
                if(own>0 && own<34 && other>-(b.length/2+1.6) &&
                    (other<own || (other===own && a.slot>b.slot))){
                    target=Math.min(target,Math.max(0,(own-a.length/2-3)*.74));
                }
            }
            a.target=target;
        }
        for(const a of cars){
            a.speed+=clamp(a.target-a.speed,-(a.target<1 ? 17 : 9)*dt,2.4*dt);
            a.t+=a.speed*dt;
            while(a.t>=a.path.s.len && a.next){
                a.t-=a.path.s.len;
                a.prev=a.path;a.path=a.next;
                a.next=nextLane(this.roads,a);
            }
            if(a.t>a.path.s.len){a.t=a.path.s.len;a.speed=0;}
            place(a);
            a.vx=a.dx*a.speed;a.vz=a.dz*a.speed;
        }
    }
}
