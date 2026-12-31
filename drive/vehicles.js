import {Batch} from './architecture.js';

// Dimensions in metres. The roof endpoints, wheelbase and cabin profile are
// derived per body, so long vehicles use the same proportions for collisions.
export const vehicles=[
    ['City hatch','hatch',3.42,1.64,1.52,'#80b3b0'],
    ['Sport coupe','coupe',4.26,1.88,1.29,'#c74331'],
    ['Family sedan','sedan',4.68,1.83,1.45,'#bac9d0'],
    ['Estate','wagon',4.86,1.85,1.56,'#446657'],
    ['Beach wagon','wagon',4.55,1.82,1.52,'#d7ad59','surf'],
    ['Trail SUV','suv',4.85,1.96,1.91,'#546a56','rack'],
    ['Compact crossover','suv',4.23,1.79,1.67,'#4185a3'],
    ['Executive saloon','sedan',5.16,1.95,1.51,'#303541'],
    ['Yellow cab','sedan',4.93,1.89,1.55,'#ffb319','taxi'],
    ['Muscle car','coupe',4.89,1.94,1.37,'#4869ae','stripe'],
    ['Roadster','coupe',3.96,1.76,1.24,'#edc235','soft'],
    ['Small electric','hatch',3.79,1.75,1.58,'#f3f0e2','black'],
    ['Panel van','van',5.12,1.99,2.18,'#ece8dc'],
    ['Shuttle','van',5.46,2.04,2.26,'#375e86','shuttle'],
    ['Camper','van',4.98,1.97,2.39,'#48a79d','camper'],
    ['Contractor','van',5.33,1.95,2.15,'#d58a45','ladder'],
    ['Single cab','pickup',5.24,1.95,1.78,'#ac4830'],
    ['Crew cab','pickup',5.75,2.07,1.91,'#e7e5d7','crew'],
    ['Utility truck','pickup',5.38,1.99,1.87,'#dba934','tools'],
    ['Sport hatch','hatch',4.03,1.81,1.44,'#ec6441','wing'],
    ['Airport taxi','van',4.85,1.88,1.91,'#ffbb31','taxi'],
    ['Courier','box',5.94,2.08,2.84,'#803e32','parcel'],
    ['Bakery truck','box',6.41,2.17,3.01,'#f3d9b4','bread'],
    ['Moving truck','box',7.54,2.29,3.4,'#e2efe9','move'],
    ['City bus','bus',10.7,2.45,3.13,'#edebe5','red'],
    ['Neighborhood bus','bus',7.8,2.27,2.93,'#5d9bb5','blue'],
    ['School bus','bus',9.15,2.36,3.07,'#ffb51f','school'],
    ['Sightseeing coach','bus',11.35,2.48,3.48,'#384978','tour'],
    ['Flatbed','flat',6.47,2.14,2.24,'#508574'],
    ['Produce truck','flat',7.28,2.22,2.38,'#b95735','crates'],
    ['Service van','van',5.89,2.12,2.63,'#eaece5','service'],
    ['Fastback','coupe',4.61,1.91,1.4,'#783245','wing']
].map(([name,body,length,width,height,paint,trim])=>({name,body,length,width,height,paint,trim}));

