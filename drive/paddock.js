import {random} from './roads.js';

const ink='#152338',carbon='#24354c',metal='#708397',alloy='#afbfcb',ivory='#fffcf1';
const shirts=['#f67b46','#4074bb','#ebe3d0','#293556','#c93e48','#54b99e','#fabb40'];
const teams=['#edf2f2','#2e9edf','#d62f48','#eb9635','#0ab98e','#9378df'];
const sponsors=['venue','brand','stripes','motors'];
const glass='#23425b',amber='#ffba36';
const art={
    title:[0,0,2048,236],brand:[0,244,896,150],motors:[904,244,560,150],
    sector2:[0,402,900,144],sector3:[908,402,900,144],
    left:[1480,244,265,150],right:[1753,244,265,150],
    garage:[0,554,710,372],shutter:[718,554,710,372],lights:[1436,554,600,246],
    150:[0,934,280,148],100:[288,934,280,148],50:[576,934,280,148],
    control:[864,934,700,148],marshal:[1572,934,462,148],
    venue:[0,1330,944,150],stripes:[952,1330,944,150]
};
for(let i=1;i<=24;i++)art['pit'+i]=[(i-1)%12*168,1090+Math.floor((i-1)/12)*118,160,110];
const uv={};
for(const [id,[x,y,w,h]] of Object.entries(art))
    uv[id]=[(x+2)/2048,1-(y+h-2)/2048,(x+w-2)/2048,1-(y+2)/2048];

// The dedicated circuit atlas replaces shop windows and street names.
// Keep the lower right corner white for Batch's solid vertex colours.
export function paddockAtlas(c,name,tint='#f85238'){
    const fill=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
    c.save();
    fill(0,0,2048,2048,'white');
    c.textAlign='center';c.textBaseline='middle';
    function paint(id,bg,draw){
        const [x,y,w,h]=art[id];
        c.save();c.translate(x,y);c.beginPath();c.rect(0,0,w,h);c.clip();fill(0,0,w,h,bg);
        draw(w,h);c.restore();
    }
    function text(label,x,y,w,font,color=ivory){
        c.font='italic 900 '+font+'px Arial, sans-serif';
        c.fillStyle=color;c.fillText(label,x,y,w);
    }
    paint('title',ink,(w,h)=>{
        for(const side of [0,1]){
            c.save();c.translate(w*side,0);c.scale(1-side*2,1);c.transform(1,0,-.34,1,0,0);
            fill(0,0,395,h,tint);fill(417,0,24,h,tint);fill(454,0,8,h,ivory);
            for(let i=0;i<6;i++)for(let j=0;j<4;j++)
                fill(86+i*45,28+j*45,45.4,45.4,(i+j)%2?ivory:ink);
            c.restore();
        }
        text(name.toUpperCase(),w/2,h*.54,1160,182);
    });
    paint('venue',ivory,(w,h)=>{
        text(name.toUpperCase(),w*.5,h*.54,w*.74,h*.79,ink);
        for(const x of [0,w-90])for(let i=0;i<3;i++)for(let j=0;j<5;j++)
            if((i+j)%2===0)fill(x+i*30,j*30,30,30,tint);
    });
    paint('stripes',ink,(w,h)=>{
        c.transform(1,0,-.52,1,0,0);
        for(let i=0;i<9;i++){
            fill(105+i*95,0,20+i*7,h,tint);
            fill(130+i*95+i*7,0,8,h,ivory);
        }
    });
    for(const [id,words] of [['brand','BAY DRIVE'],['motors','VELO'],['sector2','SECTOR  2'],
        ['sector3','SECTOR  3'],['control','RACE CONTROL'],['marshal','MARSHAL']]){
        const reverse=id==='motors' || id==='marshal';
        paint(id,reverse?ivory:ink,(w,h)=>{
            text(words,w*.54,h*.54,w*.74,h*.79,reverse?ink:ivory);
            c.transform(1,0,-.3,1,0,0);
            for(let j=0;j<3;j++)fill(w*(.065+j*.032),0,w*.021,h,tint);
        });
    }
    for(const side of ['left','right'])paint(side,ink,(w,h)=>{
        if(side==='left'){c.translate(w,0);c.scale(-1,1);}
        for(let i=0;i<3;i++){
            const x=12+i*78;
            c.beginPath();c.moveTo(x,10);c.lineTo(x+46,10);c.lineTo(x+93,h/2);
            c.lineTo(x+46,h-10);c.lineTo(x,h-10);c.lineTo(x+47,h/2);
            c.fillStyle=amber;c.fill();
        }
    });
    for(const id of [50,100,150])paint(id,ivory,(w,h)=>text(String(id),w/2,h*.55,w*.87,128,ink));
    for(let i=1;i<=24;i++)paint('pit'+i,ink,(w,h)=>text(String(i).padStart(2,'0'),w/2,h*.53,130,94));
    paint('shutter',metal,(w,h)=>{
        for(let j=0;j<h;j+=21){fill(0,j,w,5,alloy);fill(0,j+18,w,3,carbon);}
        for(let k=0;k<6;k++){fill(15+k*115,144,104,57,carbon);fill(19+k*115,148,96,23,glass);}
    });
    paint('garage',ink,(w,h)=>{
        fill(0,108,w,195,carbon);fill(0,195,w,15,tint);
        fill(0,301,w,h,metal);
        for(let j=0;j<3;j++)fill(82+j*206,48,150,9,ivory);
        for(let i=0;i<2;i++){
            const x=58+i*447;
            fill(x,229,140,96,ink);fill(x-6,216,152,13,alloy);
            for(let j=0;j<4;j++)fill(x+8,236+21*j,124,10,tint);
        }
        text('VELO',w/2,152,255,86);
    });
    paint('lights','#0b1524',(w,h)=>{
        for(let i=0;i<5;i++)for(let j=0;j<2;j++){
            const x=60+120*i,y=63+120*j;
            for(const [r,color] of [[55,carbon],[50,'#060c14'],[41,j?'#4efa9d':'#632f3b'],[31,j?'#c5ffcf':'#4c222f']]){
                c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill();
            }
        }
    });
    c.restore();
}

