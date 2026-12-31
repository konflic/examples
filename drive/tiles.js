import {canopyScale,treeMargin} from './trees.js';
import {harbor,cranes} from './harbor.js';
import {trackside} from './trackside.js';
import {embeddedRails,loadPlaces,paintPlaces,paintFeatures,fillLand,busStops,sidewalk,overhead} from './places.js';
import {apron,paintGarage,reserved} from './garages.js';
import {prepare,profiles,cutPortals} from './levels.js';
import {addCircuits,driveway as courseEntry} from './circuits.js';
import {paintCourse,courseObjects} from './course-art.js';
import {lampHead} from './signals.js';
import {SIZE,cell,key,terrain,surface,parking,index,random} from './roads.js';
import {placeVehicle,vehicleGeometry} from './vehicles.js';
import {furniture,paving,streetSign,label,lanterns,palm} from './streetscape.js';
import {Batch,building} from './architecture.js';

const edges=new Map(), blocks=new Map(), shadows=new Map(), green=new Map(), forest=new Map();
const driveway=(x,z,m)=>reserved(x,z,m)||courseEntry(x,z,m)||roads.onTrack(x,z,1.7+m);
let roads,height,asphalt,props;

async function decode(file) {
    const response=await fetch(file);
    if(!response.ok) throw Error(file+' '+response.status);
    return new Response(response.body.pipeThrough(new DecompressionStream('gzip')));
}

async function init(){
    const [[streets,buildings,parks,trees],buffer,texture,models,places,levels]=await Promise.all([
        decode('city.bin').then(r=>r.json()),decode('height.bin').then(r=>r.arrayBuffer()),
        fetch('asphalt.jpg').then(r=>r.blob()).then(createImageBitmap.bind(self)),
        fetch('props.json').then(r=>r.json()),decode('places.bin').then(r=>r.json()),decode('levels.bin').then(r=>r.json())
    ]);
    asphalt=texture;props=models;loadPlaces(places);
    const data=new Int16Array(buffer);
    for(let i=1;i<data.length;i++) data[i]+=data[i-1];
    roads=prepare(streets,levels,terrain(data));
    addCircuits(roads,index);
    height=apron(surface(data,roads));
    profiles(roads,height);
    postMessage({streets,data,levels});
    for(const [x,z] of trees) index(forest,[x,z],x,z,x,z,12);
    for(const list of [buildings,parks]) for(const p of list){
        let x=Infinity,z=Infinity,X=-Infinity,Z=-Infinity;
        for(let i=1;i<p.length;i+=2){
            const u=p[i]/=4,v=p[i+1]/=4;
            x=Math.min(x,u);z=Math.min(z,v);X=Math.max(X,u);Z=Math.max(Z,v);
        }
        // The five pier footprints in the extract are tagged as buildings.
        // Leave the through spans to the open steel frames.
        const cx=(x+X)/2,cz=(z+Z)/2;
        if(list===buildings && cx>4680 && cx<6210 && Math.abs(cz+1.18*(cx-4340)+2910)<40 &&
            (p[0]===160 || p[0]===67))continue;
        if(list===parks) index(green,p,x,z,X,Z);
        else {
            for(let i=1,j=p.length-2;i<p.length;j=i,i+=2){
                const edge=[p[j],p[j+1],p[i],p[i+1],0];
                index(edges,edge,...edge.slice(0,4),4);
            }
            index(blocks,p,(x+X)/2,(z+Z)/2);
            const d=Math.min(48,p[0]);
            index(shadows,p,x,z,X+.55*d,Z+.84*d,treeMargin);
        }
    }
}

function polygon(c,p){
    c.beginPath();c.moveTo(p[1],p[2]);
    for(let i=3;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);
    c.closePath();
}

