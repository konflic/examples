import {comparison} from './compare.js';
import {initialStation} from './cities.js';
import {readyToSwitch} from './dynamics.js';
import {stations,slalom,gates,guideX,eightPoint} from './proving-ground.js';

const el=id=>document.getElementById(id);
const deg=180/Math.PI,mph=1/.44704;
const tips=['Reach 60 mph with W. Hold Shift to measure braking distance.',
    'Try 25 mph. Pass the first cone on the right, then alternate.',
    'Try 40 mph. Follow the green line through both lane changes.',
    'At 35 mph, turn and tap Space.\nHold W and steer the other way.',
    'At 30 mph, hold W + A into the bend.\nCountersteer and feather W.'];

// Score the actual trajectory between fixed steps, including the side on
// which each cone was passed. Driving around the slalom is not a clean run.
export class Run {
    speed=0;side=0;lateral=0;time=0;distance=0;
    gate=0;missed=0;peaks=[0,0];
    driftTicks=0;peakAngle=0;
    constructor(index){
        this.index=index;
        [this.x,this.z]=stations[index].spawn;
    }
    step(car,keys,hit){
        const {x,z,slip,v,yaw}=car,speed=Math.hypot(v,slip);
        const ay=((slip-this.side)*90+v*yaw)/9.81;
        this.lateral+=.13*((hit?0:ay)-this.lateral);
        this.side=slip;
        if(!this.done){
            if(this.index===0){
                if(this.time || speed>.01)this.time+=1/90;
                if(!this.launch && speed*mph>=60)this.launch=this.time;
                if(!this.entry && this.speed>2 && keys('stop'))this.entry=this.speed;
                if(this.entry){
                    this.distance+=Math.hypot(x-this.x,z-this.z);
                    if(speed<.15)this.done=true;
                }
                if(hit || Math.abs(x+180)>5.7)this.invalid=true;
            }else if(this.index<3){
                const weave=this.index===1,list=weave?slalom:gates;
                if(this.gate)this.time+=1/90;
                const next=list[this.gate];
                if(next && this.z>next[0] && z<=next[0]){
                    const crossing=this.x+(x-this.x)*(this.z-next[0])/(this.z-z);
                    const offset=crossing-stations[this.index].spawn[0];
                    if(weave ? offset*next[1]<1.15 || Math.abs(offset)>6.55 : Math.abs(offset-next[1])>.9)this.missed++;
                    this.gate++;
                }
                if(z<=(weave?0:74))this.done=true;
            }else{
                // Link the two slides through neutral, but count only ticks
                // with real slip. Measure speed when the switch starts and
                // when the rear tires break loose in the other direction.
                this.ready=readyToSwitch(car);
                if(car.transfer && this.sliding && !hit){
                    this.switching??={dir:car.transfer.dir,entry:this.speed};
                    if(car.drifting && slip*this.switching.dir<0){
                        this.link={entry:this.switching.entry,exit:speed};
                        this.switching=null;
                    }
                }else this.switching=null;
                if(hit){
                    this.driftBlocked=true;
                    this.sliding=false;
                    this.link=null;
                    this.driftTicks=0;
                }else if(!car.drifting){
                    this.driftBlocked=false;
                    if(!this.switching)this.sliding=false;
                }else if(!this.driftBlocked){
                    if(!this.sliding)this.driftTicks=this.peakAngle=0;
                    this.sliding=true;
                    this.driftTicks++;
                    this.peakAngle=Math.max(this.peakAngle,Math.atan2(Math.abs(slip),v)*deg);
                }
                if(this.index===3)for(const [i,center] of [145,-75].entries()){
                    if(Math.abs(Math.hypot(x-120,z-center)-40)<4 && !hit)
                        this.peaks[i]=Math.max(this.peaks[i],Math.abs(this.lateral));
                }
            }
        }
        this.speed=speed;this.x=x;this.z=z;
    }
    report(hits){
        if(!this.index){
            if(this.invalid)return 'Off the strip · R to restart';
            const launch=this.launch?'0–60 in '+this.launch.toFixed(2)+' s':'';
            if(this.entry)return [launch,Math.round(this.entry*mph)+' mph brake · '+this.distance.toFixed(1)+' m'].filter(Boolean).join('\n');
            return launch?launch+'\nHold Shift to brake':tips[0];
        }
        if(this.index<3 && this.gate){
            return (this.done?'Finish':'Run')+' · '+this.time.toFixed(2)+' s\nCones hit '+hits+' · Missed gates '+this.missed;
        }
        if(this.driftTicks || this.peaks.some(Boolean)){
            const slide=this.driftTicks?'Drift '+(this.driftTicks/90).toFixed(2)+' s  ·  Peak '+Math.round(this.peakAngle)+'°':'';
            const grip=this.peaks.some(Boolean)?'Dry '+this.peaks[0].toFixed(2)+' g  ·  Wet '+this.peaks[1].toFixed(2)+' g':'';
            const result=this.index===4 && this.link
                ? slide+'\nLast switch  '+Math.round(this.link.entry*mph)+' → '+Math.round(this.link.exit*mph)+' mph'
                : slide;
            if(this.switching)return slide+'\nSwitching '+(this.switching.dir>0?'right':'left')+'  ·  Hold W';
            if(this.ready)return result+'\nPress W now to switch '+(this.side>0?'right':'left');
            if(this.driftTicks && this.sliding){
                const counter=this.side<0?'A':'D';
                return result+'\nHold W + '+counter+'  ·  Lift W briefly to switch';
            }
            return (result || 'Peak lateral grip on the 40 m line')+'\n'+(grip || 'Turn and tap Space to try again.');
        }
        return tips[this.index];
    }
}

