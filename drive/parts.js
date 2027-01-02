import * as T from '../vendor/three-0.187.0/three.webgpu.js';

const dark='#161c27',carbon='#333d49',alloy='#bcc9d6',gold='#c58940',white='#eaf4fb';
const finishes=[alloy,'#454e5e',gold,white,'#8e9ba8','#b97750','#212635','#c8d6e5','#93949e','#f9b548'];
const designs={
    wheels:['Monoblock','Fork','Turbine','Mesh','Vortex','Blade','Star','Rally','Lattice','Petal'],
    spoiler:['Ducktail','Touring','Twin deck','Apex','Swan neck','Endurance','Canyon','Split wing','Time attack','Club sport'],
    bumpers:['Chin lip','Air dam','Rally bar','Street GT','Canards','Track kit','Sprint','Crossbar','Wide aero','Ground effect'],
    graphics:['Center','Twin','Offset','Racing trio','Shoulders','Pinstripe','Asymmetry','Split','Competition','Heritage']
};
const hues=['Signal','Ember','Honey','Citrus','Forest','Lagoon','Pacific','Cobalt','Iris','Orchid','Berry','Graphite'];
const shades=['Pearl','Light','Sport','Deep','Midnight'];
const tints=['Smoke','Bronze','Olive','Mint','Aqua','Ice','Steel','Indigo','Plum','Rose'];
const color=(h,s,l)=>'#'+new T.Color().setHSL(h/360,s,l,T.SRGBColorSpace).getHexString();
export const catalog={
    paint:Array.from({length:60},(_,i)=>{
        const h=Math.floor(i/5),s=i%5;
        return {name:hues[h]+' '+shades[s],color:color([356,21,42,78,146,174,196,219,252,282,329,218][h],
            h===11?.08:[.68,.92,1,.87,.61][s],[.86,.68,.53,.35,.148][s])};
    }),
    glass:Array.from({length:50},(_,i)=>{
        const h=Math.floor(i/5),s=i%5;
        return {name:tints[h]+' · '+(25+s*15)+'%',color:color([218,27,73,154,179,196,209,231,275,341][h],
            h===0?.08:.48,.59-s*.117),opacity:.25+s*.15};
    })
};
for(const [key,families] of Object.entries(designs)){
    catalog[key]=families.flatMap((name,style)=>Array.from({length:5},(_,size)=>({
        name:name+' '+(key==='wheels'?[5,6,7,8,10][size]+'S':'0'+(size+1)),style,size,
        color:key==='wheels'?finishes[style]:undefined
    })));
}
export const stock={paint:-1,wheels:-1,spoiler:-1,bumpers:-1,glass:-1,graphics:-1};
export const labels={paint:'Paint',wheels:'Wheels',spoiler:'Spoiler',bumpers:'Bumpers',glass:'Glass',graphics:'Graphics'};
export function sanitize(build){
    return Object.fromEntries(Object.keys(stock).map(k=>[k,Number.isInteger(build?.[k]) && catalog[k][build[k]]?build[k]:-1]));
}

