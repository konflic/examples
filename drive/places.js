import {loadLayout,shopAt} from './layout.js';
import {parkedCar} from './vehicles.js';
import {canopyScale,treeForm,growTree,woodTree,treeline,species} from './trees.js';
import {cityId} from './cities.js';
import {furniture} from './streetscape.js';
import {reserved} from './garages.js';
import {SIZE,key,index,random} from './roads.js';

const features=new Map(),stops=new Map();
const pavement={lawn:'#91aa60',yard:'#a29d95',sand:'#e2c995',field:'#71a370',lot:'#858587',marina:'#468397'};
const lines={drive:[4.6,'#888687'],path:[2.1,'#d7c6a9'],rail:[2.3,'#696461']};
const codes={lawn:2,field:3,lot:4,yard:5,sand:6,marina:7};
const queue=['yard','sand','lawn','lot','field','marina','drive','path','rail'];
export function loadPlaces([ways,buses,fixtures=[],shops=[]]){
    loadLayout(ways,fixtures,shops);
    ways.sort((a,b)=>queue.indexOf(a[0])-queue.indexOf(b[0]));
    for(const p of ways){
        let x=Infinity,z=Infinity,X=-Infinity,Z=-Infinity;
        for(let i=1;i<p.length;i+=2){
            x=Math.min(x,p[i]);z=Math.min(z,p[i+1]);
            X=Math.max(X,p[i]);Z=Math.max(Z,p[i+1]);
        }
        index(features,p,x,z,X,Z,5);
    }
    for(const [x,z] of buses)index(stops,[x,z],x,z,x,z,28);
}

function trace(c,p){
    c.beginPath();c.moveTo(p[1],p[2]);
    for(let i=3;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);
}
export function paintPlaces(c,id,x,z){
    c.save();c.lineJoin='round';c.lineCap='round';
    const rng=random(id*781);
    // Mottled soil and paving across the open space between mapped surfaces.
    c.fillStyle='#aaad91';c.fillRect(x,z,SIZE,SIZE);
    for(let n=0;n<340;n++){
        c.fillStyle=n%2?'#68745419':'#eee3ba22';
        c.beginPath();c.ellipse(x+rng()*SIZE,z+rng()*SIZE,1+rng()*6,.5+rng()*3,rng()*3,0,Math.PI*2);c.fill();
    }
    c.restore();
}
export function paintFeatures(c,id){
    c.save();c.lineJoin='round';c.lineCap='round';
    for(const p of features.get(id)||[]){
        const type=p[0];
        trace(c,p);
        if(lines[type]){
            [c.lineWidth,c.strokeStyle]=lines[type];c.stroke();
            if(type==='rail'){
                c.lineWidth=1.6;c.strokeStyle='#c2b9ae';c.stroke();
                c.lineWidth=1.28;c.strokeStyle='#756f69';c.stroke();
            }
        }else{
            c.fillStyle=pavement[type];c.fill();
            if(type==='field'){
                c.lineWidth=.2;c.strokeStyle='#fff7da';c.closePath();c.stroke();
            }
        }
    }
    c.restore();
}

// Generate a one-metre placement mask only for the current worker tile.
// Buildings are indexed with their complete footprint in the shadow grid.
let raster;
function mask(x,z,id,parks,blocks,streets,grass){
    raster??=new OffscreenCanvas(SIZE,SIZE).getContext('2d',{willReadFrequently:true});
    const c=raster;
    c.setTransform(1,0,0,1,-x,-z);
    const ink=n=>'rgb('+n*28+',0,0)';
    c.fillStyle=ink(1);c.fillRect(x,z,SIZE,SIZE);
    for(const p of parks){
        trace(c,p);c.fillStyle=ink(p[0]?0:2);c.fill();
    }
    c.strokeStyle='black';c.lineCap='round';c.lineJoin='round';
    for(const p of features.get(id)||[]){
        trace(c,p);
        if(lines[p[0]]){
            c.lineWidth=lines[p[0]][0]+2.5;c.stroke();
        }else{
            c.fillStyle=ink(codes[p[0]]);c.fill();
        }
    }
    c.fillStyle='black';c.lineWidth=3;
    for(const p of blocks){trace(c,p);c.closePath();c.fill();c.stroke();}
    for(const s of streets){
        c.beginPath();c.moveTo(s.x,s.z);c.lineTo(s.X,s.Z);
        c.lineWidth=s.w+(s.course?(s.link?13:43):9);c.stroke();
    }
    const pixels=c.getImageData(0,0,SIZE,SIZE).data;
    // Retain one bit per square metre for the tire marks. Only grass,
    // fields and the default open ground take impressions from rolling tires.
    if(grass)for(let i=0;i<SIZE*SIZE;i++){
        const r=pixels[4*i];
        if(r===28 || r===56 || r===84)grass[i>>3]|=1<<(i&7);
    }
    return (u,v)=>{
        if(reserved(x+u,z+v,4) || u<0 || v<0 || u>=SIZE || v>=SIZE)return 0;
        const r=pixels[4*(Math.floor(u)+SIZE*Math.floor(v))];
        return r%28===0?r/28:0;
    };
}

