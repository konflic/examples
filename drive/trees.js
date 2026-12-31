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
export function treeForm(seed,size,park=false){
    const rng=random(Math.imul(seed,7919)^0x591afb9);
    const p=rng(),k=park?(p<.25?1:p<.45?3:p<.66?4:p<.8?2:p<.96?0:6)
        :(p<.27?0:p<.39?1:p<.53?2:p<.71?3:p<.88?4:p<.94?5:6);
    const [kind,ratio,r,base,tip]=profiles[k];
    const scale=size*(.87+.28*rng());
    return {kind,h:scale*ratio,r:Math.min(5.5,scale*r),base,tip,rng};
}

export function growTree(m,x,y,z,form,scale,lod){
    const {kind,h,base,tip,rng}=form,r=form.r*scale;
    const wood=kind==='gum'?'#9b8165':kind==='oak'?'#5c473b':'#705340';
    const width=Math.min(.42,.17+h*.018);
    m.box(x,y-.32,z,width,h*(kind==='pine'?.85:.69)+.32,width,wood);
    if(kind==='pine'){
        const count=lod?2:4;
        for(let k=0;k<count;k++){
            const t=k/count,R=r*(1-t*.7),bottom=y+h*(.29+t*.55),top=bottom+h*(lod?.44:.30);
            const edge=a=>[x+R*Math.cos(a),bottom,z+R*Math.sin(a)];
            for(let j=0;j<7;j++){
                const a=j*Math.PI*2/7+k;
                m.quad(edge(a),edge(a+.898),[x,top,z],[x,top,z],k%2?tip:base,.8+.36*Math.sin(a));
            }
        }
        return;
    }
    const narrow=kind==='cypress',flat=kind==='oak',airy=kind==='gum';
    const core=flat?.79:narrow?.62:.72;
    m.crown(x,y+h*core,z,r*(airy?.53:narrow?.91:.78),h*(narrow?.41:flat?.22:.29),base,rng);
    if(lod)return;
    const count=narrow?3:airy?4:5,angle=rng()*6.28;
    for(let i=0;i<count;i++){
        const a=angle+i*2.4,dx=Math.cos(a),dz=Math.sin(a);
        const d=r*(narrow?.28:airy?.61:.51);
        const Y=y+h*(narrow?.39+i*.21:airy?.56+i*.13:flat?.65+rng()*.16:.56+rng()*.28);
        const X=x+d*dx,Z=z+d*dz;
        if(!narrow){
            const B=y+h*(airy?.43+i*.082:.35);
            for(const [u,v] of [[dx,dz],[-dz,dx]]){
                m.quad([x-u*.11,B,z-v*.11],[x+u*.11,B,z+v*.11],
                    [X+u*.06,Y,Z+v*.06],[X-u*.06,Y,Z-v*.06],wood);
            }
        }
        m.crown(X,Y,Z,r*(airy?.38:narrow?.6:.47),h*(narrow?.21:flat?.16:.185),i%3?tip:base,rng);
    }
}