// Combine small details into a single draw per selected component. Reusing the
// primitive templates keeps preview changes independent of the city renderer.
const box=new T.BoxGeometry(),disc=new T.CylinderGeometry(1,1,1,48);
const ring=new T.TorusGeometry(1,.013,8,48);
const axis=new T.Vector3(1,0,0);
class Part {
    p=[];c=[];n=[];i=[];
    add(shape,x,y,z,w,h,d,paint,q){
        const {position,normal}=shape.attributes,offset=this.p.length/3,vec=new T.Vector3();
        const col=new T.Color(paint);
        for(let i=0;i<position.count;i++){
            vec.set(position.getX(i)*w,position.getY(i)*h,position.getZ(i)*d);
            if(q)vec.applyQuaternion(q);
            this.p.push(x+vec.x,y+vec.y,z+vec.z);
            vec.set(normal.getX(i)/w,normal.getY(i)/h,normal.getZ(i)/d).normalize();
            if(q)vec.applyQuaternion(q);
            this.n.push(vec.x,vec.y,vec.z);this.c.push(col.r,col.g,col.b);
        }
        for(const i of shape.index.array)this.i.push(i+offset);
    }
    block(x,y,z,w,h,d,paint,rx=0,ry=0,rz=0){
        this.add(box,x,y,z,w,h,d,paint,new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)));
    }
    beam(a,b,w,d,col){
        const A=new T.Vector3(...a),B=new T.Vector3(...b),mid=A.clone().lerp(B,.5);
        const length=A.distanceTo(B);
        this.add(box,mid.x,mid.y,mid.z,length,w,d,col,new T.Quaternion().setFromUnitVectors(axis,B.sub(A).normalize()));
    }
    quad(a,b,c,d,paint){
        const index=this.p.length/3,ink=new T.Color(paint);
        const dir=new T.Vector3(...b).sub(new T.Vector3(...a))
            .cross(new T.Vector3(...c).sub(new T.Vector3(...a))).normalize();
        for(const v of [a,b,c,d]){
            this.p.push(...v);this.n.push(...dir.toArray());this.c.push(ink.r,ink.g,ink.b);
        }
        this.i.push(index,index+1,index+2,index,index+2,index+3);
    }
    geometry(){
        const g=new T.BufferGeometry();
        for(const [key,array] of [['position',this.p],['color',this.c],['normal',this.n]])
            g.setAttribute(key,new T.Float32BufferAttribute(array,3));
        g.setIndex(this.i);
        return g;
    }
}
const turn=(x,y,z)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z));
function rim(m,{size,style,color}){
    const count=[5,6,7,8,10][size],step=2*Math.PI/count;
    const disk=(x,r,d,col)=>m.add(disc,x,0,0,r,d,r,col,turn(0,0,Math.PI/2));
    const hoop=(x,r,col)=>m.add(ring,x,0,0,r,r,r,col,turn(0,Math.PI/2,0));
    // Radial tire and rim profiles share the same 250 mm envelope. The
    // spokes sit behind the bead so the wheel face stays within the arch.
    const lathe=(profile,ink)=>{
        const shape=new T.LatheGeometry(profile.map(([x,r])=>new T.Vector2(r,x)),56);
        m.add(shape,0,0,0,1,1,1,ink,turn(0,0,-Math.PI/2));
        shape.dispose();
    };
    lathe([[-.109,.259],[-.125,.291],[-.124,.322],[-.115,.344],[-.097,.358],
        [.097,.358],[.115,.344],[.124,.322],[.125,.291],[.112,.259],[-.109,.259]],'#171a20');
    lathe([[.116,.27],[.117,.25],[.102,.242],[.084,.241],[.08,.229]],color);
    lathe([[.112,.274],[.117,.271],[.118,.261],[.115,.259]],alloy);
    disk(-.01,.248,.085,'#10141c');
    disk(.046,.203,.016,'#77808a');disk(.055,.108,.012,'#414857');
    hoop(.122,.308,'#22252b');
    for(let i=0;i<48;i++){
        const a=i*Math.PI/24;
        m.block(0,.357*Math.cos(a),.357*Math.sin(a),.189,.005,.032,'#20232a',a);
        for(const r of [.166,.187])
            m.block(.054,r*Math.cos(a+r*5),r*Math.sin(a+r*5),.002,.009,.009,dark,a);
    }
    for(let i=0;i<count;i++){
        const point=(r,f)=>[0,r*Math.sin(step*(i+f)),r*Math.cos(step*(i+f))];
        const spoke=(a,b,w,accent=color)=>{
            const dy=b[1]-a[1],dz=b[2]-a[2],len=Math.hypot(dy,dz);
            const sections=[-.024,.46,1.02].map(t=>{
                const y=a[1]+dy*t,z=a[2]+dz*t,r=Math.hypot(y,z);
                const x=.083+.028*Math.sin((r-.048)*10);
                const width=w*(.62-.21*t);
                const p=(u,v)=>[x+v,y+dz*u/len,z-dy*u/len];
                return [p(-width,-.017),p(-width,-.005),p(-width*.73,0),p(width*.73,0),
                    p(width,-.005),p(width,-.017)];
            });
            loft(m,sections,[carbon,accent,accent,accent,carbon,dark]);
        };
        const root=point(.045,0),tip=point(.255,0),elbow=point(.141,.08);
        if(style===0)spoke(root,tip,.05);
        if(style===1)spoke(root,elbow,.045);
        if(style===2 || style===5){
            spoke(root,point(.251,.28),style===2?.046:.022);
            spoke(point(.13,.16),point(.249,style===2?.41:.06),.021,style===2?color:alloy);
        }
        for(const s of [-1,1]){
            if(style===1)spoke(elbow,point(.25,.22*s),.024);
            if(style===3)spoke(root,point(.25,.62*s),.015);
            if(style===4){if(s>0)spoke(root,elbow,.03);spoke(elbow,point(.249,.29+s*.048),.018);}
            if(style===6){if(s>0)spoke(root,tip,.025);spoke(point(.14,0),point(.25,s*.32),.019,alloy);}
            if(style===7)spoke(point(.06,s*.18),point(.25,s*.07),.022);
            if(style===8){if(s>0)spoke(root,tip,.021);spoke(point(.12,0),point(.25,s*.5),.016);}
            if(style===9){
                const mid=point(.16,s*.24);
                spoke(root,mid,.025);spoke(mid,tip,.022);
            }
        }
    }
    disk(.076,.067,.028,color);disk(.093,.031,.011,dark);disk(.1,.019,.005,alloy);
    for(let i=0;i<5;i++){
        m.add(disc,.094,.05*Math.cos(i*1.257),.05*Math.sin(i*1.257),.008,.012,.008,alloy,turn(0,0,Math.PI/2));
    }
}

