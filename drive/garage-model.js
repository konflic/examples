import {Batch} from './architecture.js';
import {garageExterior} from './garage-exterior.js';
import {levels,colors,uv,panel,board,hazard} from './garage-art.js';
import {garages,rise} from './garages.js';
import {vehicleGeometry,placeVehicle,vehicles} from './vehicles.js';
import {random} from './roads.js';

const dark='#253344',metal='#5c697d',chalk='#e6e1d5',amber='#ffba30';
const concrete=uv(1024,1010,1024,400);
const ceiling=uv(1024,620,1024,384);

// All parts use local coordinates, including the colliders. Translate once
// when packing a building or a floor into its own visibility group.
class Deck extends Batch {
    constructor(g,n,barrier){
        super();
        this.g=g;this.n=n;
        this.h=g.y+n*rise;
        this.wall=(x,z,X,Z,r=.16,y=0,Y=y)=>barrier(x+g.x,z+g.z,X+g.x,Z+g.z,r,this.h+y,this.h+Y);
    }
    face(x,y,z,dx,dz,w,h,texture,tint='white',shade=1){
        const p=(a,b)=>[x+a*dx,y+b,z+a*dz];
        this.quad(p(-w/2,0),p(w/2,0),p(w/2,h),p(-w/2,h),tint,1,texture,shade);
    }
    pack(){
        const data=super.pack();
        for(let i=0;i<data.position.length;i+=3){
            data.position[i]+=this.g.x;data.position[i+1]+=this.h;data.position[i+2]+=this.g.z;
        }
        return {...data,garage:this.g,floor:this.n};
    }
}

function slab(m,roof){
    const base=roof?1024:0;
    function area(x,z,X,Z){
        const map=uv(base+(x+40)*12.8,(z+24)*614/48,(X-x)*12.8,(Z-z)*614/48);
        m.quad([x,0,Z],[X,0,Z],[X,0,z],[x,0,z],'white',1,map);
        for(let a=x;a<X;a+=8)for(let b=z;b<Z;b+=12){
            const u=Math.min(a+8,X),v=Math.min(b+12,Z);
            m.quad([a,-.34,v],[u,-.34,v],[u,-.34,b],[a,-.34,b],'white',.84,ceiling);
        }
    }
    area(-16,-9,16,9);
    for(const s of [-1,1]){
        area(s*28-12,-24,s*28+12,24);
        area(-16,s*22.5-1.5,16,s*22.5+1.5);
        m.box(0,-.39,s*23.95,80,.38,.45,metal);
        m.box(s*39.96,-.39,0,.45,.38,48,metal);
        for(const z of [9,21]){
            m.box(0,-.34,z*s,32,.34,.31,metal);
            m.box(0,0,z*s,32,.83,.26,'#838c94');
            m.box(0,.83,z*s,32,.09,.3,chalk);
            m.wall(-16,z*s,16,z*s);
        }
    }
}

function perimeter(m,n){
    const underground=n<0,accent=colors[n+2];
    function edge(x,z,dx,dz,w){
        const h=underground?4.47:.94;
        const box=(y,d,b,col)=>m.box(x,y,z,w,d,b,col,dx,dz);
        box(-.04,h,.32,'#727886');
        if(underground)for(let a=-w/2;a<w/2;a+=10){
            const d=Math.min(w/2-a,10);
            m.face(x+dx*(a+d/2)-dz*.17,0,z+dz*(a+d/2)+dx*.17,dx,dz,d,h,concrete,'#bfc9d3');
        }
        box(.05,.24,.42,dark);
        box(.76,underground?.43:.15,.39,accent);
        if(!underground){
            box(1.13,.08,.08,metal);
            for(let a=1;a<w;a+=3)m.box(x+dx*(a-w/2),.9,z+dz*(a-w/2),.07,.27,.07,metal);
        }
        m.wall(x-w*dx/2,z-w*dz/2,x+w*dx/2,z+w*dz/2,.21);
    }
    for(const s of [-1,1]){
        edge(40*s,0,0,s,48);
        if(!n && s===m.g.side){
            edge(-39,s*24,-s,0,2);edge(11,s*24,-s,0,58);
        }else edge(0,s*24,-s,0,80);
        if(underground){
            for(const z of [-15,15]){
                m.face(s*39.78,.44,z,0,s,3.8,3.8,panel(n+2));
                m.face(s*39.78,.74,z+s*5,0,s,5,1.22,board(3));
            }
        }
        // Lift lobbies line up with the end of the entrance aisle.
        if(n || s!==m.g.side){
            m.box(-28,0,s*23,10,4.46,2,dark);
            m.wall(-33,s*22,-23,s*22);
            for(const a of [-33,-23])m.wall(a,s*22,a,s*24);
            m.face(-28-s*3.1,.2,s*21.96,-s,0,3.85,3.85,panel(n+2));
            for(const offset of [.22,3.26]){
                const x=-28+offset*s;
                m.box(x,0,s*21.94,2.52,2.96,.21,'#151e2f');
                m.face(x,.02,s*21.81,-s,0,2.18,2.63,panel(6));
                m.box(x,2.77,s*21.8,.47,.08,.05,'#71e6dc');
            }
            m.face(-26.2,3.08,s*21.96,-s,0,3.9,.98,board(6));
            m.box(-28,4.21,s*22.66,10.48,.29,3.2,metal);
            m.box(-28,4.12,s*21.26,9.3,.09,.12,'#fffad9');
        }
    }
}

