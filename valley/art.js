import {dir,longPart,partAxis,tile,terrain,siteDepots,taskList} from './site.js';

const palette={
    grass:['#a4bf7c','#b69265','#977354'],yard:['#cab897','#ad916b','#8e765d'],clay:['#c58a65','#ab7353','#935f49'],
    sand:['#e4c78c','#c3a370','#aa885c'],soil:['#a77752','#91674b','#79533e'],water:['#72bbc2','#59999f','#478589'],
    gravel:['#a9b5b4','#8d999a','#76888b'],'loose-gravel':['#b3bcb5','#969f99','#7d8988'],
    road:['#7e9193','#718687','#5d7275'],bedrock:['#9caaa8','#84918e','#738383'],
    pine:['#629479','#537d66','#466c56'],leaf:['#83a567','#729156','#607a50'],wood:['#c69661','#a8794e','#906447'],
    steel:['#566971','#455862','#344853'],tire:['#424c50','#384046','#2b363d'],hub:['#d4c7a6','#a99e84','#95876f'],
    glass:['#a5d5cd','#6fadb0','#599499'],cream:['#fff0c8','#dbcba7','#bca986'],roof:['#c87159','#a9584b','#904c43'],
    loader:['#f2ba55','#d99c3e','#b98636'],tipper:['#75ae91','#598f77','#477b64'],excavator:['#edb445','#d19537','#ae7930'],
    dozer:['#ec9660','#ce744a','#ad623c'],roller:['#88b6b3','#699c9b','#578584'],mixer:['#e0c685','#b9a371','#a68d61'],
    crane:['#e48b71','#c67357','#ab604e'],coral:['#df8468','#c16c54','#ac584b']
};
const C=k=>palette[k]||palette.cream;
const zAt=(j,s,x,y)=>tile(j,s,x,y).height*.29;
const chip=(v,x,y,z,w,l,h,k)=>v.box(x,y,z,w,l,h,C(k));
function locator(v,x,y,z,ink,size=.91){
    const t=.065,a=size/2;
    for(const i of [-1,1])for(const j of [-1,1]){
        v.box(x+i*(a-.12),y+j*a,z,.29,t,.028,ink);v.box(x+i*a,y+j*(a-.12),z,t,.29,.028,ink);
    }
}
const gold=['#ffd05e','#efae3d','#cb8e30'], chalk=['#fff1c8','#e7d8ac','#d4c79e'];

