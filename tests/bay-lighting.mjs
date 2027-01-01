import assert from 'node:assert/strict';
import * as T from '../vendor/three-0.187.0/three.webgpu.js';
import {CarLighting,preferences} from '../drive/lighting.js';

const storage=new Map();
globalThis.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
const map=new T.CubeTexture();
function model(){
    const m=new T.Group();
    for(const k of ['paint','kitMaterial','glass'])m[k]=new T.MeshPhongNodeMaterial({envMap:map});
    m.shadow=new T.Mesh();
    m.add(new T.Mesh(new T.BoxGeometry(),m.paint));
    return m;
}
const cars=[model(),model()];
const world={tiles:new Map(),paving:[new T.MeshBasicNodeMaterial()],sky:new T.Mesh(),
    water:{visible:false},structures:[],roads:{transit:[]},fleet:{visible:false}};
const lighting=new CarLighting(world,cars);
const renderer={coordinateSystem:T.WebGPUCoordinateSystem,xr:{},target:null,
    getRenderTarget(){return this.target;},setRenderTarget(value){this.target=value;},
    getActiveCubeFace:()=>0,getActiveMipmapLevel:()=>0,
    render(scene,camera){
        assert(this.target);
        if(camera.isOrthographicCamera)this.shadows++;
        else this.faces++;
    }};
for(const shadows of [false,true])for(const reflections of [false,true]){
    lighting.set({reflections,shadows});
    assert.deepEqual(preferences(),{reflections,shadows});
    for(const car of cars)for(const m of [car.glass,car.paint,car.kitMaterial]){
        assert.equal(!!m.outputNode,shadows || reflections);
        assert.equal(m.envMap,reflections?null:map);
    }
    assert.equal(!!world.paving[0].outputNode,shadows);
    renderer.faces=renderer.shadows=0;
    for(const t of [0,5,20])lighting.draw(renderer,cars[0],t);
    assert.equal(renderer.target,null);
    assert.equal(renderer.shadows,shadows?3:0);
    assert.equal(renderer.faces,reflections?7:0);
    lighting.apply(true);
    assert.equal(cars[1].paint.envMap,map);
    assert.equal(cars[1].glass.outputNode,null);
}
console.log('Player materials, independent switches, shadow passes and staggered probe refresh passed');