function parking(m,n,id){
    const rand=random((n+12)*709+id*173);
    function space(x,z,dx,dz,occupied){
        m.box(x-dx*1.77,.01,z-dz*1.77,.22,.115,1.72,'#afb1ab',dx,dz);
        for(const b of [-.54,.54])m.box(x-dx*1.77-dz*b,.13,z-dz*1.77+dx*b,.19,.015,.27,amber,dx,dz);
        if(!occupied)return;
        const k=[0,1,2,3,5,6,9,10,11,19,31][Math.floor(rand()*11)];
        const {length,width}=vehicles[k],body=vehicleGeometry(k);
        const dir=rand()>.4?1:-1,start=m.p.length;
        placeVehicle(m.p,start,body.position,x,.01,z,dx*dir,dz*dir,0);
        const shade=n<0?.58:n===2?1:.8;
        for(const c of body.color)m.c.push(c*shade);
        m.uv.push(...body.uv);
        for(const i of body.index)m.idx.push(start/3+i);
        const r=(length-width)/2;
        m.wall(x-r*dx,z-r*dz,x+r*dx,z+r*dz,width*.5);
    }
    for(const s of [-1,1]){
        for(let i=0;i<10;i++){
            const x=-13.5+3*i,occupied=rand()<(n===2?.35:.61);
            space(x,s*6.58,0,-s,occupied);
            if(n!==2){
                m.box(x,3.49,s*4.28,.21,.53,.12,dark);
                m.box(x,3.41,s*4.28,.31,.14,.21,occupied?'#e96151':'#36ffac');
            }
        }
        for(let j=0;j<6;j++)if(n!==0 || s<0 || j===0 || j===5)space(s*37,3*j-7.5,-s,0,rand()<.52);
    }
}

function services(m,n,id){
    const tint=colors[n+2];
    function pillar(x,z){
        m.box(x,0,z,1.16,.33,1.16,dark);
        m.box(x,.33,z,.94,4.12,.94,'#a6a6a0');
        m.box(x,.41,z,.96,.78,.96,tint);
        m.box(x,3.96,z,1.42,.51,1.42,metal);
        for(const s of [-1,1]){
            m.face(x,1.52,z+s*.48,s,0,.92,1.17,panel(n+2));
            m.face(x+s*.48,1.52,z,0,-s,.92,1.17,panel(n+2));
            m.face(x,.49,z+s*.49,s,0,.94,.27,hazard);
        }
        m.wall(x,z,x,z,.59);
    }
    for(const s of [-1,1]){
        for(const a of [-16,0,16])pillar(a,9*s);
        for(const a of [-39,39,-17,17])pillar(a,23*s);
        m.box(0,3.89,s*4.28,79,.44,.53,'#505869');
        m.box(0,4.02,s*3.62,79,.15,.15,id?'#2883ac':'#c44c39');
        m.box(0,4.07,s*3.26,79,.085,.085,metal);
        for(const x of [-36,-20,20,36]){
            m.box(x,3.98,s*14,.42,.46,19,metal);
            if(n<0)m.box(x,1.12,s*23.72,.8,1.37,.28,'#b93728');
        }
        for(let i=-3;i<=3;i++)for(const z of Math.abs(i)>1?[3,16]:[3]){
            const x=i*10,Z=s*z;
            m.box(x,3.98,Z,3.31,.25,.52,dark);
            m.box(x,3.9,Z,3.17,.09,.36,'#fffae7');
            m.quad([x-1.58,3.9,Z-.18],[x+1.58,3.9,Z-.18],[x+1.58,3.9,Z+.18],[x-1.58,3.9,Z+.18],'#fffef3');
        }
    }
}

