// Convert Tevy's CC0 Mid-Engine Supercar v2 (LOD0). See the drive README.
// Bake transforms and material groups offline to avoid a glTF/meshopt/Basis
// dependency at runtime. Keep supplied normals, wheel pivots and lamp groups.
import {readFileSync,writeFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {createRequire} from 'node:module';
import {Matrix4,Quaternion,Vector3,Matrix3} from '../../vendor/three-0.187.0/three.core.js';
const {MeshoptDecoder}=createRequire(import.meta.url)('meshoptimizer');
await MeshoptDecoder.ready;
const file=readFileSync(process.argv[2]);
const end=20+file.readUInt32LE(12);
const doc=JSON.parse(file.subarray(20,end)),bin=file.subarray(end+8);
const buffers=new Map();
function read(index){
    const a=doc.accessors[index],view=doc.bufferViews[a.bufferView];
    const c=view.extensions.EXT_meshopt_compression;
    if(!buffers.has(view)){
        const bytes=new Uint8Array(view.byteLength);
        MeshoptDecoder.decodeGltfBuffer(bytes,c.count,c.byteStride,
            bin.subarray(c.byteOffset,c.byteOffset+c.byteLength),c.mode,c.filter);
        buffers.set(view,bytes);
    }
    const Type={5120:Int8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array}[a.componentType];
    const raw=new Type(buffers.get(view).buffer,a.byteOffset);
    const stride=c.byteStride/Type.BYTES_PER_ELEMENT;
    if(a.type==='SCALAR')return raw.subarray(0,a.count);
    return i=>new Vector3().fromArray(raw,i*stride).multiplyScalar(1/(Type===Int8Array?127:32767));
}
const groups={};
function visit(id,parent){
    const node=doc.nodes[id],name=node.name;
    const wheel=name.match(/^wheel_([FR])([LR])_mesh$/);
    if(wheel?.[2]==='R')return;
    const matrix=new Matrix4().compose(new Vector3(...node.translation||[0,0,0]),
        new Quaternion(...node.rotation||[0,0,0,1]),new Vector3(...node.scale||[1,1,1]));
    if(!wheel)matrix.premultiply(parent);
    const normal=new Matrix3().getNormalMatrix(matrix);
    for(const primitive of doc.meshes[node.mesh]?.primitives||[]){
        const mat=doc.materials[primitive.material].name;
        const key=wheel?'wheel'+wheel[1]:name==='wing_skin'?'wing':mat;
        const group=groups[key]??={positions:[],normals:[],indices:[],ranges:[]};
        const positions=read(primitive.attributes.POSITION),normals=read(primitive.attributes.NORMAL);
        const ids=new Map();
        group.ranges.push([group.positions.length/3,mat]);
        for(const i of read(primitive.indices)){
            if(!ids.has(i)){
                ids.set(i,group.positions.length/3);
                const p=positions(i).applyMatrix4(matrix),n=normals(i).applyMatrix3(normal).normalize();
                for(const v of p.toArray())group.positions.push(Math.round(v*10000));
                for(const v of n.toArray())group.normals.push(Math.round(v*127));
            }
            group.indices.push(ids.get(i));
        }
    }
    for(const child of node.children||[])visit(child,matrix);
}
const transform=new Matrix4().makeScale(-1.06,1,-2.78/2.7).setPosition(0,0,-.04*2.78/2.7);
for(const i of doc.scenes[0].nodes)visit(i,transform);
const layout=[],chunks=[];
for(const [name,g] of Object.entries(groups)){
    const count=g.positions.length/3;
    if(count>=65536)throw Error('Split oversized part '+name);
    layout.push([name,count,g.indices.length,g.ranges]);
    chunks.push(Buffer.from(Int16Array.from(g.positions).buffer),Buffer.from(Int8Array.from(g.normals).buffer),
        Buffer.alloc(count%2),Buffer.from(Uint16Array.from(g.indices).buffer));
    const box=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
    g.positions.forEach((v,i)=>{const j=i%3;box[j]=Math.min(box[j],v);box[3+j]=Math.max(box[3+j],v);});
    console.log(name,count,box.map(x=>x/10000));
}
const header=JSON.stringify(layout)+'\n';
writeFileSync('drive/supercar.bin',gzipSync(Buffer.concat([Buffer.from(header.padEnd(header.length+header.length%2)),...chunks]),{level:9}));