const paint=['#d0593b','#ece4d5','#4f759c','#a0aaac','#386862','#935749','#f1b643','#303940'];
const pots=['#b85c40','#d4945b','#39677c','#654642'];
function shrubs(m,x,y,z,rng,lod,rocks=false){
    const base=rocks?'#998f7d':rng()<.5?'#5c8b47':'#859b37';
    const size=.6+rng()*1.1;
    m.crown(x,y+.22,z,size,size*.6,base,rng);
    if(lod)return;
    for(let i=0;i<3;i++){
        const a=i*2+rng();
        m.crown(x+Math.sin(a)*size,y+.17,z+Math.cos(a)*size,.58,.35+rng()*.49,
            rocks?'#b8a78c':i%2?'#729347':'#a0af55',rng);
    }
    if(!rocks)for(let i=0;i<8;i++){
        const X=x+rng()*2-1,Z=z+rng()*2-1,h=.26+rng()*.58;
        const tint=i%2?'#ffd75a':'#fff1c8';
        m.quad([X-.11,y+h,Z],[X,y+h-.08,Z+.08],[X+.11,y+h,Z],[X,y+h+.13,Z-.06],tint);
    }
}

export function cargo(m,x,y,z,dx,dz,rows,rng,lod){
    for(let k=0;k<rows;k++){
        const b=y+k*2.52,col=paint[Math.floor(rng()*paint.length)];
        m.box(x,b-.22,z,6,2.7,2.44,col,dx,dz);
        if(lod)continue;
        for(let j=-2.7;j<3;j+=.55)m.box(x+dx*j,b,z+dz*j,.078,2.35,2.51,col,dx,dz);
        for(const side of [-1,1]){
            m.box(x-dz*side*.62,b,z+dx*side*.62,6.08,2.37,.074,'#d8cbb5',dx,dz);
            m.box(x+dx*2.17,b+1.6,z+dz*2.17,1.04,.47,2.53,'#f8f3d9',dx,dz);
        }
    }
    m.obstacles.push(x-dx*1.93,z-dz*1.93,x+dx*1.93,z+dz*1.93,1.21);
}
function parkingBay(m,c,x,height,z,rng,lod){
    c.save();c.translate(x,z);c.fillStyle='#ede8cb';c.fillRect(-2.61,-1.47,5.22,.11);
    c.fillRect(-2.61,1.4,5.22,.11);c.restore();
    if(rng()<.28)return;
    const start=m.p.length;
    const id=[0,1,2,3,5,6,9,10,11,19,31][Math.floor(rng()*11)];
    const y=parkedCar(m,id,x,z,rng()>.5?1:-1,0,height,lod?2:1);
    m.obstacles.push(x-1.3,z,x+1.3,z,.9);
    m.movable(start,x,y,z,'parked');
}

export function patio(m,x,y,z,rng){
    const start=m.p.length;
    const shade=paint[Math.floor(rng()*paint.length)];
    m.box(x,y-.1,z,.1,2.96,.1,'#503e34');
    m.box(x,y+.79,z,1.23,.1,1.23,'#c2915f');
    for(let k=0;k<10;k++){
        const point=(a,d,h)=>[x+Math.sin(a*.62832)*d,y+h,z+Math.cos(a*.62832)*d];
        m.quad(point(k,.09,2.95),point(k+1,.09,2.95),point(k+1,1.79,2.27),point(k,1.79,2.27),k%2?shade:'#fff1d2');
    }
    for(const s of [-1,1]){
        m.box(x+s,y,z,.46,.51,.51,shade);
        m.box(x+s*1.2,y+.46,z,.09,.56,.52,shade);
    }
    m.obstacles.push(x-.85,z,x+.85,z,.37);
    m.movable(start,x,y,z,'bench');
}

