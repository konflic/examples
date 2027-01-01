import {Batch} from './architecture.js';
import {stationNames} from './cities.js';
import {knock} from './damage.js';
import {cell,key,random} from './roads.js';
import {woodland} from './track-woods.js';

const ink='#152338',metal='#5c7080',silver='#a7bccb',white='#fffced',orange='#ff7028';
const blue='#58e2ff',gold='#ffd651',mint='#55efbf';
const tau=2*Math.PI,wetZ=-75,dryZ=145,padX=120,padRadius=69;
const eightX=114,eightZ=55;
export const eightHalfWidth=5.5;
const eightHeading=t=>Math.atan2(eightX*Math.cos(t),-2*eightZ*Math.cos(2*t));
export function eightPoint(t,offset=0){
    const heading=eightHeading(t);
    return [eightX*Math.sin(t)+offset*Math.cos(heading),-250+eightZ*Math.sin(2*t)+offset*Math.sin(heading)];
}
const lanes=[-180,-92,0,80].map((x,i)=>({
    name:stationNames[i],spawn:[x,275,0],color:[orange,gold,mint,blue][i],
    // Let the driver start a 25 mph slide clear of the skidpad gantry.
    approach:i===3?14:30
}));
// The figure eight starts on the crossing, clear of gantries and cabins.
export const stations=[...lanes,{
    name:stationNames[4],spawn:[...eightPoint(0),eightHeading(0)],color:gold
}];
// Scoring and geometry reference the same longitudinal gates and offsets.
export const slalom=Array.from({length:12},(_,i)=>[215-i*18,i%2?-1:1]);
export const gates=[[215,0],[207.5,0],[200,0],[170,3.5],[157.5,3.5],[145,3.5],
    [120,0],[110,0],[100,0],[90,0]];
export const wetPad=(x,z)=>(x-padX)**2+(z-wetZ)**2<=padRadius**2;
export function guideX(index,z){
    const x=stations[index].spawn[0];
    if(index===1 && z<=224 && z>=8)return x+2.25*Math.cos(Math.PI*(215-z)/18);
    if(index!==2 || z>200 || z<120)return x;
    if(z>=170)return 1.75*(1+Math.cos(Math.PI*(z-170)/30));
    if(z>=145)return 3.5;
    return 1.75*(1-Math.cos(Math.PI*(z-120)/25));
}

// One sheet for the overhead station signs, distance boards and service
// buildings. Leave the lower-right corner blank for Batch's vertex colours.
function signs(){
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=2048;
    const c=canvas.getContext('2d'),uv={};
    const fill=(x,z,w,d,color)=>{c.fillStyle=color;c.fillRect(x,z,w,d);};
    fill(0,0,2048,2048,'white');
    c.textAlign='center';c.textBaseline='middle';
    function text(words,x,y,w,size,color=white){
        c.fillStyle=color;c.font='italic 900 '+size+'px Arial, sans-serif';
        c.fillText(words,x,y,w);
    }
    function panel(id,x,y,w,h,color,paint){
        uv[id]=[(x+2)/2048,1-(y+h-2)/2048,(x+w-2)/2048,1-(y+2)/2048];
        c.save();c.translate(x,y);
        fill(0,0,w,h,color);paint(w,h);c.restore();
    }
    for(const [i,{name,color}] of lanes.entries()){
        panel(name,0,i*196,1400,188,ink,()=>{
            fill(0,0,244,188,color);
            text('0'+(i+1),116,100,203,158,ink);
            text(name.toUpperCase(),753,99,921,138);
            for(let j=0;j<4;j++)for(let k=0;k<4;k++)
                if((j+k)%2===0)fill(1240+j*35,24+k*35,35,35,color);
        });
    }
    for(const [i,title] of ['BAY DRIVE','60 MPH','BRAKE','FINISH'].entries()){
        panel(title,1410,i*196,632,188,i?orange:ink,()=>text(title,316,100,592,152,i?ink:white));
    }
    for(let i=1;i<=12;i++){
        const d=i*50;
        panel(d,(i-1)%6*340,786+Math.floor((i-1)/6)*170,332,162,d===150?orange:white,()=>{
            text(d+' m',166,88,296,115,ink);
        });
    }
    for(const [i,title] of ['DRY','WET','40 m','18 m'].entries())
        panel(title,i*508,1136,500,162,[orange,blue,white,gold][i],()=>text(title,250,86,450,132,ink));
    panel('bay',0,1312,900,464,metal,(w,h)=>{
        for(let i=0;i<h;i+=24)fill(0,i,w,20,silver);
        for(let i=0;i<6;i++){
            fill(13+i*148,142,134,96,ink);fill(21+i*148,152,118,36,'#416077');
        }
        fill(0,h-18,w,18,ink);
    });
    panel('office',912,1312,1128,464,ink,()=>{
        for(let i=0;i<12;i++){
            fill(5+i*94,8,84,446,i%4?'#35536a':'#43677e');
            fill(5+i*94,8,84,164,i%4?'#7492a5':'#88a4b8');
            fill(5+i*94,228,84,8,ink);
        }
    });
    panel('title',0,1792,1800,232,ink,()=>{
        text('PROVING GROUND',920,120,1390,170);
        c.transform(1,0,-.32,1,0,0);
        for(const x of [92,1700])for(let i=0;i<3;i++)fill(x+i*46,0,30,232,orange);
    });
    panel('8',1812,1792,228,148,gold,()=>text('8',114,78,180,132,ink));
    return {canvas,uv};
}