function machinery(v,id,x,y,z,direction,load,amount,pulse,reach=1,axis=0) {
    const [dx,dy]=dir[direction];
    const pt=(s,f,h)=>[x+dy*s+dx*f,y-dx*s+dy*f,z+h];
    const b=(s,f,h,w,l,t,k)=>{const [cx,cy,cz]=pt(s,f,h);chip(v,cx,cy,cz,dx?l:w,dx?w:l,t,k);};
    const face=(k,i,points)=>v.face(C(k)[i],points.map(p=>pt(...p)));
    // A profile in the machine's forward/height plane, extruded across the axle.
    function profile(s,w,points,k){
        const back=points.map(([f,h])=>[s-w/2,f,h]),front=points.map(([f,h])=>[s+w/2,f,h]);
        const side=v.depth(dy,-dx)>0;
        face(k,2,side?back:front);
        for(let i=0;i<points.length;i++){
            const j=(i+1)%points.length;
            face(k,points[i][1]+points[j][1]>points.reduce((sum,p)=>sum+p[1],0)*2/points.length?0:1,[back[i],back[j],front[j],front[i]]);
        }
        face(k,1,side?front:back);
    }
    function wheel(s,f,h,r,w,k='tire'){
        const rim=(radius)=>Array.from({length:10},(_,i)=>[f+radius*Math.cos(i*Math.PI/5),h+radius*Math.sin(i*Math.PI/5)]);
        profile(s,w,rim(r),k);
        if(k==='tire')profile(s+Math.sign(s)*.012,w+.018,rim(r*.46),'hub');
    }
    function link(f,h,ff,hh,width,k){
        const n=Math.hypot(ff-f,hh-h),a=(hh-h)/n*.055,b=-(ff-f)/n*.055;
        profile(0,width,[[f+a,h+b],[ff+a,hh+b],[ff-a,hh-b],[f-a,h-b]],k);
    }
    const tracked=id==='excavator'||id==='dozer';
    const far=v.depth(dy,-dx)>0?-1:1;
    function runningGear(side) {
        if(tracked){
            b(side*.29,0,.045,.18,.93,.21,'tire');
            for(const f of [-.32,-.1,.12,.34])wheel(side*.31,f,.16,.105,.17,'steel');
        }else if(id==='roller'){
            wheel(side*.23,-.33,.18,.18,.17);
        }else for(const f of [-.32,.32])wheel(side*.28,f,.18,.18,.16);
    }
    runningGear(far);b(0,0,.24,.63,.94,.18,id);
    const cabFront=id==='tipper'||id==='mixer' ? .32:-.24;
    function cab(){
        b(0,cabFront,.42,.49,.38,.12,id);
        b(0,cabFront,.54,.42,.31,.25,'glass');
        b(0,cabFront,.79,.53,.42,.055,'cream');
        b(0,cabFront-.16,.52,.45,.045,.26,id);
        b(-.12,cabFront,.846,.07,.07,.055,'coral');
    }
    cab();
    const lift=Math.sin(Math.PI*pulse);
    if(id==='tipper'){
        const rise=.29*lift;
        profile(0,.66,[[-.52,.40],[-.51,.59],[-.42,.59],[.10,.66+rise],[.10,.40+rise]],'tipper');
        b(0,-.17,.54+rise*.5,.53,.49,.035,'steel');
        if(amount)for(let i=0;i<amount;i++){const [cx,cy,cz]=pt((i%2-.5)*.19,-.25+i*.08,.55+rise*.5);adventurePrism(v,cx,cy,cz,.18,.08,.14,C(load==='gravel'?'gravel':'soil'),5);}
        for(const side of [-1,1])profile(side*.32,.055,[[-.52,.43],[-.52,.72],[.12,.73+rise],[.12,.44+rise]],'tipper');
    }else if(id==='loader'||id==='excavator'){
        const end=.72+.12*lift,h=(amount ? .49:.22)+.22*lift;
        link(0,.5,.37,id==='excavator'?1.0:.67,.16,id);link(.37,id==='excavator'?1.0:.67,end,h,.12,id);
        profile(0,id==='loader' ? .54:.34,[[end-.12,h],[end+.04,h-.10],[end+.24,h-.10],[end+.20,h-.18],[end-.12,h-.17]],'steel');
        if(amount){const [cx,cy,cz]=pt(0,end+.06,h-.09);adventurePrism(v,cx,cy,cz,.16,.05,.13,C(load==='gravel'?'gravel':'soil'),6);}
    }else if(id==='dozer'){
        link(.18,.32,.60,.25,.35,'steel');
        profile(0,.86,[[.55,.14],[.63,.43-lift*.08],[.68,.44-lift*.08],[.65,.16],[.73,.11],[.72,.07]],'dozer');
    }else if(id==='roller'){
        wheel(0,.34,.23,.23,.67,'steel');for(const side of [-1,1])b(side*.32,.28,.3,.06,.36,.065,'roller');
    }else if(id==='mixer'){
        profile(0,.56,[[-.52,.57],[-.40,.43],[-.08,.41],[.12,.56],[.06,.75],[-.18,.86],[-.40,.83]],'cream');
        profile(0,.57,[[-.32,.47],[-.21,.43],[-.13,.85],[-.24,.86]],'mixer');b(0,-.55,.39,.18,.33,.06,'steel');
    }else if(id==='crane'){
        for(const side of [-1,1])b(side*(pulse ? .44:.28),0,.10,.14,.56,.11,'steel');
        const end=.44+(reach-.44)*lift,h=1.13+.25*lift;
        link(.01,.47,end,h,.18,'crane');link(.05,.46,end-.08,h-.10,.075,'steel');b(0,end,h-.28,.026,.026,.28,'steel');
        b(0,end,h-.32,.10,.09,.07,'hub');
        if(amount){
            const [px,py,pz]=pt(0,end,h-.47),long=longPart(load);
            chip(v,px,py,pz,long&&!axis ? .87:.32,long&&axis ? .87:.32,.16,load==='girder'||load==='pipe'?'gravel':'wood');
        }
    }
    runningGear(-far);
}

