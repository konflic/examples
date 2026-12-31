import {Batch} from './architecture.js';
import {cell,key,clamp} from './roads.js';
import {garageModels} from './garage-model.js';

const concrete='#b4b1a9',white='#fffbec',gold='#ffc03d';
function sign(m,id,x,y,z,dx,dz,w){
    const u=1922,v=1897+id*17;
    const point=(d,h)=>[x+dx*d,y+h,z+dz*d];
    m.quad(point(-w/2,0),point(w/2,0),point(w/2,w/6),point(-w/2,w/6),white,1,
        [(u+1)/2048,1-(v+15)/2048,(u+123)/2048,1-(v+1)/2048]);
}
function connected(roads,s,x,y,z){
    for(const o of roads.grid.get(key(cell(x),cell(z)))||[]){
        if(o.street===s.street||!o.layer||o.tunnel)continue;
        const t=clamp((x-o.x)*o.dx+(z-o.z)*o.dz,0,o.len);
        if((x-o.x-o.dx*t)**2+(z-o.z-o.dz*t)**2<(o.w/2+.6)**2 && Math.abs(y-o.elevation(t))<2)return true;
    }
    return false;
}
function span(m,asphalt,roads,s,i,ground){
    const {dx,dz,w,step,tunnel}=s,r=w/2;
    const p=s.nodes[i],q=s.nodes[i+1];
    const landing=!tunnel && Math.min(p.y-p.base,q.y-q.base)<3;
    // Miter the two ends of a bend so no triangular gaps open at the rail.
    function join(a,other,sign){
        if(a.links.length!==2 || a.fixed)return 0;
        const v=a.links.find(node=>node!==other);
        if(!v)return 0;
        const x=(v.x-a.x)*sign,z=(v.z-a.z)*sign;
        return clamp((x*dz-z*dx)/(Math.hypot(x,z)+dx*x+dz*z || 1),-.38,.38);
    }
    const start=join(p,q,-1),end=join(q,p,1);
    const dot=(t,b,h)=>{
        const u=t+b*(start+(end-start)*t/step);
        return [p.x+dx*u-dz*b,s.elevation(i*step+t,b)+h,p.z+dz*u+dx*b];
    };
    // Subdivide only near the ground, where the deck follows uneven terrain.
    // Lane paint and edge faces sample the same profile as the asphalt.
    const n=landing?Math.ceil(step/1.5):1;
    function strip(a,b,h,color,t=0,T=step){
        const across=landing && h<=0?Math.ceil((b-a)/1.5):1;
        for(let j=0;j<n;j++)for(let k=0;k<across;k++){
            const l=t+(T-t)*j/n,u=t+(T-t)*(j+1)/n;
            const v=a+(b-a)*k/across,V=a+(b-a)*(k+1)/across;
            const corners=[dot(l,v,h),dot(u,v,h),dot(u,V,h),dot(l,V,h)];
            if(h!==0){m.quad(...corners,color);continue;}
            const start=asphalt.p.length/3;
            for(const point of corners){
                // Match the world-space 18 mm per pixel of the street tile.
                asphalt.vertex(point,color,1,point[0]/18.432,-point[2]/18.432);
            }
            asphalt.idx.push(start,start+1,start+2,start,start+2,start+3);
        }
    }
    function face(b,l,h,color){
        for(let j=0;j<n;j++){
            const a=step*j/n,t=step*(j+1)/n;
            m.quad(dot(a,b,l),dot(t,b,l),dot(t,b,h),dot(a,b,h),color);
        }
    }
    strip(-r,r,0,tunnel?'#cdced6':'white');
    strip(-r,r,-.72,'#696765');
    const lanes=s.one?Math.max(1,Math.round((w-1)/3.45)):w>=17?4:2;
    for(let j=1;j<lanes;j++){
        const b=w*j/lanes-r;
        if(!s.one && j===Math.floor(lanes/2))strip(-.1,.1,.036,gold);
        else strip(b-.08,b+.08,.032,white,step*.2,step*.62);
    }
    if(tunnel){
        strip(-r,r,5.6,'#565460');
        strip(-r,r,6,'#aca79b');
        const t=s.from+i*step;
        if(t===0 || t+step>s.total-.01){
            const start=t===0,a=start?0:step,k=start?1:-1;
            m.quad(dot(a,-r,5.6),dot(a,r,5.6),dot(a,r,7.3),dot(a,-r,7.3),concrete);
            for(const side of [-1,1]){
                const [u,v,w]=dot(a,side*(r+.49),-.6);
                m.box(u,v,w,1.65,7.94,1.08,concrete,dx,dz);
                m.box(u,v+1,w,1.71,.42,1.11,gold,dx,dz);
            }
            const [X,Y,Z]=dot(a-k*.05,0,5.85);
            sign(m,4,X,Y,Z,-dz*k,dx*k,6);
        }
    }
    for(const side of [-1,1]){
        const b=r*side;
        strip(b-side*.55,b-side*.4,.031,side<0 && s.one?gold:white);
        face(b,-.72,0,'#938c85');
        if(!tunnel && (connected(roads,s,...dot(step*.5,b,0)) ||
            Math.min(p.y-p.base,q.y-q.base)<.44))continue;
        const h=tunnel?6:.96;
        face(b,0,h,tunnel?'#ada9a4':concrete);
        face(b-side*.04,.32,.54,tunnel?'#d69845':'#787978');
        strip(b-side*.16,b+side*.18,h,white);
        const [x,a,z]=dot(0,b,0),[X,A,Z]=dot(step,b,0);
        roads.barrier(x,z,X,Z,.16,a,A);
        if(tunnel){
            face(b-side*.05,2.55,3.02,'#23788c');
            face(b-side*.05,3.06,3.14,'#f8eaca');
            strip(b*.72-.19,b*.72+.19,5.53,'#fff6cd',step*.14,step*.79);
            const [x,y,z]=dot(.3,b-side*.08,0);
            m.box(x,y,z,.17,5.5,.15,'#696873',dx,dz);
        }else{
            const [x,y,z]=dot(step*.5,b-side*.07,.67);
            m.box(x,y,z,.34,.18,.2,gold,dx,dz);
        }
    }
    const turnaround=s.x>7900 && s.z< -6400 && s.len<6;
    if(turnaround && s.seed%3===0){
        const [x,y,z]=dot(step/2,r,0);
        m.box(x,y+.9,z,.12,1.54,.12,'#58616a');
        m.box(x,y+1.57,z,.1,1.08,1.28,gold,dx,dz);
        const point=(b,h)=>dot(step/2-.06,r+b,h);
        for(const k of [-1,1])m.quad(point(-.5,2.1),point(.03,2.1),point(.5,2.1+k*.48),point(-.03,2.1+k*.48),'#272d36');
    }
    if(tunnel || s.bay || (s.seed+i)%4 || (step<6 && !turnaround))return;
    const [x,H,z]=dot(step/2,0,-.72),base=ground(x,z);
    if(H-base<4 || roads.onTrack(x,z,4))return;
    const street=roads.nearest(x,z,null);
    if(street && street.d<street.s.w/2+2)return;
    m.box(x,base-3,z,2.15,H-base+2.35,2.36,'#918f8a',dx,dz);
    m.box(x,H-.91,z,2.7,.91,w*.88,concrete,dx,dz);
    roads.barrier(x,z,x,z,1.23,base,base,H-base-.6);
}

