import {dir,longPart} from './site.js';
import {C,chip} from './materials.js';

const widthScale=1.22,heightScale=1.28;
const mix=(a,b,t)=>a+(b-a)*t;
const clamp=t=>Math.max(0,Math.min(1,t));
function smooth(t){t=clamp(t);return t*t*(3-2*t);}
function between(t,a,b){return smooth((t-a)/(b-a));}
const stoneOffsets=[[-.10,-.04,.057],[0,-.07,.064],[.10,-.035,.059],[-.045,.014,.073],[.066,.022,.069],[.008,.079,.062]];
const gravelShades=[['#d5d9c9','#adbaab','#89988f'],['#b2bfc1','#839396','#697d80'],['#e3d4b8','#b9ac92','#9b8e79']];
const leavesBucket=i=>.45+i*.034;
const landsInBed=i=>leavesBucket(i)+.18;

// side, forward and height, with the bucket hinged at its heel.
function bucketPoint(pose,side,forward,height){
    const c=Math.cos(pose.angle),s=Math.sin(pose.angle);
    return [pose.side+side,pose.f+forward*c-height*s,pose.h+forward*s+height*c];
}
function loaderPose(effect,amount,p,bed){
    const empty=[.43,.26,.12,0],carry=[.44,.50,.60,0];
    let keys;
    if(effect?.kind==='transfer' && bed){
        const high=[.46,bed.h,.61,0],over=[bed.f-.11,bed.h,.52,bed.side],dump=[bed.f-.03,bed.h,-1.12,bed.side];
        keys=[[0,carry],[.24,high],[.42,over],[.59,dump],[.80,dump],[.91,high],[1,empty]];
    }else if(effect?.cycle){
        const level=effect.sourceHeight/heightScale;
        keys=[[0,empty],[.20,[.55,.18,.01,0]],[.44,[.81,level+.20,-.06,0]],
            [.60,[.78,level+.23,.53,0]],[.78,[.71,level+.58,.63,0]],[1,carry]];
    }else keys=[[0,amount?carry:empty],[1,amount?carry:empty]];
    const i=keys.findIndex(([end],i)=>i>0&&p<=end),[t,a]=keys[i-1],[u,b]=keys[i];
    const [f,h,angle,side]=a.map((value,j)=>mix(value,b[j],between(p,t,u)));
    return {f,h,angle,side};
}
// Each truckload has a fixed place in the bed. Flying stones land at these same points.
function bedStone(unit,i){
    const [s,f,r]=stoneOffsets[i];
    return [s*1.63,-.37+unit*.165+f*.79,.546+r*(i>2?1.18:.45)];
}
function worldPoint(x,y,z,d,s,f,h){
    const [dx,dy]=dir[d];
    return [x+(dy*s+dx*f)*widthScale,y+(-dx*s+dy*f)*widthScale,z+h*heightScale];
}
function stone(v,point,r,material,i){
    const [x,y,z]=point,ink=material==='gravel'?gravelShades[i%3]:C('soil');
    adventurePrism(v,x,y,z,r*widthScale,r*.71*widthScale,r*1.18*heightScale,ink,5+i%2);
}