// Local X follows the direction of travel. Positive local Z points away
// from the track on either side, including for mirrored grandstands.
function frame(batch,obstacle,p,side,offset){
    const {dx,dz}=p,x=p.x-dz*offset*side,z=p.z+dx*offset*side,m=batch(x,z);
    const pt=(u,h,v)=>[x+dx*u-dz*side*v,2+h,z+dz*u+dx*side*v];
    const box=(u,h,v,w,H,d,color)=>m.box(...pt(u,h,v),w,H,d,color,dx,dz);
    function wall(a,b,v,r){
        const [X,,Z]=pt(a,0,v),[U,,V]=pt(b,0,v);
        obstacle(X,Z,U,V,r);
    }
    function front(u,h,v,w,H,id){
        const a=u+side*w/2,b=u-side*w/2;
        m.quad(pt(a,h,v),pt(b,h,v),pt(b,h+H,v),pt(a,h+H,v),'white',1,uv[id]);
    }
    function ahead(u,h,v,w,H,id){
        const a=v-side*w/2,b=v+side*w/2;
        m.quad(pt(u,h,a),pt(u,h,b),pt(u,h+H,b),pt(u,h+H,a),'white',1,uv[id]);
    }
    return {m,pt,box,wall,front,ahead};
}

function gantry({m,pt,box,ahead,wall},r,tint,title){
    const h=7.6,H=title==='title'?2.78:1.75;
    for(const side of [-1,1]){
        const v=side*(r+1);
        wall(-.53,.53,v,.55);
        box(0,-.14,v,2.18,1.8,1.16,carbon);
        box(0,1.63,v,1.22,h-1.6,.8,metal);
        box(-.63,1.65,v,.08,h-1.68,.7,tint);
        for(let j=0;j<3;j++)box(0,1.02+j*.19,v,2.23,.09,1.2,ivory);
        box(0,h-.23,v,1.63,.32,1.3,ink);
    }
    box(0,h,0,1.45,H,2*r+3.45,ink);
    m.quad(pt(-.73,h,-r-1.7),pt(-.73,h,r+1.7),pt(.73,h,r+1.7),pt(.73,h,-r-1.7),carbon,.55);
    box(0,h-.13,0,1.54,.18,2*r+3.5,tint);
    box(0,h+H,0,1.5,.1,2*r+3.5,alloy);
    ahead(-.746,h,0,title==='title'?2*r+3.45:11,H,title);
    if(title==='title'){
        for(const u of [-1.52,1.52])box(0,h-.72,u,.24,.64,.26,metal);
        box(-.28,h-2.37,0,.53,1.87,4.7,ink);
        ahead(-.56,h-2.34,0,4.64,1.81,'lights');
        for(const k of [-1,1])box(-.48,h-2.43,k*2.39,.48,1.97,.1,tint);
    }else{
        for(const k of [-1,1])ahead(-.75,h+.04,k*(r*.54+2.6),6.6,H-.08,'brand');
    }
}