function roof(v,x,y,z,k){
    const pts=[[-.56,-.56,0],[.56,-.56,0],[-.56,.56,0],[.56,.56,0],[-.56,0,.37],[.56,0,.37]].map(([a,b,c])=>[x+a,y+b,z+c]);
    for(const [ids,color] of [[[0,1,5,4],0],[[4,5,3,2],1],[[1,3,5],2],[[0,4,2],2]])v.face(C(k)[color],ids.map(i=>pts[i]));
}
function building(v,x,y,z,parts,axis=0){
    const b=(dx,dy,h,w,l,t,k)=>chip(v,x+dx,y+dy,z+h,w,l,t,k);
    if(parts.includes('garden')){
        b(0,0,0,.94,.9,.09,'soil');
        for(const [a,d] of [[-.25,-.2],[.2,-.18],[0,.14],[.26,.24],[-.28,.25]]){
            b(a,d,.08,.055,.05,.18,'pine');adventurePrism(v,x+a,y+d,z+.23,.11,.08,.07,C(a>0?'loader':'coral'),6);
        }return;
    }
    if(parts.includes('pipe')){
        if(parts.includes('footing'))b(0,0,0,.86,.95,.12,'gravel');
        const rim=(end,r)=>Array.from({length:10},(_,i)=>{
            const a=i*Math.PI/5,lateral=r*Math.cos(a);
            return [x+(axis?lateral:end),y+(axis?end:lateral),z+.23+r*Math.sin(a)];
        });
        const front=rim(.50,.29),back=rim(-.50,.29);
        for(let i=0;i<10;i++){const j=(i+1)%10;v.face(C('gravel')[i<5?0:1],[back[i],back[j],front[j],front[i]]);}
        v.face(C('gravel')[1],front);v.face(C('steel')[1],rim(.507,.205));
    }
    if(parts.includes('stonewall')){for(let i=0;i<3;i++){b(-.24,0,.22*i,.45,.48,.21,i%2?'gravel':'bedrock');b(.24,0,.22*i,.46,.48,.21,i%2?'bedrock':'gravel');}return;}
    if(parts.includes('footing')||parts.includes('floor'))b(0,0,0,.94,.94,.11,'gravel');
    if(parts.some(k=>['frame','wall','bay','glasswall'].includes(k))){
        const frame=parts.includes('frame'),bay=parts.includes('bay');
        if(!frame)b(0,0,.10,.9,.82,.83,bay?'coral':'cream');
        for(const a of [-.42,.42])for(const d of [-.38,.38])b(a,d,.09,.085,.085,.85,'wood');
        b(0,0,.9,.95,.88,.10,'wood');
        if(!frame){b(0,.417,.23,bay ? .63:.45,.036,bay ? .54:.41,bay?'steel':'glass');b(.453,0,.36,.028,.37,.31,'glass');}
    }
    const r=parts.find(k=>['roof','tinroof','libraryroof','fireroof','hallroof'].includes(k));
    if(r==='fireroof'){
        b(0,0,.98,1.02,.99,.14,'steel');b(0,.49,1.08,.98,.06,.10,'cream');
        if(Math.floor(x)%2){b(-.24,-.19,1.12,.28,.35,.17,'gravel');b(.30,0,1.12,.045,.045,.51,'steel');}
    }else if(r){
        roof(v,x,y,.99+z,r==='tinroof'||r==='libraryroof'?'pine':'roof');
        if(r==='libraryroof'){b(0,0,1.29,.5,.18,.13,'glass');b(0,0,1.42,.54,.23,.06,'cream');}
        if(r==='hallroof' && Math.floor(x)%2===0){
            b(0,0,1.26,.34,.34,.32,'cream');adventurePrism(v,x,y,z+1.58,.29,.02,.28,C('pine'),4);
            b(0,.175,1.36,.15,.02,.14,'steel');
        }
        if(r==='roof')b(-.29,-.10,1.26,.13,.16,.23,'coral');
    }
    if(parts.some(k=>['beam','pile','girder','deck','roaddeck'].includes(k))){
        const deckPart=(along,across,h,length,width,height,k)=>b(axis?across:along,axis?along:across,h,axis?width:length,axis?length:width,height,k);
        for(const side of [-.32,.32])deckPart(0,side,-.26,.2,.17,.60,'wood');
        if(!parts.includes('pile')||parts.includes('deck'))for(const side of [-.28,.28])deckPart(0,side,.12,.99,.14,.20,parts.includes('girder')?'steel':'wood');
        if(parts.includes('deck')||parts.includes('roaddeck')){
            for(let i=0;i<5;i++)deckPart(i*.2-.4,0,.32,.185,.88,.09,parts.includes('roaddeck')?'gravel':'wood');
            deckPart(0,-.42,.41,.07,.07,.32,'wood');deckPart(0,-.42,.73,.99,.06,.05,'cream');
        }
    }
}
function shed(v,x,y,z){
    chip(v,x,y,z,1.08,1,.89,'coral');
    for(let i=0;i<5;i++)chip(v,x-.42+.21*i,y+.505,z+.04,.035,.035,.80,'roof');
    chip(v,x,y+.53,z,.45,.04,.62,'cream');chip(v,x,y+.558,z,.34,.018,.54,'wood');
    chip(v,x+.545,y-.15,z+.34,.03,.35,.32,'glass');roof(v,x,y,z+.88,'steel');
    for(const a of [-.75,.78]){chip(v,x+a,y+.3,z,.06,.065,.37,'wood');chip(v,x+a,y+.32,z+.33,.42,.055,.07,'cream');}
    chip(v,x+.74,y-.21,z,.39,.33,.23,'mixer');chip(v,x+.74,y-.21,z+.23,.07,.34,.014,'wood');
}
function supply(v,p,s,job) {
    const x=p.x+.5,y=p.y+.5,z=zAt(job,s,p.x,p.y);
    chip(v,x,y,z,.91,.91,.09,'wood');
    if(p.material==='parts'){
        for(let i=0;i<3;i++)chip(v,x,y-.22+i*.21,z+.1,.88,.17,.12,'wood');
        chip(v,x,y,z+.23,.65,.27,.15,'cream');
    }else if(p.material==='concrete'){
        adventurePrism(v,x,y,z+.1,.34,.34,.66,C('cream'),8);
        adventurePrism(v,x,y,z+.76,.36,.06,.18,C('mixer'),8);
        chip(v,x+.3,y,z+.1,.16,.26,.28,'steel');
    }else if(s.stock[p.material]){
        const count=Math.min(s.stock[p.material],3);
        for(let i=0;i<count;i++)adventurePrism(v,x-.17+i*.15,y+(i%2?-.12:.12),z+.1,.31,.07,.20+count*.055,C(p.material==='topsoil'?'soil':p.material),6);
    }
}
function meadow(v,x,y,z,t,n){
    const c=C(t.ground),grass=t.ground==='grass',shade=grass && n%5===0?['#acc585',c[1],c[2]]:c;
    const top=z-.095;
    v.box(x+.5,y+.5,-.83,1,1,top+.83,C(t.ground==='water'?'bedrock':'soil'));
    v.box(x+.5,y+.5,top,1,1,.095,shade);
    if(t.ground==='water' && n%3===0)v.face('#b2dfd7',[[x+.2,y+.68,z+.012],[x+.61,y+.66,z+.012],[x+.66,y+.70,z+.012],[x+.25,y+.72,z+.012]]);
    if(grass && n%8===0)v.face('#bed397',[[x+.24,y+.28,z+.005],[x+.36,y+.20,z+.03],[x+.30,y+.36,z+.005]]);
    if(t.ground==='loose-gravel'||t.ground==='bedrock')for(let i=0;i<3;i++)chip(v,x+.21+i*.23,y+.32+(i%2)*.3,z,.09,.07,.025,'gravel');
    if(grass && n%17===2){
        for(const [a,b] of [[.20,.22],[.35,.27],[.26,.41]])v.face('#e2d79c',[[x+a,y+b,z+.015],[x+a+.08,y+b-.03,z+.015],[x+a+.06,y+b+.045,z+.028]]);
    }
    if(t.ground==='yard' && (x===2||x===6) && y%2===0)chip(v,x+.5,y+.5,z,.04,.42,.012,'cream');
    if(t.ground==='road')for(const a of [.28,.70])chip(v,x+.5,y+a,z,.83,.035,.012,'gravel');
}

