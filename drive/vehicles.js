import {Batch} from './architecture.js';
import {contact,placeVehicle} from './road-contact.js';
export {placeVehicle};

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

const glass='#54758b',black='#171e28',metal='#b5c3c9',white='#fffae9';
const templates=new Map();
const sides=[-1,1];

// The wheel wells are openings in the sill, with dark liners behind the
// tires. Local X runs from rear to nose. Only the wheels rotate at runtime.
function wheel(m,x,s,r,w,spokes,lod){
    const n=[16,10,8][lod];
    const ring=(radius,depth,color,brightness)=>{
        const start=m.p.length/3;
        for(let i=0;i<n;i++){
            const a=i*2*Math.PI/n;
            m.vertex([x+radius*Math.sin(a),r+radius*Math.cos(a),s*(w+depth)],color,
                brightness*(.78+.22*Math.cos(a)));
        }
        return start;
    };
    const join=(a,b)=>{
        for(let i=0;i<n;i++){
            const j=(i+1)%n;
            m.idx.push(a+i,a+j,b+j,a+i,b+j,b+i);
        }
    };
    if(lod===2){
        const tire=ring(r,.007,black,1);
        const hub=m.p.length/3;
        m.vertex([x,r,s*(w+.026)],metal);
        const rim=ring(r*.61,.021,'#6d7988',.8);
        join(tire,rim);
        for(let i=0;i<n;i++)m.idx.push(rim+i,rim+(i+1)%n,hub);
        return;
    }
    const tire=ring(r,-.005,'#171a22',1);
    join(ring(r,-.207,black,.7),tire);
    const lip=ring(r*.65,.017,'#262d36',1);
    join(tire,lip);
    const rim=ring(r*.644,.02,metal,1.35);
    join(lip,rim);
    const hub=m.p.length/3;
    m.vertex([x,r,s*(w+.021)],'#162234');
    const inner=lod?rim:ring(r*.557,.02,'#677482',1);
    if(!lod)join(rim,inner);
    for(let i=0;i<n;i++)m.idx.push(inner+i,inner+(i+1)%n,hub);
    for(let i=0;i<spokes;i++){
        const a=i*2*Math.PI/spokes;
        const p=(u,v)=>[x+r*(u*Math.sin(a)+v*Math.cos(a)),r+r*(u*Math.cos(a)-v*Math.sin(a)),s*(w+.025)];
        m.quad(p(.08,-.095),p(.08,.095),p(.6,.063),p(.6,-.063),metal,1.22);
    }
}

