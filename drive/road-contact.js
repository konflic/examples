import {playerPlane,supports} from './suspension.js';
import {SIZE,clamp} from './roads.js';
export {contact} from './suspension.js';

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

export function playerContact(car,height){
    // Rendering reads the same pose and individual contact travel that
    // drove the last physics tick. Only a fresh spawn needs a static fit.
    if(car.suspension){
        const {bounce,grade,camber:roll}=car.suspension;
        return {y:bounce.road+.009,grade,roll,lift:car.bodyY-bounce.road,
            travel:car.wheels.map(w=>w.travel)};
    }
    const fit=playerPlane(car,height);
    const {grade,roll}=fit;
    const {tires,floor,up}=supports(car,height,grade,roll);
    const y=Math.max(fit.y,floor,...tires.map(h=>h-.055));
    const travel=tires.map(h=>clamp((h-y)*up,-.095,.055));
    return {y:y+.009,grade,roll,travel,lift:0};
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
