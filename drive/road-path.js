import {key,cell,clamp} from './roads.js';

export function leg(s,a=0,b=s.len){
    const dir=b>a?1:-1;
    return {s,x:s.x+a*s.dx,z:s.z+a*s.dz,dx:dir*s.dx,dz:dir*s.dz,len:Math.abs(b-a)};
}
export function path(legs){
    let length=0;
    for(const l of legs){
        l.at=length;
        length+=l.len;
    }
    function index(d){
        let lo=0,hi=legs.length-1;
        while(lo<hi){
            const mid=(lo+hi+1)>>1;
            if(legs[mid].at<=d)lo=mid;
            else hi=mid-1;
        }
        return lo;
    }
    function point(d){
        const l=legs[index(d)],t=clamp(d-l.at,0,l.len);
        return {x:l.x+l.dx*t,z:l.z+l.dz*t,road:l.s,dx:l.dx,dz:l.dz};
    }
    function nearest(car,from,to){
        let gap=Infinity,d=from;
        for(let i=index(from);i<legs.length && legs[i].at<=to;i++){
            const l=legs[i],u=car.x-l.x,v=car.z-l.z;
            const t=clamp(u*l.dx+v*l.dz,0,l.len);
            const error=Math.hypot(u-t*l.dx,v-t*l.dz);
            if(error<gap){gap=error;d=l.at+t;}
        }
        return {gap,d};
    }
    return {legs,length,index,point,nearest};
}

// Stored street loops end with the longest straight. Split it in the
// middle to give a standing start clear of intersections in both directions.
export function racePath(roads,coords){
    const legs=[];
    for(let i=0;i<coords.length;i+=2){
        const k=(i+2)%coords.length;
        const x=coords[i]/10,z=coords[i+1]/10,X=coords[k]/10,Z=coords[k+1]/10;
        const s=roads.grid.get(key(cell(x),cell(z)))?.find(s=>!s.layer && !s.course &&
            (s.x===x && s.z===z && s.X===X && s.Z===Z || s.x===X && s.z===Z && s.X===x && s.Z===z));
        if(!s)return null;
        legs.push(s.x===x && s.z===z?leg(s):leg(s,s.len,0));
    }
    const last=legs.at(-1),half=last.len/2;
    last.len=half;
    legs.unshift({...last,x:last.x+last.dx*half,z:last.z+last.dz*half});
    return path(legs);
}

export class Trial {
    distance=0;
    elapsed=0;
    constructor(track){this.track=track;}
    step(car,dt){
        if(this.finished)return;
        if(!this.elapsed && Math.abs(car.v)<.01)return;
        this.elapsed+=dt;
        const {length,nearest,runoff}=this.track;
        const finish=this.track.legs.at(-1);
        const halfWidth=finish.s.w/2+(runoff||1);
        const {gap,d}=nearest(car,this.distance-15,this.distance+16);
        this.missed=gap>(runoff?halfWidth:12) || Math.abs(d-this.distance)>14;
        if(this.missed)return;
        // Never grant progress past a missed turn, even on parallel streets.
        this.distance=Math.max(this.distance,d);
        if(d<length-.01 || gap>=halfWidth || car.offroad)return;
        // Test actual travel across the gate, including sideways velocity.
        const sn=Math.sin(car.angle),cs=Math.cos(car.angle);
        const forward=sn*finish.dx-cs*finish.dz,right=cs*finish.dx+sn*finish.dz;
        if(car.v*forward+(car.slip||0)*right>0)this.finished=true;
    }
}