// One cached template per body and distance tier, shared by live traffic,
// vehicles on the curb, outdoor lots and the multilevel garages.
export function vehicleGeometry(id,lod=0){
    const key=lod*vehicles.length+id;
    if(templates.has(key))return templates.get(key);
    const {body,length,width,height:h,paint,trim}=vehicles[id];
    const lamps=[],m=new Batch(),l=length/2,w=width/2;
    const bus=body==='bus',truck=body==='box'||body==='flat',pickup=body==='pickup',van=body==='van';
    const tall=bus||truck||pickup||van||body==='suv';
    const coupe=body==='coupe',sedan=body==='sedan';
    const r=bus?.461:truck?.404:tall?.358:coupe?.314:.307;
    const axle=l*(bus?.68:truck?.67:pickup?.645:.615);
    const belt=bus?1.32:truck?1.18:Math.max(r*2+.141,h*(tall?.58:.635));
    const top=truck?2.16:h;
    const sill=tall?.246:.178, bevel=bus||truck?.078:coupe?.183:sedan?.151:.128;
    const edge=l-bevel,shoulder=belt-.089;
    const box=(...args)=>m.box(...args);
    const panel=(s,x,X,y,Y,z,color,light=1)=>m.quad([x,y,s*z],[X,y,s*z],[X,Y,s*z],[x,Y,s*z],color,light);
    const end=(s,z,Z,y,Y,color,depth=.014,light=1)=>{
        const x=s*(l+depth);
        m.quad([x,y,z],[x,y,Z],[x,Y,Z],[x,Y,z],color,light);
    };
    const rear=truck?l-1.98:pickup?(trim==='crew'?-l*.3:.12):bus||van?-edge:
        coupe?-l*.66:sedan?-l*.74:-edge+.055;
    const front=bus?edge:truck||van?l-.36:l*(coupe?.505:.568);
    const A=rear+(bus||van||truck?.055:coupe?.93:sedan?.69:pickup?.123:.285);
    const B=front-(bus?.04:truck||van?.31:coupe?.77:.647);
    const W=w-(bus||truck?.067:tall?.132:.206),base=w-.073;
    const cap=trim==='black'||trim==='soft'?black:trim==='camper'?white:paint;
    const arch=r+.043;
    const q=(...args)=>m.quad(...args);

    for(const s of sides){
        // Sills, wheel cutouts, folded belt line and shoulder highlights.
        const shade=s>0?.73:.97;
        const flank=(x,X)=>q([x,sill,s*w],[X,sill,s*w],[X,shoulder,s*w],[x,shoulder,s*w],paint,shade,null,.54);
        if(lod===2)flank(-edge,edge);
        else{
            flank(-edge,-axle-arch);flank(-axle+arch,axle-arch);flank(axle+arch,edge);
            for(const x of [-axle,axle]){
                const n=lod?6:10;
                let prev=[x-arch,sill,s*w];
                for(let i=0;i<=n+1;i++){
                    const a=Math.PI*i/n;
                    const p=i>n?[x+arch,sill,s*w]:[x-arch*Math.cos(a),r+arch*Math.sin(a),s*w];
                    if(i && i<=n)q(prev,p,[p[0],shoulder,s*w],[prev[0],shoulder,s*w],paint,shade,null,.79);
                    q(prev,p,[p[0],p[1],s*(w-.22)],[prev[0],prev[1],s*(w-.22)],black,.55);
                    prev=p;
                }
                panel(s,x-arch,x+arch,sill,r+arch,w-.225,black,.4);
            }
        }
        q([-edge,shoulder,s*w],[edge,shoulder,s*w],[edge,belt,s*base],[-edge,belt,s*base],paint,1.36,null,.78);
        panel(s,-axle+arch,axle-arch,sill-.022,sill+.049,w+.003,tall?black:paint,.53);
        const a=s>0?front:rear,b=s>0?B:A;
        const lid=s>0?edge:-edge;
        const lip=belt-(s>0&&!tall?(coupe?.108:.077):.039);
        // Full-width upper body with a slight crown and clipped corners.
        q([a,belt,-base],[a,belt,base],[lid,belt,base],[lid,belt,-base],paint,1.13);
        q([lid,belt,-base],[lid,belt,base],[s*l,lip,w-bevel],[s*l,lip,-w+bevel],paint,1.08,null,1.22);
        q([s*l,sill,-w+bevel],[s*l,sill,w-bevel],[s*l,lip,w-bevel],[s*l,lip,-w+bevel],paint,.89,null,.56);
        for(const t of sides){
            q([lid,sill,t*w],[s*l,sill,t*(w-bevel)],[s*l,lip,t*(w-bevel)],[lid,shoulder,t*w],paint,.84,null,.51);
            q([lid,shoulder,t*w],[s*l,lip,t*(w-bevel)],[s*l,lip,t*(w-bevel)],[lid,belt,t*base],paint,1.09);
        }
        // Windshield, rear screen and divided side glass. Sky reflections
        // use vertex gradients so they still read at a street's length.
        const cargo=van && !['shuttle','taxi','camper'].includes(trim);
        const solid=s<0 && (truck||cargo);
        q([a,belt,-base],[a,belt,base],[b,top-.061,W],[b,top-.061,-W],
            solid?paint:glass,solid?.86:s>0?1.17:.96,null,solid?.8:.21);
        if(!solid && lod!==2){
            const pt=(t,u)=>[a+(b-a)*t+s*.006,belt+(top-.061-belt)*t,u*(base+(W-base)*t)];
            q(pt(.88,-1),pt(.88,1),pt(.99,1),pt(.99,-1),glass,.59);
            if(!lod){
                q(pt(.14,-.94),pt(.14,.94),pt(.17,.94),pt(.17,-.94),glass,.31);
                if(s<0)q(pt(.13,-.23),pt(.13,.23),pt(.19,.23),pt(.19,-.23),'#dc2731');
                else q(pt(.91,-.086),pt(.91,.086),pt(.78,.086),pt(.78,-.086),black);
            }
            for(const t of sides){
                q([a+s*.004,belt,t*base],[a+s*.004,belt,t*(base-.063)],
                    [b+s*.004,top-.061,t*(W-.056)],[b+s*.004,top-.061,t*W],cap,.94);
            }
        }
        const panes=bus?Math.round(length/1.26):van?4:truck||coupe||pickup&&trim!=='crew'?1:2;
        const point=(t,high,offset=0)=>high?[A+(B-A)*t,top-.061,s*(W+offset)]:
            [rear+(front-rear)*t,belt,s*(base+offset)];
        for(let i=0;i<panes;i++){
            const closed=cargo && i<panes-1;
            const p=i/panes,u=(i+1)/panes;
            q(point(p,0),point(u,0),point(u,1),point(p,1),closed?paint:glass,closed?shade:.82,null,closed?.97:.17);
            if(i && !lod && !bus){
                const x=point(p,0)[0];
                panel(s,x-.007,x+.007,sill+.05,shoulder,w+.004,paint,.21);
            }
            if(!lod && !bus && !closed){
                const x=point(p,0)[0]+.207;
                panel(s,x-.093,x+.093,shoulder-.095,shoulder-.059,w+.008,metal,.8);
            }
        }
        for(let i=0;i<=panes;i++){
            const u=i/panes,bar=(i===0||i===panes?.054:.04)/Math.max(1,B-A);
            q(point(u-bar,0,.009),point(u+bar,0,.009),point(u+bar,1,.009),point(u-bar,1,.009),
                i===0||i===panes||cargo?cap:black,shade);
        }
        if(lod!==2){
            panel(s,-edge,edge,shoulder-.028,shoulder-.005,w+.006,metal,shade);
            box(front-.233,belt+.044,s*(w+.043),.185,.104,.195,black);
            box(front-.218,belt+.091,s*(w+.078),.157,.081,.176,paint);
        }
    }
    box((A+B)/2,top-.062,0,B-A+.07,.066,W*2+.051,cap);
    // Radiator, bumper apertures, plate surrounds and running lights.
    const head=belt-(tall?.345:.247),tail=belt-(tall?.318:.228);
    const endWidth=w-bevel;
    end(1,-endWidth*.53,endWidth*.53,head-.054,head+.121,black);
    end(1,-endWidth*.9,endWidth*.9,sill+.037,sill+.151,black);
    end(-1,-endWidth,endWidth,sill,sill+.123,black);
    end(-1,-.28,.28,sill+.148,sill+.333,black);
    end(-1,-.238,.238,sill+.162,sill+.307,white,.019);
    if(lod!==2){
        for(const s of sides){
            const edgeLight=(face,y,Y,color)=>{
                const p=(u,v)=>[face*(l-bevel*u+.006),v,s*(endWidth+bevel*u+.006)];
                q(p(0,y),p(.93,y+.022),p(.93,Y-.012),p(0,Y),color,.74);
            };
            edgeLight(1,head,head+.13,'#ffb251');
            edgeLight(-1,tail,tail+.141,'#ca2330');
            const z=s*endWidth;
            end(1,z*.52,z*.535,sill+.03,sill+.17,paint,.022);
            end(1,z*.64,z*.83,sill+.092,sill+.121,'#c7e4f1',.025);
            end(-1,z*.69,z*.94,sill+.172,sill+.202,'#ba2724',.025);
        }
        end(1,-.218,.218,sill+.08,sill+.202,'#dbdedb',.025);
        end(1,-.162,.162,sill+.119,sill+.157,'#516178',.03);
        for(let i=0;i<3;i++)end(1,-endWidth*.47,endWidth*.47,head-.019+i*.047,head-.007+i*.047,metal,.019,.55);
        end(1,-.052,.052,head,head+.071,metal,.024);
        end(-1,-.159,.159,sill+.21,sill+.25,'#41526c',.024);
        end(-1,-.046,.046,tail+.024,tail+.086,metal,.02);
        for(const s of sides)box(s*(l-.048),sill-.02,0,.14,.064,width-.18,black);
    }
    for(const s of sides){
        const e=(face,u,v,y,Y,color,depth)=>end(face,s*u*endWidth,s*v*endWidth,y,Y,color,depth);
        e(1,.48,1.003,head-.026,head+.158,black,.016);
        e(-1,.426,1.001,tail-.024,tail+.173,'#541b28',.016);
        if(!lod){
            e(1,.56,.88,head+.095,head+.133,'#a4d5fb',.022);
            e(-1,.52,.86,tail+.005,tail+.035,'#ffb1a3',.023);
            e(-1,.59,.78,sill+.026,sill+.087,metal,.024);
            e(-1,.61,.76,sill+.04,sill+.073,black,.028);
        }
        lamps.push({side:s,start:m.c.length});
        e(-1,.47,.86,tail+.046,tail+.144,'#de2835',.022);
        e(-1,.88,.978,tail+.012,tail+.14,'#92392a',.022);
        e(1,.89,.977,head+.004,head+.13,'#c5722d',.022);
        e(1,.54,.87,head+.002,head+.09,white,.022);
    }
    if(bus){
        const stripe=trim==='red'?'#d94433':trim==='school'?black:white;
        for(const s of sides)panel(s,-edge,edge,.91,1.108,w+.015,stripe);
        box(-.55,h,0,3.2,.22,1.43,metal);
        box(edge-.023,h-.35,0,.146,.26,width-.29,black);
        box(edge+.061,h-.28,0,.026,.097,width*.46,'#ffae34');
    }
    if(body==='box'){
        box(-1,belt-.28,0,length-2,h-belt+.28,width+.12,paint);
        box(-1,h*.58,0,length-1.98,.32,width+.15,trim==='move'?'#25818d':trim==='bread'?'#a84832':'#edb744');
        end(-1,-w*.94,w*.94,belt,h-.08,metal,.018);
        end(-1,-.026,.026,belt,h-.08,black,.023);
    }
    if(pickup||body==='flat'){
        const x=(rear-l)/2;
        box(x,belt,0,l+rear,.025,width-.12,black);
        for(const s of [-1,1])box(x,belt,s*(w-.047),l+rear,.125,.095,paint);
        if(trim==='crates'||trim==='tools')for(let k=0;k<3;k++)box(x+(k-1)*.84,belt,0,.79,.64,1.58,trim==='tools'?metal:'#c48750');
    }
    if(trim==='taxi'){
        box(0,h,0,.48,.157,.76,white);
        box(0,h+.155,0,.498,.037,.79,black);
        for(const s of sides)for(let i=-6;i<=6;i++)
            panel(s,i*.136,i*.136+.128,shoulder-.19,shoulder-.106,w+.013,i%2?black:white);
    }
    if(trim==='stripe')for(const s of [-1,1])box(l*.8,belt, .21*s,l*.39,.01,.19,white);
    if(trim==='wing'){
        const y=body==='hatch'?h-.04:belt;
        for(const s of sides)box(-l+.202,y-.027,w*.73*s,.12,.166,.046,black);
        box(-l+.18,y+.13,0,.232,.057,width-.117,cap);
    }
    if(trim==='rack'||trim==='ladder'||trim==='surf'||trim==='camper'){
        for(const s of [-1,1])box(.7*s,h+.035,0,.12,.1,width-.17,black);
        if(trim!=='rack')box(-.2,h+.14,0,3.12,.13,trim==='camper'?1.5:.6,trim==='surf'?'#29a3ac':metal);
    }
    if(trim==='service')box(0,h,0,.28,.19,1.2,'#ff9825');
    // Keep wheels last so they can be animated independently within the
    // same vertex buffer as the body. The contact patch stays under the chassis.
    box(0,.14,0,length-.24,.143,width-.47,black);
    q([-edge,.03,-w+.07],[edge,.03,-w+.07],[edge,.03,w-.07],[-edge,.03,w-.07],'#302f35');
    const wheels=[];
    for(const x of [-axle,axle])for(const side of sides){
        wheels.push({start:m.p.length,x,side});
        wheel(m,x,side,r,w,5+id%4,lod);
    }
    const data={...m.pack(),lamps,wheels,axle,track:w-.106,radius:r};
    templates.set(key,data);
    return data;
}

export function parkedCar(mesh,id,x,z,dx,dz,height,lod){
    const model=vehicleGeometry(id,lod);
    const {y,grade,camber,tires}=contact({x,z,dx,dz},model,height);
    const offset=mesh.p.length;
    placeVehicle(mesh.p,offset,model.position,x,y,z,dx,dz,grade,camber,model,tires);
    mesh.c.push(...model.color);
    mesh.uv.push(...model.uv);
    for(const n of model.index)mesh.idx.push(offset/3+n);
    return y;
}
