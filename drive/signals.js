// Merge the short links between signal nodes on divided streets. Both the
// worker and traffic simulation build the same approach IDs from the map.
export function junctions(segments){
    const nodes=new Map();
    function node(x,z){
        const id=x*10*200000+z*10;
        if(!nodes.has(id))nodes.set(id,{id,arms:[],priority:0});
        return nodes.get(id);
    }
    function root(n){
        while(n.parent)n=n.parent;
        return n;
    }
    for(const s of segments){
        if(s.type<3 || s.type>=8)continue;
        if(s.a===2 && s.b===2 && s.len<23){
            const a=root(node(s.x,s.z)),b=root(node(s.X,s.Z));
            if(a!==b)b.parent=a;
        }
    }
    for(const s of segments){
        if(s.type<3 || s.type>=8 || s.len<19)continue;
        for(const dir of [-1,1]){
            const flag=dir>0?s.b:s.a;
            if(!flag || (dir<0 && s.one))continue;
            const n=root(dir>0?node(s.X,s.Z):node(s.x,s.z));
            n.arms.push({s,dir});
            if(flag===2)n.lights=true;
            if(s.type>n.priority){n.priority=s.type;n.axis=s;}
        }
    }
    for(const n of nodes.values()){
        const shift=Math.abs(Math.imul(n.id,2654435761))%360/10;
        for(const {s,dir} of n.arms){
            const across=Math.abs(s.dx*n.axis.dx+s.dz*n.axis.dz)<.66;
            const control={id:n.id,signal:!!n.lights,offset:(shift+(across?18:0))%36};
            if(dir>0)s.endControl=control;
            else s.startControl=control;
        }
    }
}

// 14 s green, 3 s amber and 1 s all red before releasing the cross street.
export function phase(offset,time){
    const t=(time+offset)%36;
    return t<14?'green':t<17?'amber':'red';
}

export const stopLine=10.4;
export const controlFor=p=>p.dir>0?p.s.endControl:p.s.startControl;
const colors={green:[.04,1,.42],amber:[1,.57,.012],red:[1,.036,.014]};
const lenses=['green','amber','red'];
export function lampHead(mesh,x,y,z,dx,dz,offset){
    mesh.box(x,y,z,.49,1.56,.64,'#15202a',dx,dz);
    mesh.lights.push({first:mesh.c.length,offset});
    for(let i=0;i<3;i++){
        const point=a=>{
            const w=Math.sin(a)*.207;
            return [x-dx*.26-dz*w,y+.3+i*.48+Math.cos(a)*.207,z-dz*.26+dx*w];
        };
        for(let k=0;k<6;k++){
            const angle=k*Math.PI/6;
            mesh.quad(point(angle),point(angle+Math.PI/6),point(-angle-Math.PI/6),point(-angle),'#111820');
        }
    }
}
export function updateLights(lights,attribute,time){
    for(const lamp of lights){
        const state=phase(lamp.offset,time);
        if(state===lamp.state)continue;
        lamp.state=state;
        let i=lamp.first;
        for(const name of lenses){
            const color=name===state?colors[name]:[.011,.015,.022];
            for(let k=0;k<24;k++){attribute.array.set(color,i);i+=3;}
        }
        attribute.addUpdateRange(lamp.first,i-lamp.first);
        attribute.needsUpdate=true;
    }
}
