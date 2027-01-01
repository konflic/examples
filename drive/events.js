import {cityId,mapFolder} from './cities.js';
import {stopwatch} from './circuits.js';
import {racePath,Trial} from './road-path.js';
import {Guide,snapRoad} from './navigation.js';
import {drawLine,Ribbon} from './guidance.js';

const el=id=>document.getElementById(id);
const distance=m=>m>1000?(m/1000).toFixed(2)+' km':Math.round(m)+' m';

function turn(track,d){
    for(let i=track.index(d)+1;i<track.legs.length;i++){
        const a=track.legs[i-1],b=track.legs[i],ahead=b.at-d;
        if(ahead>150)break;
        if(a.dx*b.dx+a.dz*b.dz>.75)continue;
        return (a.dx*b.dz-a.dz*b.dx>0?'↱ Right':'↰ Left')+(ahead>7?' in '+distance(ahead):' now')+' · ';
    }
    return '';
}

function event(name,key,track,best){
    let pb=0;
    try{pb=Number(localStorage.getItem(key));}catch{}
    return {name,key,track,benchmark:best/1000,pb:Number.isFinite(pb) && pb>0?pb:0};
}

export async function events(roads){
    const res=await fetch('drive/'+mapFolder+'races.json');
    if(!res.ok)throw Error('Missing race catalog');
    return (await res.json()).map(({name,best,path,recordId=best})=>{
        const track=racePath(roads,path);
        // A map update may reach the browser before its matching catalog.
        if(!track)return null;
        const key='bay-drive.lap.v1.'+cityId+'.'+name+'.'+recordId;
        return event(name,key,track,best);
    }).filter(Boolean);
}

