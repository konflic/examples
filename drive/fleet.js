import * as T from '../vendor/three-0.187.0/three.webgpu.js';
import {vehicles,vehicleGeometry,placeVehicle} from './vehicles.js';
import {fleetSize} from './traffic.js';
import {hidden} from './visibility.js';

// A slot always has the same body. Only its positions and the list of visible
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
            this.slots.push({offset,position:data.position,index:Uint32Array.from(data.index,n=>n+offset/3)});
            colors.push(...data.color);
            uv.push(...data.uv);
            count+=data.index.length;
        }
        g.setAttribute('position',new T.BufferAttribute(new Float32Array(colors.length),3).setUsage(T.DynamicDrawUsage));
        g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
        g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
        g.setIndex(new T.BufferAttribute(new Uint32Array(count),1).setUsage(T.DynamicDrawUsage));
    }
    update(cars,height,view){
        const {box,frustum,eye,shadows}=view;
        const g=this.geometry,position=g.attributes.position;
        let count=0;
        position.clearUpdateRanges();
        g.index.clearUpdateRanges();
        for(const a of cars){
            const {x,z,dx,dz,length,slot}=a;
            const y=height(x,z),r=length*.5;
            const grade=(height(x+dx*r,z+dz*r)-height(x-dx*r,z-dz*r))/length;
            const camber=(height(x-dz,z+dx)-height(x+dz,z-dx))*.5;
            const radius=r+a.width*.5, rise=Math.abs(grade)*r+Math.abs(camber)*a.width+.6;
            box.min.set(x-radius,y-rise,z-radius);
            box.max.set(x+radius,y+a.height+rise,z+radius);
            if(!frustum.intersectsBox(box)||hidden(box,eye,shadows))continue;
            const data=this.slots[slot];
            placeVehicle(position.array,data.offset,data.position,x,y,z,dx,dz,grade,camber);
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
