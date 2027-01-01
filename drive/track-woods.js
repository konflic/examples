import {treeForm,growTree,woodTree,treeline,species} from './trees.js';

// Relative cover and common species. A stand favours one species, with
// occasional other trees, so different sections of the lap read differently.
const {elm,pine,cypress,oak,gum,maple}=species;
const mix={
    monaco:[.38,[cypress,cypress,oak,gum]], monza:[.85,[oak,elm,oak,pine]],
    silverstone:[.52,[elm,oak,oak]], montreal:[.67,[elm,maple,oak,elm]],
    spielberg:[.71,[pine,pine,oak]], spa:[.92,[pine,pine,pine,elm]],
    hockenheim:[.82,[pine,elm,pine,oak]], interlagos:[.49,[gum,oak,elm]],
    melbourne:[.55,[gum,gum,elm]], baku:[.36,[cypress,elm,cypress,oak]],
    proving:[.64,[pine,oak,pine,elm]]
};

// Keep broken silhouettes along the fence, with darker understory and
// occasional outcrops. The shade and scrub share the trees' index buffer.
const shrubs=['#557849','#799740','#69873d','#4b7445','#9baa4c','#5a8057'];
function groundCover(m,x,y,z,r,lawn,rng){
    const start=m.p.length/3,h=y+.023;
    for(let i=0;i<6;i++){
        const a=i*Math.PI/3;
        m.vertex([x+r*(.26+Math.cos(a)),h,z+r*(.33+.88*Math.sin(a))],lawn,.5);
    }
    for(let i=1;i<5;i++)m.idx.push(start,start+i,start+i+1);
    if(rng()>=.68)return;
    const angle=rng()*Math.PI,dx=Math.cos(angle),dz=Math.sin(angle);
    const slope=.48+.45*rng();
    for(const j of [-1,1]){
        const side=j*r*.41,offset=(rng()-.5)*r*.59;
        const X=x+dx*side-dz*offset,Z=z+dz*side+dx*offset;
        const w=r*(.37+rng()*.23),tone=rng();
        const rock=tone<.14,colour=rock?'#97918a':shrubs[Math.floor((tone-.14)/.86*shrubs.length)];
        const height=(.79+rng()*1.1)*(rock?.62:1)*(1+w*.41);
        const a=m.p.length/3;
        const point=(u,v,t,s)=>m.vertex([X+w*(dx*u-dz*v),y+t*height,Z+w*(dz*u+dx*v)],colour,s);
        point(-1,0,0,.53);point(0,-1,0,.42);point(1,0,0,.24);point(0,1,0,.31);
        point(-.62,-.36,slope,1.1);point(.47,-.47,1,1.24);point(.09,.65,.73,.68);
        m.idx.push(a,a+1,a+4,a+1,a+5,a+4,a+1,a+2,a+5,a+2,a+6,a+5,
            a+2,a+3,a+6,a+3,a,a+6,a,a+4,a+6,a+4,a+5,a+6);
    }
}

// Plant a 24 m strip outward from the fence. Irregular low growth gives
// way to taller stands behind it. Use the existing spatial batches so a
// whole sector is culled or drawn together, including its roadside props.
export function woodland(id,batch,ground,lawn,rng,clear){
    const [cover,kinds]=mix[id]??mix.proving;
    const planted=new Set();
    return (p,offset)=>{
        const x=p.x-p.dz*offset,z=p.z+p.dx*offset;
        const patch=.26*Math.sin(x/69+z/55)+.18*Math.cos(z/37-x/32);
        const kind=kinds[Math.floor(rng()*kinds.length)];
        for(let row=0;row<11;row++){
            const near=row<2,across=row<3?3:row<6?2:1;
            for(let col=0;col<across;col++){
                if(rng()>cover+patch)continue;
                const d=(7+row*(8+.43*row)+6*rng())*Math.sign(offset);
                const u=24*(col+.12+.76*rng())/across-12;
                const X=x+p.dx*u-p.dz*d,Z=z+p.dz*u+p.dx*d;
                const cell=Math.floor(X/5)*10000+Math.floor(Z/5);
                if(planted.has(cell))continue;
                const size=8+8*rng()+Math.min(row,9)*1.5;
                const form=treeForm(rng()*1e8|0,size,true,rng()<.74?kind:undefined);
                if(!clear(X,Z,form.r+1))continue;
                planted.add(cell);
                const m=batch(X,Z,near?2:row<6?1:0);
                if(!near)treeline(m,X,ground,Z,form);
                else if(row===0 && rng()<.18)growTree(m,X,ground,Z,form,1,false);
                else woodTree(m,X,ground,Z,form,row===0?1:0);
                if(near)groundCover(m,X,ground,Z,form.r,lawn,rng);
            }
        }
    };
}