// Use a level, unobstructed footprint for each small public space. The
// frontage determines its orientation, and the land use determines its kit.
function pocket(m,c,x,z,near,park,layout,height,sample,seed,shadow){
    if(!near || near.s.layer || near.s.course || near.s.type>=8 || near.d>near.s.w/2+24)return false;
    const r=4.4;
    if(!layout.clear(x,z,r))return false;
    const side=(z-near.pz)*near.s.dx-(x-near.px)*near.s.dz>0?1:-1;
    const dx=near.s.dx*side,dz=near.s.dz*side,y=height(x,z);
    const pos=(u,v)=>[x+dx*u-dz*v,z+dz*u+dx*v];
    for(const u of [-3.6,0,3.6])for(const v of [-2.4,0,2.4]){
        const [X,Z]=pos(u,v);
        if(sample(X,Z)!==(park?2:1) || Math.abs(height(X,Z)-y)>.37)return false;
    }
    layout.reserve(x,z,r);
    const rand=random(seed),market=!park && shopAt(x,z,24)!==undefined;
    const style=market?0:rand()<.38?1:rand()<.48?2:3;
    c.save();c.translate(x,z);c.rotate(Math.atan2(dz,dx));
    c.fillStyle=park?'#cfbd94':'#b2a497';c.fillRect(-3.6,-2.4,7.2,4.8);
    c.fillStyle='#ffedd652';
    for(let i=-3;i<=3;i++)c.fillRect(i,-2.4,.05,4.8);
    for(let i=-2;i<=2;i++)c.fillRect(-3.6,i,7.2,.05);
    c.restore();
    for(const u of [-1.83,1.83]){
        const [X,Z]=pos(u,style===1?.93:0),Y=height(X,Z);
        m.finish();
        if(style===0 && u<0)sidewalk(m,X,Y,Z,dx,dz,1,5,seed);
        else if(style===1 || style===3 && u<0){
            furniture(m,X,Y,Z,dx,dz,1,0,seed);
        }else if(style===3)sidewalk(m,X,Y,Z,dx,dz,1,6,seed);
        else patio(m,X,Y,Z,rand);
        shadow(X+.44,Z+.69,1.72,1.18,.74,.36);
    }
    if(style===1){
        m.finish();
        const wood=rand()<.5?'#946643':'#525e63';
        for(const u of [-3.16,3.16])for(const v of [-1.7,1.7]){
            const [X,Z]=pos(u,v);
            m.box(X,y-.4,Z,.17,3.28,.17,wood,dx,dz);
            m.obstacles.push(X,Z,X,Z,.1);
        }
        for(const v of [-1.7,1.7]){
            const [X,Z]=pos(0,v);
            m.box(X,y+2.76,Z,6.83,.21,.17,wood,dx,dz);
        }
        for(let i=-7;i<=7;i++){
            const [X,Z]=pos(i*.46,0);
            m.box(X,y+2.97,Z,.24,.14,4.3,'#c8945d',dx,dz);
        }
        shadow(x+1.1,z+1.7,3.86,2.35,Math.atan2(dz,dx),.34);
    }
    return true;
}

