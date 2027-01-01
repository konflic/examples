import {StreetPhotos} from './fronts.js';
import {waterways} from './water.js';
import {wetGrip} from './physics.js';
import {racePath} from './road-path.js';
import {cityId,sanFrancisco,circuit,practice,region,rings} from './cities.js';
import {groundDivisions,roadMeshHeight} from './road-contact.js';
import {cabin} from './cabin.js';
import {garageAtlas} from './garage-art.js';
import {apron,reserved} from './garages.js';
import {profiles,prepare} from './levels.js';
import {structures} from './structures.js';
import {addCircuits} from './circuits.js';
import {Debris,knock} from './damage.js';
import * as T from '../vendor/three-0.187.0/three.webgpu.js';
import {SIZE,key,cell,index,network,terrain,surface,random} from './roads.js';
import {goldenGate} from './bridge.js';
import {Visibility,TileVisibility} from './visibility.js';
import {aheadTiles} from './routes.js';
import {Transit} from './transit.js';
import {Traffic} from './traffic.js';
import {Fleet} from './fleet.js';
import {atlas} from './architecture.js';

function texture(image) {
    const t=new T.Texture(image);
    t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;
    return t;
}
function geometry({position,color,index,uv}){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(position,3));
    g.setAttribute('uv',new T.BufferAttribute(uv,2));
    g.setAttribute('color',new T.BufferAttribute(color,3));
    g.setIndex(new T.BufferAttribute(index,1));
    return g;
}

function bayWater(){
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=512;
    const c=canvas.getContext('2d'),rand=random(1343);
    c.fillStyle='#448da0';c.fillRect(0,0,512,512);
    for(let i=0;i<5000;i++){
        c.fillStyle=i%3?'#1e5c751f':'#e5f7f543';
        c.fillRect(rand()*512,rand()*512,3+rand()*14,.5+rand()*1.7);
    }
    const map=texture(canvas);
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.repeat.set(150,240);
    return new T.MeshBasicMaterial({map});
}

