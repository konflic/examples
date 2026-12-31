import {sanFrancisco,hand} from './cities.js';
// Plan both ends before streaming tiles. A vertex in the extract can be a
// bend, a change in width, a junction or a split between two one-way roads.
const electric=new Set(['Market Street','Van Ness Avenue','Stockton Street','Sacramento Street',
    'Mission Street','California Street','Folsom Street','Geary Boulevard','The Embarcadero','Sutter Street']);

export function streetLines(segments){
    const nodes=new Map();
    function arm(s,dir,x,z){
        const id=x*10*200000+z*10;
        if(!nodes.has(id))nodes.set(id,[]);
        const end={s,dir,dx:s.dx*dir,dz:s.dz*dir};
        nodes.get(id).push(end);
        return end;
    }
    for(const s of segments)if(!s.layer && s.type>=3){
        s.start=arm(s,1,s.x,s.z);
        s.end=arm(s,-1,s.X,s.Z);
        s.wired=sanFrancisco && s.type<8 && electric.has(s.name);
    }
    for(const arms of nodes.values()){
        const crossing=arms.some(({s,dir})=>dir>0?s.a:s.b);
        const pairs=[];
        for(const [i,a] of arms.entries()){
            a.crossing=crossing;
            for(let j=0;j<i;j++){
                const b=arms[j],dot=-a.dx*b.dx-a.dz*b.dz;
                const same=a.s.name===b.s.name;
                if(!crossing || dot>(same ? .25 : .88))pairs.push({a,b,score:dot+Number(same)});
            }
        }
        // Pair the straightest continuation first at forks. Each pair gets
        // exactly the same normal even when the map reverses one section.
        for(const {a,b} of pairs.sort((p,q)=>q.score-p.score)){
            if(a.next || b.next)continue;
            a.next=b;b.next=a;
        }
        if(crossing)crosswalks(arms);
        const wires=arms.filter(a=>a.s.wired);
        let through=wires.find(a=>a.next?.s.wired);
        if(!through && wires.length>=2){
            const [a,b]=wires;
            a.link=b;b.link=a;through=a;
        }
        for(const a of wires){
            if(a.next?.s.wired)a.link=a.next;
            if(a.link)continue;
            // A branch ties into the through pair. Only a true terminus
            // needs return bends between the outbound and inbound wires.
            a.tie=through;
        }
    }
    for(const s of segments)if(s.start){
        for(const a of [s.start,s.end]){
            let e=a,d=0;
            while(!e.crossing && e.next && d<21){
                d+=e.next.s.len;
                e=e.next.dir>0?e.next.s.end:e.next.s.start;
            }
            a.distance=e.crossing?d:Infinity;
            if(d<=8)a.walk=e.walk;
            a.guide=e.crossing && !!e.next && e.s.one===e.next.s.one && (!e.s.one || e.dir!==e.next.dir);
            a.multi=a.guide && e.next.s.w>=17;
        }
    }
    // Carry the 3 m / 5 m dash pattern through bends in either map
    // direction. The second pass covers closed loops without a junction.
    function phase(e){
        let distance=0;
        while(e && e.s.phase===undefined){
            const s=e.s;
            s.phase=(e.dir>0?distance:3-distance-s.len)%8;
            distance+=s.len;
            const exit=e.dir>0?s.end:s.start;
            e=exit.crossing?null:exit.next;
        }
    }
    for(const s of segments)if(s.start){
        if(s.start.crossing || !s.start.next)phase(s.start);
        else if(s.end.crossing || !s.end.next)phase(s.end);
    }
    for(const s of segments)if(s.start)phase(s.start);
}