// A stepped spectator bowl with a cantilevered roof. Cross-section
// panels for the crowd keep the many distant seats cheap to draw.
function stand({box,pt,m,front,wall},tint,rng,covered,rows){
    const half=14,back=rows*1.05,height=rows*.73+4.3;
    wall(-half+1,half-1,1,.97);wall(-half+1,half-1,back,.94);
    box(0,-.08,0,28,2.18,.58,ink);
    box(0,2.06,0,28,.2,.77,tint);
    const ad=Math.floor(rng()*4);
    for(let i=-1;i<=1;i++)front(i*9.24,.32,-.32,9,1.6,sponsors[(ad+i+4)%4]);
    for(let k=0;k<rows;k++){
        const h=1.48+k*.73,d=.82+1.05*k;
        const shade=covered?1-.56*k/rows:1;
        box(0,-.1,d,28,h+1.01,1.06,metal);
        box(0,h+.89,d,27.95,.22,.71,k%3?tint:carbon);
        box(0,h+.88,d,1.34,.27,1.06,alloy);
        for(let seat=-16;seat<=16;seat++){
            if(!seat || Math.abs(seat)===1 || rng()<.17)continue;
            const x=seat*.81+rng()*.13,b=h+1.05,y=b+.58+rng()*.17;
            const face=rng()<.5?'#b07654':'#f3c9a8';
            m.quad(pt(x-.29,b,d),pt(x+.29,b,d),pt(x+.24,y,d+.07),pt(x-.24,y,d+.07),
                shirts[Math.floor(rng()*shirts.length)],shade,null,.52);
            m.quad(pt(x-.155,y,d),pt(x+.155,y,d),pt(x+.155,y+.31,d),pt(x-.155,y+.31,d),face,shade);
            if(rng()<.42)m.quad(pt(x-.18,y+.23,d-.04),pt(x+.18,y+.23,d-.04),
                pt(x+.165,y+.36,d-.04),pt(x-.165,y+.36,d-.04),tint,shade);
        }
    }
    box(0,height-3.1,back+.44,28,1.7,.3,carbon);
    for(const u of [-13.84,-7,0,7,13.84]){
        box(u,.04,back+.7,.35,height-(covered?.04:1.27),.4,carbon);
        if(covered)for(const e of [-.14,.14]){
            const a=u+e;
            m.quad(pt(a,height,back+1.15),pt(a,height-1.76,back+.75),
                pt(a,height+.66,-.17),pt(a,height+1,-.17),metal);
        }
    }
    if(!covered)return;
    const A=(u,d)=>pt(u,height+(back+1.25-d)/(back+2),d);
    m.quad(A(-14,-.75),A(14,-.75),A(14,back+1.25),A(-14,back+1.25),alloy,.6,null,1.7);
    box(0,height+.63,-.69,28,.44,.28,tint);
    box(0,height+.47,-.69,28,.16,.29,carbon);
    for(let j=-3;j<=3;j++)box(j*4,height+.37,-.73,2.7,.1,.33,ivory);
    for(const s of [-1,1]){
        m.quad(pt(s*14,height-1.6,back),pt(s*14,height-.46,back*.38),
            A(s*14,back*.38),A(s*14,back),tint);
    }
}