// The circular pads share seams with square openings in the main pavement.
// A duplicate ring gives the wet surface a sharp edge at the grip change.
function asphalt(){
    const m=new Batch();
    const tile=(x,z,X,Z,shade=1)=>m.quad([x,2,Z],[X,2,Z],[X,2,z],[x,2,z],
        '#f6f7ff',shade,[x/17,-Z/17,X/17,-z/17]);
    const cuts=[-220,-189,-185,-182,-181,-179,-178,-175,-171,-104,-100,-84,-80,-12,-8,12,16,50];
    const tone=[1,.94,.87,.74,.91,.74,.87,.94,1,.96,.85,.96,1,.96,.86,.96,1];
    for(let j=0;j<tone.length;j++)tile(cuts[j],-360,cuts[j+1],360,tone[j]);
    tile(190,-360,220,360);
    tile(50,-360,190,wetZ-70);tile(50,wetZ+70,190,dryZ-70);tile(50,dryZ+70,190,360);
    for(const z of [dryZ,wetZ]){
        const wet=z===wetZ;
        for(let i=0;i<=144;i++){
            const t=i*tau/144,a=Math.cos(t),b=Math.sin(t),n=m.p.length/3;
            const edge=70/Math.max(Math.abs(a),Math.abs(b));
            const section=[[0,.94],[35,.93],[38,.74],[42,.74],[45,.93],[padRadius,.94],[padRadius,1],[edge,1]];
            for(const [j,[r,shade]] of section.entries()){
                const x=padX+r*a,Z=z+r*b;
                m.vertex([x,2,Z],wet&&j<6?'#90d9ff':'#f6f7ff',shade,x/17,-Z/17);
            }
            if(i)for(let k=n;k<n+section.length-1;k++){
                if(k===n+5)continue;
                const j=k-section.length;
                if(k!==n)m.idx.push(j,j+1,k);
                m.idx.push(k,j+1,k+1);
            }
        }
    }
    return {...m.pack(),pavement:true};
}