// A crossing belongs to the whole approach. Combine forks that are
// still side by side at the zebra, then trim the inside corners at the
// angle bisector so stripes from adjacent streets cannot cross each other.
function crosswalks(arms){
    const walks=[];
    for(const a of arms.filter(a=>a.s.type<8).sort((a,b)=>b.s.w-a.s.w)){
        const shared=walks.find(b=>a.dx*b.dx+a.dz*b.dz>.85);
        if(shared){
            const shift=8*(shared.dx*a.dz-shared.dz*a.dx);
            shared.walk.lo=Math.min(shared.walk.lo,shift-a.s.w/2);
            shared.walk.hi=Math.max(shared.walk.hi,shift+a.s.w/2);
            continue;
        }
        a.walk={lo:-a.s.w/2,hi:a.s.w/2};
        walks.push(a);
    }
    for(const a of walks)for(const b of walks){
        const cross=a.dx*b.dz-a.dz*b.dx;
        if(a===b || Math.abs(cross)<.001)continue;
        const limit=7*(1-a.dx*b.dx-a.dz*b.dz)/cross;
        if(cross>0)a.walk.hi=Math.min(a.walk.hi,limit);
        else a.walk.lo=Math.max(a.walk.lo,limit);
    }
}

// Average the two inward normals at a bend. In local street coordinates
// the offset is the same on both segments, with its sign reversed if needed.
function normal(a,other){
    if(!other)return [-a.dz,a.dx];
    const x=a.dx-other.dx,z=a.dz-other.dz,len=Math.hypot(x,z);
    return len<1e-6?[-a.dz,a.dx]:[-z/len,x/len];
}

const offsets=[-2.24,-1.73,1.73,2.24];
function wire(mesh,a,b){
    const x=b[0]-a[0],z=b[2]-a[2],len=Math.hypot(x,z);
    if(len<.0001)return;
    const lift=p=>[p[0],p[1]+.045,p[2]];
    const across=p=>[p[0]-z*.045/len,p[1],p[2]+x*.045/len];
    mesh.quad(a,b,lift(b),lift(a),'#31343b');
    mesh.quad(a,b,across(b),across(a),'#31343b');
}

export function overhead(mesh,s,owns,height,layout,lod){
    if(!s.wired)return;
    const {x,z,dx,dz,w,len}=s,count=Math.ceil(len/32);
    function joint(a,X,Z){
        const y=height(X,Z)+7.1;
        const b=a.tie || a;
        const [u,v]=normal(b,b.link);
        const sign=a.dir*(a.tie && a.dx*b.dx+a.dz*b.dz<0?-1:1);
        return offsets.map(d=>[X+u*d*sign,y,Z+v*d*sign]);
    }
    function turn(points,dir){
        for(let i=0;i<2;i++){
            const a=points[i],b=points[3-i];
            let prev=a;
            for(let k=1;k<=6;k++){
                const t=k*Math.PI/6,f=(1-Math.cos(t))*.5,h=dir*offsets[3-i]*Math.sin(t);
                const p=k===6?b:[a[0]+(b[0]-a[0])*f+dx*h,a[1],a[2]+(b[2]-a[2])*f+dz*h];
                wire(mesh,prev,p);prev=p;
            }
        }
    }
    function row(t,h){
        const X=x+dx*t,Z=z+dz*t,y=height(X,Z)+h;
        return offsets.map(d=>[X-dz*d,y,Z+dx*d]);
    }
    for(let i=0;i<count;i++){
        const a=i*len/count,b=(i+1)*len/count,t=(a+b)*.5;
        if(!owns(x+dx*t,z+dz*t))continue;
        mesh.finish();
        const from=i===0?joint(s.start,x,z):row(a,7.1);
        const to=i===count-1?joint(s.end,s.X,s.Z):row(b,7.1);
        if(!i && !s.start.tie && !s.start.link)turn(from,-1);
        if(i===count-1 && !s.end.tie && !s.end.link)turn(to,1);
        const mid=row(t,len<18?7.1:7.32);
        for(let k=0;k<4;k++){
            wire(mesh,from[k],mid[k]);wire(mesh,mid[k],to[k]);
        }
        // Short links carry the contacts through a junction without
        // planting support posts on the crossing or leaving loose guy wires.
        if(len<18)continue;
        const y=mid[0][1],anchors=[];
        for(const side of [-1,1]){
            const d=side*(w*.5+1),X=x+dx*t-dz*d,Z=z+dz*t+dx*d;
            if(!layout.sidewalk(X,Z,.23))continue;
            const ground=height(X,Z);
            mesh.box(X,ground,Z,.14,y-ground+.4,.14,'#555d5c');
            if(!lod)mesh.obstacles.push(X,Z,X,Z,.083);
            anchors.push([X,y,Z]);
        }
        if(!anchors.length)continue;
        if(anchors.length===2)wire(mesh,...anchors);
        else {
            const [X,,Z]=anchors[0],d=(Z-z)*dx-(X-x)*dz;
            mesh.box(X+dz*d*.5,y,Z-dx*d*.5,.1,.1,Math.abs(d)+4.6,'#555d5c',dx,dz);
        }
        if(!lod)for(const [X,,Z] of mid)mesh.box(X,y-.071,Z,.14,.2,.17,'#272d31');
    }
}

