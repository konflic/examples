// Adapt world circuit outlines to connected closed streets. Run offline.
// Usage: node drive/tools/street-races.mjs city f1-circuits.geojson candidates.json
import {readFileSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
const [, ,city,source,destination]=process.argv;
globalThis.location={search:'?city='+city};
const {mapFolder}=await import('../cities.js');
const {random}=await import('../roads.js');
const read=f=>JSON.parse(gunzipSync(readFileSync(new URL('../'+mapFolder+f+'.bin',import.meta.url))));
const [bridges]=read('levels'),[streets]=read('city');
const rng=random(927),nodes=new Map(),cells=new Map();
const key=(x,z)=>Math.floor(x/200)*1000+Math.floor(z/200);
function node(x,z){
    const id=x*200000+z;
    if(nodes.has(id))return nodes.get(id);
    const p={x:x/10,z:z/10,edges:[]};
    nodes.set(id,p);
    const k=key(p.x,p.z);
    if(!cells.has(k))cells.set(k,[]);
    cells.get(k).push(p);
    return p;
}
for(const [i,[name,type,width,,,,...pts]] of streets.entries()){
    if(type<3 || type>=8 || bridges[i] || width<8)continue;
    for(let j=2;j<pts.length;j+=2){
        const a=node(pts[j-2],pts[j-1]),b=node(pts[j],pts[j+1]);
        const l=Math.hypot(a.x-b.x,a.z-b.z);
        if(l<.5)continue;
        a.edges.push({to:b,l});b.edges.push({to:a,l});
    }
}
const centers=[...nodes.values()].filter(p=>p.edges.length>=3 && Math.max(Math.abs(p.x),Math.abs(p.z))<6050);
function snap(x,z){
    let d=232,best;
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
        for(const p of cells.get(key(x,z)+i*1000+j)||[]){
            if(p.edges.length<3)continue;
            const r=Math.hypot(p.x-x,p.z-z);
            if(r<d){best=p;d=r;}
        }
    }
    return best;
}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function connect(a,b,used){
    const queue=[{p:a,g:0,f:0}],cost=new Map([[a,0]]);
    const max=dist(a,b)*1.75+130;
    while(queue.length){
        const entry=queue.pop(),{p,g}=entry;
        if(p===b){
            const result=[];
            for(let u=entry;u.prev;u=u.prev)result.push(u.p);
            return result.reverse();
        }
        if(g>cost.get(p))continue;
        for(const {to,l} of p.edges){
            if(used.has(to) && to!==b)continue;
            const G=g+l;
            if(G>=(cost.get(to)??Infinity))continue;
            const f=G+dist(to,b);
            if(f>max)continue;
            cost.set(to,G);
            let k=queue.length;
            while(k>0 && queue[k-1].f<f)k--;
            queue.splice(k,0,{p:to,prev:entry,g:G,f});
        }
    }
}
function outline(line,length,tolerance){
    const [[lon,lat]]=line;
    const points=line.map(([x,z])=>({x:(x-lon)*111320*Math.cos(lat*Math.PI/180),z:(lat-z)*111100}));
    const total=points.slice(1).reduce((s,p,i)=>s+dist(p,points[i]),0);
    // Keep major turns, including chicanes, while giving the street grid
    // room to choose individual intersections.
    function simplify(i,j){
        const a=points[i],b=points[j];
        let error=tolerance,cut;
        for(let k=i+1;k<j;k++){
            const p=points[k],dx=b.x-a.x,dz=b.z-a.z;
            const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1)));
            const d=Math.hypot(p.x-a.x-t*dx,p.z-a.z-t*dz);
            if(d>error){cut=k;error=d;}
        }
        return cut?[...simplify(i,cut),...simplify(cut,j)]:[a];
    }
    const selected=simplify(0,points.length-1);
    const mean=k=>selected.reduce((sum,p)=>sum+p[k],0)/selected.length;
    return selected.map(p=>({x:(p.x-mean('x'))*length/total,z:(p.z-mean('z'))*length/total}));
}
function attempt(shape,length){
    const center=centers[Math.floor(rng()*centers.length)],a=rng()*Math.PI*2;
    const size=.79+rng()*.23,c=Math.cos(a)*size,s=Math.sin(a)*size;
    const anchors=[],used=new Set();
    let error=0;
    for(const p of shape){
        const x=center.x+c*p.x-s*p.z,z=center.z+s*p.x+c*p.z;
        const q=snap(x,z);
        if(!q || Math.max(Math.abs(q.x),Math.abs(q.z))>7850 || used.has(q))return;
        error+=Math.hypot(q.x-x,q.z-z);
        anchors.push(q);used.add(q);
    }
    const path=[];
    for(const [i,p] of anchors.entries()){
        const next=anchors[(i+1)%anchors.length];
        const leg=connect(p,next,used);
        if(!leg)return;
        for(const q of leg){used.add(q);path.push(q);}
    }
    let long=0,start,total=0;
    for(let i=0;i<path.length;i++){
        const p=path[i],q=path[(i+1)%path.length],r=path[(i+2)%path.length];
        const l=dist(p,q);
        if(((q.x-p.x)*(r.x-q.x)+(q.z-p.z)*(r.z-q.z))/(l*dist(q,r))<-.45)return;
        if(l>long){long=l;start=i;}
        total+=l;
    }
    if(long<62 || Math.abs(total-length)>length*.145)return;
    const route=path.slice(start+1).concat(path.slice(0,start+1));
    const score=Math.abs(total-length)/length+error/anchors.length/620;
    return {score,path:route.flatMap(p=>[Math.round(p.x*10),Math.round(p.z*10)])};
}
const catalog=[];
const refs=JSON.parse(readFileSync(source)).features;
for(const name of ['Monaco','Monza','Silverstone','Montreal','Spielberg','Spa Francorchamps','Hockenheim','São Paulo','Melbourne','Baku']){
    const ref=refs.find(r=>r.properties.Location===name),length=ref.properties.length;
    let shape=outline(ref.geometry.coordinates,length,165);
    const candidates=[];
    for(let n=0;n<72000 && candidates.length<42;n++){
        if(n===19000 && candidates.length<18)shape=outline(ref.geometry.coordinates,length,214);
        const result=attempt(shape,length);
        if(result)candidates.push(result);
    }
    console.log(city,name,shape.length,candidates.length);
    catalog.push({name,length,candidates:candidates.sort((a,b)=>a.score-b.score)});
}
writeFileSync(destination,JSON.stringify(catalog));
