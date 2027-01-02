import {hand} from './cities.js';
import {phase,controlFor,stopLine} from './signals.js';
import {displace,collide} from './impacts.js';
import {cell,clamp,key,random,clearsVehicle} from './roads.js';
import {lane,exits} from './routes.js';
import {vehicles} from './vehicles.js';

function offset(s){
    if(s.one)return 0;
    return hand*clamp(s.w/2-3.34,1.52,2.38);
}
// A single legal exit can still lead to a dead end several blocks away.
// Peel directed lanes with no way in or out until every remaining turn
// has a continuation. Build once per map and keep just two bits per lane.
const networks=new WeakMap();
const laneId=p=>2*(p.s.seed-1)+(p.dir<0?1:0);
const alignment=(p,q)=>p.dx*q.dx+p.dz*q.dz;
function trafficRoutes(roads){
    if(networks.has(roads))return networks.get(roads);
    const count=roads.all.length*2;
    const allowed=new Uint8Array(count),out=[],into=[];
    for(const s of roads.all){
        if(s.type<3 || s.w<8)continue;
        for(const dir of [1,-1]){
            if(s.one && dir<0)continue;
            const p=lane(s,dir),i=laneId(p);
            allowed[i]=s.w>=11 || (s.one && s.w>=10) || s.type>=8 ? 3 : 1;
            for(const q of exits(roads,p)){
                if(q.s.type<3 || q.s.w<8 || alignment(p,q)<=-.7)continue;
                const j=laneId(q);
                (out[i]??=[]).push(j);
                (into[j]??=[]).push(i);
            }
        }
    }
    for(const bit of [1,2]){
        const end=[];
        const check=i=>{
            if(!(allowed[i]&bit))return;
            const usable=j=>(allowed[j]&bit)!==0;
            if(out[i]?.some(usable) && into[i]?.some(usable))return;
            allowed[i]&=~bit;
            end.push(i);
        };
        for(let i=0;i<count;i++)check(i);
        while(end.length){
            const i=end.pop();
            into[i]?.forEach(check);
            out[i]?.forEach(check);
        }
    }
    networks.set(roads,allowed);
    return allowed;
}
function nextLane(roads,a,routes){
    let best=-Infinity,chosen;
    for(const o of exits(roads,a.path)){
        const dot=alignment(o,a.path);
        if(dot<=-.7 || !(routes[laneId(o)]&(a.length>=6?2:1)))continue;
        const score=dot+a.random()*1.55;
        if(score>best){best=score;chosen=o;}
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

// Anticipate a stop even when a short road segment starts just before
// the line. A driver already past the line clears the junction on amber.
function approach(a,time){
    a.stopDistance=Infinity;
    let path=a.path,d=path.s.len-a.t;
    for(let n=0;n<2 && path;n++){
        const control=controlFor(path);
        if(control && control!==a.cleared){
            const gap=d-stopLine-a.length*.5;
            if(gap>65)return;
            if(gap<-.05){a.cleared=control;return;}
            if(control.signal){
                const light=phase(control.offset,time);
                if(light==='green')return;
                if(light==='amber' && gap<a.speed*.32+a.speed*a.speed/8){
                    a.cleared=control;
                    return;
                }
            }else if(gap<.15 && a.speed<.1){
                a.cleared=control;
                a.wait=.6+.05*(a.slot%6);
            }
            a.stopDistance=Math.max(0,gap);
            return;
        }
        path=a.next;
        if(path)d+=path.s.len;
    }
}

export const fleetSize=64;
export class Traffic {
    constructor(roads){
        this.roads=roads;
        this.routes=trafficRoutes(roads);
        this.cars=roads.traffic=[];
        this.random=random(7839);
        this.clock=0;
        this.time=0;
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
                if(!(this.routes[laneId(path)]&(model.length>=6?2:1)))continue;
                const a={...model,id,slot,path,t,random:random(++this.serial*3719),speed:7+rand()*4,wait:0};
                a.next=nextLane(roads,a,this.routes);
                if(!a.next)continue;
                const control=controlFor(path);
                if(control && path.s.len-t<stopLine+model.length/2+1)continue;
                approach(a,this.time);
                a.speed=Math.min(a.speed,Math.sqrt(7*a.stopDistance));
                place(a);
                a.y=roads.height?.(a.x,a.z,a);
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
        this.time+=dt;
        this.clock-=dt;
        if(this.clock<=0){
            this.clock=.75;
            for(let i=cars.length-1;i>=0;i--){
                const a=cars[i],d=Math.hypot(a.x-car.x,a.z-car.z);
                if(d>545 || (!a.next && d>175))cars.splice(i,1);
            }
            if(cars.length<fleetSize)this.populate(car);
        }
        for(const a of cars)approach(a,this.time);
        // Compute all desired speeds from the same instant, then integrate.
        for(const a of cars){
            const s=a.path.s,remaining=s.len-a.t;
            const limit=s.type>=8?21:s.type>=5?13:10;
            a.wait=Math.max(0,a.wait-dt);
            let target=a.wait?0:limit*(.86+(a.slot%5)*.045);
            target=Math.min(target,Math.sqrt(7*a.stopDistance));
            const bend=a.next?a.path.dx*a.next.dz-a.path.dz*a.next.dx:0;
            a.turn=remaining<32 && Math.abs(bend)>.4?Math.sign(bend):0;
            a.blink=(this.time+a.slot*.137)%1<.5;
            const turn=a.next && a.dx*a.next.dx+a.dz*a.next.dz<.8;
            if(turn)target=Math.min(target,5+Math.max(0,remaining-7)*.4);
            if(!a.next)target=Math.min(target,Math.sqrt(Math.max(0,9*(remaining-5))));
            for(const train of this.roads.transit||[]){
                if(Math.abs(a.y-train.y)>2.6)continue;
                for(const t of [0,.8,1.6]){
                    const x=train.x+train.vx*t-a.x,z=train.z+train.vz*t-a.z;
                    const ahead=x*a.dx+z*a.dz;
                    const cross=Math.abs(a.dx*z-a.dz*x);
                    const width=Math.abs(a.dx*train.dz-a.dz*train.dx)*train.length/2;
                    if(ahead>0 && ahead<44 && cross<width+(a.width+train.width)*.5)
                        target=Math.min(target,Math.max(0,(ahead-(train.length+a.length)*.5-2)*.75));
                }
            }
            for(let i=-1;i<cars.length;i++){
                const b=i<0?car:cars[i];
                if(a===b || (i<0 ? clearsVehicle(b,a) : Math.abs(a.y-b.y)>2.6))continue;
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
                if(i<0 || Math.abs(align)>.8 || b.stopDistance<Infinity)continue;
                const det=a.dx*b.dz-a.dz*b.dx;
                const own=(x*b.dz-z*b.dx)/det;
                const other=(x*a.dz-z*a.dx)/det;
                if(own>0 && own<34 && other>-(b.length/2+1.6) &&
                    (other<own || (other===own && a.slot>b.slot))){
                    target=Math.min(target,Math.max(0,(own-a.length/2-3)*.74));
                }
            }
            a.target=target<.2?0:target;
        }
        for(const a of cars){
            const decel=a.wait?14:a.target<a.speed-3?8:4.2;
            a.braking=a.target<a.speed-.25 || a.target<.25;
            a.speed+=clamp(a.target-a.speed,-decel*dt,2.4*dt);
            const travel=Math.min(a.speed*dt,a.stopDistance);
            a.t+=travel;
            a.odometer=(a.odometer||0)+travel;
            if(travel===a.stopDistance)a.speed=0;
            while(a.t>=a.path.s.len && a.next){
                a.t-=a.path.s.len;
                if(a.cleared===controlFor(a.path))a.cleared=null;
                a.prev=a.path;a.path=a.next;
                a.next=nextLane(this.roads,a,this.routes);
            }
            if(a.t>a.path.s.len){a.t=a.path.s.len;a.speed=0;}
            place(a);
            a.vx=a.dx*a.speed;a.vz=a.dz*a.speed;
            displace(a,dt);
            a.y=this.roads.height?.(a.x,a.z,a);
        }
        for(let i=0;i<cars.length;i++)for(let j=i+1;j<cars.length;j++){
            const a=cars[i],b=cars[j];
            if(Math.abs(a.y-b.y)>2.6 || Math.abs(a.x-b.x)>12 || Math.abs(a.z-b.z)>12)continue;
            collide(a,b,this.roads.onImpact);
        }
    }
}
