import {cell,key,random} from './roads.js';
import {reserved} from './garages.js';

// The building index covers the entire polygon plus this margin on all
// sides. Always query the tree's tile, even when painting a neighbor's shadow.
export const treeMargin=6;
export function facadeDistance(grid,x,z){
    let room=treeMargin**2;
    for(const p of grid.get(key(cell(x),cell(z)))||[]){
        let inside=false;
        for(let i=1,j=p.length-2;i<p.length;j=i,i+=2){
            const u=p[i]-x,v=p[i+1]-z,a=p[j]-p[i],b=p[j+1]-p[i+1];
            if((v>0)!==(v+b>0) && u-v*a/b>0)inside=!inside;
            const t=Math.max(0,Math.min(1,-(a*u+b*v)/(a*a+b*b||1)));
            room=Math.min(room,(u+t*a)**2+(v+t*b)**2);
        }
        if(inside)return 0;
    }
    return Math.sqrt(room);
}

export function canopyScale(grid,x,z,radius){
    if(reserved(x,z,radius))return 0;
    // Leave space for projecting trim and shop awnings. Narrow the crown
    // of a sidewalk tree when it fits, omit it when even a small one won't.
    const scale=(facadeDistance(grid,x,z)-1.12)/radius;
    return scale<.48?0:Math.min(1,scale);
}

// Size is a local planting envelope. The crown profile is chosen before
// checking clearances so even the spreading branches fit the available lot.
const profiles=[
    ['elm',1.14,.36,'#568548','#8fb853'],
    ['pine',1.32,.27,'#285a4d','#488265'],
    ['cypress',1.5,.15,'#2e634c','#588451'],
    ['oak',.97,.46,'#517432','#96a942'],
    ['gum',1.31,.33,'#457c70','#81a774'],
    ['plum',.86,.36,'#87425a','#e5888d'],
    ['maple',1.04,.34,'#a7642c','#e6a739']
];
export const species=Object.fromEntries(profiles.map(([name],index)=>[name,index]));
// Branch count, first fork, crown center, vertical spread, leader lean,
// lateral reach, lobe radius. These control the skeleton before jitter.
const habits=[
    [5,.32,.71,.24,0,.51,.46],      // domed
    [4,.26,.68,.39,.04,.62,.35],  // open fork
    [6,.45,.82,.12,0,.59,.39],    // high umbrella
    [4,.34,.72,.28,.29,.45,.37],  // windswept
    [7,.29,.63,.36,0,.41,.54],    // rounded, low branches
    [3,.48,.79,.33,.13,.56,.42],  // sparse, tall leader
    [6,.25,.65,.49,.08,.51,.32],  // alternating tiers
    [5,.4,.69,.19,-.17,.54,.42]   // asymmetric fan
];
export function treeForm(seed,size,park=false,speciesId){
    const rng=random(Math.imul(seed,7919)^0x591afb9);
    const p=rng(),k=speciesId??(park?(p<.25?1:p<.45?3:p<.66?4:p<.8?2:p<.96?0:6)
        :(p<.27?0:p<.39?1:p<.53?2:p<.71?3:p<.88?4:p<.94?5:6));
    const [kind,ratio,r,base,tip]=profiles[k];
    const scale=size*(.87+.28*rng()),habit=Math.floor(rng()*habits.length);
    return {id:k*habits.length+habit,kind,habit,h:scale*ratio,r:Math.min(5.5,scale*r),base,tip,rng};
}

