import * as T from '../vendor/three-0.187.0/three.webgpu.js';
import {vehicles,vehicleGeometry,placeVehicle} from './vehicles.js';
import {contact} from './road-contact.js';
import {fleetSize} from './traffic.js';
import {hidden} from './visibility.js';

// A slot always has the same body. Only positions, lamp colors and visible
// triangles change. All traffic is submitted with one material and one draw.
export class Fleet extends T.Mesh {
    constructor(material){
        const g=new T.BufferGeometry();
        super(g,material);
        this.frustumCulled=false;
        this.slots=[];
        const colors=[],uv=[];
        let count=0;
        for(let i=0;i<fleetSize;i++){
            const data=vehicleGeometry(i%vehicles.length);
            const offset=colors.length;
            this.slots.push({model:data,offset,lamps:data.lamps,color:data.color,position:data.position,index:Uint32Array.from(data.index,n=>n+offset/3)});
            colors.push(...data.color);
            uv.push(...data.uv);
            count+=data.index.length;
        }
        g.setAttribute('position',new T.BufferAttribute(new Float32Array(colors.length),3).setUsage(T.DynamicDrawUsage));
        g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
        g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
        g.setIndex(new T.BufferAttribute(new Uint32Array(count),1).setUsage(T.DynamicDrawUsage));
    }
    update(cars,height,view,around=0){
        const {box,frustum,eye,shadows}=view;
        const g=this.geometry,{position,color}=g.attributes;
        let count=0;
        position.clearUpdateRanges();
        color.clearUpdateRanges();
        g.index.clearUpdateRanges();
        for(const a of cars){
            const {x,z,dx,dz,length,slot}=a;
            const data=this.slots[slot];
            const {y,grade,camber,tires}=contact(a,data.model,height);
            const r=length*.5;
            const radius=r+a.width*.5, rise=Math.abs(grade)*r+Math.abs(camber)*a.width+.6;
            box.min.set(x-radius,y-rise,z-radius);
            box.max.set(x+radius,y+a.height+rise,z+radius);
            // Cars just behind the driver can still cast a shadow or appear in glass.
            if((x-eye.x)**2+(z-eye.z)**2>=around*around &&
                (!frustum.intersectsBox(box)||hidden(box,eye,shadows)))continue;
            const signal=a.blink?(a.wait>1?2:a.turn):0;
            const state=signal*2+Number(a.braking);
            if(data.state!==state){
                data.state=state;
                for(const lamp of data.lamps){
                    const start=data.offset+lamp.start;
                    const flash=signal===lamp.side || signal===2;
                    for(let k=0;k<36;k+=3){
                        const lit=k<12?a.braking:flash;
                        if(lit)color.array.set(k<12?[2,.055,.018]:[1,.51,.015],start+k);
                        else color.array.set(data.color.subarray(lamp.start+k,lamp.start+k+3),start+k);
                    }
                    color.addUpdateRange(start,36);
                }
                color.needsUpdate=true;
            }
            placeVehicle(position.array,data.offset,data.position,x,y,z,dx,dz,grade,camber,data.model,tires,(a.odometer||0)/data.model.radius);
            position.addUpdateRange(data.offset,data.position.length);
            g.index.array.set(data.index,count);
            count+=data.index.length;
        }
        this.visible=count>0;
        if(!count)return;
        g.setDrawRange(0,count);
        g.index.addUpdateRange(0,count);
        g.index.needsUpdate=position.needsUpdate=true;
    }
}
