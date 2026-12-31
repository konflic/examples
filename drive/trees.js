import {cell,key} from './roads.js';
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
