// Both the placement worker and the player use the same quarter-metre
// water rings. Bucket edges by latitude so long rivers stay cheap to query.
export function waterways(rings){
    const rows=new Map();
    for(const p of rings){
        for(let i=1,j=p.length-2;i<p.length;j=i,i+=2){
            const x=p[j]/4,z=p[j+1]/4,X=p[i]/4,Z=p[i+1]/4;
            const edge={p,x,z,X,Z};
            for(let k=Math.floor((Math.min(z,Z)-6)/32);k<=Math.floor((Math.max(z,Z)+6)/32);k++){
                if(!rows.has(k))rows.set(k,[]);
                rows.get(k).push(edge);
            }
        }
    }
    // Edges from each ring are consecutive. Test their interiors separately
    // so overlapping ponds and river segments never cancel one another out.
    return (u,v,r=0)=>{
        const edges=rows.get(Math.floor(v/32));
        if(!edges)return false;
        let ring,inside=false;
        for(const {p,x,z,X,Z} of edges){
            if(p!==ring){
                if(inside)return true;
                ring=p;
            }
            if((z>v)!==(Z>v) && u<x+(v-z)*(X-x)/(Z-z))inside=!inside;
            if(r && u>=Math.min(x,X)-r && u<=Math.max(x,X)+r){
                const a=X-x,b=Z-z;
                const t=Math.max(0,Math.min(1,((u-x)*a+(v-z)*b)/(a*a+b*b||1)));
                if((u-x-t*a)**2+(v-z-t*b)**2<r*r)return true;
            }
        }
        return inside;
    };
}