export class World {
    scene=new T.Scene();
    tiles=new Map();
    visibility=new Visibility();
    queue=[];
    busy=false;
    requested=new Map();
    readiness={seconds:0,ready:0};
    revision=0;
    loadCity(){
        const url=new URL('./tiles.js',import.meta.url);
        if(!sanFrancisco)url.searchParams.set('city',cityId);
        const worker=this.worker=new Worker(url,{type:'module'});
        return new Promise((resolve,reject)=>{
            worker.onerror=e=>reject(Error(e.message));
            worker.onmessage=({data})=>{
                if(data.error)reject(Error(data.error));
                else if(data.streets){
                    this.roads=prepare(data.streets,data.levels,terrain(data.data));
                    addCircuits(this.roads,index);
                    this.waterRings=data.water;
                    this.wet=waterways(data.water);
                    this.rawHeight=terrain(data.data);
                    this.height=apron(surface(data.data,this.roads));
                    resolve();
                } else {
                    const target=this.requested.get(key(data.i,data.j));
                    if(target===data.lod)this.receive(data);
                    else data.bitmap?.close();
                    this.busy=false;
                    this.request();
                }
            };
        });
    }
    async loadCircuit(){
        if(practice){
            const {stations,wetPad,provingGround}=await import('./proving-ground.js');
            this.stations=stations;
            // Spawn aligns to the nearest centreline. End the straight guides
            // before the north apron so they cannot override the crossing tangent.
            const roads=this.roads=network(stations.map(({name,spawn:[x,z,heading]})=>{
                const length=heading?10:400;
                return [name,2,12,1,0,0,x*10,z*10,(x+length*Math.sin(heading))*10,(z-length*Math.cos(heading))*10];
            }));
            this.rawHeight=this.height=()=>2;
            this.drivingHeight=roads.height=profiles(roads,this.height);
            roads.locate=car=>{
                car.y=2;car.offroad=false;
                car.surfaceGrip=wetPad(car.x,car.z)?wetGrip:1;
                return true;
            };
            roads.transit=[];
            roads.runoff=1;
            this.wet=()=>false;
            this.waterRings=[];
            return provingGround(roads);
        }
        const [{raceway},catalog]=await Promise.all([import('./raceway.js'),rings()]);
        const venue=this.venue={...catalog.find(r=>r.id===cityId),...region};
        const {name,path,width}=venue;
        const roads=this.roads=network([[name,2,width,1,0,0,...path,...path.slice(0,2)]]);
        this.track=racePath(roads,path);
        this.rawHeight=this.height=()=>2;
        this.drivingHeight=roads.height=profiles(roads,this.height);
        this.wet=()=>false;
        this.waterRings=[];
        roads.transit=[];
        return raceway(this.track,venue,roads);
    }
    async init(){
        const ready=circuit||practice?this.loadCircuit():this.loadCity();
        this.scene.fog=new T.FogExp2(0xc3deed,.00108);
        const loader=new T.TextureLoader();
        const [sky,asphalt,layout]=await Promise.all([loader.loadAsync('drive/sky.jpg'),loader.loadAsync('drive/asphalt.jpg'),ready]);
        const walls=texture(layout?.canvas||atlas());
        if(!layout)this.photos=new StreetPhotos(walls);
        walls.anisotropy=4;
        this.walls=new T.MeshBasicMaterial({map:walls,vertexColors:true,side:T.DoubleSide});
        sky.colorSpace=T.SRGBColorSpace;
        this.sky=new T.Mesh(new T.SphereGeometry(3600,32,20),
            new T.MeshBasicMaterial({map:sky,side:T.BackSide,fog:false,depthWrite:false}));
        this.sky.rotation.y=.6;
        // Fill only the sky left visible through the canopy. Opaque
        // scenery writes depth first, transparent effects follow the sky.
        this.sky.renderOrder=10;
        this.scene.add(this.sky);
        asphalt.colorSpace=T.SRGBColorSpace;
        asphalt.wrapS=asphalt.wrapT=T.RepeatWrapping;
        asphalt.anisotropy=4;
        const pavement=new T.MeshBasicNodeMaterial({map:asphalt,vertexColors:true,side:T.DoubleSide});
        this.paving=[pavement];
        this.debris=new Debris();
        this.scene.add(this.debris);
        this.roads.onImpact=(x,z,speed,dx,dz,kind)=>{
            if(Math.hypot(x-this.sky.position.x,z-this.sky.position.z)<110)
                this.debris.emit(x,this.drivingHeight(x,z),z,dx,dz,kind,speed);
        };
        if(layout){
            this.addStructures(layout.spans,pavement);
            return;
        }
        const water=this.water=new T.Mesh(new T.PlaneGeometry(23000,23000),bayWater());
        water.rotation.x=-Math.PI/2;water.position.y=-.31;
        this.scene.add(water);
        // The adjusted DEM is only sampled at mesh vertices. Use the same
        // triangles for driving, tire effects and traffic between vertices.
        const street=roadMeshHeight(this.height);
        const bridge=sanFrancisco?goldenGate(this.roads,street):null;
        this.drivingHeight=this.roads.height=profiles(this.roads,bridge?.height||street);
        this.trafficHeight=this.drivingHeight;
        const garageMap=texture(garageAtlas());
        garageMap.anisotropy=4;
        const garageMaterial=new T.MeshBasicNodeMaterial({map:garageMap,vertexColors:true,side:T.DoubleSide});
        this.paving.push(garageMaterial);
        const spans=structures(this.roads,street);
        if(bridge)spans.push(bridge.geometry,{...bridge.pavement,pavement:true});
        this.addStructures(spans,pavement,garageMaterial);
        const stock=new Map();
        this.transit=new Transit(this.roads,(shape,route)=>{
            if(!stock.has(route))stock.set(route,geometry(shape));
            const mesh=new T.Mesh(stock.get(route),this.walls);
            this.scene.add(mesh);
            return mesh;
        });
        this.traffic=new Traffic(this.roads);
        this.roads.knock=(tile,item,dx,dz,speed)=>knock(tile,item,dx,dz,speed,street);
        this.fleet=new Fleet(this.walls);
        this.scene.add(this.fleet);
        const land=new T.PlaneGeometry(16384,16384,48,48);
        land.rotateX(-Math.PI/2);
        const p=land.attributes.position;
        for(let i=0;i<p.count;i++)p.setY(i,this.rawHeight(p.getX(i),p.getZ(i))-75);
        this.scene.add(new T.Mesh(land,new T.MeshBasicMaterial({color:0x9ca884})));
    }
    addStructures(spans,pavement,garageMaterial){
        this.structures=spans.map(data=>{
            const mesh=new T.Mesh(geometry(data),data.garage?garageMaterial:data.pavement?pavement:this.walls);
            if(data.forestStarts)mesh.userData.forestStarts=data.forestStarts;
            if(data.garage)mesh.userData={floor:data.floor,shell:data.shell,garage:data.garage};
            mesh.geometry.computeBoundingSphere();
            data.bind?.(mesh);
            this.scene.add(mesh);
            return mesh;
        });
    }
    setReducedDetail(){
        this.reduced=true;
        this.last=null;
        this.scene.fog.density=.00152;
    }
    updateVisibility(x,z){
        for(const group of this.tiles.values()){
            const {i,j,lod}=group.userData;
            group.visible=lod!==2 || Math.hypot((i+.5)*SIZE-x,(j+.5)*SIZE-z)<985;
        }
    }
    request(){
        if(this.busy)return;
        while(this.queue.length){
            const job=this.queue.shift();
            if(this.tiles.get(key(job.i,job.j))?.userData.lod===job.lod)continue;
            this.busy=true;
            this.worker.postMessage(job);
            return;
        }
    }
    release(id){
        const group=this.tiles.get(id);
        if(!group)return;
        group.baseRoad?.dispose();
        for(const m of group.children) {
            m.geometry.dispose();
            if(m.material!==this.walls) {
                m.material.map.image.close();
                m.material.map.dispose();m.material.dispose();
            }
        }
        this.scene.remove(group);
        this.tiles.delete(id);
        this.roads.solids.delete(id);
    }
    grassAt=(x,z)=>{
        const i=cell(x),j=cell(z);
        const bits=this.tiles.get(key(i,j))?.userData.grass;
        if(!bits || reserved(x,z,0))return false;
        const k=Math.floor(x-i*SIZE)+SIZE*Math.floor(z-j*SIZE);
        return (bits[k>>3]&(1<<(k&7)))!==0;
    };
    receive({i,j,lod,geo,bitmap,grass,obstacles,walls,lights,props}){
        const id=key(i,j),group=new T.Group();
        this.release(id);
        group.userData={i,j,lod,grass};

        if(lod===0 && !geo.index.length)this.roads.solids.set(id,{obstacles,walls,moving:[]});
        if(geo.index.length){
            const mesh=new T.Mesh(geometry(geo),this.walls);
            group.visibility=new TileVisibility(mesh,geo);
            if(lights.length)group.lights=lights;
            if(lod===0)this.roads.solids.set(id,{obstacles,walls,mesh,ranges:geo.ranges,
                moving:[],items:new Map(props.map(item=>[item.k,item]))});
            group.add(mesh);
        }
        if(bitmap){
            const n=groundDivisions;
            const ground=new T.PlaneGeometry(SIZE,SIZE,n,n);
            ground.rotateX(-Math.PI/2);
            ground.translate((i+.5)*SIZE,0,(j+.5)*SIZE);
            const p=ground.attributes.position,uv=ground.attributes.uv;
            for(let k=0;k<p.count;k++){
                p.setY(k,this.height(p.getX(k),p.getZ(k)));
                uv.setY(k,1-uv.getY(k));
            }
            const map=texture(bitmap);
            map.flipY=false;map.anisotropy=4;
            group.baseRoad=new T.MeshBasicMaterial({map,alphaTest:.48});
            const material=new T.MeshBasicNodeMaterial({map,alphaTest:.48});
            this.lighting?.receiver(material);
            group.road=new T.Mesh(ground,material);
            group.add(group.road);
        }
        this.revision++;
        this.tiles.set(id,group);
        if(this.reduced)this.updateVisibility(this.last?.x??0,this.last?.z??0);
        this.scene.add(group);
    }
    stream(car,dt=0){
        const {x,z,angle,v,steer,slip}=car;
        this.photos?.visit(x,z);
        if(this.water)this.water.visible=!car.garage || car.level>=1;
        for(const m of this.structures){
            const {center,radius}=m.geometry.boundingSphere;
            const {garage,floor,shell,forestStarts}=m.userData;
            if(garage && !shell){
                const distance=Math.hypot(center.x-x,center.z-z);
                m.visible=distance<400 && (floor>=0 || distance<85);
                continue;
            }
            const d2=(center.x-x)**2+(center.z-z)**2;
            m.visible=d2<(radius+(this.reduced?960:1500))**2;
            if(m.visible && forestStarts){
                // Cull whole layers in a single draw. Compare against
                // the nearest edge of the sector to protect close bends.
                const start=d2>(radius+640)**2?forestStarts[1]:d2>(radius+310)**2?forestStarts[0]:0;
                const count=m.geometry.index.count-start;
                m.visible=count>0;
                m.geometry.setDrawRange(start,count);
            }
        }
        this.sky.position.set(x,0,z);
        if(circuit || practice)return;
        if(Math.hypot(v,slip)>1){
            this.readiness.seconds+=dt;
            const dx=Math.sin(angle),dz=-Math.cos(angle);
            const next=key(cell(x+1.25*(dx*v-dz*slip)),cell(z+1.25*(dz*v+dx*slip)));
            if(this.tiles.get(key(cell(x),cell(z)))?.userData.lod===0 && this.tiles.get(next)?.userData.lod===0)
                this.readiness.ready+=dt;
        }
        if(this.last && Math.hypot(x-this.last.x,z-this.last.z)<14 && Math.abs(angle-this.last.angle)<.26
            && Math.abs(v-this.last.v)<5 && Math.abs(steer-this.last.steer)<.65)return;
        this.last={x,z,angle,v,steer};
        const ahead=aheadTiles(this.roads,car);
        this.requested.clear();
        if(this.reduced)this.updateVisibility(x,z);
        const jobs=[];
        for(const [id,g] of this.tiles){
            const {i,j,lod}=g.userData;
            const d=Math.hypot((i+.5)*SIZE-x,(j+.5)*SIZE-z);
            if(d>1790 || d>680 && lod!==2)this.release(id);
        }
        // Keep a full ring behind the driver for turns, and prefetch distant skyline in view.
        for(let i=cell(x)-10;i<=cell(x)+10;i++)for(let j=cell(z)-10;j<=cell(z)+10;j++){
            const u=(i+.5)*SIZE-x,v=(j+.5)*SIZE-z,d=Math.hypot(u,v);
            const forward=u*Math.sin(angle)-v*Math.cos(angle);
            if(d>(this.reduced?1000:1600) || (d>490 && forward<d*.36))continue;
            const id=key(i,j),lead=ahead.get(id);
            const old=this.tiles.get(id)?.userData.lod;
            const lod=lead!==undefined || d<(old===0?216:169)?0:d<(old===1?480:393)?1:2;
            this.requested.set(id,lod);
            if(old===lod)continue;
            jobs.push({i,j,lod,score:lead!==undefined ? lead-220 : lod===2 ? 68+(d-forward)*.48+d*.025 : d-forward*.51+(lod===0?-85:0)});
        }
        this.queue=jobs.sort((a,b)=>a.score-b.score);
        this.request();
    }
}