// Plant in stands, using the existing land use and access masks. A whole
// 32 m patch shares one visibility range within the tile's single draw.
const {elm,pine,cypress,oak,gum}=species;
const stands={
    sf:[gum,pine,cypress,gum,oak],hongkong:[gum,elm,gum,oak],moscow:[pine,elm,pine,oak],
    paris:[elm,oak,cypress,elm],dublin:[oak,elm,oak,pine]
};
export function groves({mesh:m,c,x,z,sample,height,lod,shadow,clear,layout,footprints}){
    const kinds=stands[cityId]||stands.sf;
    const open=(a,b)=>a<0 || b<0 || a>=SIZE || b>=SIZE || sample(a,b)===1;
    for(let i=0;i<SIZE;i+=32)for(let j=0;j<SIZE;j+=32){
        const seed=Math.imul(x+i,93817)^Math.imul(z+j,37783)^0xc3719;
        const rng=random(seed),kind=kinds[Math.floor(rng()*kinds.length)];
        m.finish();
        for(let a=0;a<6;a++)for(let b=0;b<6;b++){
            const u=i+(a+.2+rng()*.6)*32/6,v=j+(b+.2+rng()*.6)*32/6;
            const X=x+u,Z=z+v,pick=rng(),type=sample(u,v);
            if(type!==1 && type!==2)continue;
            // Vary density continuously across tile seams. Leave lawns
            // between stands and keep small vacant lots open.
            const patch=.33*Math.sin(X/30+Z/44)+.26*Math.cos(X/14-Z/23);
            if(pick>(type===2?.79:.54)+patch || !clear(X,Z))continue;
            if(type===1 && !(open(u-7,v) && open(u+7,v) && open(u,v-7) && open(u,v+7)))continue;
            const y=height(X,Z);
            if(y<.48)continue;
            const s=seed+Math.imul(a*6+b,4969);
            const form=treeForm(s,7+pick*6+5*random(s)(),true,pick<.43?kind:undefined);
            const scale=canopyScale(footprints,X,Z,form.r);
            if(!scale)continue;
            form.r*=scale;
            const r=form.r,spacing=Math.max(1.35,r*.44);
            if(layout.onRoad(X,Z,r+1) || !layout.clear(X,Z,r,spacing))continue;
            layout.reserve(X,Z,spacing);
            if(lod)treeline(m,X,y,Z,form);
            else{
                m.obstacles.push(X,Z,X,Z,.17);
                woodTree(m,X,y,Z,form,pick<.48?1:0);
            }
            // Stain the soil beneath the canopy and tuck a few low
            // fans of leaves beside shaded trunks. They have no collider.
            c.fillStyle=type===1?'#5c80377a':'#476a365c';
            c.beginPath();c.ellipse(X,Z,r,r*.93,s%6,0,Math.PI*2);c.fill();
            shadow(X,Z,r*.64,r*.54,s%6,.2);
            shadow(X+form.h*.18,Z+form.h*.26,r,r*.79,.98,.33);
            if(!lod && pick<.21){
                for(let k=0;k<6;k++){
                    const angle=s+k*2.4,dx=Math.cos(angle),dz=Math.sin(angle);
                    const d=(.54+form.r*.14)*(k%2?.71:1),h=d*(k%3?.48:.76);
                    const start=m.p.length/3;
                    m.vertex([X+dx*.17,y-.14,Z+dz*.17],'#375437');
                    m.vertex([X+dx*d-dz*.29,y+h,Z+dz*d+dx*.29],'#80a144');
                    m.vertex([X+dx*d+dz*.29,y+h*.68,Z+dz*d-dx*.29],'#547e39');
                    m.idx.push(start,start+1,start+2);
                }
            }
        }
    }
    m.finish();
}