function pit({box,wall,front},tint,id,control){
    const team=teams[Math.floor((id-1)/2)%teams.length];
    // Pit lane paint and box markings share the asphalt slab.
    box(0,-.11,9,12,.14,18,'#727886');
    box(0,.04,1.4,12,.01,.15,ivory);
    box(0,.04,7.3,12,.01,.22,ivory);
    box(0,.04,11.44,12,.01,2.8,'#565e6e');
    for(const u of [-4,4])box(u,.055,9.52,.17,.01,3.8,amber);
    box(0,.055,11.38,8,.01,.17,amber);
    box(0,.04,.45,10.5,1.94,.76,carbon);
    box(0,1.98,.45,10.7,.11,.84,tint);
    front(0,.22,.049,10.43,1.66,sponsors[id%4]);
    wall(-5,5,.45,.37);
    // Open service bays, shutters and a glazed hospitality level.
    box(0,0,18,12,5.48,10,alloy);
    wall(-5.88,5.88,13,.11);wall(-5.88,5.88,23,.11);
    for(const u of [-2.96,2.96]){
        front(u,.09,12.95,5.3,3.83,id%4===0?'shutter':'garage');
        box(u-2.87,.05,12.85,.26,4.3,.47,carbon);
        if(id%4!==0){
            box(u+1.55,0,12.32,1.78,1.2,.96,ink);
            for(let i=0;i<4;i++)box(u+1.55,.14+i*.24,11.83,1.65,.16,.07,team);
            box(u+1.55,1.2,12.32,1.83,.1,1,alloy);
        }
    }
    box(0,3.96,12.72,12,1.47,.67,ink);
    front(0,4.02,12.36,1.97,1.31,'pit'+id);
    for(const side of [-1,1])box(side*3.48,4.38,12.35,4.4,.51,.14,team);
    box(0,5.45,16.3,12,.5,13.6,ivory);
    box(0,5.29,9.54,12,.24,.2,tint);
    box(0,5.95,17.1,12,3.65,10.9,glass);
    for(let i=-3;i<3;i++){
        box(2*i+1,5.99,11.6,1.92,1.24,.17,'#3f6580');
        box(2*i+.06,5.95,11.58,.11,3.55,.24,alloy);
    }
    box(0,9.25,16.8,12,.69,12.6,ivory);
    box(0,8.94,10.61,12,.33,.32,carbon);
    if(!control)return;
    for(let i=0;i<2;i++){
        box(0,9.93+i*3.1,17,10.8,2.8,10,glass);
        for(let j=-2;j<=2;j++)box(j*2.3,9.93+i*3.1,11.93,.16,2.8,.22,alloy);
        box(0,12.73+i*3.1,16.7,12,.32,11.8,ivory);
    }
    box(0,15.92,11,11.98,2.5,.54,ink);
    front(0,16,10.7,11.7,2.31,'control');
    for(let i=-1;i<=1;i++)box(i*3.1,16.15,16,.21,5.67-i*1.4,.21,metal);
}

function flags({box,pt,m,wall},tint){
    for(let i=-1;i<=1;i++){
        const x=i*4;
        box(x,-.1,0,.13,7.8,.13,alloy);
        box(x,7.7,0,.21,.17,.21,amber);
        wall(x-.04,x+.04,0,.08);
        const knot=(j,h)=>pt(x+j*.72,h+[0,.02,-.25,-.11][j],[0,.32,.2,-.18][j]);
        for(let j=0;j<3;j++)for(let k=0;k<3;k++){
            const y=5.64+k*.61;
            m.quad(knot(j,y),knot(j+1,y),knot(j+1,y+.61),knot(j,y+.61),
                (i?[ink,ivory,tint]:[tint,ivory,ink])[k],[.9,.72,1.1][j]);
        }
    }
}

function lamps({box,wall}){
    wall(-.1,.1,0,.22);
    box(0,-.12,0,.52,1.35,.52,alloy);
    box(0,1.2,0,.29,15.2,.29,metal);
    box(0,15.2,-.32,4.2,2,.48,carbon);
    for(let i=0;i<5;i++)for(let j=0;j<2;j++)
        box((i-2)*.82,15.33+j*.92,-.61,.71,.83,.15,'#fff3c5');
}

function marshal({box,wall,front},tint){
    wall(-1,1,1,.97);
    box(0,-.08,1.3,4,2.1,2.65,ivory);
    box(0,1.93,1.3,4.2,.22,2.82,tint);
    front(0,.71,-.06,3.8,1.16,'marshal');
    for(const i of [-1,1])for(const j of [0,2.45])
        box(i*1.88,2.15,j,.19,2.62,.19,carbon);
    for(const i of [-1,1]){
        box(i*.68,2.15,.84,.59,1.27,.45,'#ff681f');
        box(i*.68,3.02,.84,.6,.14,.46,ivory);
        box(i*.68,3.42,.84,.36,.41,.36,'#e5bc97');
        box(i*.68,3.73,.79,.43,.15,.55,carbon);
    }
    box(0,4.72,1.2,4.6,.24,3.54,carbon);
    box(0,4.96,1.2,4.72,.18,3.64,tint);
}

function board({box,wall,ahead},id){
    wall(-.04,.04,0,.12);
    box(0,-.06,0,.15,1.41,.2,metal);
    box(0,1.23,0,.25,1.55,2.89,ink);
    ahead(-.14,1.28,0,2.79,1.45,id);
}