// Cones use the same local collisions and knock-down animation as street
// props. Restore the original ranges when the driver repeats a test.
function cones(roads){
    const tiles=new Map();
    roads.coneHits=0;
    roads.knock=(tile,item,dx,dz,speed)=>{
        if(item.hit)return;
        roads.coneHits++;
        if(tile.mesh)knock(tile,item,dx,dz,speed);
        else item.hit=true;
    };
    function cone(x,z){
        const id=key(cell(x),cell(z));
        if(!tiles.has(id)){
            const tile={m:new Batch(),items:new Map(),walls:[],obstacles:[],moving:[],ranges:[]};
            roads.solids.set(id,tile);tiles.set(id,tile);
        }
        const tile=tiles.get(id),m=tile.m,start=m.p.length,k=tile.obstacles.length;
        m.box(x,2,z,.42,.055,.42,ink);
        const point=(i,h)=>[x+(.17-h*.18)*Math.cos(i*tau/8),2+h,z+(.17-h*.18)*Math.sin(i*tau/8)];
        const bands=[.055,.27,.39,.55,.65,.79];
        for(let j=0;j<bands.length-1;j++){
            const a=bands[j],b=bands[j+1];
            for(let i=0;i<8;i++)
                m.quad(point(i,a),point(i+1,a),point(i+1,b),point(i,b),
                    j%2?white:'#ff6015',.89+.31*Math.cos(i*tau/8+.4));
        }
        tile.obstacles.push(x,z,x,z,.19);
        tile.items.set(k,{kind:'cone',x,y:2,z,k,start,end:m.p.length,range:tile.ranges.length});
        tile.ranges.push(x-.21,2,z-.21,x+.21,2.8,z+.21);
    }
    function pack(){
        return Array.from(tiles.values(),tile=>{
            const data=tile.m.pack();
            delete tile.m;
            tile.obstacles=new Float32Array(tile.obstacles);
            const rest=tile.obstacles.slice(),source=data.position.slice(),bounds=tile.ranges.slice();
            tile.reset=()=>{
                if(!Array.from(tile.items.values()).some(item=>item.hit))return;
                tile.moving.length=0;tile.obstacles.set(rest);
                tile.ranges=bounds.slice();
                for(const item of tile.items.values())item.hit=false;
                data.position.set(source);
                if(tile.mesh){
                    const g=tile.mesh.geometry;
                    g.computeBoundingBox();g.computeBoundingSphere();
                    g.attributes.position.clearUpdateRanges();
                    g.attributes.position.needsUpdate=true;
                }
            };
            data.bind=mesh=>{
                tile.mesh=mesh;
                mesh.geometry.computeBoundingBox();
            };
            return data;
        });
    }
    roads.resetCones=()=>{
        roads.coneHits=0;
        for(const tile of tiles.values())tile.reset();
    };
    return {cone,pack};
}

function markers(m,roads,uv){
    const fill=(x,z,w,d,color,y=2.014,id)=>m.quad([x-w/2,y,z+d/2],[x+w/2,y,z+d/2],
        [x+w/2,y,z-d/2],[x-w/2,y,z-d/2],color,1,uv[id]);
    function line(x,z,X,Z,width,color,y=2.018){
        const scale=width*.5/Math.hypot(X-x,Z-z),dx=(Z-z)*scale,dz=(x-X)*scale;
        m.quad([x-dx,y,z-dz],[X-dx,y,Z-dz],[X+dx,y,Z+dz],[x+dx,y,z+dz],color);
    }
    function arrow(x,z,a,color){
        const dx=Math.cos(a),dz=Math.sin(a);
        for(const s of [-1,1])line(x,z,x+s*dx*1.1-dz*1.3,z+s*dz*1.1+dx*1.3,.33,color,2.025);
    }
    function sign(id,x,y,z,w,h,side=1){
        const a=x-side*w/2,b=x+side*w/2;
        m.quad([a,y,z],[b,y,z],[b,y+h,z],[a,y+h,z],'white',1,uv[id]);
    }
    const solid=(x,z,X,Z,r)=>roads.barrier(x,z,X,Z,r,2);
    function board(x,z,id,w,h){
        m.box(x,2,z,.17,1.1,.17,metal);
        m.box(x,3,z,w+.14,h+.14,.26,ink);
        sign(id,x,3.07,z+.14,w,h);
        sign(id,x,3.07,z-.14,w,h,-1);
        solid(x-w/2,z,x+w/2,z,.13);
    }
    return {fill,line,arrow,sign,solid,board};
}