// Sweep closed sections along a contour. Each section uses the same order
// around its perimeter, with a material color for each longitudinal face.
function loft(m,sections,colors){
    for(let i=1;i<sections.length;i++){
        const a=sections[i-1],b=sections[i];
        for(let j=0;j<a.length;j++){
            const l=(j+1)%a.length;
            m.quad(a[j],b[j],b[l],a[l],colors[j%colors.length]);
        }
    }
    for(const a of [sections[0],sections.at(-1)])
        for(let i=1;i<a.length-1;i++)m.quad(a[0],a[i],a[i+1],a[0],colors[0]);
}

export const wingProfiles=[
    // height, half span, mount fraction, tip rise, sweep, chord
    [.045,.71,0,0,.076,.10], [.098,.755,.78,-.021,.067,.14],
    [.226,.794,.64,.018,.05,.164], [.163,.79,.53,.071,.104,.162],
    [.228,.812,.48,.009,.039,.159], [.196,.827,.66,-.021,.066,.187],
    [.070,.751,0,0,.118,.15], [.165,.79,.55,.055,.05,.152],
    [.263,.834,.48,.022,.043,.179], [.130,.787,.81,-.014,.092,.183]
];
function wing(m,{style:k,size:j},paint,model){
    const gt=model.midEngine;
    const [rise,span,mount,camber,sweep,chord]=wingProfiles[k];
    const w=span+.022*j,d=chord+j*.011,z=(gt?2.104:2.021)+j*.014;
    const top=(gt?.89:1.012)+rise+j*.014;
    const finish=[0,1,3,6,9].includes(k)?paint:carbon;
    // Cast straight down through the actual deck, including the flush
    // center panel on the mid-engine car. Sample both ends of each foot.
    const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
    const deck=(model.deck||[model.bodySurface]).map(g=>new T.Mesh(g));
    const height=(x,z)=>{
        ray.ray.origin.set(x,1.6,z);
        const hit=ray.intersectObjects(deck,false)[0];
        return hit?.point.y??(gt?.85:.98);
    };
    for(const s of [-1,1]){
        if(!mount){
            const sections=[];
            for(let i=0;i<=16;i++){
                const t=i/16,x=s*t*w,back=z+.054-sweep*t*t;
                const y=height(x,back),front=back-d;
                const lip=(rise+.012*j)*(1-.79*t**5);
                sections.push([[x,height(x,front)-.024,front],[x,y+lip,back-.019],
                    [x,y+lip-.003,back+.013],[x,y-.043,back]]);
            }
            loft(m,sections,[paint,k===6?carbon:paint,paint,paint]);
            continue;
        }
        const blade=(t,offset=0)=>{
            const x=s*w*t,y=top+camber*t*t+offset,b=z-sweep*t*t;
            const c=d*(1-.26*t**4)*(offset?.74:1);
            return [[x,y,b-c*.51],[x,y+.016,b-c*.28],[x,y+.032,b+c*.47],
                [x,y+.019,b+c*.51],[x,y-.014,b-c*.18],[x,y-.011,b-c*.44]];
        };
        const steps=Array.from({length:13},(_,i)=>(k===7?.105:0)+(k===7?.895:1)*i/12);
        loft(m,steps.map(t=>blade(t)),[finish,finish,paint,dark,dark,finish]);
        if(k===2 || k===8)loft(m,steps.map(t=>blade(t,-.072)),[carbon,carbon,paint,dark,dark,carbon]);

        const x=s*w*mount,y=top+camber*mount*mount,b=z-sweep*mount*mount;
        const foot=Math.min(2.005,b-.055),low=height(x,foot);
        const post=(h,center,width,thick)=>[
            [x-thick,h,center-width],[x+thick,h,center-width],
            [x+thick,h,center+width],[x-thick,h,center+width]];
        const pad=[-.089,.089].map(u=>{
            const h=height(x,foot+u);
            return [[x-.041,h-.029,foot+u],[x-.041,h+.014,foot+u],
                [x+.041,h+.014,foot+u],[x+.041,h-.029,foot+u]];
        });
        loft(m,pad,[dark,carbon,dark,dark]);
        const postColor=k===1||k===9?paint:dark;
        const stem=[post(low-.013,foot,.079,.031),post(low+.026,foot,.055,.019)];
        if(k===4)stem.push(post(y+.045,b-d*.66,.033,.016),post(y+.055,b-.049,.084,.016),post(y+.012,b,.036,.016));
        else stem.push(post(y-.024,b-.016,.033,.014),post(y+.011,b,.058,.018));
        loft(m,stem,[postColor,postColor,carbon,postColor]);
        if([2,4,5,7,8].includes(k)){
            const end=z-sweep,tip=top+camber,h=(k===8?.102:k===2?.089:.061)+j*.004;
            const fin=[-.011,.011].map(u=>{
                const x=s*(w+u);
                return [[x,tip-.017,end-d*.58],[x,tip+.047,end-d*.32],[x,tip+h,end+d*.55],
                    [x,tip-.023,end+d*.47],[x,tip-h,end-d*.21]];
            });
            loft(m,fin,[k===7?paint:carbon,paint,carbon,carbon,carbon]);
        }
    }
}

