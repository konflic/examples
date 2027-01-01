import {Batch} from './architecture.js';
import {random,clamp} from './roads.js';
import {paddock,paddockAtlas} from './paddock.js';
import {treeForm,growTree} from './trees.js';

const white='#fffdf1',red='#e43738',steel='#4d5d69';
const ground=1.92,verge=5.2,wall=.19;
const palettes={
    monaco:['#337f98','#939f5e'],
    monza:['#149e76','#78a64f'],
    silverstone:['#31889f','#7bac62'],
    montreal:['#508c64','#87a859'],
    spielberg:['#368c62','#91bc56'],
    spa:['#337a6d','#67934c'],
    hockenheim:['#408cce','#a0b864'],
    interlagos:['#339679','#a9b355'],
    melbourne:['#0b908c','#a0ac5c'],
    baku:['#388dac','#bcb57e']
};

function batches(){
    const tiles=new Map();
    function at(x,z){
        const id=Math.floor(x/320)*1000+Math.floor(z/320);
        if(!tiles.has(id))tiles.set(id,new Batch());
        return tiles.get(id);
    }
    const pack=()=>Array.from(tiles.values(),b=>b.pack());
    return {at,pack};
}

// One shared miter for the asphalt, paint, runoff and each end of a
// barrier. Only tighten the inside verge if the offset would fold back.
function sections(track,r){
    const n=2*Math.ceil(track.length/6.4),step=track.length/n;
    const points=Array.from({length:n},(_,i)=>track.point(i*step));
    const edges=points.map((p,i)=>{
        const q=points[(i+1)%n],x=q.x-p.x,z=q.z-p.z,len=Math.hypot(x,z);
        return {x:x/len,z:z/len,len};
    });
    for(const [i,p] of points.entries()){
        const a=edges[(i+n-1)%n],b=edges[i],den=1+a.x*b.x+a.z*b.z;
        const bend=(a.x*b.z-a.z*b.x)/den;
        p.mx=-(a.z+b.z)/den;p.mz=(a.x+b.x)/den;
        p.left=p.right=r+verge;
        p.bend=bend;
        p.at=(d,h=0)=>[p.x+p.mx*d,2+h,p.z+p.mz*d];
    }
    // At an offset R, the two end miters consume R * tan(angle/2)
    // apiece. Keep space between them and taper into the tighter radius.
    for(let i=0;i<n;i++)for(const side of [-1,1]){
        const key=side>0?'right':'left';
        const turn=Math.max(0,side*points[i].bend)+Math.max(0,side*points[(i+1)%n].bend);
        const limit=(edges[i].len-.09)/turn-wall;
        if(limit>=r+verge)continue;
        for(let j=-5;j<=6;j++){
            const p=points[(i+j+n)%n];
            p[key]=Math.min(p[key],limit+.76*Math.min(Math.abs(j),Math.abs(j-1)));
        }
    }
    // A broad, soft band of rubber moves toward the apex, then out again.
    for(let i=0;i<n;i++){
        let angle=0;
        for(let j=-7;j<=7;j++)angle+=(8-Math.abs(j))*points[(i+j+n)%n].bend;
        points[i].rubber=clamp(angle,-1,1)*r*.48;
    }
    return points;
}

function trackSurface(track,venue,paint,asphalt,obstacle,runoff){
    const r=venue.width/2,points=sections(track,r);
    for(const [i,p] of points.entries()){
        const q=points[(i+1)%points.length],m=paint(p.x,p.z),road=asphalt(p.x,p.z);
        // Texture coordinates stay in world space so the grain and seams
        // continue across bends and across the start line.
        const first=road.p.length/3;
        for(const v of [p,q]){
            for(const [x,shade] of [[.23-r,.91],[v.rubber-2.44,.95],[v.rubber-1.42,.66],
                [v.rubber+1.42,.66],[v.rubber+2.44,.95],[r-.23,.91]]){
                const a=v.at(x);
                road.vertex(a,'#f1f5ff',shade,a[0]/17,-a[2]/17);
            }
        }
        for(let j=first;j<first+5;j++)road.idx.push(j,j+1,j+7,j,j+7,j+6);
        for(const side of [-1,1]){
            const u=side===1?p.right:p.left,v=side===1?q.right:q.left;
            const a=(x,h)=>p.at(side*x,h),b=(x,h)=>q.at(side*x,h);
            const strip=(x,X,h,H,color,y=x,Y=X,shade=1)=>
                m.quad(a(x,h),b(y,h),b(Y,H),a(X,H),color,1,null,shade);
            strip(r-.23,r,0,0,white);
            const curb=i%2?white:red;
            strip(r,r+.76,0,.048,curb);
            strip(r+.76,r+1.02,.048,0,curb,r+.76,r+1.02,1.3);
            // The outer strip of painted runoff narrows at tight hairpins.
            strip(r+1.02,u-wall,0,0,runoff,r+1.02,v-wall,1.36);
            const panel=Math.floor(i/4)%4===0?venue.tint:'#d9ddda';
            strip(u-wall,u-wall,0,.88,panel,v-wall,v-wall,.52);
            strip(u-wall,u+wall,.88,.88,white,v-wall,v+wall);
            strip(u+wall,u+wall,-.11,.88,'#a4a8a6',v+wall,v+wall,.55);
            const [x,,z]=a(u),[X,,Z]=b(v);
            obstacle(x,z,X,Z,wall);
            // Catch wires run along the start straight and alternate sectors.
            const fence=t=>Math.min(t,points.length-t)*3.2<160 || Math.floor(t/48)%3!==1;
            if(!fence(i))continue;
            if(i%3===0 || !fence(i-1))m.box(x,2.88,z,.09,2.42,.09,steel);
            if(!fence(i+1))m.box(X,2.88,Z,.09,2.42,.09,steel);
            for(const h of [1.52,2.38,3.23])strip(u,u,h,h+.045,steel,v,v);
        }
    }
}

