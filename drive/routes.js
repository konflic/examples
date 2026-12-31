import {key,cell,clamp} from './roads.js';

export function lane(s,dir){
    return {s,dir,x:dir>0?s.x:s.X,z:dir>0?s.z:s.Z,dx:s.dx*dir,dz:s.dz*dir};
}

// Quantized OSM segments share exact endpoints, including at tile boundaries.
export function exits(roads,current){
    const {s,dir}=current;
    const x=dir>0?s.X:s.x,z=dir>0?s.Z:s.z;
    const out=[];
    for(const next of roads.grid.get(key(cell(x),cell(z)))||[]){
        if(s===next)continue;
        if(next.x===x && next.z===z)out.push(lane(next,1));
        else if(!next.one && next.X===x && next.Z===z)out.push(lane(next,-1));
    }
    return out;
}

// Look four seconds ahead, following bends and sampling the other exits at
// junctions. Steering changes which exit gets the longer look-ahead.
export function predict(roads,car){
    const {x,z,angle,v,steer,slip=0}=car;
    const speed=Math.hypot(v,slip),sign=v<0?-1:1;
    const course=angle+Math.atan2(slip,v);
    const dx=Math.sin(course),dz=-Math.cos(course);
    const near=roads.nearest(x,z),points=[];
    let remaining=clamp(speed*4+32,36,212);
    if(!near || near.d>near.s.w/2+1 || Math.abs(near.s.dx*dx+near.s.dz*dz)<.5){
        for(let d=0;d<remaining;d+=24)points.push([x+d*dx,z+d*dz]);
        return points;
    }
    const dir=near.s.dx*dx+near.s.dz*dz>0?1:-1;
    let path=lane(near.s,dir),start=dir>0?near.t:near.s.len-near.t;
    for(let n=0;n<24 && remaining>0;n++){
        const end=Math.min(path.s.len,start+remaining);
        for(let t=start;t<end;t+=28)points.push([path.x+t*path.dx,path.z+t*path.dz]);
        points.push([path.x+end*path.dx,path.z+end*path.dz]);
        remaining-=end-start;
        if(remaining<=0)break;
        const options=exits(roads,path);
        if(!options.length)break;
        const score=o=>path.dx*o.dx+path.dz*o.dz+1.6*steer*sign*(path.dx*o.dz-path.dz*o.dx);
        options.sort((a,b)=>score(b)-score(a));
        for(const side of options.slice(1)){
            const d=Math.min(remaining,side.s.len,65);
            points.push([side.x+side.dx*d,side.z+side.dz*d]);
        }
        path=options[0];
        start=0;
    }
    return points;
}

export function aheadTiles(roads,car){
    const ahead=new Map();
    for(const [x,z] of predict(roads,car)){
        for(let i=cell(x-34);i<=cell(x+34);i++)for(let j=cell(z-34);j<=cell(z+34);j++){
            const id=key(i,j);
            if(!ahead.has(id))ahead.set(id,Math.hypot(x-car.x,z-car.z));
        }
    }
    return ahead;
}