export function fillLand({mesh:m,c,i,j,roads,parks,blocks,footprints,streets,height,lod,shadow,cranes,layout}){
    const id=key(i,j),x=i*SIZE,z=j*SIZE;
    const grass=lod?null:new Uint8Array(SIZE*SIZE/8);
    const sample=mask(x,z,id,parks,blocks,streets,grass);
    const clear=(X,Z)=>!cranes.some(([a,b])=>Math.abs(X-a)<12 && Math.abs(Z-b)<12);
    if(!lod)meadow(m,c,x,z,id,sample,height);
    if(features.get(id)?.some(p=>p[0]==='yard')){
        for(let X=Math.ceil((x+4)/9)*9;X<x+SIZE-4;X+=9)for(let Z=Math.ceil((z+2)/12)*12;Z<z+SIZE-3;Z+=12){
            if(sample(X-x,Z-z)!==5 || !clear(X,Z))continue;
            const r=random(X*731+Z*3287);
            if(r()>.55 || sample(X-x-4,Z-z)!==5 || sample(X-x+4,Z-z)!==5)continue;
            const y=height(X,Z);
            if(y<.3 || Math.abs(height(X+3,Z)-height(X-3,Z))>.75)continue;
            const rows=1+Math.floor(r()*3);
            m.finish();
            cargo(m,X,y,Z,1,0,rows,r,lod);
            shadow(X+rows,Z+rows,4.5,2.4,0,.4);
        }
    }
    const rng=random(id*4969+429);
    // A second pass draws closely spaced rows in mapped parking areas.
    if(features.get(id)?.some(p=>p[0]==='lot')){
        for(let X=Math.ceil((x+3)/12)*12;X<x+SIZE-3;X+=12)for(let Z=Math.ceil((z+2)/3)*3;Z<z+SIZE-2;Z+=3){
            if(sample(X-x,Z-z)!==4 || sample(X-x-3,Z-z)!==4 || sample(X-x+3,Z-z)!==4)continue;
            const y=height(X,Z);
            if(y<.3 || !clear(X,Z) || Math.abs(height(X+2,Z)-height(X-2,Z))>.36)continue;
            m.finish();
            const start=m.p.length;
            parkingBay(m,c,X,height,Z,random(Math.round(X*335+Z*35171)),lod);
            if(m.p.length>start)shadow(X+.3,Z+.45,2.88,1.36,0,.47);
        }
    }
    for(let a=0;a<16;a++)for(let b=0;b<16;b++){
        const u=(a+.16+rng()*.68)*10,v=(b+.16+rng()*.68)*10;
        const type=sample(u,v),X=u+x,Z=v+z;
        if(!type || type===3 || type===4 || type===7)continue;
        const rand=random((X*13733+Z*1223)|0);
        const pick=rand(),y=height(X,Z);
        if(y<.48 || !clear(X,Z) || (X< -3100 && Z< -5340 && roads.nearest(X,Z)?.s.name==='Golden Gate Bridge'))continue;
        m.finish();
        const seed=Math.abs(Math.round(X*13733+Z*1223));
        if((type===1 || type===2) && pick<.16 && pocket(m,c,X,Z,roads.nearest(X,Z,null),
            type===2,layout,height,(u,v)=>sample(u-x,v-z),seed,shadow))continue;
        if((type===2 && pick<.48) || (type===1 && pick<.29)){
            const form=treeForm(seed,5+rand()*4.6,type===2);
            const scale=canopyScale(footprints,X,Z,form.r);
            const r=form.r*scale;
            if(!scale || !layout.clear(X,Z,Math.max(1.45,r*.8)))continue;
            layout.reserve(X,Z,Math.max(1.45,r*.8));
            if(!lod)m.obstacles.push(X,Z,X,Z,.17);
            growTree(m,X,y,Z,form,scale,lod);
            shadow(X+form.h*.21,Z+form.h*.35,r,r*.79,.98,.38);
        }else if(type!==5 && pick<(type===2 ? .91 : type===1 ? .65 : .36) && layout.clear(X,Z,1.8)){
            layout.reserve(X,Z,1.8);
            if(lod)continue;
            if(type===1 || type===2){
                c.fillStyle=type===1?'#87965580':'#617d398c';
                c.beginPath();c.ellipse(X,Z,2.4,1.83,seed%6,0,Math.PI*2);c.fill();
            }
            shrubs(m,X,y,Z,rand,lod,type===6 || type===5);
            shadow(X+.2,Z+.27,1.67,.87,.21,.37);
        }
    }
    groves({mesh:m,c,x,z,sample,height,lod,shadow,clear,layout,footprints});
    return grass;
}