function grid(track,width,m){
    const {x,z,dx,dz}=track.point(0);
    const pt=(d,v)=>[x+d*dx-v*dz,2.019,z+d*dz+v*dx];
    const rect=(d,v,w,h,c)=>m.quad(pt(d,v),pt(d+w,v),pt(d+w,v+h),pt(d,v+h),c);
    const cells=Math.round(width/.48),size=(width-.46)/cells;
    for(let i=0;i<cells;i++)for(let j=0;j<3;j++)
        rect((j-1.5)*size,(i-cells/2)*size,size,size,(i+j)%2?white:'#19212e');
    for(let i=0;i<20;i++){
        const d=-6-8*i,v=width*(i%2?.22:-.22);
        if(-d+5>=track.legs[0].len)break;
        rect(d,v-1.66,.19,3.32,white);
        for(const side of [-1,1])rect(d-3.8,v+side*1.58-.08,3.8,.16,white);
        rect(d-.52,v-1.18,.13,2.36,'#ffb631');
    }
}

// The lower band of the circuit atlas holds six sets of windows. Reserve
// the white corner for untextured triangles (including the hills).
function skylineAtlas(c){
    const walls=['#e3ceac','#d99879','#e7e5d7','#93adb8','#7097b0','#62859e'];
    const glass=['#3c5061','#416781','#44718a','#607c91','#537fa3','#466485'];
    const rng=random(914);
    for(let i=0;i<6;i++){
        const x=i*336,y=1510;
        c.fillStyle=walls[i];c.fillRect(x,y,328,420);
        for(let row=0;row<14;row++)for(let col=0;col<8;col++){
            const wide=i>2;
            c.fillStyle=rng()<.06?'#d1bd8b':glass[i];
            c.fillRect(x+col*41+(wide?2:8),y+row*30+3,wide?38:25,wide?26:19);
            c.fillStyle='rgba(29,38,53,.28)';
            c.fillRect(x+col*41,y+row*30,41,row%4?2:4);
        }
    }
}

function tower(m,x,z,w,d,h,kind){
    const a=kind*336;
    const floor=Math.min(14,Math.max(3,Math.round(h/3.5)));
    const uv=[(a+1)/2048,1-(1510+30*floor-1)/2048,(a+327)/2048,1-1511/2048];
    const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[x+i*w/2,ground,z+j*d/2]);
    for(let i=0;i<4;i++){
        const p=corners[i],q=corners[(i+1)%4];
        m.quad(p,q,[q[0],h,q[2]],[p[0],h,p[2]],white,[.81,1,.7,.56][i],uv,.63);
    }
    m.box(x,h,z,w+.36,.88,d+.36,'#d0cdc1');
    m.box(x,h+.88,z,w*.55,kind>2?4:1.75,d*.62,'#9b9e9a');
}

function hills(m,extent,distance,scale,rng){
    const [x0,z0,x1,z1]=extent;
    let last;
    for(let x=x0-640;x<=x1+640;x+=128){
        const row=[];
        for(let z=z0-640;z<=z1+640;z+=128){
            // A complete cell diagonal separates the hills from roadside
            // scenery. No topographic triangles can meet the driving mesh.
            const reach=clamp((distance(x,z)-420)/480,0,1);
            const y=ground-1+scale*reach*(.52+.22*Math.sin(x/260+z/426)+.54*rng());
            const j=row.length,p=[x,y,z];
            if(j && last){
                const h=Math.max(y,last[j][1],last[j-1][1],row[j-1][1]);
                if(h>ground){
                    const col=h>245?'#94a9b5':h>155?'#597677':h>92?'#4b7560':'#659351';
                    const start=m.p.length/3;
                    for(const a of [last[j-1],last[j],p,row[j-1]])m.vertex(a,col,.68+.46*rng());
                    m.idx.push(start,start+1,start+2,start,start+2,start+3);
                }
            }
            row.push(p);
        }
        last=row;
    }
}

