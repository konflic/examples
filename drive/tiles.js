import {SIZE,cell,key,surface,network,parking,index,random} from './roads.js';
import {Batch,building} from './architecture.js';

const edges=new Map(), blocks=new Map(), shadows=new Map(), green=new Map(), forest=new Map();
let roads,height,asphalt,props;

async function decode(file) {
    const response=await fetch(file);
    if(!response.ok) throw Error(file+' '+response.status);
    return new Response(response.body.pipeThrough(new DecompressionStream('gzip')));
}

async function init(){
    const [[streets,buildings,parks,trees],buffer,texture,models]=await Promise.all([
        decode('city.bin').then(r=>r.json()),decode('height.bin').then(r=>r.arrayBuffer()),
        fetch('asphalt.jpg').then(r=>r.blob()).then(createImageBitmap.bind(self)),
        fetch('props.json').then(r=>r.json())
    ]);
    asphalt=texture;props=models;
    const data=new Int16Array(buffer);
    for(let i=1;i<data.length;i++) data[i]+=data[i-1];
    roads=network(streets);
    height=surface(data,roads);
    postMessage({streets,data});
    for(const [x,z] of trees) index(forest,[x,z],x,z,x,z,12);
    for(const list of [buildings,parks]) for(const p of list){
        let x=Infinity,z=Infinity,X=-Infinity,Z=-Infinity;
        for(let i=1;i<p.length;i+=2){
            const u=p[i]/=4,v=p[i+1]/=4;
            x=Math.min(x,u);z=Math.min(z,v);X=Math.max(X,u);Z=Math.max(Z,v);
        }
        if(list===parks) index(green,p,x,z,X,Z);
        else {
            for(let i=1,j=p.length-2;i<p.length;j=i,i+=2){
                const edge=[p[j],p[j+1],p[i],p[i+1],0];
                index(edges,edge,...edge.slice(0,4),4);
            }
            index(blocks,p,(x+X)/2,(z+Z)/2);
            const d=Math.min(48,p[0]);
            index(shadows,p,x,z,X+.55*d,Z+.84*d,2);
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
    for(const {x,z,dx,dz,w,len,one,a,b,type,name} of streets){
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
            for(const side of [-1,1]){
                c.fillStyle='#867f75';
                for(let t=10;t<len-10;t+=2.4)c.fillRect(t,side*w/2,.055,side*3.1);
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
            if((X-x)*dz<(Z-z)*dx)continue;
            path.moveTo(x,z);path.lineTo(X,Z);path.lineTo(X+dx,Z+dz);path.lineTo(x+dx,z+dz);path.closePath();
        }
    }
    c.fill(path);
}
function parkedCar(mesh,p,s,color){
    const dx=s.dx*p.side,dz=s.dz*p.side;
    const y=height(p.x,p.z)-.04;
    const slope=(height(p.x+dx*2,p.z+dz*2)-height(p.x-dx*2,p.z-dz*2))*.25;
    const camber=(height(p.x-dz,p.z+dx)-height(p.x+dz,p.z-dx))*.5;
    const pt=(t,w,h)=>[p.x+dx*t-dz*w,y+h+t*slope+w*camber,p.z+dz*t+dx*w];
    const van=p.color<.23;
    const roof=van?1.67:1.41;
    const glass='#314658';
    const body=[[-2.2,.24,.8],[-2.2,.79,.87],[-1.95,.94,.91],
        [van?-1.89:-1.43,.94,.9],[van?-1.68:-.87,roof,.71],[.53,roof,.72],
        [1.29,.89,.87],[1.98,.8,.89],[2.18,.61,.8],[2.18,.24,.84]];
    const point=(k,side)=>pt(body[k][0],side*body[k][2],body[k][1]);
    for(let k=0;k<body.length-1;k++){
        const window=k===3||k===5;
        mesh.quad(point(k,-1),point(k,1),point(k+1,1),point(k+1,-1),window?glass:color,
            k===0||k===8?.58:1.05);
    }
    for(const side of [-1,1]){
        const v=k=>point(k,side);
        const light=.63+side*dx*.32;
        mesh.quad(v(0),v(9),v(8),v(1),color,light);
        mesh.quad(v(1),v(8),v(7),v(2),color,light*1.1);
        mesh.quad(v(3),v(6),v(5),v(4),glass,light);
        mesh.quad(pt(-.23,side*.92,.89),pt(-.1,side*.92,.89),pt(-.1,side*.74,roof),pt(-.23,side*.74,roof),color);
        for(const t of [-1.4,1.42]){
            for(let k=0;k<10;k++){
                const at=(a,r)=>pt(t+Math.sin(a*Math.PI/5)*r,side*.943,.335+Math.cos(a*Math.PI/5)*r);
                mesh.quad(at(k,.343),at(k+1,.343),at(k+1,.194),at(k,.194),'#141a21');
                mesh.quad(at(k,.194),at(k+1,.194),at(k+1,0),at(k,0),'#828890',k%2?.62:1);
            }
        }
        mesh.quad(pt(-2.21,side*.36,.53),pt(-2.21,side*.83,.53),
            pt(-2.21,side*.83,.75),pt(-2.21,side*.36,.75),'#da3136');
        mesh.quad(pt(2.2,side*.36,.49),pt(2.2,side*.78,.49),
            pt(2.2,side*.78,.62),pt(2.2,side*.36,.62),'#eaf3f3');
    }
    mesh.quad(pt(-2.22,-.23,.42),pt(-2.22,.23,.42),pt(-2.22,.23,.56),pt(-2.22,-.23,.56),'#ece0cc');
    mesh.quad(pt(2.2,-.37,.31),pt(2.2,.37,.31),pt(2.2,.37,.61),pt(2.2,-.37,.61),'#162130');
}

function contains(p,x,z){
    let inside=false;
    for(let i=1,j=p.length-2;i<p.length;j=i,i+=2){
        if((p[i+1]>z)!==(p[j+1]>z) &&
           x<p[i]+(p[j]-p[i])*(z-p[i+1])/(p[j+1]-p[i+1])) inside=!inside;
    }
    return inside;
}
function details(mesh,c,i,j,streets,lod){
    const owns=(x,z)=>cell(x)===i && cell(z)===j;
    const shadow=(x,z,w,d,angle=0,opacity=.42)=>{
        c.fillStyle='rgba(14,26,47,'+opacity+')';
        c.beginPath();c.ellipse(x,z,w,d,angle,0,Math.PI*2);c.fill();
    };
    function prop(idx,x,z){
        const [verts,indices]=props[idx],scale=idx ? .00018 : .00036;
        const y=height(x,z);
        if(idx)mesh.obstacles.push(x,z,x,z,.36);
        for(let k=0;k<indices.length;k+=3){
            const n=mesh.p.length/3, h=verts[indices[k]*3+1]*scale;
            const color=idx?'#335558':h<.1?'#262933':(h>.3 && h<.4 || h>.53 && h<.63)?'#fffbe9':'#ff6227';
            for(let t=k;t<k+3;t++){
                const m=indices[t]*3;
                mesh.vertex([x+verts[m]*scale,y+verts[m+1]*scale,z+verts[m+2]*scale],color,.76-verts[m+2]*scale);
            }
            mesh.idx.push(n,n+1,n+2);
        }
    }
    function tree(x,z,size,seed){
        const y=height(x,z), rand=random(seed);
        shadow(x+size*.25,z+size*.42,size*.39,size*.31,.91,.34);
        shadow(x,z,1.05,.86,0,.37);
        shadow(x+.45,z+.68,1.2,.14,.96,.32);
        if(!owns(x,z))return;
        mesh.finish();
        mesh.obstacles.push(x,z,x,z,.17);
        mesh.box(x,y-.2,z,.33,size*.72,.33,'#6d5641');
        if(!lod)mesh.box(x,y-.07,z,1.14,.11,1.14,'#635852');
        const color=['#80a643','#5e9348','#a6b950','#569269','#658948'][Math.floor(rand()*5)];
        mesh.crown(x,y+size*.79,z,size*.315,size*.39,color,rand);
        if(!lod)for(let k=0;k<6;k++){
            mesh.crown(x+Math.sin(k*1.05)*size*.21,y+size*(.6+rand()*.28),z+Math.cos(k*1.05)*size*.21,size*.18,size*.23,color,rand);
        }
    }
    const parks=green.get(key(i,j))||[];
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
        for(const p of parking(s)){
            shadow(p.x+.19,p.z+.28,2.72,1.36,angle,.6);
            if(!owns(p.x,p.z))continue;
            mesh.finish();
            const color=['#acc2ce','#3a556c','#f0eadc','#bf4830','#6c8899','#374350','#e5b752','#529390'][Math.floor(p.color*8)];
            if(!lod){parkedCar(mesh,p,s,color);continue;}
            const box=(t,h,l,r,d,col)=>mesh.box(p.x+dx*t*p.side,height(p.x,p.z)+h,p.z+dz*t*p.side,l,r,d,col,dx,dz);
            box(0,.18,4.34,.73,1.86,color);
            box(-.15,.88,2.74,.56,1.68,'#304151');
            box(-.18,1.44,2.53,.1,1.67,color);
        }
        for(const side of [-1,1]){
            const offset=(w*.5+1.23)*side;
            for(let t=16+rand()*5;t<len-11;t+=14+rand()*7){
                const X=x+dx*t-dz*offset,Z=z+dz*t+dx*offset;
                const near=roads.nearest(X,Z);
                if(near && near.d<near.s.w/2+.4)continue;
                const choice=rand();
                if(choice<.59) tree(X,Z,5.3+rand()*3.6,Math.round(t*55+X));
                else if(owns(X,Z)){
                    mesh.finish();
                    const y=height(X,Z);
                    if(choice<.87){
                        mesh.obstacles.push(X,Z,X,Z,.16);
                        mesh.box(X,y,Z,.16,7.85,.16,'#566068');
                        mesh.box(X+dz*side,y+7.7,Z-dx*side,.17,.14,2.24,'#54616b',dx,dz);
                        mesh.box(X+dz*side*2,y+7.59,Z-dx*side*2,.53,.2,.96,'#dddccb',dx,dz);
                        mesh.box(X,y,Z,.34,.95,.34,'#3a4850');
                    }else if(!lod)prop(choice<.96?1:0,X,Z);
                }
            }
            if(lod)continue;
            // Parking meters and hydrants stand between trees and the curb.
            for(let u=13;u<len-12;u+=10.5){
                const d=side*(w*.5+.52);
                const px=x+dx*u-dz*d,pz=z+dz*u+dx*d;
                if(!owns(px,pz))continue;
                mesh.finish();
                const y=height(px,pz);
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
                shadow(px+.25,pz+.31,.6,.11,.93,.35);
            }
            const signal=side>0?b:a;
            const t=side>0?len-8:8;
            const X=x+dx*t-dz*offset,Z=z+dz*t+dx*offset;
            if(!signal || !owns(X,Z))continue;
            mesh.finish();
            const y=height(X,Z);
            shadow(X,Z,.61,.5,0,.4);
            mesh.obstacles.push(X,Z,X,Z,.11);
            mesh.box(X,y,Z,.18,signal===2 || type>=5?5.8:3.2,.18,'#536268');
            mesh.box(X,y+2.67,Z,1.58,.36,.15,'#187e60',dx,dz);
            if(signal===2 || type>=5){
                mesh.box(X+dz*side*2.35,y+5.52,Z-dx*side*2.35,.17,.2,4.8,'#46525c',dx,dz);
                const x1=X+dz*side*4.33,z1=Z-dx*side*4.33;
                mesh.box(x1,y+4.32,z1,.42,1.29,.53,'#262939',dx,dz);
                for(let k=0;k<3;k++)mesh.box(x1-dx*side*.24,y+4.46+k*.38,z1-dz*side*.24,.14,.245,.25,k===0?'#64ffb9':'#441e29',dx,dz);
            } else mesh.box(X,y+1.67,Z,.1,.76,.76,'#c94337',dx,dz);
        }
    }
}
class TileBatch extends Batch {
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
        const canvas=new OffscreenCanvas(res,res),c=canvas.getContext('2d',{alpha:false});
        c.scale(res/SIZE,res/SIZE);c.translate(-x,-z);
        c.fillStyle='#b9b29f';c.fillRect(x,z,SIZE,SIZE);
        for(const p of green.get(id)||[]){
            c.fillStyle=p[0]?'#5596a7':'#96b362';polygon(c,p);c.fill();
        }
        pavement(c,streets,x,z,lod);
        shade(c,shadows.get(id)||[]);
        details(mesh,c,i,j,streets,lod);
        bitmap=canvas.transferToImageBitmap();
    }
    const geo=mesh.pack();
    const obstacles=new Float32Array(mesh.obstacles);
    const walls=new Float32Array(lod===0?(edges.get(id)||[]).flat():[]);
    postMessage({i,j,lod,geo,bitmap,obstacles,walls},[walls.buffer,obstacles.buffer,...Object.values(geo).map(a=>a.buffer),...(bitmap?[bitmap]:[])]);
}
self.onmessage=({data})=>tile(data);
init().catch(error=>postMessage({error:String(error)}));