// Snap the mapped stops to the edge of the rendered street, allowing for
// the difference between inferred lane widths and mapped platform positions.
export function busStops(mesh,i,j,roads,height,shadow,layout,lod){
    const centers=[];
    for(const [x,z] of stops.get(key(i,j))||[]){
        const near=roads.nearest(x,z);
        if(!near || near.d>24 || near.s.type<3 || near.s.type>=8)continue;
        const {s,t}=near;
        if(t<6 || t>s.len-6)continue;
        const side=(z-s.z)*s.dx-(x-s.x)*s.dz>0?1:-1;
        const dx=side*s.dx,dz=side*s.dz;
        const X=near.px-dz*(s.w/2+2.05),Z=near.pz+dx*(s.w/2+2.05);

        if(reserved(X,Z,4) || roads.onTrack?.(X,Z,4))continue;
        const match=roads.nearest(X,Z);
        if(!match || match.d<match.s.w/2+1.5 || centers.some(p=>Math.hypot(X-p[0],Z-p[1])<6))continue;
        if(layout && ![-1.93,0,1.93].every(t=>layout.clear(X+t*dx,Z+t*dz,1.05)))continue;
        layout?.reserve(X,Z,3.8,5.25);
        if(lod || Math.floor(X/SIZE)!==i || Math.floor(Z/SIZE)!==j)continue;
        const Y=height(X,Z);
        centers.push([X,Z]);mesh.finish();
        const box=(u,h,v,l,b,w,col)=>mesh.box(X+u*dx-v*dz,Y+h,Z+u*dz+v*dx,l,b,w,col,dx,dz);
        for(const sign of [-1,1]){
            box(2*sign,-.31,.53,.105,3.01,.105,'#314450');
            box(1.46*sign,-.25,0,.16,.79,.51,'#424356');
        }
        box(0,.52,0,3.59,.12,.58,'#b5864d');
        box(0,1.02,.52,4,.85,.063,'#5f899d');
        box(0,2.61,0,4.76,.18,1.85,'#d43535');
        box(0,2.79,0,4.87,.054,1.94,'#faf6e9');
        box(1.99,0,0,.12,2.67,1.21,'#34414e');
        box(1.99,.29,0,.154,1.85,.99,'#fcc24e');
        box(-2.01,2.13,-.57,.82,1.01,.1,'#e43839');
        box(-2.01,2.5,-.57,.57,.12,.12,'#fff9e6');
        mesh.obstacles.push(X-1.83*dx,Z-1.83*dz,X+1.83*dx,Z+1.83*dz,.51);
        shadow(X+.6,Z+.8,2.82,1.13,Math.atan2(dz,dx),.42);
    }
    return centers;
}

// Alternate the existing curb items with flower stands, bikes and kiosks.
export function sidewalk(m,x,y,z,dx,dz,side,kind,seed){
    const start=m.p.length;
    const pos=(u,d)=>[x+dx*u-dz*side*d,z+dz*u+dx*side*d];
    const box=(u,h,d,l,b,w,col)=>{const [X,Z]=pos(u,d);m.box(X,y+h,Z,l,b,w,col,dx,dz);};
    const rand=random(seed*3751),accent=paint[seed%paint.length];
    if(kind===4){
        for(const sign of [-1,1]){
            const [X,Z]=pos(sign*.56,0);
            m.box(X,y-.18,Z,.35,.72,.35,pots[seed%4]);
            m.box(X,y+.49,Z,.48,.12,.48,'#dfa677');
            m.crown(X,y+.84,Z,.55,.49,'#679241',rand);
            for(let k=0;k<6;k++)m.crown(X+rand()*.78-.39,y+1.13+rand()*.17,Z+rand()*.7-.35,.129,.15,k%2?'#fff5b3':'#f2505c',rand);
        }
    }else if(kind===5){
        box(0,-.17,0,1.85,1.35,.86,accent);
        box(0,1.18,0,1.99,.12,.97,'#ffecbe');
        for(const s of [-1,1])box(s*.87,1.21,.38,.07,1.12,.07,'#3b434f');
        for(let i=0;i<8;i++){
            const t=i*.26-.91;
            box(t,2.18,0,.26,.18,1.43,i%2?accent:'#faf4d9');
            box(t,1.29,-.15,.22,.11+rand()*.26,.48,i%2?'#ffc14b':'#87ae49');
        }
        box(0,.21,-.43,1.41,.7,.04,'#f9e1b4');
        for(let k=-1;k<=1;k++)box(0,.54+k*.16,-.46,1.07,.05,.03,accent);
    }else if(kind===6){
        const point=(u,h,d)=>[x+dx*u-dz*d,y+h,z+dz*u+dx*d];
        for(const d of [-.24,.24]){
            for(const sign of [-1,1]){
                const rim=(k,r)=>point(sign*.593+Math.cos(k*Math.PI/6)*r,.37+Math.sin(k*Math.PI/6)*r,d);
                for(let k=0;k<12;k++)m.quad(rim(k,.358),rim(k+1,.358),rim(k+1,.292),rim(k,.292),'#212d38');
                m.quad(point(sign*.59,.37,d),point(sign*.53,.37,d),point(-.04,.98,d),point(.04,.98,d),accent);
            }
            box(0,.38,d*side,1.2,.06,.062,accent);
            box(.59,.36,d*side,.06,.81,.065,'#394859');
            box(.59,1.15,d*side,.095,.064,.39,'#202331');
            box(-.02,.97,d*side,.3,.083,.15,'#2c3038');
        }
    }else{
        box(0,-.16,0,1.2,2.31,.7,'#223947');
        box(0,.56,0,1.01,1.35,.76,accent);
        for(let k=0;k<4;k++)box(0,.74+k*.28,0,.9,.09,.8,'#fff7dd');
        box(0,2.14,0,1.37,.11,.84,'#e0dbcc');
    }
    m.obstacles.push(...pos(-.63,0),...pos(.63,0),.32);
    m.movable(start,x,y,z,kind===6?'bench':'papers');
}

