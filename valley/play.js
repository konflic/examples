import {jobs,openingDays} from './jobs.js';
import {actionsAt,clearOpeningRoute,createSite,dir,drive,fleet,longPart,operate,parkingSpot,reachableTool,routeTo,siteDepots,taskList,tile} from './site.js';
import {describeVehicle,orders} from './orders.js';
import {machineIcon,paintSite,pickSite,projectIcon,paintMap} from './art.js';

const $=id=>document.getElementById(id);
if(matchMedia('(any-pointer: fine)').matches) startBuilder();
else {
    $('campaign-panel').remove();$('builder').hidden=true;$('desktop-note').hidden=false;
}

function startBuilder(){
    const canvas=$('construction-field'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
    let job,s,plan,view,campaign,history=[],trip,motion,effect,frame=0,visitor,finishTime,exits={},notice='';
    const storage=id=>'valley-site-v1-'+id;
    const active=()=>s.vehicles[s.active];
    function save(){
        try{localStorage.setItem(storage(job.id),JSON.stringify(s));}catch{/* Storage is optional. */}
    }
    function read(j){
        const completed=jobs.filter((_,i)=>$('level-picker').options[i]?.textContent.endsWith('✓')).map(site=>site.id);
        const fresh=createSite(j,completed);
        try{
            const data=JSON.parse(localStorage.getItem(storage(j.id)));
            if(data && Number.isInteger(data.stage) && data.stage>=0 && data.stage<=j.stages.length &&
                data.won===(data.stage===j.stages.length) && data.edits && data.done && data.stock &&
                Object.keys(fresh.vehicles).every(id=>{
                    const v=data.vehicles?.[id];
                    return v?.id===id && Number.isInteger(v.x)&&v.x>=0&&v.x<j.width && Number.isInteger(v.y)&&v.y>=0&&v.y<j.height &&
                        Number.isInteger(v.facing)&&v.facing>=0&&v.facing<4 && Number.isInteger(v.amount)&&v.amount>=0&&v.amount<=3;
                }) && Object.hasOwn(fresh.vehicles,data.active))return data;
        }catch{/* Begin a new site if the saved record is unreadable. */}
        return fresh;
    }
    function forget(j){try{localStorage.removeItem(storage(j.id));}catch{/* Optional. */}}
    function focusBoard(){
        const menu=$('game-menu');if(menu?.matches(':popover-open'))menu.hidePopover();
        canvas.focus({preventScroll:true});
    }
    function stop(){trip=null;motion=null;effect=null;}
    function remember(){history.push(structuredClone(s));if(history.length>80)history.shift();}
    function select(id){
        if(!s.vehicles[id])return;
        stop();s.active=id;notice='';save();sync();focusBoard();
    }
    function fleetButtons(){
        $('fleet').replaceChildren();
        for(const [index,v] of Object.values(s.vehicles).entries()){
            const button=document.createElement('button'),icon=document.createElement('canvas'),name=document.createElement('span');
            button.type='button';button.dataset.vehicle=v.id;button.title=(index+1)+' · '+fleet[v.id];
            icon.setAttribute('aria-hidden','true');name.textContent=fleet[v.id];button.append(icon,name);
            button.onclick=()=>select(v.id);$('fleet').append(button);machineIcon(icon,v.id);
        }
    }
    function buildOrders(){
        const list=$('order-list');list.replaceChildren();
        if(!plan)return;
        if(plan.vehicle!==s.active){
            const b=document.createElement('button');b.type='button';b.textContent='Select '+fleet[plan.vehicle];b.onclick=()=>select(plan.vehicle);list.append(b);return;
        }
        const v=active(),entries=plan.choices.map(a=>({a,path:routeTo(job,s,v,a)}));
        entries.sort((a,b)=>(a.path?.steps.length??Infinity)-(b.path?.steps.length??Infinity));
        for(const {a,path} of entries){
            const b=document.createElement('button');b.type='button';b.disabled=!path;
            b.textContent=a.label+' · '+String.fromCharCode(65+a.x)+(a.y+1);b.onclick=()=>issue(a);
            list.append(b);
        }
    }
    function sync(){
        plan=orders(job,s);
        const v=active(),task=reachableTool(job,s,v,$('earthworks').checked);
        $('job-stage').textContent='Job '+(jobs.indexOf(job)+1)+' / '+jobs.length+' · '+(s.won?'Complete':'Stage '+(s.stage+1)+' / '+job.stages.length);
        $('job-name').textContent=job.title;$('job-brief').textContent=job.brief;
        $('stage-title').textContent=s.won?'Open for use':job.stages[s.stage].title;
        const hint=plan?(plan.vehicle===s.active?'':'Select '+fleet[plan.vehicle]+'. ')+plan.hint:openingDays[job.id];
        $('instruction').textContent=notice||hint;
        $('tool').textContent=s.won?'Job report':task?.label||'Use tool';
        $('tool').disabled=!s.won && !task;
        $('rotate').hidden=s.won||!longPart(v.load);
        $('repeat').hidden=!s.haul || !taskList(job,s).some(t=>t.op==='tip'&&t.material===s.haul);
        for(const b of $('fleet').children){
            const machine=s.vehicles[b.dataset.vehicle];
            b.setAttribute('aria-pressed',String(machine.id===s.active));
            b.querySelector('span').textContent=describeVehicle(machine);
        }
        $('recover').disabled=s.won;
        campaign.update(history.length>0,s.won);buildOrders();redraw();
    }
    function report(){
        finishTime=null;
        if(!s.won || document.querySelector('dialog[open]'))return;
        showReplayDialog(job.title+' complete',openingDays[job.id]+' Your finished site is saved on the valley map.',()=>{
            if(campaign.nextLabel==='Play again')forget(jobs[0]);
            campaign.next();focusBoard();
        },campaign.nextLabel,'Stay on site');
    }
    function completeAction(a,fromTrip){
        const v=active(),before=s.stage;
        let worked=true;
        if(a.kind!=='drive')worked=operate(job,s,v,a);
        else if(v.id==='roller'){
            const roll=reachableTool(job,s,v);
            if(roll)operate(job,s,v,roll);
        }
        notice=worked?'':'That tool cannot reach this square from here.';
        if(worked && a.kind!=='drive')uiAudio.beep(before===s.stage?330:580,.065,.09);
        if(s.won)exits=clearOpeningRoute(job,s);
        save();sync();
        if(s.won){
            finishTime=performance.now();uiAudio.win();celebrateWin();redraw();
        }else if(worked && fromTrip)fromTrip();
    }
    function advance(now){
        if(!trip)return;
        const v=active(),{action:a,path}=trip;
        if(trip.index<path.steps.length){
            const d=path.steps[trip.index++],x=v.x,y=v.y,z=tile(job,s,x,y).height*.29;
            if(!drive(job,s,v,d)){stop();notice='The aisle is blocked. Move the parked vehicle or choose another approach.';sync();return;}
            motion={id:v.id,fromX:x,fromY:y,x,y,fromZ:z,z,start:now};
            return;
        }
        if(a.kind!=='drive' && a.kind!=='park' && a.kind!=='recover' && a.task?.op!=='roll')v.facing=path.facing;
        if(a.kind!=='drive' && a.kind!=='park' && a.kind!=='recover' && !reduced.matches && !effect){
            effect={id:v.id,start:now,p:0,reach:Math.max(1,Math.abs(a.x-v.x)+Math.abs(a.y-v.y))};return;
        }
        const next=trip.after;stop();completeAction(a,next);
    }
    function issue(a,after){
        if(!a || s.won)return;
        const v=active(),path=routeTo(job,s,v,a);
        if(!path){notice='No clear approach. Move a parked machine or use Tow in Yard tools.';sync();return;}
        stop();remember();notice='';uiAudio.resume();focusBoard();
        if(reduced.matches){
            for(const d of path.steps)drive(job,s,v,d);
            if(a.kind!=='drive'&&a.task?.op!=='roll')v.facing=path.facing;
            completeAction(a,after);return;
        }
        trip={action:a,path,index:0,after};advance(performance.now());redraw();
    }
    function manual(d){
        if(s.won)return;
        stop();remember();const v=active(),x=v.x,y=v.y;
        const moved=drive(job,s,v,d);notice='';
        if(moved){
            if(!reduced.matches)motion={id:v.id,fromX:x,fromY:y,x,y,fromZ:tile(job,s,x,y).height*.29,z:tile(job,s,x,y).height*.29,start:performance.now()};
            completeAction({kind:'drive',x:v.x,y:v.y});
        }else{notice=reachableTool(job,s,v,$('earthworks').checked)?.label?'Tool aligned. Press Space to work.':'Choose an open square or turn the machine.';save();sync();}
    }
    function repeat(){
        const material=s.haul;
        function leg(n){
            const order=orders(job,s);
            if(!order || !n || !taskList(job,s).some(t=>t.op==='tip'&&t.material===material))return;
            const v=s.vehicles[order.vehicle],a=order.choices.find(a=>routeTo(job,s,v,a));
            if(!a)return;
            s.active=v.id;sync();issue(a,a.task?.op==='tip'?null:()=>leg(n-1));
        }
        leg(7);
    }
    function draw(now){
        frame=0;
        if(motion){
            const p=reduced.matches?1:Math.max(0,Math.min(1,(now-motion.start)/115)),v=s.vehicles[motion.id];
            motion.x=motion.fromX+(v.x-motion.fromX)*p;motion.y=motion.fromY+(v.y-motion.fromY)*p;
            motion.z=motion.fromZ+(tile(job,s,v.x,v.y).height*.29-motion.fromZ)*p;
            if(p>=1){motion=null;advance(now);}
        }else if(effect){
            effect.p=Math.max(0,Math.min(1,(now-effect.start)/290));
            if(effect.p>=1)advance(now);
        }
        const departing={};
        if(finishTime!==null){
            const elapsed=Math.max(0,now-finishTime),clearTime=reduced.matches||!Object.keys(exits).length?0:600;
            if(elapsed<clearTime){
                for(const [id,path] of Object.entries(exits)){
                    const t=(path.length-1)*Math.max(0,elapsed)/clearTime,i=Math.min(path.length-2,Math.floor(t));
                    const [x,y]=path[i],[xx,yy]=path[i+1];
                    departing[id]={x:x+(xx-x)*(t-i),y:y+(yy-y)*(t-i),z:tile(job,s,x,y).height*.29};
                }
            }
            const p=reduced.matches?1:Math.max(0,Math.min(1,(elapsed-clearTime)/2300));
            visitor=elapsed<clearTime?null:visitorAt(p);
            if(p>=1)report();
        }
        view=paintSite(canvas,job,s,$('camera').value,motion,effect,visitor,plan,departing);
        if(motion||effect||finishTime!==null)redraw();
    }
    function visitorAt(p){
        const route=job.route,n=(route.length-1)*p,i=Math.min(route.length-2,Math.floor(n)),[x,y]=route[i],[xx,yy]=route[i+1];
        return {x:x+(xx-x)*(n-i),y:y+(yy-y)*(n-i),d:Math.max(0,dir.findIndex(([a,b])=>a===Math.sign(xx-x)&&b===Math.sign(yy-y)))};
    }
    function redraw(){if(!frame)frame=requestAnimationFrame(draw);}
    function load(j){
        stop();job=j;s=read(j);history=[];notice='';visitor=s.won?visitorAt(1):null;finishTime=null;
        fleetButtons();sync();
    }
    function undo(){
        if(!history.length)return;
        stop();s=history.pop();finishTime=null;visitor=null;notice='Last command undone.';save();sync();
    }
    campaign=createPuzzleCampaign({levels:jobs,storageKey:'valley-builders-campaign-v1',loadLevel:load,onRestart:forget,undo,focusBoard,showNextButton:false});
    campaign.restart();
    $('tool').onclick=()=>s.won?report():issue(reachableTool(job,s,active(),$('earthworks').checked));
    $('repeat').onclick=repeat;
    $('rotate').onclick=()=>issue({kind:'rotate',x:active().x,y:active().y,label:'Rotate load'});
    $('recover').onclick=()=>{const spot=parkingSpot(job,s,active());if(spot)issue({...spot,kind:'recover',label:'Tow to yard'});};
    $('earthworks').onchange=sync;$('camera').onchange=()=>{focusBoard();redraw();};
    canvas.addEventListener('click',e=>{
        if(!view||s.won)return;
        const r=canvas.getBoundingClientRect(),p=pickSite(view,job,s,e.clientX-r.left,e.clientY-r.top);
        if(!p)return;
        if(p.kind && plan?.vehicle===s.active){issue(p);return;}
        const v=active(),a=actionsAt(job,s,v,p.x,p.y)[0];
        if(a){issue(a);return;}
        const parked=Object.values(s.vehicles).find(t=>t.x===p.x&&t.y===p.y);
        if(parked){select(parked.id);return;}
        if(siteDepots(job,s).some(d=>d.x===p.x&&d.y===p.y) || taskList(job,s).some(t=>t.x===p.x&&t.y===p.y)){
            notice=plan?fleet[plan.vehicle]+' · '+plan.hint:'Choose another square.';sync();return;
        }
        issue({kind:'drive',x:p.x,y:p.y});
    });
    const keys={ArrowUp:3,KeyW:3,ArrowDown:1,KeyS:1,ArrowLeft:2,KeyA:2,ArrowRight:0,KeyD:0};
    document.addEventListener('keydown',e=>{
        if(e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||e.target.closest('button,input,select,summary,dialog,.collection-bar'))return;
        if(s.won)return;
        if(Object.hasOwn(keys,e.code)){e.preventDefault();manual(keys[e.code]);}
        else if(e.code==='Space'){e.preventDefault();if(!e.repeat)$('tool').click();}
        else if(e.code==='KeyF' && !$('rotate').hidden){if(!e.repeat)$('rotate').click();}
        else if(e.code==='KeyQ'||e.code==='KeyE'){
            stop();remember();active().facing=(active().facing+(e.code==='KeyQ'?3:1))%4;notice='';save();sync();
        }else if(/^Digit[1-7]$/.test(e.code)){const id=Object.keys(s.vehicles)[Number(e.key)-1];if(id)select(id);}
    });
    $('atlas-open').onclick=()=>{
        stop();save();sync();const panel=$('sites');panel.replaceChildren();
        const terrain=document.createElement('canvas');terrain.id='map-land';terrain.setAttribute('aria-hidden','true');panel.append(terrain);
        jobs.forEach((j,i)=>{
            const b=document.createElement('button'),icon=document.createElement('canvas');
            const completed=$('level-picker').options[i].textContent.endsWith('✓');
            b.type='button';b.classList.toggle('finished',completed);
            b.style.gridColumn=String(Math.floor(i/4)%2?4-i%4:i%4+1);b.style.gridRow=String(Math.floor(i/4)+1);
            icon.setAttribute('aria-hidden','true');b.append(icon,(i+1)+'. '+j.title+(completed?' ✓':''));
            b.onclick=()=>{$('atlas').close();$('level-picker').value=i;$('level-picker').dispatchEvent(new Event('change'));};
            panel.append(b);
        });
        $('atlas').showModal();paintMap(terrain);[...panel.querySelectorAll('button canvas')].forEach((c,i)=>projectIcon(c,jobs[i]));
    };
    $('atlas').addEventListener('keydown',e=>e.stopPropagation());
    window.addEventListener('pagehide',save);
    new ResizeObserver(redraw).observe(canvas);enableThreeGrid(canvas,redraw);
}