export async function coupe(scene){
    const parts=await (await fetch('drive/coupe.json')).json();
    const car=new T.Group(),body=new T.Group();
    car.body=body;car.add(body);
    car.stockWing=new T.Group();car.stockKit=new T.Group();
    body.add(car.stockWing,car.stockKit);
    const materials={};
    const colors={paint:0xff5911,trim:0x202431,black:0x10121a,chrome:0xa2adba,glass:0x1e3649,
        red:0xb90920,lamp:0xff3926,defrost:0x535160,alloy:0xc2d0df,brake:0x535961,tread:0x22252c,
        lens:0x315778,led:0xe9fdff,seam:0x38313a,amber:0xff7c18};
    const sun=new T.DirectionalLight(0xffebce,2.52);
    sun.position.set(-5.5,10,-8.4);
    scene.add(sun,new T.HemisphereLight(0xe4f6ff,0xd3c5bf,1.92));
    cabin(car,parts);
    const rim={position:[],color:[],index:[]};
    for(const [name,[verts,idx]] of Object.entries(parts)){
        if(name.startsWith('cabin.') || name.startsWith('steer.'))continue;
        if(name.startsWith('wheel.')){
            const color=new T.Color(colors[name.slice(6)]);
            const offset=rim.position.length/3;
            for(const i of idx)rim.index.push(offset+i);
            for(const n of verts)rim.position.push(n*.001);
            for(let i=0;i<verts.length;i+=3)rim.color.push(color.r,color.g,color.b);
            continue;
        }
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute(verts.map(v=>v*.001),3));
        g.setIndex(idx);g.computeVertexNormals();
        const key=name.replace(/^(wing|kit)\./,'');
        const Paint=key==='paint' || key==='glass'?T.MeshPhongNodeMaterial:T.MeshPhongMaterial;
        const material=materials[key]??=new Paint({color:colors[key],shininess:key==='paint'?54:83,
            specular:key==='glass'?0xbad9e3:key==='paint'?0x99949a:0x464646});
        if(key==='glass'){
            material.transparent=true;
            material.depthWrite=false;
            car.glass=material;
        }
        if(key==='led')material.emissive.setHex(0x9fc8df);
        if(key==='paint')car.paint=material;
        if(name==='paint')car.bodySurface=g;
        if(key==='lamp')car.lamps=material;
        const parent=name.startsWith('wing.')?car.stockWing:name.startsWith('kit.')?car.stockKit:body;
        parent.add(new T.Mesh(g,material));
    }
    const wheel=new T.BufferGeometry();
    wheel.setAttribute('position',new T.Float32BufferAttribute(rim.position,3));
    wheel.setAttribute('color',new T.Float32BufferAttribute(rim.color,3));
    wheel.setIndex(rim.index);wheel.computeVertexNormals();
    const rubber=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:45});
    car.wheels=Array.from({length:4},()=>{
        const mesh=new T.Mesh(wheel,rubber);
        car.add(mesh);
        return mesh;
    });
    function panel(w,h,x,y,z,draw,flat=false){
        const canvas=document.createElement('canvas');
        canvas.width=512;canvas.height=flat?512:192;
        draw(canvas.getContext('2d'));
        const plane=new T.Mesh(new T.PlaneGeometry(w,h),
            new T.MeshBasicMaterial({map:texture(canvas),transparent:true,depthWrite:false}));
        plane.position.set(x,y,z);
        if(flat)plane.rotation.x=-Math.PI/2;
        (flat?car:body).add(plane);
        return plane;
    }
    car.plate=panel(.536,.17,0,.465,2.249,c=>{
        c.fillStyle='#fffae9';c.fillRect(0,0,512,192);
        c.textAlign='center';c.fillStyle='#b42631';c.font='italic bold 48px serif';
        c.fillText('California',256,46);
        c.fillStyle='#15284c';c.font='bold 124px sans-serif';c.fillText('BAY 01',256,163);
    });
    panel(.41,.069,0,.837,2.245,c=>{
        c.textAlign='center';c.fillStyle='white';c.font='bold italic 115px sans-serif';
        c.fillText('V E L O',256,144);
    });
    car.shadow=panel(3.9,6.8,.24,.055,.27,c=>{
        c.filter='blur(19px)';c.fillStyle='#11131ccc';
        c.fillRect(84,74,332,375);
        c.fillStyle='#0a0813cc';c.fillRect(90,64,277,348);
    },true);
    scene.add(car);
    return car;
}