// Small grass fans and wildflower beds break up large park lawns. A cluster
// is one culling range and low growth never blocks the player.
function meadow(m,c,x,z,id,sample,height){
    const rng=random(827*id+93);
    for(let i=0;i<680;i++){
        const X=x+rng()*SIZE,Z=z+rng()*SIZE;
        const code=sample(X-x,Z-z);
        if(code!==2 && !(code===1 && i<125))continue;
        const Y=height(X,Z);
        if(Y<.35)continue;
        c.fillStyle=i%2?'#4c662925':'#e0c76530';
        c.beginPath();c.ellipse(X,Z,1.65+rng()*2,.45+rng()*.91,rng()*Math.PI,0,Math.PI*2);c.fill();
        if(i%4)continue;
        m.finish();
        for(let k=0;k<10;k++){
            const a=X+rng()*3-1.5,b=Z+rng()*1.8-.9;
            const h=.19+rng()*.42;
            const col=k%3===0?'#687c2f':k%3===1?'#8f9b37':'#bcc04e';
            m.quad([a-.12,Y-.12,b],[a+.15,Y-.1,b+.05],[a+.08,Y+h,b+.15],[a+.033,Y+h,b+.12],col);
            if(k%3===1)m.quad([a-.09,Y+h,b],[a,Y+h-.13,b+.07],[a+.11,Y+h,b],[a,Y+h+.08,b-.07],i%8?'#ffd643':'#fff0c2');
        }
    }
}

// Keep the track bed under the road, then inlay only the two steel
// rails over the pavement. Join bends before indexing individual spans.
export function railLines(ways){
    const grid=new Map(),nodes=new Map();
    function joint(x,z,dx,dz){
        const id=x*10*200000+z*10;
        if(!nodes.has(id))nodes.set(id,[]);
        // Share one pair of rail ends at bends and switches. A diamond
        // crossing can have a second, perpendicular track at the same node.
        const group=nodes.get(id);
        let row=group.find(r=>Math.abs(r.dx*dx+r.dz*dz)>.7);
        if(!row){
            row={x,z,dx,dz,u:0,v:0,points:[]};
            group.push(row);
        }
        const sign=row.dx*dx+row.dz*dz>0?1:-1;
        row.u-=sign*dz;row.v+=sign*dx;
        return row.points;
    }
    for(const p of ways)if(p[0]==='rail'){
        for(let i=3;i<p.length;i+=2){
            const x=p[i-2],z=p[i-1],X=p[i],Z=p[i+1],len=Math.hypot(X-x,Z-z);
            if(!len)continue;
            const dx=(X-x)/len,dz=(Z-z)/len;
            const a=joint(x,z,dx,dz),b=joint(X,Z,dx,dz);
            index(grid,[a,b],x,z,X,Z,2);
        }
    }
    for(const rows of nodes.values())for(const {x,z,u,v,points} of rows){
        const scale=.72/Math.hypot(u,v);
        points.push(x+u*scale,z+v*scale,x-u*scale,z-v*scale);
    }
    return grid;
}

export function embeddedRails(c,lines){
    if(!lines)return;
    c.save();c.lineCap='round';c.beginPath();
    for(const [a,b] of lines){
        const swap=(a[0]-a[2])*(b[0]-b[2])+(a[1]-a[3])*(b[1]-b[3])<0;
        const k=swap?2:0;
        c.moveTo(a[0],a[1]);c.lineTo(b[k],b[k+1]);
        c.moveTo(a[2],a[3]);c.lineTo(b[2-k],b[3-k]);
    }
    c.strokeStyle='#20222b';c.lineWidth=.39;c.stroke();
    c.strokeStyle='#eee6d4';c.lineWidth=.145;c.stroke();
    c.restore();
}