// Distances run along the block, so a short map segment can carry part of
// an approach, a crosswalk, or a guide through the middle of a junction.
export function markings(c,s){
    const {w,len,one,type,start,end}=s;
    const a=start.distance,b=end.distance;
    const block=a+len+b;
    const left=Math.max(0,10-a),right=Math.min(len,len-10+b);
    const white='#f8f2de',yellow=sanFrancisco?'#ffcb52':white;
    function point(e,d,edge){
        const t=e===start?0:len;
        if(!e.next || e.crossing)return [t,d];
        const [u,v]=normal(e,e.next);
        if(edge)d+=Math.sign(d)*(e.next.s.w-w)*.25;
        else if(Math.abs(d)>1 && e.next.s.w>=17)d*=.5*(1+e.next.s.w/w);
        return [t+(s.dx*u+s.dz*v)*d*e.dir,(s.dx*v-s.dz*u)*d*e.dir];
    }
    function stripe(d,width,color,dash=[],edge=false){
        if(left>=right)return;
        c.strokeStyle=color;c.lineWidth=width;c.setLineDash(dash);
        c.lineDashOffset=s.phase+left;
        c.beginPath();
        if(left===0)c.moveTo(...point(start,d,edge));
        else c.moveTo(left,d);
        if(right===len)c.lineTo(...point(end,d,edge));
        else c.lineTo(right,d);
        c.stroke();
    }
    const divided=one && (w>=11 || type>=5);
    if(divided)stripe(0,.15,white,[3,5]);
    for(const sign of [-1,1]){
        if(!one){
            stripe(sign*.156,.133,yellow);
            if(w>=17)stripe(sign*w*.236,.14,white,[3,5]);
        }
        if(w>9 && type<8)stripe(sign*(w/2-2.25),.094,'#eee7d8',[],true);
    }
    if(type>=8)return;
    // Leave the zebra and stop bar clear. Only continue a lane guide
    // through an intersection where a matching exit actually exists.
    for(const e of [start,end]){
        if(e.distance>10.5)continue;
        const origin=e===start?-a:len+b;
        const t=origin+e.dir*8;
        if(e.guide && (divided || !one && w>=13)){
            const reach=block<21?block*.5:6;
            const from=e===start?0:Math.max(0,origin-reach);
            const to=e===start?Math.min(len,origin+reach):len;
            if(to>from){
                c.strokeStyle=one?white:yellow;c.lineWidth=.15;c.setLineDash([1,1.9]);
                c.lineDashOffset=e===start?a:1-len-b+from;
                c.beginPath();c.moveTo(from,0);c.lineTo(to,0);c.stroke();
                if(!one && w>=17 && e.multi){
                    c.strokeStyle=white;
                    for(const d of [-w*.236,w*.236]){
                        c.beginPath();c.moveTo(from,d);c.lineTo(to,d);c.stroke();
                    }
                }
            }
        }
        if(!e.walk || block<21 || e.distance>8 || e.distance+len<=8)continue;
        const lo=e.dir>0?e.walk.lo:-e.walk.hi,hi=e.dir>0?e.walk.hi:-e.walk.lo;
        c.fillStyle=white;
        for(let d=lo+.4;d<hi-.6;d+=.88)c.fillRect(t-1,d,2.1,.48);
        if(!one || e===end)c.fillRect(t+e.dir*2-.145,one || e.dir===hand?-w/2:0,.29,one?w:w/2);
    }
}