// Behind the first rows use a folded crown, with a sunlit face and a
// shaded one sharing a ridge. There are no hidden backs to rasterize.
export function treeline(m,x,y,z,{r,h,kind,rng,base,tip}){
    const n=m.p.length/3,angle=rng()*Math.PI,dx=Math.cos(angle),dz=Math.sin(angle);
    const shade=.7+.5*rng(),low=.12+.21*rng();
    const shoulder=kind==='pine'?low+.08:kind==='oak'?.7:.56;
    const point=(u,v,t,c,s)=>m.vertex([x+dx*u-dz*v,y+h*t,z+dz*u+dx*v],c,s*shade);
    point(-.18,0,0,'#614a36',.67);
    point(.18,0,0,'#614a36',.67);
    point(0,r*.42,.63,'#614a36',.54);
    point(0,r*.42,low,base,.38);
    point(-r*.89,-r*.43,shoulder,base,.52);
    point(0,r*.42,1,tip,.99);
    point(r*.89,-r*.43,shoulder+.07*rng(),base,1.08);
    m.idx.push(n,n+1,n+2,n+3,n+4,n+5,n+3,n+5,n+6);
}

// Shared vertices keep a stand of trees small enough to merge into the
// surrounding terrain batch. No per-tree mesh, texture or scene node.
export function woodTree(m,x,y,z,form,detail=0){
    const {kind,habit,h,r,base,tip,rng}=form;
    const [,fork,center,,lean]=habits[habit];
    const pine=kind==='pine',narrow=kind==='cypress',oak=kind==='oak';
    const angle=rng()*Math.PI*2,ax=Math.cos(angle),az=Math.sin(angle);
    const shade=.66+.62*rng(),root=m.p.length/3,wood=kind==='gum'?'#93816b':'#68503e';
    const width=Math.min(.23,.095+h*.008,r*.26);
    for(let i=0;i<3;i++){
        const a=angle+i*2*Math.PI/3;
        m.vertex([x+width*Math.cos(a),y-.32,z+width*Math.sin(a)],wood,.45+.26*i);
        m.idx.push(root+i,root+(i+1)%3,root+3);
    }
    m.vertex([x+ax*lean*r*.5,y+h*.76,z+az*lean*r*.5],wood,.65);
    if(pine){
        // Overlapping skirts give the conifers a stepped silhouette.
        // A shaded underside also hides the trunk inside each skirt.
        const layers=detail?3:habit%2?2:1,segments=detail?5:4;
        const low=fork*(.42+.42*rng());
        for(let k=0;k<layers;k++){
            const t=k/layers,baseY=low+(1-low)*t;
            const level=Math.min(1,baseY+1.58*(1-low)/layers);
            const start=m.p.length/3,reach=r*(1-.83*t);
            const X=x+ax*lean*r*t,Z=z+az*lean*r*t;
            m.vertex([X,y+h*(baseY-.03),Z],base,.24*shade);
            m.vertex([x+ax*lean*r*level,y+h*level,z+az*lean*r*level],tip,shade*(1+.34*t));
            for(let i=0;i<segments;i++){
                const a=angle+i*2*Math.PI/segments+k*1.04,dx=Math.cos(a),dz=Math.sin(a);
                const j=start+2+i,next=start+2+(i+1)%segments;
                const radius=reach*(.82+.18*rng());
                m.vertex([X+dx*radius,y+h*(baseY+.08*rng()),Z+dz*radius],base,shade*(.72-.25*dx-.4*dz));
                m.idx.push(start,j,next,j,start+1,next);
            }
        }
        return;
    }
    const bottom=narrow?.13:oak?.33:fork*.86;
    const waist=bottom+(center-bottom)*.64;
    const count=detail?6:5,foot=root+4,top=foot+1;
    m.vertex([x,y+h*bottom,z],base,.31*shade);
    m.vertex([x+ax*lean*r,y+h,z+az*lean*r],tip,1.12*shade);
    for(let i=0;i<count;i++){
        const a=angle+i*2*Math.PI/count,dx=Math.cos(a),dz=Math.sin(a);
        const reach=r*(.77+.23*rng()),light=-(dx*.32+dz*.48);
        const j=(i+1)%count,lo=top+1+i,next=top+1+j;
        m.vertex([x+dx*reach,y+h*(waist+rng()*.105),z+dz*reach],base,shade*(.69+light*.69));
        m.idx.push(foot,lo,next);
        if(!detail)m.idx.push(lo,top,next);
    }
    if(!detail)return;
    for(let i=0;i<count;i++){
        const a=angle+(i+.34)*2*Math.PI/count,dx=Math.cos(a),dz=Math.sin(a);
        const reach=r*Math.min(1-Math.abs(lean),(.8+.2*rng())*(narrow?.7:.89));
        const rise=(oak?.73:.68)+rng()*.2;
        const j=(i+1)%count,lo=top+1+i,next=top+1+j,hi=lo+count,other=next+count;
        m.vertex([x+r*ax*lean+dx*reach,y+h*rise,z+r*az*lean+dz*reach],
            i%3===0?base:tip,shade*(.86-dx*.29-dz*.36));
        m.idx.push(lo,hi,next,next,hi,other,hi,top,other);
    }
}