// Use oriented footprints: an infield grandstand must also clear the return
// leg of a hairpin, even if its own side of the road has plenty of space.
function footprint(p,offset,w,d){
    const {dx,dz}=p;
    return {x:p.x-dz*offset,z:p.z+dx*offset,dx,dz,a:w/2,b:d/2};
}
function overlaps(a,b){
    const x=b.x-a.x,z=b.z-a.z;
    if(Math.abs(x)>a.a+a.b+b.a+b.b || Math.abs(z)>a.a+a.b+b.a+b.b)return false;
    const c=Math.abs(a.dx*b.dx+a.dz*b.dz),s=Math.abs(a.dx*b.dz-a.dz*b.dx);
    return Math.abs(x*a.dx+z*a.dz)<a.a+b.a*c+b.b*s &&
        Math.abs(z*a.dx-x*a.dz)<a.b+b.b*c+b.a*s &&
        Math.abs(x*b.dx+z*b.dz)<b.a+a.a*c+a.b*s &&
        Math.abs(z*b.dx-x*b.dz)<b.b+a.b*c+a.a*s;
}

export function paddock(track,venue,roads,batch,obstacle){
    const {length}=track,r=venue.width/2+5.2,tint=venue.tint||'#f85238';
    const rng=random(Math.round(length)),sites=[];
    const road=roads.all.map(s=>footprint({...s,x:(s.x+s.X)/2,z:(s.z+s.Z)/2},0,s.len+1,2*r+.2));
    const point=d=>track.point((d+length)%length);
    const scene=(p,side,offset)=>frame(batch,obstacle,p,side,offset);
    const free=site=>!road.some(s=>overlaps(site,s)) && !sites.some(s=>overlaps(site,s));
    function claim(p,side,near,w,d){
        const site=footprint(p,side*(near+d*.5),w,d);
        if(!free(site))return false;
        sites.push(site);
        return true;
    }
    function bridge(d,title){
        for(let i=0;i<=24;i++){
            const p=point(d+(i%2?i+1:-i));
            const pylons=[-1,1].map(side=>footprint(p,side*(r+1),2.2,1.4));
            if(!pylons.every(free))continue;
            sites.push(...pylons);
            gantry(scene(p,1,0),r,tint,title);
            return;
        }
    }
    bridge(27,'title');
    bridge(length/3,'sector2');
    bridge(length*2/3,'sector3');

    const half=track.legs[0].len;
    const garages=Math.min(12,Math.floor((half-3)/12));
    for(let i=-garages;i<garages;i++){
        const p=point(i*12+6);
        if(claim(p,1,r+2.6,11.999,23.2))pit(scene(p,1,r+2.6),tint,i+garages+1,i===2);
    }
    function spectators(p,side,rows,roof){
        if(claim(p,side,r+2.2,28,rows*1.05+2.3))stand(scene(p,side,r+3.1),tint,rng,roof,rows);
    }
    const blocks=Math.min(4,Math.floor(half/29));
    for(let i=-blocks;i<blocks;i++)spectators(point(i*29+14.5),-1,11,true);

    // Sample ahead along the actual racing line to group corner warnings.
    // The boards count down to the same bend and always face incoming cars.
    let last=-Infinity;
    for(let d=0;d<length;d+=8){
        const p=point(d),q=point(d+54);
        if(d-last<108 || p.dx*q.dx+p.dz*q.dz>.89)continue;
        last=d;
        const side=p.dx*q.dz-p.dz*q.dx>0?-1:1;
        for(const n of [0,50,100,150]){
            const a=point(d+45-n);
            if(n && a.dx*p.dx+a.dz*p.dz<.94)break;
            if(claim(a,side,r+.55,.6,3))board(scene(a,side,r+2.05),n||(side>0?'left':'right'));
        }
    }
    for(let d=148;d<length-148;d+=270){
        const p=point(d),q=point(d+36);
        const side=p.dx*q.dz-p.dz*q.dx>0?-1:1;
        spectators(p,side,7+Math.floor(rng()*4),rng()<.35);
    }
    for(let d=24,i=0;d<length;d+=82,i++){
        const p=point(d),side=i%2?1:-1;
        const rear=r+((d<154 || length-d<154)?(side===1?28:18):4);
        if(claim(p,side,rear-1,4.3,1.45))lamps(scene(p,side,rear));
        if(i%3===0){
            if(claim(p,-side,r+.64,4.74,3.65))marshal(scene(p,-side,r+1.23),tint);
        }else if(claim(p,-side,r+.78,11,.83))flags(scene(p,-side,r+1.14),tint);
    }
    return (x,z,margin=0)=>sites.some(s=>
        Math.abs((x-s.x)*s.dx+(z-s.z)*s.dz)<s.a+margin &&
        Math.abs((z-s.z)*s.dx-(x-s.x)*s.dz)<s.b+margin);
}
