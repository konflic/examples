import * as T from '../vendor/three-0.187.0/three.webgpu.js';
import {uniform,vec2,vec4,positionWorld,normalWorld,positionViewDirection,normalView,
    output,cubeTexture,texture,mix,smoothstep} from '../vendor/three-0.187.0/three.tsl.js';
import {SIZE} from './roads.js';

const storage='bay-drive.lighting.v1';
export function preferences(){
    let saved;
    try{saved=JSON.parse(localStorage.getItem(storage));}catch{}
    return {reflections:saved?.reflections!==false,shadows:saved?.shadows!==false};
}

// The driver's visibility pass compacts each index buffer. A reflection
// also needs the geometry behind the camera. Share all vertex buffers and
// give the local passes their own complete, immutable set of indices.
function surroundingGeometry(tile){
    const src=tile.mesh.geometry,g=new T.BufferGeometry();
    for(const [name,attr] of Object.entries(src.attributes))g.setAttribute(name,attr);
    g.setIndex(new T.BufferAttribute(tile.source,1));
    g.boundingSphere=src.boundingSphere;
    src.addEventListener('dispose',()=>g.dispose());
    return g;
}

const radius=24,size=1024;
const sun=new T.Vector3(-.55,1,-.84).normalize();
const faces=[0,1,4,5,2,3];
export class CarLighting {
    local=new T.Scene();
    proxies=new WeakMap();
    targets=[];
    constructor(world,models){
        this.world=world;
        this.local.background=new T.Color(0);
        this.models=models;
        this.paving=new Map(world.paving.map(m=>[m,new T.MeshBasicMaterial({
            map:m.map,vertexColors:true,side:T.DoubleSide
        })]));
        for(const car of models){
            for(const material of [car.paint,car.glass,car.kitMaterial]){
                this.targets.push({material,studio:material.envMap,
                    strength:material===car.glass?.52:material===car.paint?.17:.11});
            }
        }
        this.set(preferences());
    }
    set(options){
        this.options=options;
        try{localStorage.setItem(storage,JSON.stringify(options));}catch{}
        if(options.reflections && !this.probe){
            const target=new T.CubeRenderTarget(192,{generateMipmaps:false,minFilter:T.LinearFilter});
            this.probe=new T.CubeCamera(.23,245,target);
        }
        if(options.shadows && !this.depth)this.createShadows();
        this.apply(false);
    }
    createShadows(){
        const depth=new T.DepthTexture(size,size,T.UnsignedIntType);
        depth.compareFunction=T.LessEqualCompare;
        depth.magFilter=depth.minFilter=T.LinearFilter;
        this.depth=new T.RenderTarget(size,size,{depthTexture:depth,format:T.RedFormat});
        this.light=new T.OrthographicCamera(-radius,radius,radius,-radius,.1,285);
        this.light.coordinateSystem=T.WebGPUCoordinateSystem;
        this.light.updateProjectionMatrix();
        this.matrix=uniform(new T.Matrix4());
        this.solid=new T.MeshBasicMaterial({side:T.DoubleSide});
        this.blocker=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false});
        const project=p=>this.matrix.mul(vec4(p,1)).xyz;
        const uv=p=>p.xy.mul(vec2(.5,-.5)).add(.5);
        // Only moving vehicles write to the red channel. Existing pavement
        // textures already contain building shade. All casters write depth
        // so the car itself can drive in and out of a building's shadow.
        const road=project(positionWorld),xy=uv(road);
        const fade=smoothstep(.72,.97,road.x.abs().max(road.y.abs())).oneMinus();
        const mask=texture(this.depth.texture,xy).r;
        const behind=texture(depth,xy).compare(road.z.sub(.0002)).oneMinus();
        this.street=vec4(output.rgb.mul(mask.mul(behind).mul(fade).mul(.57).oneMinus()),output.a);
        const car=project(positionWorld.add(normalWorld.mul(.037)));
        const lit=texture(depth,uv(car)).compare(car.z.sub(.00012));
        this.sunlight=lit.mul(.47).add(.53);
    }
    apply(studio){
        const reflections=!studio && this.options.reflections;
        const shadows=!studio && this.options.shadows;
        this.refresh=true;
        this.local.clear();
        for(const {material,studio:map,strength} of this.targets){
            material.envMap=reflections?null:map;
            let color=output.rgb;
            if(shadows)color=color.mul(this.sunlight);
            if(reflections){
                // Grazing angles show more of the environment. Keep the
                // original alpha so tint choices still reveal the interior.
                const rim=normalView.dot(positionViewDirection).abs().oneMinus().pow(3);
                const gloss=rim.mul(.33).add(strength);
                color=mix(color,cubeTexture(this.probe.renderTarget.texture).rgb,gloss);
            }
            material.outputNode=reflections || shadows?vec4(color,output.a):null;
            material.needsUpdate=true;
        }
        for(const car of this.models)car.shadow.material.opacity=shadows?.47:1;
        for(const mat of this.world.paving)this.receiver(mat,shadows);
        for(const group of this.world.tiles.values())if(group.road)this.receiver(group.road.material,shadows);
    }
    receiver(material,active=this.options.shadows){
        material.outputNode=active?this.street:null;
        material.needsUpdate=true;
    }
    // A small scene prevents the reflection probe from sampling itself or
    // recursively generating rear views, and keeps the skyline out of both passes.
    add(source,material,tile){
        let mesh=this.proxies.get(source);
        if(!mesh){
            mesh=new T.Mesh(tile?surroundingGeometry(tile):source.geometry,material);
            mesh.matrixAutoUpdate=false;
            mesh.frustumCulled=source.frustumCulled;
            this.proxies.set(source,mesh);
        }
        if(!tile)mesh.geometry=source.geometry;
        mesh.material=material;
        mesh.matrix.copy(source.matrixWorld);
        mesh.matrixWorldNeedsUpdate=true;
        mesh.renderOrder=material===this.blocker?1:0;
        this.local.add(mesh);
        return mesh;
    }
    collect(model,shadow){
        const world=this.world,{x,z}=model.position;
        this.local.clear();
        for(const group of world.tiles.values()){
            const {i,j,lod}=group.userData;
            if(lod===2 || Math.hypot((i+.5)*SIZE-x,(j+.5)*SIZE-z)>(shadow?215:285))continue;
            const tile=group.visibility;
            if(tile)this.add(tile.mesh,shadow?this.blocker:world.walls,tile);
            if(!shadow && group.road)this.add(group.road,group.baseRoad);
        }
        for(const m of world.structures)if(m.visible){
            const sphere=m.geometry.boundingSphere;
            if(sphere.center.distanceTo(model.position)<sphere.radius+155)
                this.add(m,shadow?this.blocker:this.paving.get(m.material)??m.material);
        }
        if(world.fleet?.visible)this.add(world.fleet,shadow?this.solid:world.walls);
        for(const tram of world.roads.transit)if(Math.hypot(tram.x-x,tram.z-z)<(shadow?50:165)){
            tram.mesh.updateMatrixWorld();
            this.add(tram.mesh,shadow?this.solid:world.walls);
        }
        if(shadow){
            model.updateMatrixWorld(true);
            model.traverseVisible(m=>{
                if(m.isMesh && (!m.material.transparent || m.material===model.glass))this.add(m,this.solid);
            });
        }else{
            world.sky.updateMatrixWorld();
            const sky=this.add(world.sky,world.sky.material);
            sky.matrix.scale(new T.Vector3(.06,.06,.06)).setPosition(this.probe.position);
            sky.renderOrder=-10;
            if(world.water?.visible){
                world.water.updateMatrixWorld();
                this.add(world.water,world.water.material);
            }
        }
    }
    draw(renderer,model,time){
        const {reflections,shadows}=this.options;
        if(!reflections && !shadows)return;
        const p=model.position;
        if(shadows){
            const light=this.light;
            light.position.copy(p).addScaledVector(sun,230);
            light.lookAt(p);
            light.updateMatrixWorld();
            // Quantize the light's transverse motion to one shadow texel.
            const m=light.matrixWorldInverse.clone(),step=2*radius/size;
            for(const k of [12,13])m.elements[k]=Math.round(m.elements[k]/step)*step;
            light.position.setFromMatrixPosition(m.invert());
            light.updateMatrixWorld();
            this.matrix.value.multiplyMatrices(light.projectionMatrix,light.matrixWorldInverse);
            this.collect(model,true);
            renderer.setRenderTarget(this.depth);
            renderer.render(this.local,light);
            renderer.setRenderTarget(null);
        }
        if(reflections){
            const probe=this.probe;
            const full=this.refresh || probe.position.distanceTo(p)>16;
            if(!full && time<this.next)return;
            probe.position.copy(p);probe.position.y+=1.36;
            this.collect(model,false);
            if(full){
                probe.update(renderer,this.local);
                this.face=0;this.refresh=false;
            }else{
                // Stagger the six directions across frames while driving.
                const i=faces[this.face++%6];
                probe.updateMatrixWorld();
                renderer.setRenderTarget(probe.renderTarget,i);
                renderer.render(this.local,probe.children[i]);
                renderer.setRenderTarget(null);
            }
            this.next=time+16;
        }
    }
}