// Lower fascia sections measured at the sill, independent of the wider
// shoulder line. The tail ramps into the undertray below the exhaust tips.
const coupeProfile={
    x:[0,.20,.40,.56,.75,.84,.91,.957],
    nose:[2.301,2.301,2.301,2.3,2.292,2.28,2.192,2.01],
    tail:[2.258,2.258,2.258,2.256,2.251,2.242,2.215,2.055]
};
const gtProfile={
    x:[0,.18,.38,.55,.72,.84,.945,.992],
    nose:[2.319,2.325,2.32,2.269,2.161,2.062,1.854,1.782],
    tail:[2.30,2.275,2.213,2.166,2.074,1.981,1.915,1.869]
};
function kit(m,{style:k,size:j},paint,{midEngine:gt}){
    const {x,nose,tail}=gt?gtProfile:coupeProfile;
    const finish=[0,1,3,6,9].includes(k)?paint:carbon;
    const depth=[.018,.027,.039,.032,.048,.057,.033,.022,.061,.041][k]+.009*j;
    const base=(gt?.114:.152)-j*.005;
    for(const s of [-1,1]){
        const chin=[],rear=[];
        for(let i=0;i<x.length;i++){
            const u=x[i],t=u/x.at(-1),flare=t**5;
            const drop=base+.032*flare,edge=depth*(1-.42*flare);
            const reach=nose[i]+edge+(k===1||k===9?.036*t*t:0);
            const p=(y,z)=>[s*u,y,-z];
            chin.push([p(drop+.013,nose[i]-.16),p(drop+.068+.048*flare,nose[i]-.045),
                p(drop+.026,nose[i]+.007),p(drop+.004,reach-.006),p(drop-.008,reach),
                p(drop-.026,reach-.014),p(drop-.026,nose[i]-.16)]);
            const top=gt?.259:.175;
            const z=tail[i]+depth*.32;
            const r=(y,v)=>[s*u,y,v];
            rear.push([r(top,z-.12),r(top,z-.008),r(top-.02,z+.011),
                r(drop-.003,z-(gt?.139:.005)),r(drop-.034,z-(gt?.2:.031)),r(drop-.038,z-.34)]);
        }
        loft(m,chin,[dark,finish,finish,carbon,dark,dark,dark]);
        loft(m,rear,[carbon,finish,carbon,dark,dark,dark]);
        const vanes=[2,2,2,3,3,4,3,2,4,3][k];
        for(let i=0;i<vanes;i++){
            const a=(gt?.26:.08)+i*(gt?.135:.114);
            const z=gt?2.29-.39*a*a:2.266;
            const vane=[-.009,.009].map(e=>[[s*(a+e),base+.008,z-.38],
                [s*(a+e),gt?.236:.189,z],[s*(a+e),base-.019,z-.038],[s*(a+e),base-.055,z-.181]]);
            loft(m,vane,[k===8?paint:dark,carbon,dark,dark]);
        }
        const skirt=[-.917,-.81,-.44,.45,.79,.914].map(z=>{
            const edge=(gt?1.014:1.006)+.004*j+.015*z*z;
            const lift=(z**4)*(k===9?.119:.045);
            return [[s*(edge-.17),base+.064,z],[s*(edge-.03),base+.055+lift,z],
                [s*edge,base+.011+lift*.32,z],[s*(edge+.007),base-.014,z],[s*(edge-.14),base-.022,z]];
        });
        loft(m,skirt,[dark,finish,carbon,dark,dark]);
        if([1,3,6,9].includes(k)){
            const duct=[4,5,6].map(i=>{
                const z=nose[i],y=base+.033+(i-4)*.009;
                return [[s*x[i],y,-z+.09],[s*x[i],y+.038,-z-.01],[s*x[i],y,-z-.038],[s*x[i],y-.026,-z+.06]];
            });
            loft(m,duct,[paint,k===6?white:finish,carbon,dark]);
            if(k===3||k===9)m.beam([s*.47,base+.02,-nose[2]],[s*.414,.394,-nose[2]+.03],.031,.066,paint);
        }
        if(k===2 || k===7){
            const z=nose[0]+.022;
            m.beam([s*.318,.177,-z],[s*.32,.374,-z+.015],.027,.04,carbon);
            m.block(s*.205,.348,-z,.412,.03,.046,k===2?carbon:alloy);
            if(k===2){
                m.add(disc,s*.211,.351,-z,.078,.073,.078,dark,turn(Math.PI/2,0,0));
                m.add(disc,s*.211,.351,-z-.039,.062,.009,.062,white,turn(Math.PI/2,0,0));
            }
        }
        if(k===4 || k===5 || k===8){
            for(let l=0;l<(k===8?3:2);l++){
                const fin=[4,5,6].map(i=>{
                    const t=(i-4)/2,y=base+.092+l*.061+.086*t*t;
                    const z=nose[i]+(gt?.08:.01)+t*.061;
                    return [[s*(x[i]-.074),y,-z+.157],[s*(x[i]+.023),y,-z],
                        [s*(x[i]+.023),y-.015,-z],[s*(x[i]-.074),y-.018,-z+.157]];
                });
                loft(m,fin,[carbon,l===0?paint:carbon,dark,dark]);
            }
        }
        if(k===5 || k===6)
            m.beam([s*.284,.35,-nose[0]+.014],[s*.377,base,-nose[2]-depth*.65],.013,.014,alloy);
    }
}
// Clip each stripe to the painted triangles, so it follows the actual
// curves of the roof, bonnet and engine cover on either car.
function graphics(m,{style,size},paint,{bodySurface:surface,midEngine}){
    const contrast=new T.Color(paint).getHSL({}).l>.32?dark:white;
    const sets=[[0],[-.17,.17],[-.31],[-.24,0,.24],[-.5,.5],[-.2,.2],[-.41,-.22],[0,.25],[-.5,0,.5],[-.42,-.22,.22,.42]];
    const stripes=sets[style],width=[.24,.103,.155,.086,.061,.018,.068,.143,.068,.052][style]*(.8+size*.22);
    for(const [i,x] of stripes.entries()){
        const col=i%2 && style>5?['#ff4728',gold,'#26c9da','#4078ed','#ab4dde'][size]:contrast;
        const w=i%2 && style===7?width*.32:width;
        const {position,normal}=surface.attributes;
        const indices=surface.index.array;
        for(let j=0;j<indices.length;j+=3){
            const a=indices[j],b=indices[j+1],c=indices[j+2];
            const z=(position.getZ(a)+position.getZ(b)+position.getZ(c))/3;
            if((!midEngine && z> -1.2 && z<1.67 && position.getY(a)<1.32) ||
                normal.getY(a)+normal.getY(b)+normal.getY(c)<.72 ||
                Math.min(position.getY(a),position.getY(b),position.getY(c))<.5 ||
                Math.max(position.getX(a),position.getX(b),position.getX(c))<x-w/2 ||
                Math.min(position.getX(a),position.getX(b),position.getX(c))>x+w/2)continue;
            let polygon=[a,b,c].map(i=>[position.getX(i),position.getY(i),position.getZ(i),
                normal.getX(i),normal.getY(i),normal.getZ(i)]);
            for(const sign of [-1,1]){
                const plane=x+sign*w/2,out=[];
                for(let i=0;i<polygon.length;i++){
                    const u=polygon[i],v=polygon[(i+1)%polygon.length];
                    const first=(u[0]-plane)*sign<=0,second=(v[0]-plane)*sign<=0;
                    if(first)out.push(u);
                    if(first!==second){
                        const t=(plane-u[0])/(v[0]-u[0]);
                        out.push(u.map((value,k)=>value+(v[k]-value)*t));
                    }
                }
                polygon=out;
            }
            if(polygon.length<3)continue;
            const offset=m.p.length/3,ink=new T.Color(col);
            for(const [x,y,z,u,v,w] of polygon){
                m.p.push(x,y+.0025,z);m.n.push(u,v,w);m.c.push(ink.r,ink.g,ink.b);
            }
            for(let i=2;i<polygon.length;i++)m.i.push(offset,offset+i-1,offset+i);
        }
    }
}

