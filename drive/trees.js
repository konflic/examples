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
export function treeForm(seed,size,park=false){
    const rng=random(Math.imul(seed,7919)^0x591afb9);
    const p=rng(),k=park?(p<.25?1:p<.45?3:p<.66?4:p<.8?2:p<.96?0:6)
        :(p<.27?0:p<.39?1:p<.53?2:p<.71?3:p<.88?4:p<.94?5:6);
    const [kind,ratio,r,base,tip]=profiles[k];
    const scale=size*(.87+.28*rng()),habit=Math.floor(rng()*habits.length);
    return {id:k*habits.length+habit,kind,habit,h:scale*ratio,r:Math.min(5.5,scale*r),base,tip,rng};
}

export function growTree(m,x,y,z,form,scale,lod){
    const {kind,habit,h,base,tip,rng}=form,r=form.r*scale;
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
        const count=lod?2:branches,low=fork-.065;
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
    const core=Math.min(1-Math.abs(lean),lod?.86:airy?.43:narrow?.78:kind==='plum'?.65:.72);
    m.crown(...leader,r*core,h*depth,base,rng);
    if(lod)return;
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
