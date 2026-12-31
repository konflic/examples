import {Batch} from './architecture.js';
import {cell,key,clamp} from './roads.js';
import {garages,rise} from './garages.js';

const concrete='#b4b1a9',white='#fffbec',navy='#263b51',gold='#ffc03d';
function sign(m,id,x,y,z,dx,dz,w){
    const u=1922,v=1897+id*17;
    const point=(d,h)=>[x+dx*d,y+h,z+dz*d];
    m.quad(point(-w/2,0),point(w/2,0),point(w/2,w/6),point(-w/2,w/6),white,1,
        [(u+1)/2048,1-(v+15)/2048,(u+123)/2048,1-(v+1)/2048]);
}
function parkingStructure(m,g,wall){
    const {x,y,z,side}=g;
    const colors=['#8756c6','#277bbe','#159887','#ee8938','#cd4940'];
    for(let n=-2;n<=2;n++){
        const h=y+n*rise,tint=colors[n+2],roof=n===2;
        const slab=(a,b,w,d)=>{
            m.box(x+a,h-.35,z+b,w,.35,d,roof?'#88837f':'#515660');
            m.quad([x+a-w/2,h-.35,z+b-d/2],[x+a+w/2,h-.35,z+b-d/2],
                [x+a+w/2,h-.35,z+b+d/2],[x+a-w/2,h-.35,z+b+d/2],'#8b8d92');
        };
        function fence(a,b,A,B){
            const height=n<0?rise:1.04;
            m.box(x+(a+A)/2,h-.05,z+(b+B)/2,Math.abs(A-a)+.28,height,Math.abs(B-b)+.28,concrete);
            m.box(x+(a+A)/2,h+.72,z+(b+B)/2,Math.abs(A-a)+.32,.27,Math.abs(B-b)+.32,tint);
            wall(x+a,z+b,x+A,z+B,.15,h);
        }
        slab(0,0,32,18);
        for(const s of [-1,1]){
            slab(28*s,0,24,48);
            slab(0,22.5*s,32,3);
            if(Math.abs(n)===2){
                const a=16*s*Math.sign(n);
                fence(a,s*9,a,s*21);
                for(let b=10;b<=20;b+=2)m.box(x+a,h+.25,z+s*b,.41,.5,1,gold);
            }
            fence(40*s,-24,40*s,24);
            if(n===0 && s===side){
                fence(-40,s*24,-38,s*24);
                fence(-18,s*24,40,s*24);
            }else fence(-40,s*24,40,s*24);
            for(const b of [9,21]){
                m.box(x,h,z+s*b,32,.92,.28,concrete);
                m.box(x,h+.92,z+s*b,32,.08,.28,tint);
                wall(x-16,z+s*b,x+16,z+s*b,.14,h);
            }
            for(const a of [-16,0,16])if(!roof){
                m.box(x+a,h,z+9*s,.76,rise,.76,concrete);
                m.box(x+a,h+.52,z+9*s,.79,1.52,.79,tint);
                wall(x+a,z+9*s,x+a,z+9*s,.45,h);
            }
            for(let i=-5;i<=5;i++){
                m.box(x+i*3,h+.012,z+6.6*s,.091,.012,4.6,white);
                if(i===5 || (i*3+n*5+s+11)%4!==0)continue;
                const X=x+i*3+1.5,Z=z+6.6*s;
                m.box(X,h+.025,Z,2,.02,4.52,'#30343a');
                m.box(X,h+.28,Z,1.87,.76,4.3,['#bf4032','#5897b1',white,navy,'#e19445'][(i+5)%5],1,0);
                m.box(X,h+1,Z,1.68,.51,2.7,'#233546');
                m.box(X,h+1.5,Z,1.69,.06,2.62,'#dcdad4');
                for(const j of [-1,1])m.box(X+j*.65,h+.65,Z-s*2.16,.41,.13,.06,'#fa532f');
                wall(X,Z-1.22,X,Z+1.22,.96,h);
            }
            if(!roof)for(let i=-3;i<=3;i++){
                m.box(x+i*10,h+4.32,z+s*4,3.8,.14,.42,white);
                if(Math.abs(i)>1)m.box(x+i*10,h+4.32,z+s*16,3.8,.14,.42,white);
            }
        }
        if(n===2)continue;
        for(const a of [-39,39,-17,17])for(const b of [-23,23]){
            m.box(x+a,h,z+b,.94,rise,.94,concrete);
            m.box(x+a,h+.68,z+b,.98,.46,.98,tint);
            wall(x+a,z+b,x+a,z+b,.53,h);
        }
        for(const d of [-1,1]){
            const center=z-d*15;
            const pt=(t,b,up)=>[x+d*(t-16),h+t*rise/32+up,center+b];
            const stripe=(a,b,t,T,u,color)=>m.quad(pt(t,a,u),pt(T,a,u),pt(T,b,u),pt(t,b,u),color);
            stripe(-6,6,0,32,0,'#616775');
            stripe(-6,6,0,32,-.26,'#92949d');
            stripe(-.09,.09,0,32,.024,gold);
            for(const b of [9,21]){
                const Z=z-d*b;
                m.quad(pt(0,Z-center,0),pt(32,Z-center,0),pt(32,Z-center,1),pt(0,Z-center,1),tint);
                wall(x-16*d,Z,x+16*d,Z,.13,h,h+rise);
            }
            for(const s of [-1,1]){
                stripe(s*5.35,s*5.58,0,32,.022,gold);
                for(let i=1;i<32;i+=4)stripe(s*.26,s*5.28,i,i+.09,.018,'#858893');
                const t=s>0?6:26,b=s*d*3;
                m.quad(pt(t+2*s,b,.042),pt(t,b+1.1,.042),pt(t+.6*s,b,.042),pt(t,b-1.1,.042),white);
                stripe(b-.25,b+.25,t-1.3,t+1.3,.04,white);
                const X=x-s*d*15.8,H=h+(s>0?0:rise)+3.12;
                m.box(X,H-.08,center,.14,1.31,6.2,navy);
                sign(m,s>0?1:2,X-s*d*.09,H,center,0,s*d,6);
            }
        }
    }
    const Z=z+side*24;
    m.box(x-28,y+3.03,Z,17,1.37,.38,navy);
    sign(m,0,x-28,y+3.08,Z+side*.21,side,0,7.6);
    sign(m,3,x-28,y+3.08,Z-side*.21,-side,0,7.6);
    for(const a of [-37,-19]){
        m.box(x+a,y,Z,.75,5,.75,concrete);
        for(let i=0;i<5;i++)m.box(x+a,y+i*.5,Z,.78,.26,.78,gold);
        wall(x+a,Z,x+a,Z,.45,y);
    }
}