function pavement(c,streets,x,z,lod){
    c.lineCap='round';
    const pattern=c.createPattern(asphalt,'repeat');
    pattern.setTransform(new DOMMatrix().scale(.018));
    for(const [extra,color] of [[6.5,'#c7beb0'],[.76,'#eee2cb'],[.36,'#413e40'],[0,pattern]]){
        c.strokeStyle=color;
        for(const s of streets){
            c.lineWidth=s.w+extra;
            c.beginPath();c.moveTo(s.x,s.z);c.lineTo(s.X,s.Z);c.stroke();
        }
    }
    c.lineCap='butt';
    for(const {x,z,dx,dz,w,len,one,a,b,type,name,seed} of streets){
        if(len<5)continue;
        c.save();c.transform(dx,dz,-dz,dx,x,z);
        const start=a?10:0,end=len-(b?10:0);
        const stripe=(d,width,color,dash=[])=>{
            c.strokeStyle=color;c.lineWidth=width;c.setLineDash(dash);
            c.beginPath();c.moveTo(start,d);c.lineTo(end,d);c.stroke();
        };
        if(end>start && type>=3) {
            for(const sign of [-1,1]){
                if(!one)stripe(sign*.156,.133,'#ffcb52');
                if(w>=13 || one) stripe(sign*(one?0:w*.236),.14,'#efe8d8',[3,5]);
                if(w>9 && type<8) stripe(sign*(w/2-2.25),.094,'#eee7d8');
                if(name==='California Street'){
                    for(const k of [-.57,0,.57]){
                        stripe(sign*1.94+k,.125,'#302f30');
                        stripe(sign*1.94+k+.06,.049,'#c9bdad');
                    }
                }
            }
        }
        if(lod===0 && type>=3 && type<8){
            if(len>21)paving(c,w,len,seed);
            for(const side of [-1,1]){
                c.fillStyle='#beb8ad';
                c.fillRect(7,side*(w/2+2.7),len-14,.05);
                c.fillStyle='#c3493e';
                if(len>22)c.fillRect(8,side*(w/2+.24),3.7,.19*side);
            }
        }
        if(type>=3 && type<8 && len>21){
            c.fillStyle='#f8f2de';
            for(const t of [a?7:-1,b?len-9:-1]){
                if(t<0)continue;
                for(let d=-w/2+.55;d<w/2-.5;d+=.88)c.fillRect(t,d,2.1,.48);
                c.fillRect(t===7?10:t-1.1,t===7?-w/2:0,.29,w/2);
            }
        }
        c.restore();
    }
}

function shade(c,polys){
    // Project the silhouettes into the ground texture, compositing their union only once.
    c.fillStyle='rgba(25,41,69,.39)';
    const path=new Path2D();
    for(const p of polys){
        const d=Math.min(48,p[0])*.72, dx=.55*d,dz=.84*d;
        for(let i=1;i<p.length;i+=2){
            const j=i+2<p.length?i+2:1;
            const x=p[i],z=p[i+1],X=p[j],Z=p[j+1];
            if((X-x)*dz>(Z-z)*dx){
                path.moveTo(x,z);path.lineTo(X,Z);path.lineTo(X+dx,Z+dz);path.lineTo(x+dx,z+dz);
            }else{
                path.moveTo(X,Z);path.lineTo(x,z);path.lineTo(x+dx,z+dz);path.lineTo(X+dx,Z+dz);
            }
            path.closePath();
        }
    }
    c.fill(path);
}
function parkedCar(mesh,p,s){
    const dx=s.dx*p.side,dz=s.dz*p.side;
    const y=height(p.x,p.z);
    const slope=(height(p.x+dx*2,p.z+dz*2)-height(p.x-dx*2,p.z-dz*2))*.25;
    const camber=(height(p.x-dz,p.z+dx)-height(p.x+dz,p.z-dx))*.5;
    const model=vehicleGeometry(Math.floor(p.color*12));
    const offset=mesh.p.length;
    placeVehicle(mesh.p,offset,model.position,p.x,y,p.z,dx,dz,slope,camber);
    mesh.c.push(...model.color);
    mesh.uv.push(...model.uv);
    for(const n of model.index)mesh.idx.push(offset/3+n);
}

