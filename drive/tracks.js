import * as T from '../vendor/three-0.187.0/three.webgpu.js';

import {axle,halfTrack} from './dynamics.js';

// A bounded strip of tire prints, shared by both rear wheels. Each contact
// patch has its own quad so separate slides never connect across a reset.
const capacity=240;
export class Tracks extends T.Mesh {
    constructor(){
        const g=new T.BufferGeometry();
        super(g,new T.MeshBasicMaterial({vertexColors:true,transparent:true,
            depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}));
        this.frustumCulled=false;
        this.clearTracks();
        const index=[];
        for(let i=0;i<capacity*8;i+=4)index.push(i,i+1,i+2,i+1,i+3,i+2);
        g.setIndex(index);
        for(const [name,n] of [['position',3],['color',4]]){
            g.setAttribute(name,new T.BufferAttribute(new Float32Array(capacity*8*n),n).setUsage(T.DynamicDrawUsage));
        }
    }
    clearTracks(){
        this.cursor=0;
        this.prev=null;
        this.visible=false;
        this.geometry.setDrawRange(0,0);
    }
    step(car,height){
        if(car.offroad || car.skid<.12){this.prev=null;return;}
        const dx=Math.sin(car.angle),dz=-Math.cos(car.angle);
        const x=car.x-dx*axle,z=car.z-dz*axle;
        const prev=this.prev;
        if(prev && Math.hypot(x-prev.x,z-prev.z)<.34)return;
        this.prev={x,z,dx,dz,alpha:car.skid*.62};
        if(!prev)return;
        const {position,color}=this.geometry.attributes;
        let i=this.cursor%capacity*8;
        for(const side of [-1,1])for(const point of [prev,this.prev]){
            for(const edge of [-.115,.115]){
                const d=side*halfTrack+edge;
                const px=point.x-point.dz*d,pz=point.z+point.dx*d;
                position.setXYZ(i,px,height(px,pz,car)+.035,pz);
                color.setXYZW(i++,.012,.01,.018,point.alpha);
            }
        }
        position.needsUpdate=color.needsUpdate=true;
        this.geometry.setDrawRange(0,Math.min(++this.cursor,capacity)*12);
        this.visible=true;
    }
}
