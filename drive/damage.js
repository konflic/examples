import * as T from '../vendor/three-0.187.0/three.webgpu.js';

const travel={parked:.075,planter:.046,cabinet:.05,bench:.14,papers:.14,bin:.21,cone:.26,hydrant:0,meter:0};

// Deform only the struck range of the existing tile. Rotate about the base
// and update its contact segment along with the visible geometry.
export function knock(tile,item,dx,dz,speed,ground){
    if(item.hit || speed<1.6)return;
    const {start,end,x,y,z,kind,k,range}=item;
    const position=tile.mesh.geometry.attributes.position;
    const source=position.array.slice(start,end);
    const dist=Math.min(3.2,travel[kind]*speed);
    const tip=['meter','bin','papers','cone','bench','hydrant'].includes(kind);
    const angle=tip?Math.min(1.54,speed*.29):0;
    const yaw=kind==='parked'?Math.min(.22,speed*.012):0;
    const [a,b,c,d]=tile.obstacles.slice(k,k+4);
    item.hit=true;
    let elapsed=0;
    const bounds=tile.ranges;
    for(let i=0;i<3;i++){bounds[range+i]-=5;bounds[range+i+3]+=5;}
    tile.mesh.geometry.boundingBox.expandByScalar(5);
    tile.mesh.geometry.boundingSphere?.expandByPoint(new T.Vector3(x+dx*5,y,z+dz*5));
    tile.moving.push(dt=>{
        elapsed+=dt;
        const t=Math.min(1,elapsed/.77),ease=1-(1-t)**3;
        const sn=Math.sin(angle*ease),cs=Math.cos(angle*ease);
        const sin=Math.sin(yaw*ease),cos=Math.cos(yaw*ease);
        const X=x+dx*dist*ease,Z=z+dz*dist*ease;
        let clearance=Infinity;
        for(let i=0;i<source.length;i+=3){
            const u=source[i]-x,h=source[i+1]-y,v=source[i+2]-z;
            const along=dx*u+dz*v;
            const delta=h*sn+along*(cs-1);
            const H=h*cs-along*sn;
            position.array[start+i]=X+u*cos-v*sin+dx*delta;
            position.array[start+i+1]=y+H;
            position.array[start+i+2]=Z+v*cos+u*sin+dz*delta;
            // Keep the rigid mesh together. The lowest corner after a fall
            // can be several metres downhill from the original anchor.
            const floor=ground?ground(position.array[start+i],position.array[start+i+2]):y;
            clearance=Math.min(clearance,y+H-floor);
        }
        const bounce=tip?dist*.17*Math.sin(Math.PI*t):0;
        const lift=bounce-clearance*ease;
        for(let i=start+1;i<end;i+=3)position.array[i]+=lift;
        const reach=tip?sn*.85:0;
        tile.obstacles.set([X+(a-x)*cos-(b-z)*sin,Z+(a-x)*sin+(b-z)*cos,
            X+(c-x)*cos-(d-z)*sin+dx*reach,Z+(c-x)*sin+(d-z)*cos+dz*reach],k);
        position.addUpdateRange(start,end-start);
        position.needsUpdate=true;
        return t<1;
    });
}

// One bounded instance pool for impact chips and broken hydrant sprays.
export class Debris extends T.InstancedMesh {
    constructor(){
        super(new T.BoxGeometry(),new T.MeshBasicMaterial(),256);
        this.setColorAt(0,new T.Color());
        this.count=0;this.frustumCulled=false;
        this.parts=[];this.jets=[];this.pose=new T.Object3D();
    }
    emit(x,y,z,dx,dz,kind,speed){
        const water=kind==='water';
        if(kind==='hydrant' && speed>3)this.jets.push({x,y,z,life:6});
        const palette=water?[0x80e8ff,0xe3fbff]:kind==='tree'?[0x65943b,0xacc653,0x764624]:
            kind==='cone'?[0xff7334,0xece2d2]:[0xffbb60,0x434956,0xf1d6a4,0x939fa9];
        for(let i=0;i<(water?2:Math.min(24,5+speed));i++){
            if(this.parts.length>=256)this.parts.shift();
            const r=()=>Math.random()-.5;
            const scatter=water?2:Math.min(10,speed*.75);
            this.parts.push({x,y:y+.42,z,floor:y,vx:dx*1.5+r()*scatter,vz:dz*1.5+r()*scatter,
                vy:water?7+Math.random()*3:1+Math.random()*4,life:water?1.8:.5+Math.random()*.65,
                size:.046+Math.random()*.065,color:palette[i%palette.length]});
        }
    }
    step(dt){
        for(let i=this.jets.length-1;i>=0;i--){
            const j=this.jets[i];
            if((j.life-=dt)<=0)this.jets.splice(i,1);
            else this.emit(j.x,j.y,j.z,0,0,'water',0);
        }
        for(let i=this.parts.length-1;i>=0;i--){
            const p=this.parts[i];
            if((p.life-=dt)<=0){this.parts.splice(i,1);continue;}
            p.vy-=14*dt;p.x+=p.vx*dt;p.z+=p.vz*dt;p.y+=p.vy*dt;
            if(p.y<p.floor){p.y=p.floor;p.vy*=-.29;}
        }
    }
    update(){
        const o=this.pose;
        this.count=this.parts.length;
        if(!this.count)return;
        for(const [i,p] of this.parts.entries()){
            o.position.set(p.x,p.y,p.z);
            o.rotation.set(p.life*8,p.life*6,p.life*11);
            const size=p.size*Math.min(1,p.life*5);
            o.scale.set(size,size*1.85,size*.65);o.updateMatrix();
            this.setMatrixAt(i,o.matrix);this.setColorAt(i,new T.Color(p.color));
        }
        this.instanceMatrix.needsUpdate=this.instanceColor.needsUpdate=true;
    }
}