function station(m,paint,{name,spawn:[x,z],color,approach}){
    const {fill,line,arrow,solid,sign}=paint,Z=z-approach;
    for(const side of [-1,1]){
        const a=x+side*9;
        // A wide, protected portal. All posts have physical footprints.
        solid(a,Z-.74,a,Z+.74,.79);
        fill(a+.55,Z+.7,2.9,3.7,'#393944',2.006);
        m.box(a,2,Z,1.52,1.13,3,ink);
        m.box(a,3.13,Z,1.59,.23,3.05,color);
        m.box(a,3.36,Z,1.03,5.08,1.37,metal);
        for(const p of [-1,1]){
            m.box(a,3.37,Z+.72*p,.19,4.98,.12,color);
            m.box(a,3.54,Z+.74*p,.071,4.63,.13,white);
        }
        m.box(a,7.88,Z,1.24,.6,1.55,ink);
        fill(x+side*1.77,z,.17,5.8,white);
        fill(x+side*1.47,z-2.82,.7,.17,white,2.017);
        fill(x+side*5.7,Z/2+z/2+3,.16,approach+9,white);
        fill(x+side*6.22,Z/2+z/2+3,.52,approach+9,color);
        for(let j=0;j*2.7<approach+6;j++){
            const t=z+6-j*2.7;
            line(x+6.85*side,t,a-.54*side,t-1.6,.33,white);
        }
    }
    m.box(x,8.43,Z,20,2.69,1.43,ink);
    m.quad([x-10,8.43,Z-.72],[x+10,8.43,Z-.72],[x+10,8.43,Z+.72],[x-10,8.43,Z+.72],ink);
    m.box(x,8.33,Z,20,.14,1.49,color);
    m.box(x,11.12,Z,20,.13,1.53,silver);
    sign(name,x,8.47,Z+.74,19.92,2.59);
    sign(name,x,8.47,Z-.74,19.92,2.59,-1);
    fill(x,z-5,11.2,.36,color);
    for(let n=0;n<3;n++)arrow(x,z-Math.min(10,approach-7)-n*2,0,color);
    for(let n=0;n<24;n++)for(let j=0;j<2;j++)
        fill(x+(n-11.5)*.45,Z+1+j*.45,.45,.45,(n+j)%2?white:ink);
    // Station pennants stand clear of all approaches and the return apron.
    for(let j=0;j<3;j++){
        const X=x+13+j*3.4,q=Z+5;
        m.box(X,2,q,.52,.33,.52,ink);
        m.box(X,2.33,q,.16,7.67-j*.6,.16,silver);
        solid(X,q,X,q,.26);
        for(let k=0;k<4;k++){
            const p=t=>[X+.8*t,10-j*.6-.18*Math.sin(t*1.5),q+.32*Math.sin(t*2)];
            const a=p(k),b=p(k+1);
            m.quad(a,b,[b[0],b[1]-1.86,b[2]],[a[0],a[1]-1.86,a[2]],k?color:ink,k%2?.88:1);
        }
    }
    for(let j=0;j<2;j++)fill(x+(j-.5)*8,z+14,6,2.7,white,2.021,'BAY DRIVE');
}

function runway({fill,line,board}){
    const x=stations[0].spawn[0];
    for(const side of [-1,1]){
        fill(x+side*5.7,-40,.18,570,white);
        fill(x+side*6.22,-40,.52,570,orange);
        for(let d=40;d<=600;d+=10){
            const z=275-d;
            fill(x+side*4.8,z,d%50?1.15:1.55,d%50?.18:.44,white);
            if(!(d%50))board(x+side*10.4,z,d,3.1,1.5);
        }
        board(x+side*10.4,143,'60 MPH',4.6,1.39);
        board(x+side*10.4,130,'BRAKE',4.6,1.39);
        for(let z=218;z>=-310;z-=50)fill(x+side*2.35,z,.12,4,white);
        for(let j=0;j<9;j++)line(x+side*.3,-328-j*3,x+side*6,-331-j*3,.8,orange);
    }
    for(const z of [174,164,154,144,134])fill(x,z,7.5,.19,white);
    fill(x,125,11,.83,orange);fill(x,128,6,3.5,white,2.019,'BRAKE');
    fill(x,-325,11,.56,white);
    board(x,-359.5,'FINISH',11,3.2);
}

function handling({fill,line,arrow,board},cone){
    const sx=stations[1].spawn[0];
    for(const [z,side] of slalom){
        cone(sx,z);
        fill(sx,z,.84,.84,gold);
        arrow(sx+side*2.25,z,0,gold);
    }
    for(let d=-15;d<213;d+=3)
        if((d+18)%18>=3 && (d+18)%18<15)
            line(guideX(1,215-d),215-d,guideX(1,215-d-1.9),215-d-1.9,.22,gold);
    for(const side of [-1,1]){
        fill(sx+7.5*side,117,.2,238,white);
        for(const [z] of slalom)fill(sx+7.96*side,z,.65,6,gold);
        board(sx+10.5*side,215,'18 m',3.3,1.25);
    }
    // A 125 m double lane change. Solid white borders mark the three
    // measured gates. The connecting sections leave room for turn-in.
    for(const [i,[z,x]] of gates.entries()){
        const [Z,nextX]=gates[i+1]||[];
        for(const side of [-1,1]){
            const a=x+side*1.85;
            cone(a,z);
            if(nextX===x){
                fill(a,(z+Z)/2,.13,z-Z,white);
                fill(a+side*.42,(z+Z)/2,.42,z-Z,mint);
            }
        }
    }
    const shift=z=>guideX(2,z);
    for(let z=236;z>75;z-=4)line(shift(z),z,shift(z-2.5),z-2.5,.22,mint);
    for(const z of [224,185,132,84])arrow(shift(z),z,Math.atan2(shift(z-1)-shift(z+1),2),mint);
    for(const [x,z] of [[sx,0],[0,74]]){
        fill(x,z,9,.54,white);
        for(const side of [-1,1])board(x+side*7.5,z,'FINISH',4.1,1.23);
    }
}

