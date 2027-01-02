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
    step(car,height,grassAt){
        const grass=car.offroad;
        const leftDown=car.wheels?.[2]?.grounded!==false,rightDown=car.wheels?.[3]?.grounded!==false;
        if(car.airborne || (!leftDown && !rightDown)){this.prev=null;return;}
        const burn=!grass && Math.abs(car.wheelspin)>4 && Math.hypot(car.v,car.slip)<1;
        if((!grass && !burn && car.skid<.12) || (grass && !grassAt)){this.prev=null;return;}
        const dx=Math.sin(car.angle),dz=-Math.cos(car.angle);
        const x=car.x-dx*axle,z=car.z-dz*axle;
        const prev=this.prev;
        // The first rolling mark starts at the edge of the burnout patch.
        // On a dry launch the tires can hook up within one tread length.
        const spacing=prev?.burn && !burn ? .18 : .34;
        if(prev){
            // A wheel may lift and land within a single sampling interval.
            // Break only its stripe, even if the other tire keeps rolling.
            prev.left&&=leftDown;
            prev.right&&=rightDown;
            const stamp=burn && (!prev.burn || (leftDown && !prev.left) || (rightDown && !prev.right));
            if(!stamp && Math.hypot(x-prev.x,z-prev.z)<spacing)return;
        }
        // Each tire checks its own surface at a verge or crossing.
        const mark=side=>grassAt(x-dz*side*halfTrack,z+dx*side*halfTrack);
        const left=leftDown && (!grass || mark(-1)),right=rightDown && (!grass || mark(1));
        if(!left && !right){this.prev=null;return;}
        const slip=Math.min(1,Math.max(car.skid,Math.abs(car.wheelspin)/7));
        const alpha=grass ? .39+.39*slip : burn ? .82 : car.skid*.62;
        this.prev={x,z,dx,dz,grass,left,right,alpha,burn};
        if(!burn && (!prev || prev.grass!==grass || (!prev.left && !prev.right)))return;
        // A spinning tire can lay rubber without moving. Stamp a single
        // contact patch, keeping its centre as the start of the exit marks.
        const start=burn ? {...this.prev,x:x-.18*dx,z:z-.18*dz} : prev;
        const end=burn ? {...this.prev,x:x+.18*dx,z:z+.18*dz} : this.prev;
        const {position,color}=this.geometry.attributes;
        let i=this.cursor%capacity*8;
        for(const side of [-1,1]){
            const pressed=side<0 ? start.left && end.left : start.right && end.right;
            if(!pressed){
                // Clear any older mark in this half of the ring buffer.
                for(let j=0;j<4;j++)color.setW(i++,0);
                continue;
            }
            for(const point of [start,end])for(const edge of [-.115,.115]){
                const d=side*halfTrack+edge;
                const px=point.x-point.dz*d,pz=point.z+point.dx*d;
                position.setXYZ(i,px,height(px,pz,car)+.035,pz);
                if(grass)color.setXYZW(i++,.072,.054,.021,point.alpha);
                else color.setXYZW(i++,.012,.01,.018,point.alpha);
            }
        }
        position.needsUpdate=color.needsUpdate=true;
        this.geometry.setDrawRange(0,Math.min(++this.cursor,capacity)*12);
        this.visible=true;
    }
}
