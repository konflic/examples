import {key,cell,clamp} from './roads.js';
import {leg,path} from './road-path.js';

// Use exact street endpoints so a flyover is never a turn. Search from
// fractional positions, including a destination on the starting street.
export function route(roads,start,end){
    const queue=[],best=new Map();
    const id=(x,z)=>Math.round(x*10)*200000+Math.round(z*10);
    let cost=Infinity,last;
    function push(s,a,b,parent){
        const x=b===0?s.x:s.X,z=b===0?s.z:s.Z;
        const g=(parent?.g||0)+Math.abs(b-a),k=id(x,z);
        const f=g+Math.hypot(end.px-x,end.pz-z);
        if(f>=cost || g>=(best.get(k)??Infinity))return;
        best.set(k,g);
        let i=queue.length;
        while(i){
            const j=(i-1)>>1;
            if(queue[j].f<=f)break;
            queue[i]=queue[j];i=j;
        }
        queue[i]={s,a,b,x,z,g,f,k,parent};
    }
    function pop(){
        const top=queue[0],tail=queue.pop();
        if(queue.length){
            let i=0;
            while(i*2+1<queue.length){
                let j=i*2+1;
                if(queue[j+1]?.f<queue[j].f)j++;
                if(tail.f<=queue[j].f)break;
                queue[i]=queue[j];i=j;
            }
            queue[i]=tail;
        }
        return top;
    }
    function visit(s,a,dir,parent){
        if(s===end.s && (end.t-a)*dir>=0){
            const g=(parent?.g||0)+Math.abs(end.t-a);
            if(g<cost){cost=g;last={s,a,b:end.t,parent};}
        }
        push(s,a,dir===1?s.len:0,parent);
    }
    visit(start.s,start.t,1,null);
    if(!start.s.one)visit(start.s,start.t,-1,null);
    while(queue.length && queue[0].f<cost){
        const p=pop();
        if(p.g!==best.get(p.k))continue;
        for(const s of roads.grid.get(key(cell(p.x),cell(p.z)))||[]){
            if(s.course)continue;
            if(s.x===p.x && s.z===p.z)visit(s,0,1,p);
            if(!s.one && s.X===p.x && s.Z===p.z)visit(s,s.len,-1,p);
        }
    }
    if(!last)return null;
    const steps=[];
    for(let p=last;p;p=p.parent)if(Math.abs(p.b-p.a)>.001)steps.push(leg(p.s,p.a,p.b));
    return path(steps.reverse());
}

export function snapRoad(roads,x,z,radius,car){
    let best=radius,match;
    for(let i=cell(x-radius);i<=cell(x+radius);i++)
    for(let j=cell(z-radius);j<=cell(z+radius);j++){
        for(const s of roads.grid.get(key(i,j))||[]){
            if(s.course)continue;
            const t=clamp((x-s.x)*s.dx+(z-s.z)*s.dz,0,s.len);
            const px=s.x+t*s.dx,pz=s.z+t*s.dz;
            const d=Math.hypot(x-px,z-pz);
            const score=d+(car && s!==car.road?Math.abs(roads.height(px,pz,{road:s})-car.y)*3:0);
            if(score<best){best=score;match={s,t,px,pz};}
        }
    }
    return match;
}

export class Guide {
    distance=0;
    retry=0;
    constructor(roads){this.roads=roads;}
    plan(car,end){
        const start=snapRoad(this.roads,car.x,car.z,180,car);
        const track=start && route(this.roads,start,end);
        if(!track)return false;
        this.end=end;this.track=track;this.distance=0;this.retry=0;
        return true;
    }
    update(car,time){
        const {track,end}=this;
        if(!track)return;
        if(!track.legs.length || Math.hypot(car.x-end.px,car.z-end.pz)<10 &&
            Math.abs(car.y-this.roads.height(end.px,end.pz,{road:end.s}))<3){
            this.track=null;
            return 'Destination reached';
        }
        const {gap,d}=track.nearest(car,this.distance-28,this.distance+85);
        if(gap<12 && d>=this.distance-14){this.distance=Math.max(this.distance,d);return;}
        if(time<this.retry)return;
        const ok=this.plan(car,end);
        this.retry=time+1200;
        if(!ok)return 'Return to a connected road';
    }
}
