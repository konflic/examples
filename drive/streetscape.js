import {sanFrancisco,region} from './cities.js';
import {random} from './roads.js';

const labels=!sanFrancisco?['STOP',...region.starts||[]]:['STOP','California','Powell','Hyde','Taylor','Mason','Jones','Stockton','Grant','Pine',
    'Bush','Clay','Jackson','Washington','Sacramento','Montgomery','Van Ness','Columbus','Broadway','Market',
    'Mission','Valencia','Geary','Lombard','Franklin','Polk','Larkin','Leavenworth','Kearny','Battery',
    'Embarcadero','Bay','Sutter','Union','Fremont','Howard','Folsom','Pacific','Green','Haight'];

export function paintLabels(c){
    for(let i=0;i<labels.length;i++){
        const x=i%10*192,y=1872+Math.floor(i/10)*43;
        c.fillStyle=i===0?'#be352a':'#fffcde';c.fillRect(x,y,190,40);
        c.fillStyle=i===0?'#be352a':'#155d55';c.fillRect(x+2,y+2,186,36);
        c.fillStyle='white';c.font='bold 29px sans-serif';c.textAlign='center';
        c.fillText(labels[i],x+95,y+30,178);
    }
}

export function label(mesh,id,x,y,z,dx,dz,width,h){
    const u=id%10*192,v=1872+Math.floor(id/10)*43;
    const point=(s,t)=>[x+dx*width*s,y+t*h,z+dz*width*s];
    mesh.quad(point(-.5,0),point(.5,0),point(.5,1),point(-.5,1),'white',1,
        [(u+1)/2048,1-(v+39)/2048,(u+189)/2048,1-(v+1)/2048]);
}

export function streetSign(mesh,name,x,y,z,dx,dz){
    const id=labels.indexOf(!sanFrancisco?name:name.replace(/^The /,'').replace(/ (Street|Avenue|Boulevard|Drive|Road)$/,''));
    if(id<1)return;
    // The square post is 18 cm across. Clear even the diagonal of a
    // rotated post with a collar and a separate blade on either side.
    mesh.box(x,y+.075,z,.19,.25,.302,'#46525c',dx,dz);
    for(const s of [-1,1]){
        const u=-dz*s,v=dx*s;
        mesh.box(x+u*.166,y,z+v*.166,1.8,.4,.034,'#187e60',dx,dz);
        label(mesh,id,x+u*.19,y,z+v*.19,dx*s,dz*s,1.8,.4);
    }
}

export function stopSign(mesh,x,y,z,dx,dz){
    mesh.box(x,y-.13,z,.295,.26,.14,'#536268',dx,dz);
    const point=(i,r,d)=>{
        const angle=(i+.5)*Math.PI/4,w=Math.cos(angle)*r;
        return [x-d*dx-w*dz,y+Math.sin(angle)*r,z-d*dz+w*dx];
    };
    for(const [r,d,color] of [[.435,.154,'#f4f3df'],[.403,.16,'#be352a']]){
        for(let i=1;i<7;i+=2)
            mesh.quad(point(0,r,d),point(i,r,d),point(i+1,r,d),point(i+2,r,d),color);
    }
    label(mesh,0,x-dx*.167,y-.124,z-dz*.167,-dz,dx,.685,.248);
}

export function paving(c,w,len,seed,a,b){
    const rand=random(seed*331);
    c.setLineDash([]);
    for(const side of [-1,1]){
        c.save();c.scale(1,side);
        const curb=w*.5;
        for(let t=10;t<len-11;t+=2.4){
            for(let i=0;i<2;i++){
                c.fillStyle='rgba(75,63,51,'+(.03+rand()*.1)+')';
                c.fillRect(t,curb+.36+i*1.45,2.38,1.43);
            }
            c.fillStyle='#8c8275';c.fillRect(t,curb,.054,3.2);
        }
        c.fillStyle='#796f65';c.fillRect(10,curb+1.79,len-20,.04);
        c.fillStyle='#ffefd6';c.fillRect(10,curb+.34,len-20,.08);
        c.fillStyle='#413c38';
        for(let t=13;t<len-12;t+=23.5){
            c.fillRect(t,curb-.41,1.04,.4);
            c.fillStyle='#9b9287';
            for(let i=0;i<6;i++)c.fillRect(t+.05+i*.17,curb-.4,.072,.38);
            c.fillStyle='#413c38';
        }
        c.fillStyle='#eeaf4d';
        if(a)c.fillRect(7,curb+.4,2,.81);
        if(b)c.fillRect(len-9,curb+.4,2,.81);
        if(len>=32 && w>=10){
            // Short parking bay end markings and worn wheel paths.
            c.fillStyle='#faf3dcbd';
            for(let t=12;t<len-10;t+=7.8)c.fillRect(t,curb-2.21,.1,.76);
            c.fillStyle='#2224371c';
            for(const d of [1.32,2.91])c.fillRect(10,d,len-20,.39);
        }
        c.restore();
    }
    for(let t=18;t<len-12;t+=37){
        c.beginPath();c.arc(t, .81,.47,0,Math.PI*2);
        c.fillStyle='#3c3a40';c.fill();c.strokeStyle='#888278';c.lineWidth=.07;c.stroke();
        c.fillStyle='#636067';
        for(let k=-2;k<=2;k++)c.fillRect(t-.28,.81+k*.12,.56,.05);
    }
}