function ramp(m,d,n){
    const z=-d*15;
    const point=(t,b,h)=>[d*(t-16),t*rise/32+h,z+d*b];
    const strip=(a,b,h,map)=>m.quad(point(0,a,h),point(32,a,h),point(32,b,h),point(0,b,h),'white',1,map);
    strip(6,-6,0,uv(0,620,1024,384));
    strip(6,-6,-.32,ceiling);
    for(const s of [-1,1]){
        const b=6*s;
        m.quad(point(0,b,-.32),point(32,b,-.32),point(32,b,.98),point(0,b,.98),'#bac2c8',1,concrete,.4);
        for(const [h,H,col] of [[.11,.24,'#1f2c3c'],[.7,.98,colors[n+2]]])
            m.quad(point(0,b*.99,h),point(32,b*.99,h),point(32,b*.99,H),point(0,b*.99,H),col);
        m.wall(-16*d,z+d*b,16*d,z+d*b,.17,0,rise);
        for(let i=2;i<32;i+=4){
            m.box(...point(i,b*.98,.46),.54,.12,.08,'#fff7cd');
        }
        const X=-s*d*16,H=(s>0?0:rise)+3.06,k=s*d;
        // Approach boards show the direction and the floor you will reach.
        m.box(X,H-.08,z,.19,1.31,7.44,dark);
        m.face(X-k*.11,H,z-k*.74,0,k,5.48,1.15,board(s>0?0:1));
        m.face(X-k*.11,H,z+k*2.85,0,k,1.21,1.15,panel(n+2+(s>0?1:0)));
        m.face(X+k*.11,H,z,0,-k,4.6,1.15,board(3));
        for(const side of [-1,1])m.box(X,H+1.19,z+side*2.9,.1,.24,.1,metal);
    }
}

function endStop(m,n){
    for(const s of [-1,1]){
        const a=16*s*Math.sign(n),z=s*15;
        m.box(a,0,z,.3,1.14,12,metal);
        m.face(a+Math.sign(a)*.16,.27,z,0,-Math.sign(a),11.9,.77,hazard);
        m.wall(a,z-6,a,z+6);
    }
}

function workshop(m){
    const orange='#ff7227';
    m.box(39,0,0,2,4.45,12,dark);
    m.wall(38,-6,38,6,.22);
    const logo=uv(776,1952,768,96);
    m.face(37.95,2.14,0,0,1,11,1.44,logo);
    m.box(21,3.04,0,.26,1.27,10,dark);
    for(const s of [-1,1]){
        m.face(21-s*.15,3.12,0,0,s,9.3,1.16,logo);
        m.box(21,4.31,s*3,.1,.16,.1,metal);
        m.box(36.8,0,s*3.48,1.46,1.44,4.35,'#c73c1d');
        for(let i=0;i<6;i++)m.box(36.04,.22+i*.187,s*3.48,.06,.044,4.04,metal);
        m.box(36.8,1.44,s*3.48,1.78,.09,4.48,metal);
        m.box(28,.025,s*4,15,.018,.17,orange);
        m.box(28,3.78,s*4,15,.12,.17,'#ffffea');
        m.box(37.75,.12,s*5.7,.32,4,.12,orange);
        for(let i=0;i<6;i++)m.box(34-i*2.35,.025,s*4.68,.7,.018,1.18,orange,.85,s*.527);
    }
    m.box(35,.023,0,.17,.018,8,orange);
}

export function garageModels(barrier){
    const meshes=[];
    for(const [id,g] of garages.entries()){
        const shell=new Deck(g,0,barrier);
        garageExterior(shell,id);
        meshes.push({...shell.pack(),shell:true});
        for(const [i] of levels.entries()){
            const n=i-2,m=new Deck(g,n,barrier);
            slab(m,n===2);
            perimeter(m,n);
            parking(m,n,id);
            if(n<2){
                services(m,n,id);
                for(const d of [-1,1])ramp(m,d,n);
            }
            if(n===0)workshop(m);
            if(Math.abs(n)===2)endStop(m,n);
            meshes.push(m.pack());
        }
    }
    return meshes;
}
