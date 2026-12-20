export const fleet={
    loader:'Wheel loader',tipper:'Tipper truck',dozer:'Bulldozer',roller:'Road roller',
    excavator:'Excavator',crane:'Mobile crane',mixer:'Concrete mixer'
};
export const names={soil:'soil',topsoil:'topsoil',gravel:'gravel',concrete:'concrete',footing:'footing',
    frame:'timber frame',roof:'cottage roof',tinroof:'shed roof',wall:'wall panel',glasswall:'glazed panel',bay:'garage bay',
    hallroof:'hall roof',libraryroof:'roof truss',fireroof:'station roof',pile:'timber pile',beam:'timber beam',
    girder:'steel girder',deck:'deck panel',roaddeck:'road deck',pipe:'culvert pipe',stonewall:'stone block',floor:'floor panel'};
export const operators={dig:'excavator',break:'excavator',open:'excavator',tip:'tipper',grade:'dozer',roll:'roller',
    pour:'mixer',lift:'crane',plant:'loader'};
export const dir=[[1,0],[0,1],[-1,0],[0,-1]];
export const key=(x,y)=>x+','+y;
export const depots=[
    {x:2,y:5,material:'gravel',name:'Gravel pile'}, {x:3,y:6,material:'soil',name:'Earth bay'},
    {x:3,y:8,material:'topsoil',name:'Topsoil bay'}, {x:5,y:2,material:'concrete',name:'Batch plant'},
    {x:6,y:2,material:'parts',name:'Lifting yard'}
];
const oldBays={loader:[2,4],tipper:[4,4],excavator:[5,4],dozer:[4,6],roller:[5,6],crane:[3,4],mixer:[2,6]};
const bayCache=new WeakMap();
export function siteBays(job){
    if(!bayCache.has(job)){
        const trucks=new Set(job.stages.flatMap(stage=>stage.tasks.map(t=>operators[t.op])));
        if(trucks.has('tipper'))trucks.add('loader');
        // Keep the fleet bar order, leaving a tile between machines for their tools.
        const ids=Object.keys(fleet).filter(id=>trucks.has(id));
        bayCache.set(job,Object.fromEntries(ids.map((id,i)=>[id,[1,2+2*i]])));
    }
    return bayCache.get(job);
}
export function inParkingRow(job,x,y,includeExit=false){
    return x<=(includeExit?2:1) && y>=1 && y<=Object.values(siteBays(job)).at(-1)[1]+1;
}
function park(v){
    [v.x,v.y]=v.bay;
    v.facing=0;
}
export function isParked(v){
    return v.x===v.bay[0] && v.y===v.bay[1];
}
export function switchVehicle(s,id){
    if(!s.vehicles[id] || !isParked(s.vehicles[s.active]) || !isParked(s.vehicles[id]))return false;
    s.active=id;return true;
}
export function partAxis(job,task,x,y){
    if(task.material==='pipe')return 1;
    if(['beam','girder','roaddeck','deck'].includes(task.material))return job.id==='wetland' && x===9 && y!==6?1:0;
    return null;
}
export const longPart=m=>['pipe','beam','girder','roaddeck','deck'].includes(m);
const includes=(cells,x,y)=>cells?.some(([a,b])=>a===x && b===y);
const hash=(x,y,n)=>Math.abs((x*73856093 ^ y*19349663 ^ n*83492791)>>>0);
const terrainCache=new WeakMap();
export function terrain(job) {
    if(terrainCache.has(job))return terrainCache.get(job);
    const reserved=new Set([...depots.map(p=>[p.x,p.y]),...job.route,
        ...job.stages.flatMap(s=>s.tasks.flatMap(t=>t.cells))].map(([x,y])=>key(x,y)));
    const tiles=[];
    for(let y=0;y<job.height;y++)for(let x=0;x<job.width;x++){
        const n=hash(x,y,job.id.length), edge=x===0||y===0||x===job.width-1||y===job.height-1;
        let ground='grass',height=0,prop=null;
        const parking=inParkingRow(job,x,y,true);
        if(parking || x>=2 && x<=6 && y>=2 && y<=8) ground='yard';
        if((job.land==='creek'||job.land==='wetland') && (x===8||x===9)){
            const ford=y===9||y===10;ground=ford?'clay':'water';height=ford?0:-1;
        }
        if(job.land==='pond' && x>10 && y>6 && y<10) {ground='water';height=-1;}
        if(job.id==='drain' && (x===9 && [2,3,7,8].includes(y) || x===10 && y===8)){ground='water';height=-1;}
        if(job.land==='channel' && (x===10 && y<=1 || x>=9 && x<=13 && y>=8 && y<=10)) {ground='water';height=-1;}
        if(job.land==='quarry' && x>7 && y<5) {ground='bedrock';height=1;}
        if(job.land==='hills' && y<4 && x>=7) {ground='clay';height=1;}
        if(job.land==='wetland' && ground==='grass' && x>=7 && x<=11) ground='sand';
        if(includes(job.high,x,y))height=1;
        if(includes(job.low,x,y))height=-1;
        if(includes(job.rocks,x,y)){ground='bedrock';prop='boulder';}
        if(!parking && !reserved.has(key(x,y)) && (edge || x>job.width-5 || y>job.height-3)){
            if(ground==='water') {if(n%3===0)prop='reed';}
            else if(n%7<2)prop=job.land==='quarry'?'boulder':'tree';
            else if(n%13===0)prop='rock';
        }
        if(!reserved.has(key(x,y)) && ground==='grass'){
            if(job.land==='village' && y===1 && x>7 && x%4===0)prop='cottage';
            if(job.land==='village' && y===2 && x>8 && x%4===1)prop='lamp';
            if((job.land==='garden'||job.land==='orchard') && prop==='tree' && n%3!==0)prop='apple';
            if((job.land==='creek'||job.land==='wetland') && (x===7||x===10) && y%3===0)prop='reed';
        }
        if(job.landmark?.[0]===x && job.landmark[1]===y)prop='barn';
        tiles.push({ground,height,prop,build:[]});
    }
    terrainCache.set(job,tiles);return tiles;
}
export function tile(job,s,x,y){
    return s.edits[key(x,y)] || terrain(job)[y*job.width+x];
}
const inside=(j,x,y)=>x>=0&&y>=0&&x<j.width&&y<j.height;
export function taskList(job,s) {
    return (job.stages[s.stage]?.tasks || []).flatMap((t,i)=>{
        const done=s.done[i]||[];
        return done.length>=(t.count||t.cells.length)?[]:t.cells.filter(([x,y])=>!done.includes(key(x,y))).map(([x,y])=>({...t,x,y,group:i}));
    });
}
export function createSite(job,builtSites=[]) {
    const vehicles={};
    for(const [id,bay] of Object.entries(siteBays(job))){
        vehicles[id]={id,bay,load:null,amount:0};
        park(vehicles[id]);
    }
    const gravel=job.stages.flatMap(s=>s.tasks).filter(t=>t.op==='tip'&&t.material==='gravel').reduce((n,t)=>n+t.cells.length,0);
    const edits={};
    // The farm site shares the creek with the earlier footbridge job.
    if(job.id==='farmbridge' && builtSites.includes('footbridge')){
        for(const x of [8,9])edits[key(x,2)]={...terrain(job)[2*job.width+x],height:0,prop:null,build:['beam','deck'],footpath:true};
    }
    return {layout:4,stage:0,done:{},edits,vehicles,active:job.stages[0].tasks[0].op==='tip'?'loader':operators[job.stages[0].tasks[0].op],
        stock:{gravel,soil:0,topsoil:job.soilStock||0},haul:null,won:false};
}
export function upgradeSite(job,s){
    const bays=siteBays(job);
    for(const v of Object.values(s.vehicles))v.bay=bays[v.id];
    if(s.layout===4)return s;
    const active=s.vehicles[s.active], [oldX,oldY]=oldBays[s.active];
    for(const v of Object.values(s.vehicles)){
        if(v!==active)park(v);
    }
    if(active.x===oldX && active.y===oldY ||
        Object.values(s.vehicles).some(v=>v!==active && v.x===active.x && v.y===active.y) ||
        siteDepots(job).some(p=>p.x===active.x && p.y===active.y))park(active);
    // Return stockpiles from the former meadow before paving the parking row.
    for(const [k,edit] of Object.entries(s.edits)){
        const [x,y]=k.split(',').map(Number);
        if(!inParkingRow(job,x,y))continue;
        if(edit?.units && Object.hasOwn(s.stock,edit.pile))s.stock[edit.pile]+=edit.units;
        delete s.edits[k];
    }
    if(s.layout!==3 && (job.id==='driveway'||job.id==='quarry')){
        const driveway=job.id==='driveway',oldEnd=driveway?10:11;
        const cells=job.stages[0].tasks[0].cells;
        const added=s.layout===2?cells.slice(12):cells.filter(([x,y])=>x<8 || x>oldEnd || y!==(driveway?6:5));
        if(driveway && !s.stage)s.stock.gravel+=added.length;
        for(const [x,y] of added){
            const k=key(x,y),edit=s.edits[k];
            if(edit?.units && Object.hasOwn(s.stock,edit.pile))s.stock[edit.pile]+=edit.units;
            delete s.edits[k];
            if(s.stage>0){
                const ground=s.stage===1?(driveway?'grass':'bedrock'):s.stage===2?'loose-gravel':'road';
                patch(job,s,x,y,{prop:null,height:0,ground,units:s.stage===1?1:0,pile:s.stage===1?'gravel':null,reserved:driveway&&s.stage===1});
            }
        }
    }
    s.layout=4;return s;
}
const depotCache=new WeakMap();
export function siteDepots(job){
    if(!depotCache.has(job)){
        const tasks=job.stages.flatMap(st=>st.tasks);
        depotCache.set(job,depots.filter(d=>d.material==='parts'?tasks.some(t=>t.op==='lift'):
            d.material==='concrete'?tasks.some(t=>t.op==='pour'):
            tasks.some(t=>t.material===d.material && ['dig','tip','plant'].includes(t.op))));
    }
    return depotCache.get(job);
}
export function canDrive(job,s,v,x,y,fromX=v.x,fromY=v.y) {
    if(!inside(job,x,y))return false;
    const t=tile(job,s,x,y);
    if(t.prop && t.prop!=='reed' || t.build.some(b=>['wall','bay','glasswall','stonewall','frame','pile'].includes(b)) && !t.build.includes('deck'))return false;
    if(t.ground==='water'&&!t.build.some(b=>b==='deck'||b==='roaddeck'))return false;
    if(t.footpath && (v.amount>0 || !['loader','excavator'].includes(v.id)))return false;
    if(t.ground==='clay' && v.id==='tipper' && v.amount>=3)return false;
    if(Math.abs(t.height-tile(job,s,fromX,fromY).height)>1)return false;
    if(siteDepots(job,s).some(p=>p.x===x && p.y===y))return false;
    return !Object.values(s.vehicles).some(p=>p!==v && p.x===x && p.y===y);
}
export function drive(job,s,v,d) {
    v.facing=d;
    const [dx,dy]=dir[d],x=v.x+dx,y=v.y+dy;
    if(!canDrive(job,s,v,x,y))return false;
    v.x=x;v.y=y;return true;
}
export function actionsAt(job,s,v,x,y,earthworks=false) {
    if(s.won || !inside(job,x,y))return [];
    const acts=[],t=tile(job,s,x,y);
    const offer=(kind,label,other={})=>acts.push({kind,label,x,y,...other});
    for(const task of taskList(job,s).filter(a=>a.x===x&&a.y===y && operators[a.op]===v.id)){
        const m=task.material;
        const verbs={dig:'Dig '+names[m],break:'Break rock',open:'Open inlet',tip:'Tip '+names[m],grade:'Spread '+names[m],roll:'Roll surface',
            pour:'Pour concrete',lift:'Set '+names[m],plant:'Plant bed'};
        const available={dig:!v.amount,break:t.prop==='boulder',open:true,tip:v.load===m && (!t.pile||t.pile===m),
            grade:t.pile===m&&t.units>0,roll:t.ground==='loose-gravel',pour:v.load==='concrete',lift:v.load===m && (!longPart(m)||v.axis===partAxis(job,task,x,y)),plant:v.load==='topsoil'};
        if(available[task.op])offer('work',verbs[task.op],{task});
    }
    const depot=siteDepots(job,s).find(d=>d.x===x&&d.y===y);
    if(depot){
        const m=depot.material;
        if((v.id==='loader'||v.id==='excavator'||v.id==='tipper') && v.amount && v.load===m)offer('return','Unload '+names[m],{material:m});
        if(v.id==='loader'&&!v.amount&&s.stock[m]>0)offer('scoop','Scoop '+names[m],{material:m});
        if(v.id==='loader'&&!v.amount && s.stock[m]===0 && taskList(job,s).some(t=>['tip','plant'].includes(t.op)&&t.material===m) &&
            !Object.values(s.vehicles).some(p=>p.load===m) && !Object.values(s.edits).some(t=>t.pile===m && t.units && !t.reserved))
            offer('resupply','Order one scoop of '+names[m],{material:m});
        if(v.id==='crane'&&!v.amount&&m==='parts'){
            for(const task of taskList(job,s).filter(t=>t.op==='lift')){
                if(!acts.some(a=>a.material===task.material))offer('pickup','Hoist '+names[task.material],{material:task.material});
            }
        }
        if(v.id==='mixer'&&m==='concrete'&&v.amount<3)offer('batch','Fill mixer',{material:'concrete'});
    }
    const truck=s.vehicles.tipper;
    if(truck && truck.x===x&&truck.y===y && ['loader','excavator'].includes(v.id) && v.amount && truck.amount<3 && (!truck.amount||truck.load===v.load))
        offer('transfer','Load tipper',{material:v.load});
    if(earthworks && !depot && !inParkingRow(job,x,y) && !t.prop && !t.build.length && t.ground!=='water' &&
        !Object.values(s.vehicles).some(p=>p.x===x && p.y===y) &&
        !job.stages.some(st=>st.tasks.some(task=>includes(task.cells,x,y)))){
        const loose=['gravel','soil','topsoil'];
        if(v.amount && loose.includes(v.load) && (!t.units||t.pile===v.load) && (t.units||0)<3)
            offer('stash','Make a '+names[v.load]+' pile',{material:v.load});
        if(!v.amount && ['loader','excavator'].includes(v.id) && t.units)
            offer('reclaim','Scoop stockpile',{material:t.pile});
        if(!v.amount && v.id==='excavator' && !t.units && t.height>=0 && ['grass','soil','clay','sand'].includes(t.ground))
            offer('cut','Excavate one scoop',{material:t.ground==='grass'?'topsoil':'soil'});
        if(v.id==='dozer' && t.units){
            if(t.height<0 || ['sand','clay'].includes(t.ground))offer('landfill','Grade the fill',{material:t.pile});
            else {
                const [dx,dy]=dir[v.facing],nx=x+dx,ny=y+dy;
                if(canDrive(job,s,v,nx,ny,x,y) && !inParkingRow(job,nx,ny) && !job.stages.some(st=>st.tasks.some(task=>includes(task.cells,nx,ny)))){
                    const next=tile(job,s,nx,ny);
                    if(!next.build.length && (!next.units||next.pile===t.pile) && (next.units||0)<3)offer('push','Push pile forward',{material:t.pile});
                }
            }
        }
    }
    return acts;
}
// Standoff and orientation depend on the implement. A tipper discharges behind its cab.
function stance(v,a,x,y){
    const dx=a.x-x,dy=a.y-y,dist=Math.abs(dx)+Math.abs(dy);
    if(a.kind==='drive'||a.kind==='park'||a.task?.op==='roll')return dist===0?v.facing:null;
    const reach=v.id==='crane'?3:1;
    if((dx && dy)||dist<1||dist>reach)return null;
    const d=dir.findIndex(([i,j])=>i===Math.sign(dx)&&j===Math.sign(dy));
    return v.id==='tipper'?(d+2)%4:d;
}
export function routeTo(job,s,v,a) {
    if(a.task && Object.values(s.vehicles).some(p=>p!==v && p.x===a.x && p.y===a.y))return null;
    if(a.kind==='rotate'||a.kind==='recover')return {steps:[],facing:v.facing};
    const start=v.y*job.width+v.x, queue=[start],prev=new Map([[start,null]]);
    for(let i=0;i<queue.length;i++){
        const id=queue[i],x=id%job.width,y=Math.floor(id/job.width),facing=stance(v,a,x,y);
        if(facing!==null){
            const steps=[];for(let p=id;p!==start;){const [from,d]=prev.get(p);steps.push(d);p=from;}
            return {steps:steps.reverse(),facing};
        }
        for(let d=0;d<4;d++){
            const nx=x+dir[d][0],ny=y+dir[d][1],n=ny*job.width+nx;
            if(!prev.has(n)&&canDrive(job,s,v,nx,ny,x,y)){queue.push(n);prev.set(n,[id,d]);}
        }
    }
    return null;
}
export function reachableTool(job,s,v,earthworks=false) {
    const [a,b]=dir[v.facing],sign=v.id==='tipper'?-1:1;
    if(v.id==='roller')return actionsAt(job,s,v,v.x,v.y)[0];
    for(let i=1;i<=(v.id==='crane'?3:1);i++){
        const action=actionsAt(job,s,v,v.x+a*i*sign,v.y+b*i*sign,earthworks)[0];
        if(action)return action;
    }
}
function take(v){if(--v.amount===0)v.load=null;}
function give(v,m,n=1){v.load=m;v.amount+=n;}
function patch(job,s,x,y,data){s.edits[key(x,y)]={...tile(job,s,x,y),...data};}
function flood(job,s) {
    // Flow through connected excavated ground and the buried culvert, preserving the road surface.
    const [start]=job.watercourse,queue=[start],seen=new Set();
    for(let i=0;i<queue.length;i++){
        const [x,y]=queue[i],k=key(x,y);
        if(seen.has(k)||!includes(job.watercourse,x,y))continue;
        seen.add(k);
        const t=tile(job,s,x,y);
        if(t.ground!=='water' && t.height>=0 && !t.build.includes('pipe'))continue;
        if(!t.build.includes('pipe'))patch(job,s,x,y,{ground:'water',height:-1});
        for(const [dx,dy] of dir)queue.push([x+dx,y+dy]);
    }
}
export function operate(job,s,v,request) {
    if(request?.kind==='rotate'){
        if(s.won || v.id!=='crane' || !longPart(v.load))return false;
        v.axis=1-v.axis;return true;
    }
    if(request?.kind==='recover'){
        const spot=parkingSpot(job,s,v);
        if(routeTo(job,s,v,spot))return false;
        park(v);return true;
    }
    if(!request || v.facing!==stance(v,request,v.x,v.y))return false;
    if(request.kind==='park'){
        if(!isParked(v))return false;
        park(v);return true;
    }
    const a=actionsAt(job,s,v,request.x,request.y,true).find(a=>a.kind===request.kind && a.material===request.material && a.task?.op===request.task?.op);
    if(!a || a.task && Object.values(s.vehicles).some(p=>p!==v && p.x===a.x && p.y===a.y))return false;
    const {x,y,kind,material:m,task}=a,t=tile(job,s,x,y);
    if(kind==='stash'){patch(job,s,x,y,{pile:m,units:(t.units||0)+1});take(v);}
    if(kind==='reclaim'){give(v,m);patch(job,s,x,y,{units:t.units-1,pile:t.units>1?m:null});}
    if(kind==='cut'){give(v,m);patch(job,s,x,y,{ground:'soil',height:t.height-1});}
    if(kind==='landfill')patch(job,s,x,y,{ground:m==='gravel'?'road':'soil',height:Math.max(0,t.height),units:t.units-1,pile:t.units>1?m:null});
    if(kind==='push'){
        const [dx,dy]=dir[v.facing],next=tile(job,s,x+dx,y+dy);
        patch(job,s,x+dx,y+dy,{pile:m,units:(next.units||0)+1});patch(job,s,x,y,{pile:t.units>1?m:null,units:t.units-1});
    }
    if(kind==='return'){s.stock[m]+=v.amount;v.amount=0;v.load=null;}
    if(kind==='scoop'){s.stock[m]--;give(v,m);}
    if(kind==='resupply')s.stock[m]++;
    if(kind==='pickup'){give(v,m);v.axis=1;}
    if(kind==='batch'){v.load=m;v.amount=3;}
    if(kind==='transfer'){give(s.vehicles.tipper,m);take(v);}
    if(!task)return true;
    const mat=task.material;
    switch(task.op){
    case 'dig': give(v,mat);patch(job,s,x,y,{height:t.height-1,ground:'soil'});break;
    case 'open':patch(job,s,x,y,{ground:'water',height:-1});flood(job,s);break;
    case 'break':patch(job,s,x,y,{prop:null,pile:'gravel',units:1,ground:'bedrock'});break;
    case 'tip':take(v);patch(job,s,x,y,{reserved:true,pile:mat,units:(t.units||0)+1});s.haul=mat;break;
    case 'grade':patch(job,s,x,y,{reserved:false,height:Math.max(0,t.height),ground:mat==='gravel'?'loose-gravel':'soil',units:0,pile:null});break;
    case 'roll':patch(job,s,x,y,{ground:'road',height:0});break;
    case 'pour':case 'lift':case 'plant':
        take(v);patch(job,s,x,y,{build:[...t.build,task.finish],axis:partAxis(job,task,x,y)??t.axis,height:task.finish==='pipe'?t.height:Math.max(0,t.height)});break;
    }
    (s.done[task.group]??=[]).push(key(x,y));
    if(!taskList(job,s).length){s.stage++;s.done={};s.won=s.stage===job.stages.length;}
    return true;
}

export function parkingSpot(job,s,v){
    const [x,y]=v.bay;
    return {x,y,kind:'park',label:'Park '+fleet[v.id]};
}

// Clear the visitor's route using the same vehicle footprints and driving rules as the player.
export function clearOpeningRoute(job,s){
    const paths={};
    if(job.visitor==='water')return paths;
    const lane=new Set(job.route.map(([x,y])=>key(x,y)));
    for(const v of Object.values(s.vehicles)){
        if(!lane.has(key(v.x,v.y)))continue;
        const shoulders=[];
        for(let y=0;y<job.height;y++)for(let x=0;x<job.width;x++){
            if(!lane.has(key(x,y)) && canDrive(job,s,v,x,y,x,y))shoulders.push({x,y,kind:'drive',distance:Math.abs(v.x-x)+Math.abs(v.y-y)});
        }
        shoulders.sort((a,b)=>a.distance-b.distance);
        for(const target of shoulders){
            const path=routeTo(job,s,v,target);
            if(!path)continue;
            const points=[[v.x,v.y]];
            for(const d of path.steps){drive(job,s,v,d);points.push([v.x,v.y]);}
            paths[v.id]=points;break;
        }
    }
    return paths;
}