export function buildPart(key,index,paint,model){
    const m=new Part();
    const item=catalog[key][index];
    ({wheels:rim,spoiler:wing,bumpers:kit,graphics})[key](m,item,paint,model);
    return m.geometry();
}

export const setup={grip:'Tire grip',steering:'Steering lock',power:'Motor torque'};
export const defaults={model:1,...stock,grip:100,steering:100,power:100};
// Keep appearance across controller changes. Old grip, lock and torque
// multipliers were chosen for different tires and must be opted into again.
export const handlingVersion=1;
export function settings(raw){
    const values=sanitize(raw);
    values.model=raw?.model===0?0:1;
    for(const k of Object.keys(setup)){
        const n=raw?.handlingVersion===handlingVersion ? raw[k] : undefined;
        values[k]=Number.isInteger(n) && n>=70 && n<=130?n:defaults[k];
    }
    return values;
}

export function fittings(model){
    const factory=model.factory=model.wheels.map(w=>w.geometry),parts={};
    const surface=model.kitMaterial=new T.MeshPhongNodeMaterial({vertexColors:true,side:T.DoubleSide,shininess:54,specular:0x606776,
        envMap:model.paint.envMap,combine:T.MixOperation,reflectivity:.082});
    let last={};
    return options=>{
        const paint=catalog.paint[options.paint]?.color||'#ff5911';
        const tint=catalog.glass[options.glass];
        model.paint.color.set(paint);
        model.glass.color.set(tint?.color||'#1e3649');
        model.glass.opacity=tint?.opacity??(model.midEngine ? .75 : .46);
        model.stockWing.visible=options.spoiler===-1;
        if(model.stockKit)model.stockKit.visible=options.bumpers===-1;
        for(const key of Object.keys(designs)){
            if(options[key]===last[key] && (options.paint===last.paint || key==='wheels'))continue;
            const geometry=options[key]<0?null:buildPart(key,options[key],paint,model);
            if(key==='wheels'){
                const old=model.wheels[0].geometry;
                if(old!==factory[0])old.dispose();
                model.wheels.forEach((wheel,i)=>wheel.geometry=geometry||factory[i]);
            }else{
                if(parts[key]){
                    model.body.remove(parts[key]);parts[key].geometry.dispose();delete parts[key];
                }
                if(geometry){
                    parts[key]=new T.Mesh(geometry,surface);
                    model.body.add(parts[key]);
                }
            }
        }
        last={...options};
    };
}
