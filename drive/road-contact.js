import {SIZE,clamp} from './roads.js';

export const groundDivisions=20;

// Match the diagonal of the two triangles in each PlaneGeometry cell. The
// height field itself has sharper changes than the drivable mesh, especially
// where one road meets another. Cache grid vertices during world streaming.
export function roadMeshHeight(height){
    const step=SIZE/groundDivisions,cache=new Map();
    function sample(i,j){
        const id=i*65536+j;
        if(!cache.has(id)){
            if(cache.size>=16384)cache.clear();
            cache.set(id,height(i*step,j*step));
        }
        return cache.get(id);
    }
    return (x,z)=>{
        const i=Math.floor(x/step),j=Math.floor(z/step),u=x/step-i,v=z/step-j;
        const b=sample(i+1,j),c=sample(i,j+1);
        return u+v<=1?sample(i,j)*(1-u-v)+b*u+c*v:
            sample(i+1,j+1)*(u+v-1)+b*(1-v)+c*(1-u);
    };
}

// Fit a plane through the four tire patches. Limit body roll over gutters
// and allow the individual wheels to take up small changes at a crest.
export function contact(car,model,height){
    const {x,z,dx,dz}=car,{axle,track}=model;
    const h=(u,v)=>height(x+u*dx-v*dz,z+u*dz+v*dx,car);
    const a=h(-axle,-track),b=h(-axle,track),c=h(axle,-track),d=h(axle,track);
    const grade=clamp((c+d-a-b)/(4*axle),-.43,.43);
    const camber=clamp((b+d-a-c)/(4*track),-.098,.098);
    const y=Math.max((a+b+c+d)*.25,h(0,0)-.074,
        a+axle*grade+track*camber-.075,b+axle*grade-track*camber-.075,
        c-axle*grade+track*camber-.075,d-axle*grade-track*camber-.075);
    return {y,grade,camber,tires:[a,b,c,d]};
}

// Use an orthonormal forward/up/right frame. Adding slope directly to
// vertex heights used to shear the entire body, including glass and tires.
export function placeVehicle(out,offset,src,x,y,z,dx,dz,grade,camber=0,model,tires,spin=0){
    const f=1/Math.hypot(1,grade),up=1/Math.hypot(1,grade,camber);
    const fy=grade*f,ux=-grade*up,uz=-camber*up;
    const sx=uz*fy,sy=-uz*f,sz=f*up-fy*ux;
    const cos=Math.cos(spin),sin=Math.sin(spin);
    let wheel=0,next=model?.wheels[0]?.start??Infinity;
    let pivot=0,travel=0;
    for(let i=0;i<src.length;i+=3){
        if(i===next){
            const w=model.wheels[wheel];
            pivot=w.x;
            travel=clamp(tires[wheel]-y-pivot*grade-w.side*model.track*camber,-.052,.065);
            next=model.wheels[++wheel]?.start??Infinity;
        }
        let t=src[i],h=src[i+1];
        const w=src[i+2];
        if(wheel){
            const u=t-pivot,v=h-model.radius;
            t=pivot+u*cos+v*sin;
            h=model.radius+v*cos-u*sin+travel;
        }
        const along=t*f+h*ux+w*sx,side=h*uz+w*sz;
        out[offset++]=x+dx*along-dz*side;
        out[offset++]=y+t*fy+h*up+w*sy;
        out[offset++]=z+dz*along+dx*side;
    }
}