function skidpads({fill,line,arrow,board}){
    const x=padX;
    for(const z of [dryZ,wetZ]){
        const wet=z===wetZ,accent=wet?blue:orange,title=wet?'WET':'DRY';
        for(const r of [20,36,40,44,60,padRadius]){
            for(let i=0;i<180;i++){
                if((r===40||r===20||r===60)&&i%4>1)continue;
                const point=j=>[x+r*Math.cos(j*tau/180),z+r*Math.sin(j*tau/180)];
                line(...point(i),...point(i+1),r===padRadius?.82:r===40?.32:.18,r===padRadius||r===40?accent:white);
            }
        }
        for(let i=0;i<16;i++){
            const t=i*tau/16,a=Math.cos(t),b=Math.sin(t);
            line(x+36*a,z+36*b,x+33*a,z+33*b,.49,accent);
            arrow(x+40*a,z+40*b,t+Math.PI,accent);
        }
        fill(x,z,24,8,white,2.021,title);
        fill(x,z+7,12,4,white,2.021,'40 m');
        // Keep the entry and the runoff outside the 40 m line clear.
        board(x-padRadius-5,z+62,title,7,2.29);
    }
    const {spawn:[entry,start],approach}=stations[3];
    for(let z=start-approach-7;z>160;z-=5)line(entry,z,entry,z-2.4,.22,blue,2.023);
    // An open figure eight on the north apron. The crossing is painted
    // only, so it remains clear when practising linked slides.
    for(let j=0;j<360;j++){
        const a=j*tau/360,b=(j+1)*tau/360;
        if(j%180>=5 && j%180<175)for(const offset of [-eightHalfWidth,eightHalfWidth]){
            const edge=Math.abs(j%180-90)<47;
            line(...eightPoint(a,offset),...eightPoint(b,offset),edge?.85:.32,edge&&j%6<3?orange:white);
        }
        if(j%3!==0)line(...eightPoint(a),...eightPoint(b),.31,gold);
    }
    for(const side of [-1,1])board(36*side,-176,'8',3,2);
}

function perimeter(m,{solid,line}){
    for(const [x,z,dx,dz,length] of [[-220,-360,1,0,440],[220,-360,0,1,720],
        [220,360,-1,0,440],[-220,360,0,-1,720]]){
        const point=(t,d=0)=>[x+t*dx-d*dz,z+t*dz+d*dx];
        const box=(t,d,y,w,h,r,c)=>{
            const [a,b]=point(t,d);
            m.box(a,y,b,w,h,r,c,dx,dz);
        };
        solid(x,z,...point(length),.36);
        for(let i=0;i<length;i+=8){
            box(i+4,0,1.9,8,1.16,.71,i%32<16?white:orange);
            box(i+4,0,3.06,8,.16,.71,silver);
            box(i,0,3.22,.1,2.1,.14,metal);
            if(i%80!==0)continue;
            // Floodlight clusters outside the safety fence.
            box(i,-2.1,1.8,.4,16,.4,metal);
            box(i,-2.1,17.4,4.2,1.6,.33,ink);
            for(let j=-2;j<=2;j++)box(i+.8*j,-1.88,17.55,.65,1.24,.16,'#fff5cf');
        }
        for(const y of [3.77,4.55,5.25])box(length/2,0,y,length,.045,.045,metal);
        line(...point(0,2.5),...point(length,2.5),.19,white);
        line(...point(0,4),...point(length,4),.15,gold);
    }
}