export function paintSite(canvas,job,s,viewMode,motion,effect,visitor,guide,departing={}){
    const selected=s.vehicles[s.active], follow=viewMode==='close',cols=follow?9:job.width,rows=follow?7:job.height;
    const px=motion?.id===s.active?motion.x:selected.x,py=motion?.id===s.active?motion.y:selected.y;
    const cx=follow?Math.max(cols/2,Math.min(job.width-cols/2,px+.5)):cols/2;
    const cy=follow?Math.max(rows/2,Math.min(job.height-rows/2,py+.5)):rows/2;
    const v=isometricBoard(canvas,cols,rows,cx,cy,.93);if(!v)return null;
    const things=[],pending=taskList(job,s),targets=new Set(pending.map(t=>t.x+','+t.y));
    const advised=new Set(guide?.vehicle===s.active?guide.choices.map(t=>t.x+','+t.y):[]);
    function shadow(x,y,z,width,depth,ground){
        const color=ground==='yard'?'#ad9e81':ground==='water'?'#579ba1':'#8ba16b';
        const rim=Array.from({length:8},(_,i)=>[x+.10+width*Math.cos(i*Math.PI/4),y+.08+depth*Math.sin(i*Math.PI/4),z+.009]);
        v.face(color,rim);
    }
    const mark=(x,y,z,ink)=>locator(v,x+.5,y+.5,z+.02,ink);
    const tiles=terrain(job);
    for(let y=0;y<job.height;y++)for(let x=0;x<job.width;x++){
        const t=s.edits[x+','+y]||tiles[y*job.width+x],z=t.height*.29,n=x*11+y*17;
        meadow(v,x,y,z,t,n);
        if(!t.prop&&!t.build.length&&!t.units&&!targets.has(x+','+y)&&!advised.has(x+','+y))continue;
        things.push({x,y,draw(){
            const a=x+.5,b=y+.5;
            if(['tree','apple','barn','cottage'].includes(t.prop))shadow(a,b,z,.46,.32,t.ground);
            if(t.prop==='apple'){
                chip(v,a,b,z,.16,.17,.57,'wood');
                for(const [dx,dy,h,r] of [[-.19,.06,.45,.37],[.20,0,.48,.35],[0,-.10,.75,.34]]){
                    adventurePrism(v,a+dx,b+dy,z+h,r*.68,r,.24,C('leaf'),7);
                    adventurePrism(v,a+dx,b+dy,z+h+.24,r,r*.34,.24,C('pine'),7);
                }
                for(const [dx,dy,h] of [[.18,.21,.76],[-.2,.30,.67],[.29,.17,.87]])adventurePrism(v,a+dx,b+dy,z+h,.057,.044,.08,C('coral'),6);
            }else if(t.prop==='cottage'){building(v,a,b,z,['footing','wall','roof']);}
            else if(t.prop==='lamp'){chip(v,a,b,z,.09,.09,.85,'steel');chip(v,a,b,z+.85,.19,.19,.2,'cream');}
            else if(t.prop==='tree'){
                chip(v,a,b,z,.18,.18,.48,'wood');
                adventurePrism(v,a,b,z+.35,.47,.12,.55,C('pine'),6);adventurePrism(v,a,b,z+.66,.34,.02,.57,C('leaf'),6);
            }else if(t.prop==='rock'||t.prop==='boulder')adventurePrism(v,a,b,z,.44,.24,t.prop==='rock' ? .20:.56,C('bedrock'),6);
            else if(t.prop==='barn')shed(v,a,b,z);
            else if(t.prop==='reed')for(const d of [-.12,.10,.23])chip(v,a+d,b+d*.7,z,.045,.045,.52+d,'leaf');
            const buried=t.build.includes('pipe') && ['road','loose-gravel'].includes(t.ground);
            if(t.build.length && !buried)building(v,a,b,z,t.build,t.axis);
            if(buried && ((job.id==='drain' && y===6)||(job.id==='flood' && y===5))){
                chip(v,a,b+.53,z-.24,.53,.12,.23,'gravel');chip(v,a,b+.596,z-.23,.33,.02,.16,'steel');
            }
            if(t.units)adventurePrism(v,a,b,z,.4,.1,.33,C(t.pile),7);
            if(targets.has(x+','+y)){
                mark(x,y,z,chalk);
                if(!t.build.length && !t.units){
                    const px=x+.10,py=y+.14;
                    chip(v,px,py,z+.025,.16,.16,.035,'steel');
                    adventurePrism(v,px,py,z+.06,.077,.022,.16,C('coral'),4);
                }
                const task=pending.find(t=>t.x===x && t.y===y),axis=partAxis(job,task,x,y);
                if(task.op==='lift' && axis!==null){
                    const h=t.build.includes('beam')||t.build.includes('girder') ? .36:.06;
                    chip(v,a,b,z+h,axis ? .065:.68,axis ? .68:.065,.025,'mixer');
                }
            }
            if(advised.has(x+','+y))mark(x,y,z,gold);
        }});
    }
    for(const p of siteDepots(job,s))things.push({...p,draw(){supply(v,p,s,job);if(advised.has(p.x+','+p.y))mark(p.x,p.y,zAt(job,s,p.x,p.y)+.11,gold);}});
    for(const a of Object.values(s.vehicles)){
        const moving=departing[a.id] || (motion?.id===a.id?motion:null);
        const x=moving?.x??a.x,y=moving?.y??a.y,z=moving?.z??zAt(job,s,a.x,a.y);
        things.push({x,y,draw(){
            shadow(x+.5,y+.5,z,.46,.33,tile(job,s,a.x,a.y).ground);
            if(a.id===s.active)locator(v,x+.5,y+.5,z+.025,gold,1.04);
            machinery(v,a.id,x+.5,y+.5,z,a.facing,a.load,a.amount,effect?.id===a.id?effect.p:0,effect?.reach,a.axis);
        }});
    }
    if(visitor && job.visitor!=='water')things.push({...visitor,draw(){
        const x=visitor.x+.5,y=visitor.y+.5,t=tile(job,s,Math.round(visitor.x),Math.round(visitor.y));
        const z=t.height*.29+(t.build.some(k=>k==='deck'||k==='roaddeck') ? .42:0);
        if(['walker','family','gardener'].includes(job.visitor)){
            for(let i=0;i<(job.visitor==='family'?2:1);i++){
                chip(v,x+i*.27,y,z,.15,.18,.19,'steel');chip(v,x+i*.27,y,z+.17,.24,.19,.25,i?'loader':'coral');
                adventurePrism(v,x+i*.27,y,z+.42,.12,.12,.16,C('cream'),6);
            }
        }else {
            const [dx,dy]=dir[visitor.d];
            const b=(side,fwd,h,w,l,t,k)=>chip(v,x+dy*side+dx*fwd,y-dx*side+dy*fwd,z+h,dx?l:w,dx?w:l,t,k);
            const fire=job.visitor==='firetruck',lorry=job.visitor==='lorry';
            for(const side of [-.27,.27])for(const f of [-.28,.28])b(side,f,0,.13,.22,.21,'tire');
            b(0,0,.17,.65,1.02,.16,fire?'coral':'tipper');b(0,.27,.32,.55,.42,.32,'glass');
            b(0,.27,.64,.59,.45,.055,'cream');b(0,-.23,.33,.58,.52,lorry ? .13:.37,fire?'coral':'cream');
            if(fire){for(const side of [-.12,.12])b(side,-.18,.71,.04,.64,.045,'hub');for(let i=0;i<4;i++)b(0,-.43+i*.15,.74,.24,.035,.035,'hub');b(0,.27,.70,.18,.09,.08,'glass');}
            if(lorry)for(const side of [-.14,.14])b(side,-.23,.46,.23,.36,.19,'wood');
        }
    }});
    if(visitor && job.visitor==='water'){
        const x=visitor.x+.5,y=visitor.y+.5,t=tile(job,s,Math.round(visitor.x),Math.round(visitor.y));
        if(t.ground==='water')for(const a of [-.2,.15])chip(v,x+a,y,t.height*.29+.025,.30,.055,.02,'cream');
    }
    things.sort((a,b)=>v.depth(a.x,a.y)-v.depth(b.x,b.y));things.forEach(o=>o.draw());
    v.workBadge=null;
    const first=guide?.choices[0];
    if(first&&!s.won&&guide.vehicle===s.active && !motion && !effect){
        const t=tile(job,s,first.x,first.y),machine=Object.values(s.vehicles).some(a=>a.x===first.x&&a.y===first.y);
        const rect=adventureBadge(v,first.x+.5,first.y+.5,t.height*.29+(machine?1.09:t.build.length?1.15:.72),first.label,true);
        v.workBadge={rect,point:first};
    }
    v.finish?.();return v;
}