export function growTree(m,x,y,z,form,scale,lod){
    const {kind,habit,h,base,tip,rng}=form,r=form.r*scale;
    if(lod)return woodTree(m,x,y,z,{...form,r});
    const [branches,fork,center,spread,lean,reach,lobe]=habits[habit];
    const angle=rng()*Math.PI*2,u=Math.cos(angle),v=Math.sin(angle);
    const wood=kind==='gum'?'#9b8165':kind==='oak'?'#5c473b':'#705340';
    const width=Math.min(.42,.17+h*.018);
    const at=(d,t,a=angle)=>[x+r*d*Math.cos(a),y+h*t,z+r*d*Math.sin(a)];
    function limb(a,b,w){
        for(const [dx,dz] of [[u,v],[-v,u]]){
            const p=(o,d)=>[o[0]+dx*d,o[1],o[2]+dz*d];
            m.quad(p(a,-w),p(a,w),p(b,w*.45),p(b,-w*.45),wood);
        }
    }
    const root=at(0,fork),leader=at(lean,center);
    m.box(x,y-.32,z,width,h*fork+.32,width,wood);
    limb(root,leader,width*.55);
    if(kind==='pine'){
        const count=branches,low=fork-.065;
        for(let k=0;k<count;k++){
            const t=k/count,R=(1-t*(.53+spread*.69))*(1-Math.abs(lean)*t);
            const bottom=low+t*(1-low),top=Math.min(1.05,bottom+1.65*(1-low)/count);
            const edge=a=>at(R,bottom,a).map((n,i)=>n+(i===1?0:r*lean*t*(i===0?u:v)));
            const peak=at(lean*(t+1/count),top);
            for(let j=0;j<7;j++){
                const a=j*Math.PI*2/7+k;
                m.quad(edge(a),edge(a+Math.PI*2/7),peak,peak,k%2?tip:base,.8+.36*Math.sin(a));
            }
        }
        return;
    }
    const narrow=kind==='cypress',flat=kind==='oak',airy=kind==='gum';
    const depth=narrow?.38:flat?.19:airy?.21:kind==='plum'?.25:kind==='maple'?.34:.29;
    const core=Math.min(1-Math.abs(lean),airy?.43:narrow?.78:kind==='plum'?.65:.72);
    m.crown(...leader,r*core,h*depth,base,rng);
    const count=narrow?branches-1:branches;
    for(let i=0;i<count;i++){
        const t=i/(count-1),a=angle+(habit===7?t*3.8-1.9:i*2.4);
        const rise=narrow?.5:flat?spread*.48:airy?spread*1.12:spread;
        const level=center+(t-.5)*rise+(rng()-.5)*.064;
        const radius=narrow?.54:airy?lobe*.78:lobe;
        const d=Math.min(1-radius,reach*(narrow?.6:1)*(1+lean*Math.cos(a-angle))*(kind==='maple'?1-t*.58:1));
        const end=at(d,level,a);
        if(!narrow)limb(root,end,width*.34);
        m.crown(...end,r*radius,h*(narrow?.21:flat?.14:airy?.145:kind==='plum'?.16:.185),i%3?tip:base,rng);
    }
}