function landscape(track,venue,roads,batch,reserved,lawn){
    const rng=random(Math.round(track.length*429));
    let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity;
    for(const {x,z} of track.legs){
        minX=Math.min(minX,x);maxX=Math.max(maxX,x);
        minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z);
    }
    const x0=Math.floor((minX-480)/320)*320,x1=Math.ceil((maxX+480)/320)*320;
    const z0=Math.floor((minZ-480)/320)*320,z1=Math.ceil((maxZ+480)/320)*320;
    const backdrop=new Batch();
    for(let x=x0;x<x1;x+=80)for(let z=z0;z<z1;z+=20){
        const tone=(z%40?.88:1)*(.97+rng()*.06);
        backdrop.quad([x,ground,z],[x+80,ground,z],[x+80,ground,z+20],[x,ground,z+20],lawn,tone);
    }
    const route=[];
    for(let d=0;d<track.length;d+=24)route.push(track.point(d));
    function distance(x,z){
        let near=Infinity;
        for(const p of route)near=Math.min(near,(x-p.x)**2+(z-p.z)**2);
        return Math.sqrt(near);
    }
    const relief={monaco:245,monza:135,spielberg:360,spa:208,hockenheim:115,interlagos:108};
    hills(backdrop,[x0,z0,x1,z1],distance,relief[venue.id]||62,rng);

    const density={monaco:2.3,baku:1.7,interlagos:1.3,melbourne:.65,montreal:.48};
    const urban=density[venue.id]||0,blocks=[];
    const occupied=(x,z,r)=>blocks.some(b=>(x-b.x)**2+(z-b.z)**2<(r+b.r)**2);
    for(let i=0;i<route.length*urban;i++){
        const p=route[Math.floor(rng()*route.length)];
        const d=(rng()<.5?1:-1)*(65+120*rng());
        const x=p.x-d*p.dz,z=p.z+d*p.dx,w=19+16*rng(),depth=16+14*rng();
        const r=.5*Math.hypot(w,depth);
        if(distance(x,z)<59+r || occupied(x,z,r) || reserved(x,z,r))continue;
        const height=18+70*rng()**2;
        const kind=Math.floor(rng()*6);
        tower(batch(x,z),x,z,w,depth,height,kind);
        blocks.push({x,z,r});
    }

    // Group roadside trees into groves and leave frequent open views.
    const count=Math.floor(track.length*(urban?.28:.49));
    const planted=new Set();
    for(let i=0;i<count;i++){
        const p=route[Math.floor(rng()*route.length)];
        const side=rng()<.5?1:-1,d=side*(21+rng()**2*162),u=rng()*24-12;
        const x=p.x-d*p.dz+u*p.dx,z=p.z+d*p.dx+u*p.dz;
        const form=treeForm(i+73,7+rng()*12,true);
        const tile=Math.floor(x/7)*10000+Math.floor(z/7);
        if(planted.has(tile) || occupied(x,z,form.r) || reserved(x,z,form.r+1) ||
            roads.nearest(x,z)?.d<venue.width/2+6+form.r)continue;
        planted.add(tile);
        const m=batch(x,z);
        growTree(m,x,ground,z,form,1,Math.abs(d)>52 || i%3!==0);
        const shade=t=>[x+form.r*(.35+Math.cos(t)),1.953,z+form.r*.74*Math.sin(t)];
        for(let k=0;k<8;k+=2)m.quad([x,1.953,z],shade(k*Math.PI/4),shade((k+1)*Math.PI/4),
            shade((k+2)*Math.PI/4),lawn,.59);
        if(i%4===0){
            for(const a of [-1,1])m.crown(x+a*form.r*.48,2.1,z,form.r*.68,1.3+rng(),form.base,rng);
        }
    }
    return backdrop.pack();
}

export function raceway(track,venue,roads){
    track.runoff=roads.runoff=verge;
    const [runoff,lawn]=palettes[venue.id]||['#458a83','#7da24e'];
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=2048;
    const info={...venue,tint:venue.tint||'#f65438'};
    const c=canvas.getContext('2d');
    paddockAtlas(c,venue.name,info.tint);
    skylineAtlas(c);
    const paint=batches(),asphalt=batches();
    const obstacle=(x,z,X,Z,r)=>roads.barrier(x,z,X,Z,r,2);
    trackSurface(track,info,paint.at,asphalt.at,obstacle,runoff);
    const origin=track.point(0);
    grid(track,venue.width,paint.at(origin.x,origin.z));
    const reserved=paddock(track,info,roads,paint.at,obstacle);
    const backdrop=landscape(track,info,roads,paint.at,reserved,lawn);
    return {canvas,spans:[backdrop,...paint.pack(),...asphalt.pack().map(geo=>({...geo,pavement:true}))]};
}