function connected(roads,s,x,y,z){
    for(const o of roads.grid.get(key(cell(x),cell(z)))||[]){
        if(o===s||!o.layer||o.tunnel)continue;
        const t=clamp((x-o.x)*o.dx+(z-o.z)*o.dz,0,o.len);
        if((x-o.x-o.dx*t)**2+(z-o.z-o.dz*t)**2<(o.w/2+.6)**2 && Math.abs(y-o.elevation(t))<2)return true;
    }
    return false;
}
function span(m,roads,s,i,ground){
    const {dx,dz,w,step,tunnel}=s,r=w/2;
    const p=s.nodes[i],q=s.nodes[i+1];
    const y=t=>p.y+(q.y-p.y)*t/step;
    const dot=(t,b,h)=>[p.x+dx*t-dz*b,y(t)+h,p.z+dz*t+dx*b];
    const strip=(a,b,h,color,t=-.07,T=step+.07)=>m.quad(dot(t,a,h),dot(T,a,h),dot(T,b,h),dot(t,b,h),color);
    const face=(b,l,h,color)=>m.quad(dot(-.08,b,l),dot(step+.08,b,l),dot(step+.08,b,h),dot(-.08,b,h),color);
    strip(-r,r,0,tunnel?'#464a53':'#646773');
    strip(-r,r,-.72,'#696765');
    const lanes=s.one?Math.max(1,Math.round((w-1)/3.45)):2;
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
    if(tunnel || s.bay || (s.seed+i)%4 || step<6)return;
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
    const batches=new Map();
    function batch(x,z){
        const id=key(cell(x/2),cell(z/2));
        if(!batches.has(id))batches.set(id,new Batch());
        return batches.get(id);
    }
    for(const s of roads.all)if(s.bay && s.layer===2)suspension(batch,s);
    for(const g of garages)parkingStructure(batch(g.x,g.z),g,roads.barrier);
    for(const s of roads.all)if(s.layer)for(let i=0;i<s.nodes.length-1;i++){
        const p=s.nodes[i];
        span(batch(p.x,p.z),roads,s,i,ground);
    }
    return Array.from(batches.values(),m=>m.pack());
}

// Tower positions follow the mapped supports on the western crossing.
function suspension(batch,s){
    const steel='#8697a1',dark='#566574';
    const {dx,dz}=s;
    const point=(x,d,y)=>[x-dz*d,y,s.z+(x-s.x)*dz/dx+dx*d];
    const heights=[4450,4773,5229,5474,5720,6176,6380];
    const top=[51,156,156,86,156,156,52];
    for(let i=1;i<heights.length-1;i++){
        const x=heights[i],m=batch(x,point(x,0,0)[2]);
        const [X,,Z]=point(x,0,0);
        const deck=s.elevation((x-s.x)/dx);
        m.box(X,-4,Z,16,deck-9,35,concrete,dx,dz);
        for(const d of [-13,13]){
            const [u,,v]=point(x,d,0);
            m.box(u,deck-13,v,6,top[i]+13-deck,4.2,steel,dx,dz);
            m.box(u,top[i],v,6.3,1.1,4.5,dark,dx,dz);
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
                const d=side*10;
                m.quad(point(x,d,H),point(end,d,Y),point(end,d,Y+1.1),point(x,d,H+1.1),dark);
                const [u,,v]=point(x,d,0);
                if(H>deck)m.box(u,deck,v,.24,H-deck,.24,dark,dx,dz);
                m.box(u,deck-8,v,.52,8,.52,steel,dx,dz);
            }
        }
    }
}