export function pickSite(v,job,s,u,w){
    // Intersect raised tile tops in painter order. The shared camera supplies the ground ray.
    const hit=(x,y,z,tolerance)=>{
        const [px,py]=v.project(x+.5,y+.5,z);
        return Math.hypot(px-u,py-w)/v.scale<tolerance;
    };
    if(v.workBadge){const {rect:[x,y,wid,h],point}=v.workBadge;if(Math.abs(u-x)<=wid/2 && Math.abs(w-y)<=h/2)return point;}
    for(const vehicle of Object.values(s.vehicles)){
        if(hit(vehicle.x,vehicle.y,zAt(job,s,vehicle.x,vehicle.y)+.45,.52))return vehicle;
    }
    for(const p of siteDepots(job,s))if(hit(p.x,p.y,zAt(job,s,p.x,p.y)+.25,.48))return p;
    const [gx,gy]=v.ground(u,w);
    let best=null,depth=-Infinity;
    for(let y=Math.max(0,Math.floor(gy)-3);y<Math.min(job.height,gy+4);y++)for(let x=Math.max(0,Math.floor(gx)-3);x<Math.min(job.width,gx+4);x++){
        const t=tile(job,s,x,y),z=t.height*.29,[ox,oy]=v.project(0,0,0),[tx,ty]=v.project(0,0,z);
        const [a,b]=v.ground(u+ox-tx,w+oy-ty);
        if(Math.floor(a)===x&&Math.floor(b)===y && v.depth(x,y)>depth){best={x,y};depth=v.depth(x,y);}
    }
    return best;
}

