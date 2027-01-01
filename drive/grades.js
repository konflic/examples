import {key,cell} from './roads.js';

const id=(x,z)=>x*200000+z;
// Split the last metres of a curving approach, preserving intermediate
// vertices and the original direction. Keep the junction itself on land.
function ramp(line,first,desired){
    const pts=[];
    for(let i=6;i<line.length;i+=2)pts.push([line[i],line[i+1]]);
    if(!first)pts.reverse();
    let remaining=desired;
    for(let i=1;i<pts.length;i++){
        const [x,z]=pts[i-1],[X,Z]=pts[i];
        const len=Math.hypot(X-x,Z-z);
        if(len<=remaining && i<pts.length-1){remaining-=len;continue;}
        const d=Math.min(remaining,len-25);
        if(d<5 && i===1)return;
        const t=Math.max(0,d)/len;
        const mid=[Math.round(x+t*(X-x)),Math.round(z+t*(Z-z))];
        const piece=pts.slice(0,i);
        if(d>0)piece.push(mid);
        const land=[mid,...pts.slice(i)];
        if(!first)land.reverse();
        return {piece,land:line.slice(0,6).concat(land.flat())};
    }
}

// Move portals back along the final unbranched approach, never past a
// junction. Keep both pieces attached to the same exact decimetre point.
export function approaches(streets,tags,links){
    const ends=new Map();
    for(const [i,s] of streets.entries())if(s.length){
        for(const [x,z] of [[s[6],s[7]],s.slice(-2)]){
            const k=id(x,z);
            ends.set(k,ends.has(k)?null:i);
        }
    }
    const result=links.map(s=>s.slice());
    const mouths=new Set();
    for(const s of links)for(const p of [s.slice(6,8),s.slice(-2)]){
        const k=id(...p);
        if(mouths.has(k))ends.delete(k);
        mouths.add(k);
    }
    for(const s of result)for(const start of [true,false]){
        const [x,z]=start?s.slice(6,8):s.slice(-2);
        const i=ends.get(id(x,z));
        if(i==null || tags[i])continue;
        const line=streets[i];
        const cut=ramp(line,line[6]===x && line[7]===z,455);
        if(!cut)continue;
        streets[i]=cut.land;
        const piece=cut.piece.slice(1);
        if(start)piece.reverse();
        s.splice(start?6:s.length,0,...piece.flat());
    }
    return result;
}

// A node belongs to a single connected ramp/bridge/tunnel graph. A
// crossing in the middle of two unrelated spans is not a shared node.
export function crossings(roads,visit){
    for(const s of roads.all){
        for(let i=cell(Math.min(s.x,s.X));i<=cell(Math.max(s.x,s.X));i++)
        for(let j=cell(Math.min(s.z,s.Z));j<=cell(Math.max(s.z,s.Z));j++){
            for(const o of roads.grid.get(key(i,j))||[]){
                if(!o.seed || o.seed<=s.seed)continue;
                const det=s.dx*o.dz-s.dz*o.dx;
                if(Math.abs(det)<.07)continue;
                const x=o.x-s.x,z=o.z-s.z;
                const a=(x*o.dz-z*o.dx)/det,b=(x*s.dz-z*s.dx)/det;
                if(a<.05 || b<.05 || a>s.len-.05 || b>o.len-.05)continue;
                if(cell(s.x+s.dx*a)===i && cell(s.z+s.dz*a)===j)visit(s,a,o,b);
            }
        }
    }
}

// Propagate distance from every portal through the whole buried network.
// A change of OSM way name, width or branch must not resurface the road.
export function sinkTunnels(nodes){
    const queue=[];
    for(const p of nodes.values())if(p.bore){
        if(p.fixed || p.deck){
            p.portal=true;p.distance=0;p.y=p.base;p.fixed=true;
            queue.push(p);
        }else p.distance=Infinity;
    }
    for(let i=0;i<queue.length;i++){
        const p=queue[i];
        for(const q of p.links)if(q.bore){
            const distance=p.distance+Math.hypot(p.x-q.x,p.z-q.z);
            if(distance<q.distance){q.distance=distance;queue.push(q);}
        }
    }
    for(const p of nodes.values())if(p.bore && !p.portal){
        p.y=p.base-Math.min(9,p.distance*.155);
        p.fixed=true;
    }
}