export class Drives {
    guide;
    ribbon=new Ribbon();
    constructor(world,catalog,atlas,locate,relocate,notify){
        this.roads=world.roads;
        this.guide=new Guide(world.roads);
        this.catalog=catalog;this.atlas=atlas;this.locate=locate;this.relocate=relocate;this.notify=notify;
        if(world.venue){
            const {name,best}=world.venue;
            this.race=event(name,'bay-drive.circuit.v1.'+cityId,world.track,best);
            this.trial=new Trial(world.track);
            this.lap=1;
            this.course=true;
        }else world.scene.add(this.ribbon);
        for(const [i,r] of catalog.entries()){
            el('race').add(new Option(r.name+' · '+distance(r.track.length),i));
        }
        el('race').disabled=!catalog.length;
        el('race').onchange=()=>{
            this.preview=catalog[el('race').value];
            this.details();
            if(!this.preview){this.hint();return atlas.reset(false);}
            el('mapHint').textContent='Press Race for a standing start on this loop';
            const {legs}=this.preview.track;
            const x=legs.map(p=>p.x),z=legs.map(p=>p.z);
            const w=Math.min(...x),e=Math.max(...x),n=Math.min(...z),s=Math.max(...z);
            atlas.view.center((w+e)/2,(s+n)/2,atlas.view.span*atlas.view.zoom/(Math.max(e-w,s-n)*1.5));
            atlas.draw();
        };
        el('raceGo').onclick=()=>this.start(this.preview);
        el('raceQuit').onclick=()=>{
            this.clear();
            this.open(false);atlas.reset(false);el('resume').focus({preventScroll:true});
        };
        el('mapAction').onchange=()=>{
            this.preview=null;el('race').value='';this.details();
            this.routing=el('mapAction').value==='route';this.hint();atlas.draw();
            el('mapAction').blur();
        };
        el('clearRoute').onclick=()=>{this.guide.track=null;this.hint();atlas.draw();};
        atlas.overlay=(c,scale)=>{
            const race=this.preview || this.race;
            drawLine(c,race?.track || this.guide.track,race?0:this.guide.distance,3.8/scale,!!race);
        };
    }
    open(large){
        this.routing=large || !!this.race;
        this.preview=this.race;
        el('race').value=this.race?this.catalog.indexOf(this.race):'';
        this.details();this.hint();
    }
    details(){
        const r=this.preview;
        el('raceGo').disabled=!r;
        el('raceGo').textContent=this.race && this.race===r?'Retry':'Race';
        el('raceQuit').hidden=!this.race;
        el('raceInfo').textContent=r?'Target '+stopwatch(r.benchmark)+' · Your best '+(r.pb?stopwatch(r.pb):'—')+
            (r===this.race && this.trial.finished?' · Finish '+stopwatch(this.trial.elapsed):''):
            this.catalog.length?'One timed lap · Closed streets · Standing start':'Time trials unavailable · Reload to retry';
    }
    hint(){
        el('mapAction').hidden=!!this.race;
        el('mapAction').classList.toggle('travel',!this.routing);
        el('mapAction').value=this.routing?'route':'travel';
        el('clearRoute').hidden=!this.guide.track;
        const r=this.race;
        el('mapHint').textContent=this.course?'Target '+stopwatch(r.benchmark)+' · Your best '+(r.pb?stopwatch(r.pb):'—')+
            (this.last?' · Last '+stopwatch(this.last):''):this.race?'Trial in progress · Press P to retry or end':
            this.routing?'Click a road to plot a route · Scroll to zoom · Drag to pan':
            'Click a road to start a new drive · Scroll to zoom · Drag to pan';
    }
    pick(x,z,tolerance){
        if(this.race || this.preview)return;
        const dest=snapRoad(this.roads,x,z,tolerance);
        if(!dest){el('mapHint').textContent='Choose a spot closer to a street';return;}
        if(!this.routing)return this.relocate(dest.px,dest.pz,Math.atan2(dest.s.dx,-dest.s.dz));
        if(!this.guide.plan(this.locate(),dest)){
            el('mapHint').textContent='No connected route here. Try a nearby street.';return;
        }
        this.preview=null;el('race').value='';
        this.details();this.hint();
        el('mapHint').textContent=distance(this.guide.track.length)+' to '+(dest.s.name || 'waypoint')+' · Resume to follow the blue line';
        this.atlas.draw();
    }
    start(event){
        const p=event.track.point(0);
        this.relocate(p.x,p.z,Math.atan2(p.dx,-p.dz),true);
        this.race=event;this.trial=new Trial(event.track);
        this.lap=1;this.last=null;
        this.notify(this.course?'Back on the grid':'Go on throttle · Follow the orange line');
    }
    clear(){
        this.race=null;this.trial=null;this.guide.track=null;
        this.ribbon.visible=false;
    }
    step(car,dt){
        const {race,trial}=this;
        if(!trial || trial.finished)return;
        trial.step(car,dt);
        if(!trial.finished)return;
        const best=!race.pb || trial.elapsed<race.pb;
        if(best){
            race.pb=trial.elapsed;
            try{localStorage.setItem(race.key,String(race.pb));}catch{}
        }
        if(this.course){
            this.last=trial.elapsed;
            this.lap++;
            this.trial=new Trial(race.track);
        }
        this.notify((best?'Personal best!':'Lap complete')+' '+stopwatch(trial.elapsed));
    }
    render(car,world,time){
        const {guide,race,trial}=this;
        if(!trial){
            const message=guide.update(car,time);
            if(message)this.notify(message);
        }
        const {track,distance:d}=trial||guide;
        if(!this.course)this.ribbon.show(trial?.finished?null:track,d,world.drivingHeight,!!trial);
        const status=el('routeInfo');
        status.hidden=!track;
        status.classList.toggle('trial',!!trial);
        if(trial){
            el('lap').hidden=false;
            el('timer').textContent=stopwatch(trial.elapsed);
            if(this.course){
                el('record').textContent='LAP '+this.lap+' · '+(race.pb?'BEST '+stopwatch(race.pb):'TARGET '+stopwatch(race.benchmark));
                status.textContent=trial.missed?'Return to the course · R to restart':
                    !trial.elapsed?'Accelerate to start · R to restart':
                    distance(track.length-d)+' left'+(this.last?' · Last '+stopwatch(this.last):'');
                return;
            }
            el('record').textContent=(trial.finished?'FINISH · ':'')+'TARGET '+stopwatch(race.benchmark);
            status.textContent=trial.finished?(trial.elapsed<race.benchmark?'Target beaten!':'Lap complete')+' · R to retry · P for menu':
                trial.missed?'Return to the orange line · R to restart':
                turn(track,d)+race.name+' · '+distance(track.length-d)+' left'+(!trial.elapsed?' · Accelerate to start':'');
        }else if(track)status.textContent=turn(track,d)+distance(track.length-d)+' · '+(guide.end.s.name || 'Waypoint');
    }
    mini(c){
        const current=this.trial||this.guide;
        drawLine(c,current.track,current.distance,11,!!this.trial,current.distance+500);
    }
}
