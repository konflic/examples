import * as T from '../vendor/three-0.187.0/three.webgpu.js';
import {axle,halfTrack} from './dynamics.js';

// Short-lived faceted puffs in world space. A fixed pool and one draw for
// both driven wheels, with the simulation independent of render frequency.
const limit=96;
const shape=new T.IcosahedronGeometry(1,0).attributes.position;
export class TireSmoke extends T.Mesh {
    constructor(){
        const g=new T.BufferGeometry();
        super(g,new T.MeshBasicMaterial({transparent:true,vertexColors:true,depthWrite:false}));
        this.frustumCulled=false;
        for(const [name,n] of [['position',3],['color',4]])
            g.setAttribute(name,new T.BufferAttribute(new Float32Array(shape.count*limit*n),n).setUsage(T.DynamicDrawUsage));
        this.pool=Array.from({length:limit},()=>({}));
        this.clearSmoke();
    }
    clearSmoke(){
        this.cursor=this.credit=this.heat=0;
        for(const p of this.pool)p.life=0;
        this.visible=false;
        this.geometry.setDrawRange(0,0);
    }
    step(car,height,dt){
        for(const p of this.pool)if(p.life>0)p.life-=dt;
        const speed=Math.hypot(car.v,car.slip,car.wheelspin);
        const left=car.wheels?.[2]?.grounded!==false,right=car.wheels?.[3]?.grounded!==false;
        const slip=car.airborne || (!left && !right) || car.offroad || speed<2 ? 0 :
            Math.min(1,Math.max(car.skid,Math.abs(car.wheelspin)/12));
        // Sustained slip builds a denser plume. Stop adding smoke as soon
        // as grip returns and let the existing clouds drift away.
        const work=slip*Math.min(1,(car.slipPower||0)/58);
        this.heat+=(work-this.heat)*(1-Math.exp(-dt*1.7));
        if(slip<.15){this.credit=0;return;}
        this.credit+=dt*(7+slip*Math.min(30,1.8*speed)+6*this.heat);
        if(this.credit<1)return;
        this.credit--;
        const dx=Math.sin(car.angle),dz=-Math.cos(car.angle);
        const jet=Math.tanh(car.wheelspin/10);
        for(const side of [-1,1]){
            if(side<0 ? !left : !right)continue;
            const p=this.pool[this.cursor++%limit];
            const x=car.x-dx*axle-dz*side*halfTrack,z=car.z-dz*axle+dx*side*halfTrack;
            p.x=x;p.y=height(x,z,car)+.12;p.z=z;
            p.duration=p.life=.52+Math.random()*.16+.4*this.heat;
            p.strength=slip*(.58+.42*this.heat);
            p.phase=Math.random()*6.28;
            // Eject smoke behind a spinning tire and around the fender,
            // even while the front brakes are holding the car still.
            const lateral=car.slip*.16+side*(.46+.63*Math.random()+.66*Math.abs(jet));
            const along=car.v*.14-jet*(1.55+Math.random());
            p.vx=dx*along-dz*lateral;p.vz=dz*along+dx*lateral;
        }
    }
    update(){
        const {position,color}=this.geometry.attributes;
        let n=0;
        for(const p of this.pool){
            if(p.life<=0)continue;
            const age=p.duration-p.life,t=age/p.duration;
            const alpha=(.04+.23*p.strength)*(1-t)**1.35;
            const r=(.18+(.57+.6*p.strength)*t)*(1+.19*Math.sin(p.phase));
            const u=Math.sin(p.phase+t),v=Math.cos(p.phase+t);
            for(let i=0;i<shape.count;i++){
                const x=shape.getX(i),y=shape.getY(i),z=shape.getZ(i);
                const shade=.68+.16*y+.064*x;
                position.setXYZ(n,p.x+age*p.vx+r*(v*x+u*z),p.y+age*(.66+.22*u)+r*(y*.69+.25*x*v),p.z+age*p.vz+r*(v*z-u*x)*1.12);
                color.setXYZW(n++,shade,shade+.025,shade+.056,alpha);
            }
        }
        this.visible=n>0;
        this.geometry.setDrawRange(0,n);
        if(n)position.needsUpdate=color.needsUpdate=true;
    }
}