const glass='#26394b',black='#1b2129',metal='#acb4b8',white='#fffae9';
const templates=new Map();
export function vehicleGeometry(id){
    if(templates.has(id))return templates.get(id);
    const {body,length,width,height:h,paint,trim}=vehicles[id];
    const lamps=[],m=new Batch(),l=length/2,w=width/2;
    const bus=body==='bus',truck=body==='box'||body==='flat',pickup=body==='pickup',van=body==='van';
    const tall=bus||truck||pickup||van||body==='suv';
    const r=bus?.465:truck?.404:tall?.363:.317;
    const belt=bus?1.32:truck?1.18:h*(tall?.58:.62);
    const top=truck?2.16:h;
    const box=(x,y,z,a,b,c,color)=>m.box(x,y,z,a,b,c,color);
    const sidePanel=(s,x,X,y,Y,z,color)=>m.quad([x,y,s*z],[X,y,s*z],[X,Y,s*z],[x,Y,s*z],color,s>0?.76:1);
    const end=(s,z,Z,y,Y,color)=>{
        const x=s*(l+.014);
        m.quad([x,y,z],[x,y,Z],[x,Y,Z],[x,Y,z],color);
    };
    box(0,.21,0,length,belt-.21,width,paint);
    box(0,.155,0,length+.06,.14,width+.03,black);
    const rear=truck?l-1.98:pickup?(trim==='crew'?-l*.3:.12):bus||van?-l:
        body==='coupe'?-l*.62:body==='sedan'?-l*.68:-l*.95;
    const front=bus?l:truck||van?l-.32:l*.58;
    const A=rear+(bus||van||truck?.06:body==='coupe'?.85:body==='sedan'?.62:.23);
    const B=front-(bus?.04:truck||van?.31:body==='coupe'?.82:.61);
    const W=w-(bus||truck?.04:.13);
    const cap=trim==='black'||trim==='soft'?black:trim==='camper'?white:paint;
    for(const s of [-1,1]){
        const a=s>0?front:rear,b=s>0?B:A;
        m.quad([a,belt,-w],[a,belt,w],[b,top,W],[b,top,-W],glass,s>0?1.32:.92);
        m.quad([rear,belt,w*s],[front,belt,w*s],[B,top,W*s],[A,top,W*s],glass);
        const panes=bus?Math.round(length/1.26):van?4:truck||body==='coupe'?1:2;
        for(let i=0;i<=panes;i++){
            const t=i/panes,x=rear+(front-rear)*t,X=A+(B-A)*t;
            m.quad([x-.045,belt,(w+.01)*s],[x+.045,belt,(w+.01)*s],
                [X+.045,top,(W+.01)*s],[X-.045,top,(W+.01)*s],cap);
        }
        if(s===1 && van && !['shuttle','taxi','camper'].includes(trim))
            box(-.91,belt,0,length-1.85,h-belt,width+.025,paint);
        sidePanel(s,-l,l,belt-.105,belt-.065,w+.019,metal);
        const axle=bus?.68:truck?.67:.65;
        for(const x of [-l*axle,l*axle]){
            const rim=(k,R)=>[x+Math.sin(k*Math.PI/5)*R,r+Math.cos(k*Math.PI/5)*R,s*(w+.034)];
            for(let k=0;k<10;k++){
                m.quad(rim(k,r),rim(k+1,r),rim(k+1,r*.59),rim(k,r*.59),black);
                const n=m.p.length/3;
                for(const v of [rim(k,r*.59),rim(k+1,r*.59),rim(k,0)])m.vertex(v,metal,k%2?.53:1);
                m.idx.push(n,n+1,n+2);
            }
        }
        lamps.push({side:s,start:m.c.length});
        end(-1,s*w*.42,s*w*.79,belt-.3,belt-.08,'#a52221');
        end(-1,s*w*.8,s*w*.96,belt-.3,belt-.08,'#673929');
        end(1,s*w*.8,s*w*.96,belt-.32,belt-.12,'#673929');
        end(1,s*w*.49,s*w*.78,belt-.32,belt-.12,white);
        box(front-.32,belt+.04,s*(w+.065),.21,.11,.17,black);
    }
    box((A+B)/2,top-.035,0,B-A,.075,W*2+.05,cap);
    end(1,-w*.45,w*.45,.37,belt-.09,black);
    end(-1,-.24,.24,.38,.54,white);
    if(bus){
        const stripe=trim==='red'?'#d94433':trim==='school'?black:white;
        box(0,.86,0,length+.06,.23,width+.04,stripe);
        box(-.55,h,0,3.2,.22,1.43,metal);
        end(1,-w*.72,w*.72,h-.34,h-.1,black);
        end(1,-w*.45,w*.45,h-.27,h-.17,'#ffae34');
    }
    if(body==='box'){
        box(-1,belt-.28,0,length-2,h-belt+.28,width+.12,paint);
        box(-1,h*.58,0,length-1.98,.32,width+.15,trim==='move'?'#25818d':trim==='bread'?'#a84832':'#edb744');
        end(-1,-w*.94,w*.94,belt,h-.08,metal);
        end(-1,-.026,.026,belt,h-.08,black);
    }
    if(pickup||body==='flat'){
        const x=(rear-l)/2;
        box(x,belt,0,l+rear,.025,width-.12,black);
        for(const s of [-1,1])box(x,belt,s*(w-.047),l+rear,.125,.095,paint);
        if(trim==='crates'||trim==='tools')for(let k=0;k<3;k++)box(x+(k-1)*.84,belt,0,.79,.64,1.58,trim==='tools'?metal:'#c48750');
    }
    if(trim==='taxi')box(0,h,0,.48,.19,.82,white);
    if(trim==='stripe')for(const s of [-1,1])box(l*.8,belt, .21*s,l*.39,.01,.19,white);
    if(trim==='wing')box(-l+.18,belt+.14,0,.24,.08,width,black);
    if(trim==='rack'||trim==='ladder'||trim==='surf'||trim==='camper'){
        for(const s of [-1,1])box(.7*s,h+.035,0,.12,.1,width-.17,black);
        if(trim!=='rack')box(-.2,h+.14,0,3.12,.13,trim==='camper'?1.5:.6,trim==='surf'?'#29a3ac':metal);
    }
    if(trim==='service')box(0,h,0,.28,.19,1.2,'#ff9825');
    // A small dark contact patch follows the grade underneath the chassis.
    m.quad([-l,.047,-w],[l,.047,-w],[l,.047,w],[-l,.047,w],'#302f35');
    const data=m.pack();
    data.lamps=lamps;
    templates.set(id,data);
    return data;
}

// Rotate local forward/side axes onto the lane, including longitudinal grade.
export function placeVehicle(out,offset,src,x,y,z,dx,dz,grade,camber=0){
    for(let i=0;i<src.length;i+=3){
        const t=src[i],w=src[i+2];
        out[offset++]=x+dx*t-dz*w;
        out[offset++]=y+src[i+1]+t*grade+w*camber;
        out[offset++]=z+dz*t+dx*w;
    }
}