export function machinery(v,id,x,y,z,direction,load,amount,effect=null,axis=0){
    const [dx,dy]=dir[direction],pt=(s,f,h)=>worldPoint(x,y,z,direction,s,f,h);
    const b=(s,f,h,w,l,t,k)=>{
        const [cx,cy,cz]=pt(s,f,h);
        chip(v,cx,cy,cz,(dx?l:w)*widthScale,(dx?w:l)*widthScale,t*heightScale,k);
    };
    const face=(k,i,points)=>v.face(C(k)[i],points.map(p=>pt(...p)));
    const far=v.depth(dy,-dx)>0?-1:1;
    function profile(side,w,points,k){
        const back=points.map(([f,h])=>[side-w*.5*far,f,h]),front=points.map(([f,h])=>[side+w*.5*far,f,h]);
        face(k,2,front);
        const mid=points.reduce((sum,p)=>sum+p[1],0)/points.length;
        for(let i=0;i<points.length;i++){
            const j=(i+1)%points.length;
            face(k,points[i][1]+points[j][1]>mid*2?0:1,[back[i],back[j],front[j],front[i]]);
        }
        face(k,1,back);
    }
    function wheel(side,f,h,r,w,k='tire'){
        const rim=radius=>Array.from({length:12},(_,i)=>[f+radius*Math.cos(i*Math.PI/6),h+radius*Math.sin(i*Math.PI/6)]);
        profile(side,w,rim(r),k);
        if(side){
            const outer=side+Math.sign(side)*(w*.5+.005);
            profile(outer,.018,rim(r*.55),k==='tire'?'hub':'steel');
            profile(outer+Math.sign(side)*.012,.025,rim(r*.22),id);
        }
    }
    function strut(side,f,h,ff,hh,width,thick,k){
        const n=Math.hypot(ff-f,hh-h)||1,a=(hh-h)/n*thick/2,b=-(ff-f)/n*thick/2;
        profile(side,width,[[f+a,h+b],[ff+a,hh+b],[ff-a,hh-b],[f-a,h-b]],k);
    }
    const tracked=id==='excavator'||id==='dozer';
    function runningGear(sign){
        if(tracked){
            profile(sign*.27,.17,[[-.48,.13],[-.36,.035],[.36,.035],[.46,.14],[.36,.26],[-.35,.26]],'tire');
            for(const f of [-.30,-.10,.10,.30])wheel(sign*.327,f,.145,.096,.075,'steel');
        }else{
            const axles=id==='roller'?[-.32]:id==='tipper'||id==='mixer'?[-.39,-.15,.34]:[-.32,.30];
            const r=id==='loader' ? .205:.164;
            for(const f of axles)wheel(sign*.29,f,r+.01,r,.16);
        }
    }
    const work=effect?.id===id?effect:null,p=work?.p||0,lift=Math.sin(Math.PI*p);
    runningGear(far);
    b(0,0,.22,.52,.92,.12,'steel');b(0,0,.34,.58,.90,.09,id);
    const cabFront=id==='tipper'||id==='mixer' ? .32:-.18;
    b(0,cabFront,.43,.48,.33,.13,id);
    b(0,cabFront,.56,.445,.305,.247,'glass');
    for(const side of [-.218,.218])for(const end of [-.147,.147])b(side,cabFront+end,.55,.033,.031,.26,'steel');
    b(0,cabFront,.807,.52,.38,.055,'cream');
    b(0,cabFront-.16,.57,.027,.02,.22,'steel');
    b(-.116,cabFront,.862,.066,.067,.048,'coral');
    for(const side of [-1,1]){
        b(side*.23,cabFront+.153,.47,.084,.026,.047,'cream');
        b(side*.277,cabFront-.045,.32,.11,.24,.036,'steel');
        b(side*.24,cabFront-.085,.53,.019,.069,.021,'steel');
        b(side*.205,-.455,.37,.075,.026,.038,'coral');
    }
    if(id==='loader'||tracked||id==='roller'){
        b(0,-.39,.42,.48,.25,.16,id);
        for(let i=0;i<3;i++)b(0,-.30-i*.054,.584,.30,.026,.014,'steel');
        b(.19,-.40,.56,.054,.057,.18,'steel');
    }

    if(id==='loader'){
        const cycle=work?.cycle?work:null,truck=cycle?.bed;
        let target=null;
        if(truck){
            const [bx,by]=worldPoint(truck.x,truck.y,truck.z,truck.facing,0,-.37+cycle.bedUnits*.165,0);
            target={side:((bx-x)*dy-(by-y)*dx)/widthScale,f:((bx-x)*dx+(by-y)*dy)/widthScale,
                h:Math.max(1.31,1.31+(truck.z-z)/heightScale)};
        }
        const poseAt=t=>loaderPose(cycle,amount,t,target),pose=poseAt(p);
        // Twin lift arms, with the chromed piston extending between their pivots.
        for(const sign of [-1,1]){
            const side=sign*.19,endSide=side+pose.side;
            const kneeF=mix(.02,pose.f,.56),kneeH=mix(.58,pose.h,.47)+.14;
            strut(side,.015,.54,kneeF,kneeH,.08,.102,'loader');
            const left=[side-.038,kneeF,kneeH],right=[side+.038,kneeF,kneeH];
            const tipL=[endSide-.038,pose.f,pose.h],tipR=[endSide+.038,pose.f,pose.h];
            face('loader',0,[left,right,tipR,tipL]);
            for(const [a,d] of [[left,tipL],[right,tipR]])face('loader',1,[a,d,[d[0],d[1],d[2]-.086],[a[0],a[1],a[2]-.086]]);
            const midF=mix(.12,kneeF,.58),midH=mix(.33,kneeH,.58);
            strut(side,.12,.33,midF,midH,.072,.077,'steel');strut(side,midF,midH,kneeF,kneeH,.041,.045,'hub');
            profile(side+sign*.044,.023,[[kneeF-.034,kneeH],[kneeF,kneeH+.034],[kneeF+.034,kneeH],[kneeF,kneeH-.034]],'steel');
        }
        const shell=(side,w,points,k)=>{
            const ends=[side-w/2,side+w/2].map(s=>points.map(([f,h])=>bucketPoint(pose,s,f,h)));
            face(k,1,ends[0]);face(k,1,ends[1]);
            for(let i=0;i<points.length;i++){const j=(i+1)%points.length;face(k,0,[ends[0][i],ends[0][j],ends[1][j],ends[1][i]]);}
        };
        // Open bucket, with separate cheek plates, heel, cutting edge and teeth.
        shell(0,.52,[[-.065,.144],[-.12,.13],[-.08,-.09],[-.025,-.10]],'steel');
        shell(0,.54,[[-.08,-.09],[.265,-.115],[.295,-.074],[-.035,-.057]],'steel');
        for(const sign of [-1,1])shell(sign*.25,.032,[[-.09,.15],[.047,.15],[.27,-.066],[.26,-.103],[-.08,-.08]],'loader');
        for(const side of [-.19,-.065,.065,.19])shell(side,.052,[[.25,-.086],[.34,-.084],[.34,-.106],[.25,-.105]],'hub');
        stoneOffsets.forEach(([s,f,r],i)=>{
            if(cycle?.kind==='transfer'){
                const start=leavesBucket(i),end=landsInBed(i);
                if(p>=end)return;
                const slip=between(p,start-.075,start),stoneAt=(pose,t)=>pt(...bucketPoint(pose,s,mix(.08+f,.279,t),mix(-.053+(i>2?.058:0),-.052,t)));
                if(p<start)stone(v,stoneAt(pose,slip),r,cycle.material,i);
                else{
                    const t=(p-start)/(end-start),from=stoneAt(poseAt(start),1);
                    const to=worldPoint(truck.x,truck.y,truck.z,truck.facing,...bedStone(cycle.bedUnits,i));
                    stone(v,[mix(from[0],to[0],t),mix(from[1],to[1],t),mix(from[2],to[2],t*t)],r,cycle.material,i);
                }
            }else{
                const material=cycle?.material||load;
                const fraction=cycle?between(p,.31+i*.023,.43+i*.023):amount?1:0;
                if(fraction)stone(v,pt(...bucketPoint(pose,s,.08+f,-.054+(i>2?.058:0))),r*fraction,material,i);
            }
        });
    }else if(id==='tipper'){
        const tilt=work?.kind==='work' ? .64*lift:0;
        const hinge=(f,h)=>[-.50+(f+.50)*Math.cos(tilt)-(h-.44)*Math.sin(tilt),.44+(f+.50)*Math.sin(tilt)+(h-.44)*Math.cos(tilt)];
        const plate=(s,w,points,k)=>profile(s,w,points.map(([f,h])=>hinge(f,h)),k);
        plate(0,.61,[[-.52,.43],[.075,.43],[.075,.50],[-.52,.50]],'steel');
        for(const side of [-1,1]){
            plate(side*.30,.038,[[-.52,.48],[.085,.48],[.085,.76],[-.50,.68]],'tipper');
            for(const f of [-.44,-.21,.015])plate(side*.323,.024,[[f,.49],[f+.029,.49],[f+.032,.69],[f,.69]],'hub');
        }
        plate(0,.60,[[-.51,.49],[-.48,.49],[-.48,.67],[-.51,.67]],'tipper');
        plate(0,.65,[[.06,.48],[.09,.48],[.09,.78],[.06,.78]],'tipper');
        const fill=effect?.kind==='transfer' && effect.cycle?effect:null;
        const units=fill?fill.bedUnits+1:amount;
        for(let unit=0;unit<units;unit++){
            const incoming=fill && unit===fill.bedUnits;
            const fraction=incoming?between(fill.p,landsInBed(0),landsInBed(stoneOffsets.length-1)):1;
            const mat=fill?.material||load,center=-.37+unit*.165;
            if(fraction){
                const ring=(w,l,h)=>Array.from({length:8},(_,i)=>{
                    const angle=i*Math.PI/4;
                    return [w*Math.cos(angle)*fraction,...hinge(center+l*Math.sin(angle)*fraction,.502+h*fraction)];
                });
                const base=ring(.26,.12,0),top=ring(.12,.06,.085);
                for(let i=0;i<8;i++){const j=(i+1)%8;face(mat,1,[base[i],base[j],top[j],top[i]]);}
                face(mat,0,top);
            }
            stoneOffsets.forEach((offset,i)=>{
                if(incoming && fill.p<landsInBed(i))return;
                const [s,f,h]=bedStone(unit,i);
                stone(v,pt(s,...hinge(f,h)),offset[2],mat,i);
            });
        }
    }else if(id==='excavator'){
        const end=.64+.15*lift,h=(amount ? .45:.20)+.23*lift;
        strut(0,.02,.50,.36,1.12,.13,.14,id);strut(0,.36,1.12,end,h,.11,.10,id);
        strut(-.077,.05,.57,.29,1.03,.04,.055,'hub');strut(.068,.39,.98,end,h+.12,.035,.038,'steel');
        profile(0,.34,[[end-.12,h+.12],[end-.04,h+.11],[end+.02,h-.04],[end+.21,h-.04],[end+.16,h-.14],[end-.07,h-.12]],'steel');
        if(amount)stone(v,pt(0,end+.06,h-.04),.12,load,2);
    }else if(id==='dozer'){
        for(const side of [-.24,.24])strut(side,.04,.33,.54,.21,.08,.084,'steel');
        profile(0,.84,[[.52,.15],[.58,.44-lift*.08],[.64,.45-lift*.08],[.62,.17],[.72,.10],[.71,.075]],id);
        b(0,.69,.08,.86,.075,.035,'hub');
    }else if(id==='roller'){
        wheel(0,.30,.235,.235,.66,'hub');
        for(const side of [-1,1]){
            wheel(side*.332,.30,.235,.157,.025,'steel');
            strut(side*.34,.02,.34,.31,.23,.055,.095,id);
        }
    }else if(id==='mixer'){
        const rings=[[-.51,.68,.13],[-.41,.67,.24],[-.28,.65,.27],[-.20,.64,.27],[-.09,.62,.25],[.10,.57,.14]];
        const ring=([f,h,r])=>Array.from({length:10},(_,i)=>[r*Math.cos(i*Math.PI/5),f,h+r*Math.sin(i*Math.PI/5)]);
        for(let j=1;j<rings.length;j++){
            const a=ring(rings[j-1]),b=ring(rings[j]);
            for(let i=0;i<10;i++){const n=(i+1)%10;face(j===3?'tipper':'cream',i<5?0:1,[a[i],a[n],b[n],b[i]]);}
        }
        face('steel',1,ring(rings[0]));strut(0,-.45,.53,-.66,.35,.15,.046,'steel');
    }else if(id==='crane'){
        const end=.45+((work?.reach||1)/widthScale-.45)*lift,h=1.16+.25*lift;
        for(const side of [-1,1])b(side*(lift ? .40:.29),0,.085,.14,.53,.10,'steel');
        strut(0,.01,.50,end*.70,mix(.50,h,.70),.18,.16,id);
        strut(0,end*.61,mix(.50,h,.61),end,h,.11,.095,'hub');
        strut(-.088,.12,.46,end*.48,mix(.50,h,.48),.046,.058,'steel');
        b(0,end,h-.30,.024,.024,.30,'steel');b(0,end,h-.33,.10,.086,.07,'hub');
        if(amount){
            const [px,py,pz]=pt(0,end,h-.49),long=longPart(load);
            chip(v,px,py,pz,long&&!axis ? .87:.32,long&&axis ? .87:.32,.16,load==='girder'||load==='pipe'?'gravel':'wood');
        }
    }
    runningGear(-far);
}