export function machineIcon(canvas,id){
    const v=canvasBoardView(canvas,1.45,1.6,.5,.43,.98);
    if(v)machinery(v,id,.5,.5,0,0,null,0,0);
}
export function projectIcon(canvas,job){
    const v=canvasBoardView(canvas,4,3.2,1.5,1.15,.88);if(!v)return;
    const crossing=['creek','wetland','channel'].includes(job.land);
    for(let y=0;y<3;y++)for(let x=0;x<4;x++)meadow(v,x,y,0,{ground:crossing&&x===2?'water':'grass'},x*3+y);
    if(crossing){building(v,1.5,1.5,0,['pile','deck']);building(v,2.5,1.5,0,['beam','deck']);}
    else if(job.stages.some(st=>st.tasks.some(t=>t.op==='lift'))){
        const parts=job.stages.flatMap(st=>st.tasks.filter(t=>t.op==='lift').map(t=>t.finish));
        building(v,1.7,1.2,0,parts);
    }else if(job.id==='garden')building(v,1.8,1.2,0,['garden']);
    else for(let x=0;x<4;x++)chip(v,x+.5,1.5,.01,.99,.9,.09,'road');
    machinery(v,job.stages.some(st=>st.tasks.some(t=>t.op==='lift'))?'crane':'loader',.7,1.8,.025,0,null,0,0);
}