// Street furniture uses the same local curb axes as the lamp poles. Each
// base also contributes its footprint to the physics tile.
export function furniture(mesh,x,y,z,dx,dz,side,kind,seed){
    const near=(t,d)=>[x+dx*t-dz*side*d,z+dz*t+dx*side*d];
    const box=(t,d,b,w,h,r,color)=>{
        const [X,Z]=near(t,d);
        mesh.box(X,y+b,Z,w,h,r,color,dx,dz);
    };
    const solid=(span,r)=>mesh.obstacles.push(...near(-span,0),...near(span,0),r);
    const steel='#344656',wood='#c08048';
    if(kind===0){
        solid(.77,.32);
        for(const s of [-.74,.74]){
            box(s,0,-.17,.102,.68,.52,steel);
            box(s,.24,.43,.09,.58,.09,steel);
        }
        for(let k=-1;k<=1;k++)box(0,k*.171,.48,1.98,.067,.153,wood);
        for(let k=0;k<3;k++)box(0,.234,.63+k*.15,1.98,.125,.061,wood);
    }else if(kind===1){
        solid(.56,.36);
        box(0,0,-.12,1.68,.58,.72,'#908278');
        box(0,0,.4,1.76,.12,.8,'#efd5ae');
        const rand=random(seed);
        for(let k=-2;k<=2;k++){
            const [X,Z]=near(k*.31,rand()*.16-.08);
            mesh.crown(X,y+.67,Z,.36,.28+rand()*.22,k%2?'#659145':'#8fae53',rand);
            mesh.crown(X,y+1,Z,.14,.12,k%2?'#ffcd57':'#ef6953',rand);
        }
    }else if(kind===2){
        solid(.36,.28);
        for(const u of [-.24,.24])box(u,0,-.08,.085,.54,.42,steel);
        box(0,0,.4,.66,.82,.59,'#214776');
        box(0,0,1.22,.55,.09,.54,'#316098');
        box(0,-.307,1.02,.52,.085,.05,'#14283d');
        box(0,-.307,.63,.36,.25,.04,'#e3e7e8');
    }else{
        solid(.42,.34);
        box(0,0,-.13,1.32,1.31,.68,'#6f867e');
        box(0,0,1.16,1.4,.11,.73,'#476260');
        for(const t of [-.31,.31]){
            box(t,-.353,.15,.57,.91,.042,'#9baba0');
            for(let k=0;k<4;k++)box(t,-.38,.8+k*.053,.4,.022,.02,steel);
        }
    }
}

export function lanterns(mesh,s,height,owns){
    const {x,z,dx,dz,len,w}=s;
    const red='#d72f28',gold='#ffd46c',wire='#3b3033';
    const rand=random(s.seed*769);
    for(let t=13;t<len-10;t+=19){
        const X=x+dx*t,Z=z+dz*t;
        if(!owns(X,Z))continue;
        mesh.finish();
        const radius=w/2+1.6;
        const center=height(X,Z)+6.65;
        const point=(u,h)=>[X-dz*u*radius,center+.78*u*u+h,Z+dx*u*radius];
        for(const side of [-1,1]){
            const [px,y,pz]=point(side,0),ground=height(px,pz);
            mesh.box(px,ground,pz,.13,y-ground,.13,wire);
            mesh.obstacles.push(px,pz,px,pz,.07);
        }
        for(let i=0;i<10;i++){
            const t=i*.2-1;
            mesh.quad(point(t,0),point(t+.2,0),point(t+.2,.047),point(t,.047),wire);
            if(!i)continue;
            const [px,y,pz]=point(t,-.46);
            mesh.crown(px,y,pz,.29,.41,red,rand);
            mesh.box(px,y+.29,pz,.23,.17,.23,gold);
            mesh.box(px,y-.39,pz,.22,.11,.22,gold);
            mesh.box(px,y-.62,pz,.075,.28,.075,red);
        }
    }
}