function buildings(m,paint){
    const {sign,solid,fill}=paint;
    // Control cabins are set back between the stations, with a matching
    // kerb and rail so drivers can see their footprint from any approach.
    for(const {spawn:[x,start],color,approach} of lanes){
        const a=x-23,z=start-approach-3;
        fill(a,z,15.2,11.3,'#484854',2.006);
        fill(a,z,14,10,'#8e98a3');
        for(const s of [-1,1]){
            solid(a-6.7,z+s*4.7,a+6.7,z+s*4.7,.3);
            solid(a+s*6.7,z-4.7,a+s*6.7,z+4.7,.3);
            m.box(a,2,z+s*4.7,14,.62,.56,ink);
            m.box(a+s*6.7,2,z,.56,.62,9.4,ink);
        }
        m.box(a,2,z,12,4.5,8,silver);
        m.box(a,6.52,z,13,.4,9,white);
        m.box(a,6.92,z,11,3.25,7,'#305975');
        m.box(a,10.17,z,13,.6,9,white);
        m.box(a,10.71,z,13.07,.33,9.07,color);
        for(const s of [-1,1]){
            sign('bay',a,2.04,z+s*4.02,8,3.97,s);
            sign('office',a,6.95,z+s*3.53,10.88,3.16,s);
        }
        for(let j=-2;j<=2;j++)m.box(a,6.95,z+1.4*j,11.1,3.18,.08,metal);
        m.box(a,11.04,z,9,2.5,.4,ink);
        sign('BAY DRIVE',a,11.14,z+.24,8.7,2.29);
        sign('BAY DRIVE',a,11.14,z-.24,8.7,2.29,-1);
        for(let j=0;j<3;j++)m.box(a+4-j*1.1,11.04,z-2,.11,4+j*1.1,.11,silver);
    }
    for(const side of [-1,1]){
        const z=side*381;
        // Garage blocks under a continuous cantilevered observation deck.
        for(let n=-10;n<10;n++){
            const x=n*18+9;
            m.box(x,1.88,z,17.99,7,18,silver);
            m.box(x,8.88,z,18,.48,21,ink);
            m.box(x,9.36,z,18,4,16,metal);
            m.box(x,13.36,z,18,.81,19,white);
            m.box(x,14.17,z,18,.4,19,orange);
            sign('office',x,9.38,z-side*8.01,17.75,3.96,-side);
            sign('bay',x,2,z-side*9.01,11.7,6.15,-side);
            if(n%4===0 && n!==0){
                for(let j=0;j<3;j++){
                    m.box(x,14.57+j*4,z,15,3.7,12,metal);
                    sign('office',x,14.59+j*4,z-side*6.01,14.82,3.63,-side);
                    m.box(x,18.27+j*4,z,16,.3,14,white);
                }
                m.box(x,26.57,z,16,3.88,2,ink);
                sign('BAY DRIVE',x,26.65,z-side*1.03,15.8,3.65,-side);
            }
        }
        m.box(0,14.57,z,48,6.34,2,ink);
        sign('title',0,14.61,z-side*1.03,47.96,6.21,-side);
    }
}

function hills(){
    const m=new Batch(),rng=random(45931);
    // Flat strips carry the outbuildings and groves. Relief starts beyond
    // their furthest edge and cannot intrude through the tarmac.
    let last;
    for(let i=-16;i<=16;i++){
        const row=[],x=i*80;
        for(let j=-18;j<=18;j++){
            const z=j*80,r=Math.max(Math.abs(x)-400,Math.abs(z)-560);
            const reach=Math.min(1,Math.max(0,r/440));
            const h=1.88+reach*(120+90*rng()+66*Math.cos(x/181+z/124));
            const p=[x,h,z],n=row.length;
            if(last&&n){
                const tint=h>177?'#6c838d':h>90?'#557473':h>15?'#558163':'#94ad62';
                m.quad(last[n-1],last[n],p,row[n-1],tint,.74+.3*rng(),null,.78);
            }
            row.push(p);
        }
        last=row;
    }
    const plant=woodland('proving',()=>m,1.88,'#94ad62',rng,(x,z,r)=>
        Math.abs(x)+r<400 && Math.abs(z)+r<560 &&
        (Math.abs(x)>225+r || Math.abs(z)>365+r) && (Math.abs(x)>184+r || Math.abs(z)>393+r));
    for(const side of [-1,1]){
        for(let z=-348;z<360;z+=24)plant({x:0,z,dx:0,dz:1},side*220);
        for(let x=-216;x<220;x+=24)plant({x,z:0,dx:1,dz:0},side*360);
    }
    return m.pack();
}

export function provingGround(roads){
    const {canvas,uv}=signs(),m=new Batch(),paint=markers(m,roads,uv),props=cones(roads);
    perimeter(m,paint);
    buildings(m,paint);
    for(const site of lanes)station(m,paint,site);
    runway(paint);
    handling(paint,props.cone);
    skidpads(paint);
    return {canvas,spans:[hills(),m.pack(),asphalt(),...props.pack()]};
}
