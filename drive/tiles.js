import {streetLayout,shopAt,snapFixture} from './layout.js';
import {canopyScale,treeMargin} from './trees.js';
import {harbor,cranes} from './harbor.js';
import {trackside} from './trackside.js';
import {patio,embeddedRails,loadPlaces,paintPlaces,paintFeatures,fillLand,busStops,sidewalk,overhead} from './places.js';
import {apron,paintGarage,reserved} from './garages.js';
import {prepare,profiles,cutPortals} from './levels.js';
import {addCircuits,driveway as courseEntry} from './circuits.js';
import {paintCourse,courseObjects} from './course-art.js';
import {lampHead} from './signals.js';
import {SIZE,cell,key,terrain,surface,parking,index,random} from './roads.js';
import {roadMeshHeight} from './road-contact.js';
import {parkedCar} from './vehicles.js';
import {furniture,paving,streetSign,stopSign,lanterns,palm} from './streetscape.js';
import {Batch,building} from './architecture.js';

const edges=new Map(), blocks=new Map(), shadows=new Map(), green=new Map(), forest=new Map();
const driveway=(x,z,m)=>reserved(x,z,m)||courseEntry(x,z,m)||roads.onTrack(x,z,1.7+m);
let roads,height,streetHeight,asphalt,props;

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
    streetHeight=roadMeshHeight(height);
    profiles(roads,streetHeight);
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
                if(w>=17 || one && w>=11) stripe(sign*(one?0:w*.236),.14,'#efe8d8',[3,5]);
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
            if(len>21)paving(c,w,len,seed,a,b);
            for(const side of [-1,1]){
                c.fillStyle='#beb8ad';
                c.fillRect(7,side*(w/2+2.7),len-14,.05);
                c.fillStyle='#c3493e';
                if(a && len>22)c.fillRect(8,side*(w/2+.24),3.7,.19*side);
                if(b && len>22)c.fillRect(len-11.7,side*(w/2+.24),3.7,.19*side);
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
        const y=streetHeight(x,z);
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
    const layout=streetLayout(i,j,roads,shadows,driveway);
    busStops(mesh,i,j,roads,streetHeight,shadow,layout,lod);
    const parks=green.get(id)||[];
    for(const course of courses){
        trackside(mesh,course,owns,height,shadow,lod,roads);
        if(!lod)courseObjects(mesh,course,owns,height,prop);
    }
    function tree(x,z,size,seed,isPalm=false){
        if(driveway(x,z,1))return;
        const scale=canopyScale(shadows,x,z,isPalm?3.2:size*.39);
        if(!scale || !layout.sidewalk(x,z,.62,Math.max(1.35,size*scale*.29)))return;
        const spread=size*scale;
        const y=streetHeight(x,z), rand=random(seed);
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
    for(const [x,z] of forest.get(key(i,j))||[]){
        const near=roads.nearest(x,z);
        if(!near || near.d>near.s.w*.5+.5)tree(x,z,7,x+z*13);
    }
    function lamp(x,z,dx,dz,banner){
        if(!owns(x,z))return;
        mesh.finish();
        const y=streetHeight(x,z);
        shadow(x+1.9,z+2.9,3.55,.09,.99,.31);
        if(banner){
            mesh.box(x+dx*.53,y+4.12,z+dz*.53,.92,1.95,.065,'#d95130',dx,dz);
            for(let band=0;band<3;band++)
                mesh.box(x+dx*.53,y+4.29+band*.16,z+dz*.53,.92,.062,.074,'#ffcb59',dx,dz);
        }
        mesh.obstacles.push(x,z,x,z,.16);
        mesh.box(x,y,z,.16,7.85,.16,'#566068');
        mesh.box(x+dz,y+7.7,z-dx,.17,.14,2.24,'#54616b',dx,dz);
        mesh.box(x+dz*2,y+7.59,z-dx*2,.53,.2,.96,'#dddccb',dx,dz);
        mesh.box(x,y,z,.34,.95,.34,'#3a4850');
    }
    function curbItem(x,z,dx,dz,kind){
        if(!owns(x,z)||lod)return;
        mesh.finish();
        const y=streetHeight(x,z),start=mesh.p.length;
        const seed=Math.abs(Math.round(x*391+z*131));
        if(kind==='bin'){prop(1,x,z);return;}
        if(kind==='picnic'){patio(mesh,x,y,z,random(seed));return;}
        if(kind==='hydrant'||kind==='meter'){
            mesh.obstacles.push(x,z,x,z,kind==='hydrant'?.17:.05);
            if(kind==='hydrant'){
                mesh.box(x,y-.08,z,.32,.71,.32,'#c23c28');
                mesh.box(x,y+.6,z,.37,.09,.37,'#e34726');
                mesh.box(x,y+.37,z,.5,.15,.15,'#cb3e2d');
                mesh.box(x,y+.69,z,.23,.09,.23,'#f8ab56');
            }else{
                mesh.box(x,y-.06,z,.073,1.21,.073,'#485259');
                mesh.box(x,y+1.12,z,.23,.34,.19,'#35424a',dx,dz);
                mesh.box(x,y+1.46,z,.24,.086,.2,'#90a4ae',dx,dz);
            }
            mesh.movable(start,x,y,z,kind);
        }else{
            const style=['bench','planter','post','utility','flowers','market','bike','kiosk'].indexOf(kind);
            if(style>=4)sidewalk(mesh,x,y,z,dx,dz,1,style,seed);
            else{
                furniture(mesh,x,y,z,dx,dz,1,style,seed);
                mesh.movable(start,x,y,z,['bench','planter','papers','cabinet'][style]);
            }
        }
        shadow(x+.25,z+.38,kind==='meter'?.5:1.18,.5,Math.atan2(dz,dx),.34);
    }
    const sizes={picnic:1.85,hydrant:.34,bench:1.11,post:.87,bike:1.17,utility:.84,lamp:.32,bin:.46};
    for(const item of layout.fixtures){
        const p=snapFixture(item,roads);
        if(!p)continue;
        const {x,z,dx,dz,kind}=p;
        if(!layout.sidewalk(x,z,sizes[kind],sizes[kind],kind==='hydrant'?3:0))continue;
        if(kind==='lamp')lamp(x,z,dx,dz,false);
        else curbItem(x,z,dx,dz,kind);
    }
    const grass=fillLand({mesh,c,i,j,layout,roads,parks,cranes,blocks:buildings,footprints:shadows,streets:roads.grid.get(id)||[],height:streetHeight,lod,shadow});
    for(const s of streets){
        const {x,z,len,dx,dz,w,type}=s;
        if(type<3 || type>=8 || len<19)continue;
        const angle=Math.atan2(dz,dx);
        if(!lod && !courses.size)overhead(mesh,s,owns,streetHeight,roads,layout);
        if(!lod && s.name==='Grant Avenue' && z< -3450 && z> -4350)lanterns(mesh,s,streetHeight,owns);
        let previous;
        for(const p of parking(s)){
            if(!layout.bay(p,s))continue;
            shadow(p.x+.19,p.z+.28,2.72,1.36,angle,.6);
            const lot=[0,1,2,3,4,5,6,7,9,10,11,19,31];
            const pick=Math.floor(p.color*lot.length);
            const id=previous===lot[pick]?lot[(pick+5)%lot.length]:lot[pick];
            previous=id;
            if(!owns(p.x,p.z))continue;
            mesh.finish();
            const start=mesh.p.length;
            const y=parkedCar(mesh,id,p.x,p.z,dx*p.side,dz*p.side,streetHeight,lod?2:1);
            if(!lod){
                mesh.obstacles.push(p.x-1.3*dx,p.z-1.3*dz,p.x+1.3*dx,p.z+1.3*dz,.92);
                mesh.movable(start,p.x,y,p.z,'parked');
            }
        }
        for(const side of [-1,1]){
            // Keep a continuous clear path along the shop side. Set lamps
            // and trees in the curb strip with smaller items between trunks.
            const spot=(t,d)=>[x+dx*t-dz*side*(w*.5+d),z+dz*t+dx*side*(w*.5+d)];
            const boulevard=s.name==='The Embarcadero'||s.name==='Market Street';
            const count=Math.floor((len-21)/12);
            for(let n=0;n<count;n++){
                const t=10.5+(n+.5)*(len-21)/count;
                const [u,v]=spot(t,1.07);
                const shop=shopAt(u,v,19);
                if(n%3===0 && layout.sidewalk(u,v,.34,1.46))
                    lamp(u,v,dx*side,dz*side,boulevard||shop!==undefined);
                else tree(u,v,boulevard?8.2:shop===undefined?6.6:5.6,s.seed+n, boulevard);
                if(lod || n===count-1)continue;
                const [a,b]=spot(t+(len-21)/count*.5,1.12);
                const [u1,v1]=spot(t+(len-21)/count*.5,5);
                const park=parks.some(p=>!p[0] && contains(p,u1,v1));
                const sign=shopAt(a,b,17);
                let kind;
                if(park||boulevard)kind=n%2?'bin':'bench';
                else if(sign!==undefined){
                    if(sign===2||sign===3||sign===4)kind=n%2?'bike':'flowers';
                    else if(sign===1||sign===7)kind=n%3?'planter':'market';
                    else kind=['bike','planter','kiosk','bin'][n%4];
                }else if(n%3===1)kind='planter';
                if(kind && layout.sidewalk(a,b,kind==='bin'?.49:1.12))
                    curbItem(a,b,dx*side,dz*side,kind);
            }
            if(lod)continue;
            for(let u=12;u<len-12;u+=7.8){
                const [a,b]=spot(u,.61);
                const hydrant=u===12 && (side>0?s.a:s.b);
                if(!hydrant && (w<10 || shopAt(a,b,22)===undefined))continue;
                if(layout.sidewalk(a,b,hydrant?.38:.19))curbItem(a,b,dx*side,dz*side,hydrant?'hydrant':'meter');
            }
            const control=side>0?s.endControl:s.startControl;
            if(!control)continue;
            if(!layout.controls.has(control)){
                // Where the approach has no safe curb, suspend the light
                // above the lane so the signal remains visible to drivers.
                const t=side>0?len-8:8,u=x+dx*t,v=z+dz*t;
                if(!owns(u,v) || !control.signal)continue;
                mesh.finish();
                const y=streetHeight(u,v),d=side*Math.max(0,w*.5-3.1);
                mesh.box(u,y+5.58,v,.076,.076,w+5,'#394249',dx,dz);
                lampHead(mesh,u-dz*d,y+4.05,v+dx*d,dx*side,dz*side,control.offset);
                continue;
            }
            const [X,Z]=layout.controls.get(control);
            if(!owns(X,Z))continue;
            mesh.finish();
            const y=streetHeight(X,Z);
            shadow(X,Z,.61,.5,0,.4);
            mesh.obstacles.push(X,Z,X,Z,.11);
            mesh.box(X,y,Z,.18,control.signal?5.8:3.56,.18,'#536268');
            streetSign(mesh,s.name,X,y+2.67,Z,dx,dz);
            const cross=streets.find(o=>o.name!==s.name && o.name && (
                (o.x===x && o.z===z || o.X===x && o.Z===z) && side<0 ||
                (o.x===s.X && o.z===s.Z || o.X===s.X && o.Z===s.Z) && side>0));
            if(cross)streetSign(mesh,cross.name,X,y+3.3,Z,-dz,dx);
            if(control.signal){
                mesh.box(X+dz*side*2.35,y+5.52,Z-dx*side*2.35,.17,.2,4.8,'#46525c',dx,dz);
                const x1=X+dz*side*4.33,z1=Z-dx*side*4.33;
                lampHead(mesh,x1,y+4.05,z1,dx*side,dz*side,control.offset);
            }else stopSign(mesh,X,y+2.05,Z,dx*side,dz*side);
        }
    }
    return grass;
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
    harbor(mesh,x,z,(a,b)=>cell(a)===i && cell(b)===j,streetHeight,lod,roads);
    for(const poly of blocks.get(id)||[]) if(lod<2 || poly[0]>=21){
        building(mesh,poly,height,lod,roads);
        mesh.finish();
    }
    let bitmap,grass;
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
        // Continue asphalt under the toe of a ramp. A shadow here would
        // make the road look detached and let old lane lines show through.
        c.save();c.lineCap='round';
        const approach=c.createPattern(asphalt,'repeat');
        approach.setTransform(new DOMMatrix().scale(.018));
        for(const s of streets)if(s.layer>0 && !s.bay){
            c.lineWidth=s.w;
            for(let k=1;k<s.nodes.length;k++){
                const a=s.nodes[k-1],b=s.nodes[k];
                const raised=Math.min(a.y-a.base,b.y-b.base)>1.5;
                const x=raised?3:0,z=raised?4:0;
                c.strokeStyle=raised?'#1f294138':approach;
                c.beginPath();c.moveTo(a.x+x,a.z+z);
                c.lineTo(b.x+x,b.z+z);
                while(k+1<s.nodes.length){
                    const d=s.nodes[k],e=s.nodes[k+1];
                    if((Math.min(d.y-d.base,e.y-e.base)>1.5)!==raised)break;
                    c.lineTo(e.x+x,e.z+z);k++;
                }
                c.stroke();
            }
        }
        c.restore();
        shade(c,shadows.get(id)||[]);
        grass=details(mesh,c,i,j,city,lod,courses);
        paintGarage(c);
        cutPortals(c,streets,streetHeight);
        bitmap=canvas.transferToImageBitmap();
    }
    const geo=mesh.pack();
    const obstacles=new Float32Array(mesh.obstacles);
    const walls=new Float32Array(lod===0?(edges.get(id)||[]).flat():[]);
    postMessage({i,j,lod,geo,bitmap,grass,obstacles,walls,lights:mesh.lights,props:mesh.props},[walls.buffer,obstacles.buffer,...Object.values(geo).map(a=>a.buffer),...(bitmap?[bitmap]:[]),...(grass?[grass.buffer]:[])]);
}
self.onmessage=({data})=>tile(data);
init().catch(error=>postMessage({error:String(error)}));