// Short mapped bridges often begin at the very edge of the road below.
// Borrow a little of the adjoining road for a ramp if no turn is possible.
export function extendDecks(streets,tags){
    const joins=new Map(),land=new Map();
    for(const [i,s] of streets.entries())if(s.length){
        for(const [x,z] of [[s[6],s[7]],s.slice(-2)]){
            const k=id(x,z);
            if(tags[i]){
                joins.set(k,joins.has(k)?null:i);
            }else land.set(k,land.has(k)?null:i);
        }
    }
    for(const [k,i] of joins){
        const j=land.get(k);
        if(i==null || j==null || tags[j])continue;
        const s=streets[i],a=streets[j];
        if(s[0]==='Dwight D. Eisenhower Highway' || a[0]==='Golden Gate Bridge')continue;
        const start=id(s[6],s[7])===k;
        const [x,z]=start?s.slice(6,8):s.slice(-2);
        const [X,Z]=start?s.slice(8,10):s.slice(-4,-2);
        const first=id(a[6],a[7])===k;
        const [u,v]=first?a.slice(8,10):a.slice(-4,-2);
        const len=Math.hypot(u-x,v-z);
        if(((X-x)*(u-x)+(Z-z)*(v-z))>-.65*len*Math.hypot(X-x,Z-z))continue;
        const cut=ramp(a,first,385);
        if(!cut)continue;
        streets[j]=cut.land;
        if(!first)cut.piece.reverse();
        const deck=[a[0],a[1],s[2],a[3],0,0,...cut.piece.flat()];
        tags[streets.push(deck)-1]=1;
    }
}

export function separate(roads,nodes,ground){
    const queue=[];
    for(const p of nodes.values()){
        p.run=p.fixed?0:Infinity;
        if(p.fixed)queue.push(p);
    }
    for(let i=0;i<queue.length;i++){
        const p=queue[i];
        for(const q of p.links){
            const run=p.run+Math.hypot(p.x-q.x,p.z-q.z);
            if(run<q.run){q.run=run;queue.push(q);}
        }
    }
    queue.length=0;
    crossings(roads,(a,u,b,v)=>{
        if(!a.layer && !b.layer)return;
        const y=ground(a.x+u*a.dx,a.z+u*a.dz);
        function level(s,t){
            if(!s.layer)return y;
            const i=Math.floor(t/s.step),k=t/s.step-i;
            return s.nodes[i].y*(1-k)+s.nodes[i+1].y*k;
        }
        if((a.layer||0)<(b.layer||0) || a.layer===b.layer && level(a,u)<level(b,v)){
            [a,b]=[b,a];[u,v]=[v,u];
        }
        const lower=level(b,v),upper=level(a,u);
        if(a.layer>0 && !a.bay && upper-lower<5.6){
            const k=Math.floor(u/a.step);
            for(const p of [a.nodes[k],a.nodes[k+1]]){
                if(p.fixed)continue;
                p.min=Math.max(p.min??-Infinity,Math.min(p.base+p.run*.21,lower+5.6));
                queue.push(p);
            }
        }else if(b.bore && upper-lower<6.45){
            const k=Math.floor(v/b.step);
            for(const p of [b.nodes[k],b.nodes[k+1]])if(!p.portal){
                p.y=Math.min(p.y,Math.max(p.base-p.distance*.22,upper-6.5));
            }
        }
    });
    smoothBores(nodes);
    for(let i=0;i<queue.length;i++){
        const p=queue[i];
        p.y=Math.max(p.y,p.min);
        for(const q of p.links)if(!q.fixed){
            const h=p.min-.15*Math.hypot(p.x-q.x,p.z-q.z);
            if(h>q.y && h>(q.min??-Infinity)){
                q.min=Math.min(h,q.base+q.run*.21);
                if(q.min>q.y)queue.push(q);
            }
        }
    }
}

// Bound the longitudinal grade on both sides of every low point, including
// the seabed. A mountain above the tunnel must not become a mountain inside.
function smoothBores(nodes){
    const lower=[],upper=[];
    for(const p of nodes.values())if(p.bore){
        if(p.portal)lower.push(p);
        p.low=p.portal?p.y:-Infinity;
        upper.push(p);
    }
    for(let i=0;i<lower.length;i++){
        const p=lower[i];
        for(const q of p.links)if(q.bore && !q.portal){
            const low=p.low-.205*Math.hypot(p.x-q.x,p.z-q.z);
            if(low>q.low){q.low=low;lower.push(q);}
        }
    }
    for(const p of upper)p.y=Math.max(p.y,p.low);
    for(let i=0;i<upper.length;i++){
        const p=upper[i];
        for(const q of p.links)if(q.bore && !q.portal){
            const high=Math.max(q.low,p.y+.13*Math.hypot(p.x-q.x,p.z-q.z));
            if(high<q.y){q.y=high;upper.push(q);}
        }
    }
}
