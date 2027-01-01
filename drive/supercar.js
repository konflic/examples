import {wheelRadius} from './dynamics.js';
import * as T from '../vendor/three-0.187.0/three.webgpu.js';

// Layout produced by tools/supercar.mjs. A single packed download carries
// high-detail bodywork and the two different axle assemblies.
const colors={
    paint:0xff5911,mesh:0x161b22,carbon:0x292d33,trim_matte:0x24272b,trim_gloss:0x111823,
    lamp_housing:0x181d26,exhaust:0x868285,underbody:0x181a1d,panel_gap:0x0b1115,
    interior:0x22252c,leather:0x343038,leather_quilted:0x693b26,suede:0x222228,screen:0x287a95,
    brushed_metal:0xaab5c2,light_amber:0xff9525,glass_frit:0x13181c,glass_clear:0x7294a8,
    caliper:0xeb281d,light_drl:0xd9fcff,chrome:0xcad3e1,glass:0x1e3649,light_front:0xe9ffff,
    lens_clear:0xd1ebff,light_rear:0xea120d,reflector_red:0xab0c12,bolt:0x808594,
    mirror_glass:0x9ab8cd,lens_red:0xc71921,tire:0x1b1d22,rim_paint:0x596275,
    brake_disc:0x898c8e,disc_edge:0x505054,hub:0x42404c
};
export function unpack(buffer){
    const bytes=new Uint8Array(buffer),end=bytes.indexOf(10);
    const layout=JSON.parse(new TextDecoder().decode(bytes.subarray(0,end)));
    let pos=end+1+(end+1)%2;
    const groups={};
    for(const [name,count,length,ranges] of layout){
        const g=new T.BufferGeometry();
        const xyz=Float32Array.from(new Int16Array(buffer,pos,count*3),v=>v*.0001);
        g.setAttribute('position',new T.BufferAttribute(xyz,3));
        pos+=count*6;
        g.setAttribute('normal',new T.BufferAttribute(new Int8Array(buffer,pos,count*3),3,true));
        pos+=count*3+count%2;
        g.setIndex(new T.BufferAttribute(new Uint16Array(buffer,pos,length),1));
        pos+=length*2;
        if(name.startsWith('wheel')){
            const tint=new Float32Array(count*3);
            ranges.forEach(([start,material],j)=>{
                const col=new T.Color(colors[material]);
                for(let i=start;i<(ranges[j+1]?.[0]??count);i++)col.toArray(tint,i*3);
            });
            g.setAttribute('color',new T.BufferAttribute(tint,3));
        }
        groups[name]=g;
    }
    return groups;
}
export async function supercar(scene){
    const response=await fetch('drive/supercar.bin');
    if(!response.ok)throw Error('Missing supercar data');
    const data=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const groups=unpack(data);
    const model=new T.Group();
    model.midEngine=true;
    model.body=new T.Group();model.add(model.body);
    model.stockWing=new T.Group();
    const lens={glass_clear:.28,lens_clear:.16,lens_red:.35,glass:.84};
    for(const [name,geo] of Object.entries(groups)){
        if(name.startsWith('wheel'))continue;
        const Paint=name==='paint' || name==='glass'?T.MeshPhongNodeMaterial:T.MeshPhongMaterial;
        const material=name==='wing'?model.paint:new Paint({
            color:colors[name],shininess:name==='paint'?64:90,specular:name==='paint'?0x99969c:0x51545c,
            side:T.DoubleSide
        });
        if(name in lens){
            material.transparent=true;material.opacity=lens[name];
            material.depthWrite=false;material.side=T.FrontSide;
        }
        if(name==='light_drl'||name==='light_front')material.emissive.setHex(0x9accfa);
        if(name==='light_rear')model.lamps=material;
        if(name==='paint')model.paint=material;
        if(name==='glass')model.glass=material;
        model.body.add(new T.Mesh(geo,material));
    }
    const rubber=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:54,specular:0x636468});
    model.wheels=Array.from({length:4},(_,i)=>{
        const mesh=new T.Mesh(i<2?groups.wheelF:groups.wheelR,rubber);
        model.add(mesh);
        return mesh;
    });
    model.bodySurface=groups.paint;
    model.deck=[groups.paint,groups.wing];
    scene.add(model);return model;
}

// A small light rig for specular highlights on clearcoat and tinted windows.
export function finishCars(models){
    const [gt,coupe]=models;
    const plate=coupe.plate.clone();
    plate.position.set(0,.612,2.273);
    plate.scale.set(.98,.621,1);plate.rotation.x=.187;
    gt.body.add(plate);
    const shadow=gt.shadow=coupe.shadow.clone();
    shadow.scale.set(1.09,1.04,1);gt.add(shadow);

    const faces=Array.from({length:6},(_,i)=>{
        const canvas=document.createElement('canvas');
        canvas.width=canvas.height=256;
        const c=canvas.getContext('2d');
        const sky=c.createLinearGradient(0,0,0,256);
        for(const [at,col] of [[0,'#556686'],[.46,'#c7e1fb'],[.5,'#6d819d'],[.54,'#192130'],[1,'#080e15']])sky.addColorStop(at,col);
        c.fillStyle=i===2?'#73829a':i===3?'#080e15':sky;c.fillRect(0,0,256,256);
        c.fillStyle='#fffbec';
        if(i===2)for(const y of [20,32,214,226])c.fillRect(21,y,215,7);
        else if(i!==3)for(const x of [44,163])c.fillRect(x,73,55,12);
        return canvas;
    });
    const map=new T.CubeTexture(faces);
    map.colorSpace=T.SRGBColorSpace;map.needsUpdate=true;
    for(const model of models){
        for(const m of [model.paint,model.glass]){
            m.envMap=map;m.combine=T.MixOperation;
            m.reflectivity=m===model.paint ? .117 : .32;
        }
    }
}

export function poseWheel(model,i,x,y,z,spin,angle){
    const wheel=model.wheels[i],s=Math.sign(x),front=i<2;
    const r=wheelRadius(model.midEngine,front);
    wheel.position.set(s*(model.midEngine?(front?.912:.901):(front?.862:.896)),r,z);
    const custom=model.midEngine && wheel.geometry!==model.factory[i];
    wheel.scale.set(s*(custom?(front?1.08:1.408):1),custom?r/y:1,custom?r/y:1);
    wheel.rotation.set(spin,-angle,0,'YXZ');
}