export function paintMap(canvas){
    const w=canvas.width=800,h=canvas.height=460,c=canvas.getContext('2d');
    const paper=c.createLinearGradient(0,0,w,h);paper.addColorStop(0,'#e1e5b7');paper.addColorStop(1,'#b3cfa4');
    c.fillStyle=paper;c.fillRect(0,0,w,h);
    c.strokeStyle='#81bdc4';c.lineWidth=28;c.beginPath();c.moveTo(260,-10);
    c.bezierCurveTo(180,100,470,140,400,230);c.bezierCurveTo(370,300,150,345,210,470);c.stroke();
    c.lineJoin=c.lineCap='round';
    function trail(color,width){
        c.beginPath();c.strokeStyle=color;c.lineWidth=width;
        for(let i=0;i<16;i++){
            const row=Math.floor(i/4),col=row%2?3-i%4:i%4;
            if(!i)c.moveTo(100,58);else c.lineTo((col+.5)*w/4,(row+.5)*h/4);
        }
        c.stroke();
    }
    trail('#bcab85',11);trail('#f8e0ad',7);
    for(let i=0;i<48;i++){
        const x=(i*197+19)%w,y=(i*89+12)%h,r=4+i%4;
        c.fillStyle=i%3?'#7fa379':'#8faf82';c.beginPath();c.moveTo(x,y-r*2);c.lineTo(x-r,y+r);c.lineTo(x+r,y+r);c.fill();
    }
}