// Group static geometry into spatial batches instead of drawing each span.
export function structures(roads,ground){
    const batches=new Map(),pavement=new Map();
    function batch(x,z){
        const id=key(cell(x/2),cell(z/2));
        if(!batches.has(id))batches.set(id,new Batch());
        return batches.get(id);
    }
    for(const s of roads.all)if(s.bay)suspension(batch,s);
    for(const s of roads.all)if(s.layer)for(let i=0;i<s.nodes.length-1;i++){
        const p=s.nodes[i];
        const id=key(cell(p.x/6),cell(p.z/6));
        if(!pavement.has(id))pavement.set(id,new Batch());
        span(batch(p.x,p.z),pavement.get(id),roads,s,i,ground);
    }
    return Array.from(batches.values(),m=>m.pack()).concat(
        Array.from(pavement.values(),m=>({...m.pack(),pavement:true})),garageModels(roads.barrier));
}

// Tower positions follow the mapped supports on the western crossing.
function suspension(batch,s){
    const steel='#8697a1',dark='#566574';
    const {dx,dz}=s;
    const point=(x,d,y)=>[x-dz*d,y,s.z+(x-s.x)*dz/dx+dx*d];
    const heights=[4450,4773,5229,5474,5720,6176,6380];
    const top=[51,156,156,86,156,156,52];
    for(const x of [4450,6380]){
        const [X,,Z]=point(x,0,0),deck=s.elevation((x-s.x)/dx),m=batch(x,Z);
        m.box(X,-5,Z,11,deck+4,17,concrete,dx,dz);
        m.box(X,deck-2,Z,14,1.2,19,steel,dx,dz);
    }
    for(let i=1;i<heights.length-1;i++){
        const x=heights[i],m=batch(x,point(x,0,0)[2]);
        const [X,,Z]=point(x,0,0);
        const deck=s.elevation((x-s.x)/dx);
        m.box(X,-4,Z,16,deck-9,35,concrete,dx,dz);
        m.box(X,deck-2.7,Z,6,1.9,27,steel,dx,dz);
        for(const d of [-13,13]){
            const [u,,v]=point(x,d,0);
            m.box(u,deck-13,v,6,top[i]+13-deck,4.2,steel,dx,dz);
            m.box(u+dz*d*.095,top[i],v-dx*d*.095,6.3,1.1,7.3,dark,dx,dz);
            m.box(u,top[i]+1,v,.7,1.3,.7,'#ed4e29');
        }
        for(let h=deck+10;h<top[i]-2;h+=16){
            m.box(X,h,Z,4,2.4,26,steel,dx,dz);
            if(h+16>top[i])continue;
            for(const side of [-1,1])m.quad(point(x,-13*side,h),point(x,13*side,h+14),
                point(x,13*side,h+16),point(x,-13*side,h+2),dark);
        }
    }
    for(let i=1;i<heights.length;i++){
        const a=heights[i-1],b=heights[i],steps=Math.ceil((b-a)/11);
        const sag=i===2 || i===5?88:21;
        const cable=t=>top[i-1]*(1-t)+top[i]*t-4*t*(1-t)*sag;
        for(let j=0;j<steps;j++){
            const x=a+(b-a)*j/steps,end=x+(b-a)/steps,H=cable(j/steps),Y=cable((j+1)/steps);
            const m=batch(x,point(x,0,0)[2]),deck=s.elevation((x-s.x)/dx);
            for(const side of [-1,1]){
                const d=side*(s.w/2+.1),Ydeck=s.elevation((end-s.x)/dx);
                m.quad(point(x,d,H),point(end,d,Y),point(end,d,Y+1.1),point(x,d,H+1.1),dark);
                const [u,,v]=point(x,d,0);
                if(H>deck)m.box(u,deck,v,.24,H-deck,.24,dark,dx,dz);
                m.box(u,deck-1.6,v,.52,1.6,.52,steel,dx,dz);
                m.quad(point(x,d,deck-1.6),point(end,d,Ydeck-1.6),
                    point(end,d,Ydeck-.65),point(x,d,deck-.65),dark);
            }
        }
    }
}
