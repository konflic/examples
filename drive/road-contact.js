import {axle,halfTrack} from './dynamics.js';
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
export function contact(car,model,height,dx=car.dx,dz=car.dz){
    const {x,z}=car,{axle,track}=model;
    const h=(u,v)=>height(x+u*dx-v*dz,z+u*dz+v*dx,car);
    const a=h(-axle,-track),b=h(-axle,track),c=h(axle,-track),d=h(axle,track);
    const grade=clamp((c+d-a-b)/(4*axle),-.43,.43);
    const maxRoll=model.maxRoll??.098;
    const camber=clamp((b+d-a-c)/(4*track),-maxRoll,maxRoll);
    const y=Math.max((a+b+c+d)*.25,h(0,0)-.074,
        a+axle*grade+track*camber-.075,b+axle*grade-track*camber-.075,
        c-axle*grade+track*camber-.075,d-axle*grade-track*camber-.075);
    return {y,grade,camber,tires:[a,b,c,d]};
}

const player={axle,track:halfTrack,maxRoll:.36};
export function playerContact(car,height){
    const dx=Math.sin(car.angle),dz=-Math.cos(car.angle);
    const fit=contact(car,player,height,dx,dz);
    const grade=Math.atan(fit.grade),roll=Math.atan(fit.camber*Math.cos(grade));
    // Project local points after the same YXZ rotation as the model.
    // The difference is the height the chassis needs to clear that point.
    const cg=Math.cos(grade),sg=Math.sin(grade),cr=Math.cos(roll),sr=Math.sin(roll);
    function support(forward,right){
        const u=forward*cg-right*sr*sg,v=right*cr;
        return height(car.x+u*dx-v*dz,car.z+u*dz+v*dx,car)-forward*sg-right*sr*cg;
    }
    const travel=car.wheels.map(w=>support(-w.z,w.x));
    let y=Math.max(fit.y,...travel.map(h=>h-.055));
    // On sharp changes in grade the bumper can touch before the wheels.
    let body=-Infinity;
    for(const end of [-2.32,2.32]){
        for(const side of [-.92,0,.92]){
            const min=support(end,side)-.09;
            y=Math.max(y,min);
            body=Math.max(body,min-end*car.pitch-side*car.roll);
        }
    }
    for(let i=0;i<4;i++)travel[i]=clamp((travel[i]-y)*cg*cr,-.095,.055);
    // Limit compression at the low bumper and at each wheel arch.
    let lift=Math.max(car.heave,body-y);
    for(let i=0;i<4;i++){
        const w=car.wheels[i];
        lift=Math.max(lift,travel[i]+w.z*car.pitch-w.x*car.roll-.072);
    }
    return {y:y+.009,grade,roll,travel,lift};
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