function contains(p,x,z){
    let inside=false;
    for(let i=1,j=p.length-2;i<p.length;j=i,i+=2){
        if((p[i+1]>z)!==(p[j+1]>z) &&
           x<p[i]+(p[j]-p[i])*(z-p[i+1])/(p[j+1]-p[i+1])) inside=!inside;
    }
    return inside;
}
function details(mesh,c,i,j,streets,lod,courses){
    const owns=(x,z)=>cell(x)===i && cell(z)===j;
    const shadow=(x,z,w,d,angle=0,opacity=.42)=>{
        c.fillStyle='rgba(14,26,47,'+opacity+')';
        c.beginPath();c.ellipse(x,z,w,d,angle,0,Math.PI*2);c.fill();
    };
    function prop(idx,x,z){
        const [verts,indices]=props[idx],scale=idx ? .00018 : .00036;
        const y=height(x,z);
        const start=mesh.p.length;
        mesh.obstacles.push(x,z,x,z,idx ? .36 : .22);
        for(let k=0;k<indices.length;k+=3){
            const n=mesh.p.length/3, h=verts[indices[k]*3+1]*scale;
            const color=idx?'#335558':h<.1?'#262933':(h>.3 && h<.4 || h>.53 && h<.63)?'#fffbe9':'#ff6227';
            for(let t=k;t<k+3;t++){
                const m=indices[t]*3;
                mesh.vertex([x+verts[m]*scale,y+verts[m+1]*scale,z+verts[m+2]*scale],color,.76-verts[m+2]*scale);
            }
            mesh.idx.push(n,n+1,n+2);
        }
        mesh.movable(start,x,y,z,idx?'bin':'cone');
    }
    const id=key(i,j);
    const buildings=shadows.get(id)||[];
    const clearFront=(x,z)=>!buildings.some(p=>contains(p,x,z));
    const shelters=lod?[]:busStops(mesh,i,j,roads,height,shadow);
    const atStop=(x,z)=>shelters.some(p=>Math.hypot(x-p[0],z-p[1])<3);
    const parks=green.get(id)||[];
    fillLand({mesh,c,i,j,roads,parks,cranes,blocks:buildings,footprints:shadows,streets:roads.grid.get(id)||[],height,lod,shadow});
    for(const course of courses){
        trackside(mesh,course,owns,height,shadow,lod,roads);
        if(!lod)courseObjects(mesh,course,owns,height,prop);
    }
    function tree(x,z,size,seed,isPalm=false){
        if(driveway(x,z,1))return;
        const scale=canopyScale(shadows,x,z,isPalm?3.2:size*.39);
        if(!scale)return;
        const spread=size*scale;
        const y=height(x,z), rand=random(seed);
        shadow(x+size*.25,z+size*.42,spread*.39,spread*.31,.91,.34);
        shadow(x,z,1.05,.86,0,.37);
        shadow(x+.45,z+.68,1.2,.14,.96,.32);
        if(!owns(x,z))return;
        mesh.finish();
        mesh.obstacles.push(x,z,x,z,.17);
        if(isPalm)return palm(mesh,x,y,z,seed,scale);
        mesh.box(x,y-.2,z,.33,size*.72,.33,'#6d5641');
        if(!lod)mesh.box(x,y-.07,z,1.14,.11,1.14,'#635852');
        if(!lod)for(const side of [-1,1]){
            const p=(u,v)=>[x+side*spread*u,y+size*v,z+spread*u*.53];
            mesh.quad(p(-.017,.28),p(.02,.28),p(.18,.62),p(.157,.62),'#5f4834');
        }
        const color=['#80a643','#5e9348','#a6b950','#569269','#658948'][Math.floor(rand()*5)];
        mesh.crown(x,y+size*.79,z,spread*.315,size*.39,color,rand);
        if(!lod)for(let k=0;k<6;k++){
            mesh.crown(x+Math.sin(k*1.05)*spread*.21,y+size*(.6+rand()*.28),z+Math.cos(k*1.05)*spread*.21,spread*.18,size*.23,k%3===0?'#84a54f':color,rand);
        }
    }
    if(parks.length){
        const rng=random(key(i,j)*47);
        for(let k=0;k<52;k++){
            const x=i*SIZE+rng()*SIZE,z=j*SIZE+rng()*SIZE;
            if(!parks.some(p=>!p[0] && contains(p,x,z)) || parks.some(p=>p[0] && contains(p,x,z)))continue;
            const near=roads.nearest(x,z);
            if(!near || near.d>near.s.w/2+3.4)tree(x,z,6+rng()*6,k*1123);
        }
    }
    for(const [x,z] of forest.get(key(i,j))||[]){
        const near=roads.nearest(x,z);
        if(!near || near.d>near.s.w*.5+.5)tree(x,z,7,x+z*13);
    }
    for(const s of streets){
        const {x,z,len,dx,dz,w,a,b,type}=s;
        if(type<3 || type>=8 || len<19)continue;
        const rand=random(s.seed*531);
        const angle=Math.atan2(dz,dx);
        if(!lod && !courses.size)overhead(mesh,s,owns,height,roads);
        if(!lod && s.name==='Grant Avenue' && z< -3450 && z> -4350)lanterns(mesh,s,height,owns);
        for(const p of parking(s)){
            if(driveway(p.x,p.z,3))continue;
            shadow(p.x+.19,p.z+.28,2.72,1.36,angle,.6);
            if(!owns(p.x,p.z))continue;
            mesh.finish();
            const color=['#acc2ce','#3a556c','#f0eadc','#bf4830','#6c8899','#374350','#e5b752','#529390'][Math.floor(p.color*8)];
            if(!lod){
                const start=mesh.p.length;
                parkedCar(mesh,p,s);
                mesh.obstacles.push(p.x-1.3*dx,p.z-1.3*dz,p.x+1.3*dx,p.z+1.3*dz,.92);
                mesh.movable(start,p.x,height(p.x,p.z),p.z,'parked');
                continue;
            }
            const box=(t,h,l,r,d,col)=>mesh.box(p.x+dx*t*p.side,height(p.x,p.z)+h,p.z+dz*t*p.side,l,r,d,col,dx,dz);
            box(0,.18,4.34,.73,1.86,color);
            box(-.15,.88,2.74,.56,1.68,'#304151');
            box(-.18,1.44,2.53,.1,1.67,color);
        }
        for(const side of [-1,1]){
            const offset=(w*.5+1.23)*side;
            for(let t=16+rand()*5;t<len-11;t+=14+rand()*7){
                const X=x+dx*t-dz*offset,Z=z+dz*t+dx*offset;
                if(driveway(X,Z,1) || atStop(X,Z))continue;
                const near=roads.nearest(X,Z);
                if(near && near.d<near.s.w/2+.4)continue;
                const choice=rand();
                if(choice<.59) tree(X,Z,5.3+rand()*3.6,Math.round(t*55+X),s.name==='The Embarcadero'||s.name==='Market Street');
                else if(owns(X,Z)){
                    mesh.finish();
                    const y=height(X,Z);
                    if(choice<.87){
                        shadow(X+1.9,Z+2.9,3.55,.09,.99,.31);
                        if((s.seed+Math.floor(t))%3===0){
                            mesh.box(X+dx*.53,y+4.12,Z+dz*.53,.92,1.95,.065,'#d95130',dx,dz);
                            for(let band=0;band<3;band++)
                                mesh.box(X+dx*.53,y+4.29+band*.16,Z+dz*.53,.92,.062,.074,'#ffcb59',dx,dz);
                        }
                        mesh.obstacles.push(X,Z,X,Z,.16);
                        mesh.box(X,y,Z,.16,7.85,.16,'#566068');
                        mesh.box(X+dz*side,y+7.7,Z-dx*side,.17,.14,2.24,'#54616b',dx,dz);
                        mesh.box(X+dz*side*2,y+7.59,Z-dx*side*2,.53,.2,.96,'#dddccb',dx,dz);
                        mesh.box(X,y,Z,.34,.95,.34,'#3a4850');
                    }else if(!lod)prop(choice<.96?1:0,X,Z);
                }
            }
            if(lod)continue;
            for(let u=14.8,n=0;u<len-12;u+=9.5,n++){
                const d=side*(w/2+2.18);
                const px=x+dx*u-dz*d,pz=z+dz*u+dx*d;
                if(!owns(px,pz) || driveway(px,pz,1) || atStop(px,pz))continue;
                const near=roads.nearest(px,pz);
                if(near && near.d<near.s.w/2+1.9)continue;
                if(!clearFront(px,pz) || !clearFront(px-dz*side*.62,pz+dx*side*.62))continue;
                mesh.finish();
                const start=mesh.p.length,kind=(n*3+s.seed+(side>0?1:0))%8;
                if(kind>=4){
                    sidewalk(mesh,px,height(px,pz),pz,dx,dz,side,kind,s.seed+n);
                    shadow(px+.25,pz+.42,1.28,.6,angle,.35);
                    continue;
                }
                furniture(mesh,px,height(px,pz),pz,dx,dz,side,kind,s.seed+n);
                mesh.movable(start,px,height(px,pz),pz,['bench','planter','papers','cabinet'][kind]);
                shadow(px+.25,pz+.42,1.22,.55,angle,.28);
            }
            // Parking meters and hydrants stand between trees and the curb.
            for(let u=13;u<len-12;u+=10.5){
                const d=side*(w*.5+.52);
                const px=x+dx*u-dz*d,pz=z+dz*u+dx*d;
                if(!owns(px,pz) || driveway(px,pz,1) || atStop(px,pz))continue;
                mesh.finish();
                const start=mesh.p.length,y=height(px,pz);
                mesh.obstacles.push(px,pz,px,pz,u===13?.17:.05);
                if(u===13){
                    mesh.box(px,y-.08,pz,.32,.71,.32,'#c23c28');
                    mesh.box(px,y+.6,pz,.37,.09,.37,'#e34726');
                    mesh.box(px,y+.37,pz,.5,.15,.15,'#cb3e2d');
                    mesh.box(px,y+.69,pz,.23,.09,.23,'#f8ab56');
                } else {
                    mesh.box(px,y-.06,pz,.073,1.21,.073,'#485259');
                    mesh.box(px,y+1.12,pz,.23,.34,.19,'#35424a',dx,dz);
                    mesh.box(px,y+1.46,pz,.24,.086,.2,'#90a4ae',dx,dz);
                }
                mesh.movable(start,px,y,pz,u===13?'hydrant':'meter');
                shadow(px+.25,pz+.31,.6,.11,.93,.35);
            }
            const control=side>0?s.endControl:s.startControl;
            const t=side>0?len-8:8;
            const X=x+dx*t-dz*offset,Z=z+dz*t+dx*offset;
            if(!control || !owns(X,Z) || driveway(X,Z,.5))continue;
            mesh.finish();
            const y=height(X,Z);
            shadow(X,Z,.61,.5,0,.4);
            mesh.obstacles.push(X,Z,X,Z,.11);
            mesh.box(X,y,Z,.18,control.signal?5.8:3.2,.18,'#536268');
            mesh.box(X,y+2.67,Z,1.8,.4,.15,'#187e60',dx,dz);
            streetSign(mesh,s.name,X,y+2.67,Z,dx,dz);
            const cross=streets.find(o=>o.name!==s.name && o.name && (
                (o.x===x && o.z===z || o.X===x && o.Z===z) && side<0 ||
                (o.x===s.X && o.z===s.Z || o.X===s.X && o.Z===s.Z) && side>0));
            if(cross){
                mesh.box(X,y+3.1,Z,1.8,.4,.15,'#187e60',-dz,dx);
                streetSign(mesh,cross.name,X,y+3.1,Z,-dz,dx);
            }
            if(control.signal){
                mesh.box(X+dz*side*2.35,y+5.52,Z-dx*side*2.35,.17,.2,4.8,'#46525c',dx,dz);
                const x1=X+dz*side*4.33,z1=Z-dx*side*4.33;
                lampHead(mesh,x1,y+4.05,z1,dx*side,dz*side,control.offset);
            }else{
                mesh.box(X,y+1.67,Z,.1,.76,.76,'#c94337',dx,dz);
                label(mesh,0,X-dx*side*.061,y+1.88,Z-dz*side*.061,-dz*side,dx*side,.74,.34);
            }
        }
    }
}
class TileBatch extends Batch {
    props=[];
    movable(start,x,y,z,kind){
        this.props.push({start,end:this.p.length,x,y,z,kind,k:this.obstacles.length-5,range:this.ranges.length});
    }
    lights=[];
    obstacles=[];
    ranges=[];
    walls=[];
    first=0;
    finish(){
        if(this.p.length===this.first)return;
        let x=Infinity,y=Infinity,z=Infinity,X=-Infinity,Y=-Infinity,Z=-Infinity;
        for(let i=this.first;i<this.p.length;i+=3){
            x=Math.min(x,this.p[i]);X=Math.max(X,this.p[i]);
            y=Math.min(y,this.p[i+1]);Y=Math.max(Y,this.p[i+1]);
            z=Math.min(z,this.p[i+2]);Z=Math.max(Z,this.p[i+2]);
        }
        this.ranges.push(x,y,z,X,Y,Z,this.idx.length);
        this.first=this.p.length;
    }
    pack(){
        this.finish();
        return {...super.pack(),ranges:new Float32Array(this.ranges),walls:new Float32Array(this.walls)};
    }
}
function tile({i,j,lod}){
    const id=key(i,j),x=i*SIZE,z=j*SIZE, streets=roads.grid.get(id)||[];
    const mesh=new TileBatch();
    harbor(mesh,x,z,(a,b)=>cell(a)===i && cell(b)===j,height,lod);
    for(const poly of blocks.get(id)||[]) if(lod<2 || poly[0]>=21){
        building(mesh,poly,height,lod,roads);
        mesh.finish();
    }
    let bitmap;
    if(lod===2){
        // Coarse terrain joins the skyline to the mid-distance streets.
        const n=5,base=mesh.p.length/3,step=SIZE/n;
        for(let u=0;u<=n;u++)for(let v=0;v<=n;v++){
            const X=x+step*u,Z=z+step*v,h=height(X,Z);
            mesh.vertex([X,h-.35,Z],streets.length?'#ada599':'#97a878');
            const a=base+u*(n+1)+v;
            if(u && v)mesh.idx.push(a,a-1,a-n-1,a-1,a-n-2,a-n-1);
        }
    }
    if(lod<2){
        const res=lod===0?2048:512;
        const canvas=new OffscreenCanvas(res,res),c=canvas.getContext('2d');
        c.scale(res/SIZE,res/SIZE);c.translate(-x,-z);
        paintPlaces(c,id,x,z);
        for(const p of green.get(id)||[]){
            c.fillStyle=p[0]?'#5596a7':'#96b362';polygon(c,p);c.fill();
            if(!lod && !p[0]){
                c.save();c.clip();
                const rng=random(id+p[1]);
                for(let k=0;k<1100;k++){
                    c.fillStyle=k%2?'#42663825':'#eef98d30';
                    c.fillRect(x+rng()*SIZE,z+rng()*SIZE,.15+rng()*.52,.06+rng()*.21);
                }
                c.restore();
            }
        }
        paintFeatures(c,id);
        const courses=new Set(streets.filter(s=>s.course).map(s=>s.course));
        const city=streets.filter(s=>!s.layer && !s.course);
        pavement(c,city,x,z,lod);
        embeddedRails(c,roads.tracks.get(id)||[]);
        for(const course of courses)paintCourse(c,course,asphalt);
        c.save();c.strokeStyle='#1f294138';c.lineCap='round';
        for(const s of streets)if(s.layer>0 && !s.bay){
            c.lineWidth=s.w;
            c.beginPath();c.moveTo(s.x+3,s.z+4);c.lineTo(s.X+3,s.Z+4);c.stroke();
        }
        c.restore();
        shade(c,shadows.get(id)||[]);
        details(mesh,c,i,j,city,lod,courses);
        paintGarage(c);
        cutPortals(c,streets);
        bitmap=canvas.transferToImageBitmap();
    }
    const geo=mesh.pack();
    const obstacles=new Float32Array(mesh.obstacles);
    const walls=new Float32Array(lod===0?(edges.get(id)||[]).flat():[]);
    postMessage({i,j,lod,geo,bitmap,obstacles,walls,lights:mesh.lights,props:mesh.props},[walls.buffer,obstacles.buffer,...Object.values(geo).map(a=>a.buffer),...(bitmap?[bitmap]:[])]);
}
self.onmessage=({data})=>tile(data);
init().catch(error=>postMessage({error:String(error)}));