export function palm(mesh,x,y,z,seed,scale=1){
    const rand=random(seed),height=8+rand()*3;
    mesh.box(x,y-.05,z,.39,height,.39,'#967254');
    for(let k=0;k<12;k++){
        const a=k*2.4,s=Math.sin(a),c=Math.cos(a);
        const lift=.75+rand()*1.34,droop=rand()*2.2;
        const pt=(d,w,h)=>[x+(d*c-s*w)*scale,y+height+h,z+(d*s+w*c)*scale];
        const shade=k%2?'#558337':'#7da347';
        const start=pt(0,0,-.2),tip=pt(3.2,0,lift-droop-.6);
        for(const side of [-1,1]){
            mesh.quad(start,pt(1.43,side*.54,lift-.43),pt(2.4,side*.32,lift-.74),pt(1.8,0,lift),shade,side===1 ? .71 : 1.04);
            mesh.quad(pt(1.8,0,lift),pt(2.4,side*.32,lift-.74),tip,pt(2.72,0,lift-droop*.42),shade);
        }
    }
}

// Small groups occupy a single curb reservation. Their long axis always
// follows the street, leaving the back of the sidewalk open for walking.
export function curbGroup(m,x,y,z,dx,dz,kind,seed){
    const start=m.p.length,rand=random(seed);
    const pos=(u,d)=>[x+dx*u-dz*d,z+dz*u+dx*d];
    const box=(u,h,d,w,b,l,color)=>{
        const [X,Z]=pos(u,d);
        m.box(X,y+h,Z,w,b,l,color,dx,dz);
    };
    const metal='#354451',ivory='#ffecd1',wood='#b66f41';
    if(kind==='news'){
        for(let i=-1;i<=1;i++){
            const t=i*.55,color=['#2575a0','#cd4933','#eda421'][i+1];
            box(t,-.12,0,.13,.61,.16,metal);
            box(t,.36,0,.51,.73,.41,color);
            box(t,1.08,0,.54,.07,.45,color);
            box(t,.51,-.21,.39,.39,.03,ivory);
            box(t,.78,-.236,.33,.06,.03,metal);
            box(t,.63,-.236,.29,.04,.03,metal);
            box(t,.99,-.21,.24,.046,.03,metal);
        }
    }else if(kind==='rack'){
        for(const t of [-.78,0,.78]){
            for(const d of [-.29,.29])box(t,-.13,d,.063,.95,.063,metal);
            box(t,.81,0,.064,.068,.64,'#25898e');
        }
        // A locked bicycle on the street side.
        const pt=(u,h)=>[x+dx*u+dz*.4,y+h,z+dz*u-dx*.4];
        for(const t of [-.55,.55]){
            const rim=(k,r)=>pt(t+Math.cos(k*Math.PI/6)*r,.36+Math.sin(k*Math.PI/6)*r);
            for(let k=0;k<12;k++)m.quad(rim(k,.35),rim(k+1,.35),rim(k+1,.29),rim(k,.29),'#232b36');
            m.quad(pt(t-.03,.36),pt(t+.03,.36),pt(.05,.91),pt(-.05,.91),'#de5929');
        }
        box(.05,.38,-.4,1.08,.06,.07,'#e57432');
        box(.55,.36,-.4,.064,.78,.062,metal);
        box(.55,1.13,-.4,.07,.06,.37,metal);
        box(0,.92,-.4,.28,.08,.15,metal);
    }else if(kind==='board'){
        const point=(u,h,d)=>[x+dx*u-dz*d,y+h,z+dz*u+dx*d];
        for(const side of [-1,1]){
            const front=(u,h)=>point(u,h,side*(.42-.35*h));
            m.quad(front(-.43,.15),front(.43,.15),front(.43,1.08),front(-.43,1.08),'#214443');
            for(const t of [-.46,.46])m.quad(front(t-.04,-.06),front(t+.04,-.06),front(t+.04,1.1),front(t-.04,1.1),wood);
            for(let k=0;k<5;k++){
                const w=k?.13+rand()*.16:.34,h=.9-k*.14;
                const mark=(u,v)=>point(u,v,side*(.437-.35*v));
                m.quad(mark(-w,h),mark(w,h),mark(w,h+.038),mark(-w,h+.038),k?ivory:'#ffb431');
            }
        }
        box(0,1.07,0,1.05,.08,.19,wood);
    }else{
        box(0,-.16,0,2.38,.49,.87,'#73675d');
        box(0,.28,0,2.45,.12,.92,'#eed4ac');
        box(0,.4,0,2.22,.04,.72,'#59462f');
        const flowers=['#ffa846','#ed6276','#f5e996','#a78ad1'][seed%4];
        for(let i=-2;i<=2;i++){
            const [X,Z]=pos(i*.43,rand()*.2-.1);
            m.crown(X,y+.52,Z,.34,.18+rand()*.34,i%2?'#597d3c':'#82a740',rand);
            for(let j=0;j<4;j++){
                const u=i*.43+rand()*.32-.16,h=.66+rand()*.28,d=rand()*.48-.24;
                box(u,h,d,.12,.1,.115,flowers);
            }
        }
    }
    const half=kind==='board'?.19:kind==='bed'?.86:.64;
    m.obstacles.push(...pos(-half,0),...pos(half,0),.36);
    m.movable(start,x,y,z,kind==='bed'?'planter':kind==='rack'?'bench':'papers');
}