function diagram(c){
    c.fillStyle='#192e43';c.fillRect(-220,-360,440,720);
    c.lineWidth=3;c.strokeStyle='#607183';c.strokeRect(-220,-360,440,720);
    for(const [i,end] of [-325,0,74,145].entries()){
        const {spawn:[x],color}=stations[i];
        c.strokeStyle=color;c.lineWidth=5;c.beginPath();
        c.moveTo(x,275);
        for(let z=270;z>=end;z-=2)c.lineTo(guideX(i,z),z);
        c.stroke();
    }
    for(const [i,z] of [145,-75].entries()){
        c.strokeStyle=stations[i?3:0].color;
        c.beginPath();c.arc(120,z,40,0,Math.PI*2);c.stroke();
    }
    c.strokeStyle=stations[4].color;c.beginPath();
    for(let i=0;i<=100;i++)c.lineTo(...eightPoint(i/100*2*Math.PI));
    c.stroke();
}

export class Practice {
    constructor(world,atlas,relocate,pause,change){
        this.roads=world.roads;this.relocate=relocate;
        atlas.overlay=diagram;
        el('telemetry').hidden=el('stations').hidden=false;
        this.buttons=stations.map(({name},i)=>{
            const button=document.createElement('button'),key=document.createElement('kbd');
            key.textContent=i+1;
            button.append(key,name);
            button.onclick=()=>this.restart(i);
            el('stations').append(button);
            return button;
        });
        const reset=document.createElement('button');
        reset.textContent='R · Reset';reset.onclick=()=>this.restart();
        el('stations').append(reset);
        const compare=comparison(change);
        el('compare').onclick=()=>{
            pause();
            compare();
        };
        this.begin(initialStation);
    }
    begin(index){
        this.run=new Run(index);
        this.buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
        el('district').value=String(index);
        this.roads.resetCones();
    }
    restart(index=this.run.index,keepPaused=false){
        if(index!==this.run.index){
            const url=new URL(location.href);
            url.searchParams.set('station',index+1);
            history.replaceState(history.state,'',url);
        }
        this.begin(index);
        this.relocate(...stations[index].spawn,false,keepPaused);
    }
    step(car,keys,hit){
        this.run.step(car,keys,hit);
        if(this.run.done)this.run.hits??=this.roads.coneHits;
    }
    render(car){
        const wet=car.surfaceGrip<1;
        el('steerRead').textContent=(car.lock*deg).toFixed(1)+'°';
        el('yawRead').textContent=(car.yaw*deg).toFixed(1)+'°/s';
        el('gRead').textContent=Math.abs(this.run.lateral).toFixed(2)+' g';
        el('testGrip').textContent=(wet?'Wet · 55%':'Dry · 100%')+' grip';
        el('testGrip').classList.toggle('wet',wet);
        el('testResult').textContent=this.run.report(this.run.hits??this.roads.coneHits);
        el('street').textContent=stations[this.run.index].name;
        el('cityLabel').textContent='PROVING GROUND';
    }
    mini(c){diagram(c);}
    pick(x,z){
        let distance=Infinity,id=0;
        for(const [i,{spawn:[a,b]}] of stations.entries()){
            const d=Math.hypot(x-a,z-b);
            if(d<distance){distance=d;id=i;}
        }
        if(distance<30)this.restart(id);
    }
    open(){el('mapHint').textContent='Choose a numbered station · Scroll to zoom · Drag to pan';}
    clear(){}
}
