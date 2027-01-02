import * as T from '../vendor/three-0.187.0/three.webgpu.js';
import {catalog,defaults,fittings,handlingVersion,labels,settings,setup,wingProfiles} from './parts.js';
import {poseWheel} from './supercar.js';
import {studio} from './studio.js';
import {axle,halfTrack,radius} from './dynamics.js';

const el=id=>document.getElementById(id);
const storage='bay-drive.build.v1';
const icons={
    paint:'M5 4h12v8H5z M8 4V2h6v2 M8 12v4h6v-4 M11 16v6 M20 6q-4 5 0 5t0-5',
    wheels:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M12 2v8m2 1 7-2m-11 2L3 9m8 5-5 6m7-6 5 6',
    spoiler:'M2 5h20v3H2zM7 8v7m10-7v7M4 20v-4h16v4',
    bumpers:'M2 10h20v8H2zM4 10l2-4h12l2 4M8 14h8m-12 0h2m12 0h2M4 18v2m16-2v2',
    glass:'M2 18l3-12q7-2 14 0l3 12q-10-2-20 0M11 8l-4 5m8-5-4 5',
    graphics:'M2 20 8 4h3L5 20zm6 0 6-16h6l-6 16z',
    setup:'M3 6h4m4 0h10M3 18h10m4 0h4M7 3h4v6H7zm6 12h4v6h-4z'
};
const names={...labels,setup:'Handling'};
const cameraAngles={paint:-2.35,wheels:-1.55,spoiler:-.73,bumpers:-2.64,glass:-1.93,graphics:-2.47,setup:-2.1};

function thumbnail(category,item){
    const {style:k,size:j}=item;
    let art='';
    if(category==='wheels'){
        const count=[5,6,7,8,10][j],spread=[0,5,3,7,3,2,4,2,6,4][k];
        art='<circle r="17" stroke="#718094" stroke-width="4"/><circle r="14"/><circle r="3" fill="currentColor"/>';
        for(let i=0;i<count;i++)art+='<path d="M'+(-spread)+' -12L0 -3L'+spread+' -12" transform="rotate('+i*360/count+')"/>';
    }else if(category==='spoiler'){
        const [rise,span,mount,camber,sweep]=wingProfiles[k];
        const w=Math.round((span+j*.022)*33),y=8-Math.round((rise+.014*j)*54),x=Math.round(w*mount);
        const tip=y-Math.round((camber+sweep*.25)*65);
        art='<path d="M-25 12L-17 10H17L25 12" stroke="#718094"/>';
        if(!mount)art+='<path d="M-'+w+' 11Q0 '+(2*y-8)+' '+w+' 11Z" fill="currentColor"/>';
        else for(const s of [-1,1]){
            art+='<path d="M'+s*x+' 10L'+s*x+' '+y+'M'+(k===7?3*s:0)+' '+y+' Q'+s*w*.6+' '+y+' '+s*w+' '+tip+'" stroke-width="2.6"/>';
            if([2,4,5,7,8].includes(k))art+='<path d="M'+s*w+' '+(tip-4)+'v8" stroke-width="3"/>';
            if(k===2||k===8)art+='<path d="M0 '+(y+4)+' L'+s*w+' '+(tip+4)+'"/>';
        }
    }else if(category==='bumpers'){
        const w=23+j;
        art='<path d="M-25 -5h50l-2 14h-46z M-12 -1h24l-3 9H-9z" stroke="#718094"/>';
        for(const s of [-1,1]){
            art+='<path d="M0 10L'+w*s+' '+(10+j*.6)+'l'+s*2+' -5" stroke-width="3"/>';
            if([2,7].includes(k))art+='<path d="M0 -3h'+(s*12)+'v12"/>';
            if(k===2)art+='<circle cx="'+s*7+'" cy="-3" r="3" fill="currentColor"/>';
            if(k===5||k===6)art+='<path d="M'+7*s+' 1l'+s*4+' 9"/>';
            if([1,3,6,9].includes(k))art+='<path d="M'+s*13+' 6h'+s*8+'l'+s*2+' -5"/>';
            if([4,5,8].includes(k))for(let i=0;i<(k===8?3:2);i++)
                art+='<path d="M'+s*19+' '+(5-4*i)+'l'+s*10+' -3"/>';
        }
    }else {
        for(let i=0;i<1+k%4;i++)art+='<path stroke-width="'+(2+j)+'" d="M'+(i*9-4*(k%4)-4)+' 15l9 -30"/>';
    }
    return '<svg viewBox="-35 -20 70 40" aria-hidden="true" style="color:'+(item.color||'#c6d3e2')+'">'+art+'</svg>';
}

export class Tuning {
    constructor(models,world,close){
        this.models=models;this.world=world;this.close=close;
        this.fitters=models.map(fittings);
        this.saved={...defaults};
        try{this.saved=settings(JSON.parse(localStorage.getItem(storage)));}catch{}
        this.active=false;this.fit(this.saved);
        el('switchCar').onclick=()=>{
            this.draft.model=1-this.draft.model;
            this.fit(this.draft);this.dirty=true;
        };
        for(const [key,name] of Object.entries(names)){
            const button=document.createElement('button');
            button.dataset.key=key;
            button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[key]+'"/></svg>'+name;
            button.onclick=()=>this.category(key);
            el('departments').append(button);
        }
        el('discard').onclick=()=>this.exit(false);
        el('install').onclick=()=>this.exit(true);
        el('factory').onclick=()=>{
            this.draft={...defaults,model:this.draft.model};this.fit(this.draft);this.category(this.key);
        };
        el('previous').onclick=()=>this.cycle(-1);
        el('next').onclick=()=>this.cycle(1);
        el('turntable').onclick=()=>this.spin(!this.auto);
        el('zoomIn').onclick=()=>this.zoom(.85);
        el('zoomOut').onclick=()=>this.zoom(1.17);
        const area=el('orbit');
        area.onwheel=e=>{e.preventDefault();this.zoom(e.deltaY>0?1.09:.91);};
        area.onpointerdown=e=>{
            if(e.target.closest('button'))return;
            area.setPointerCapture(e.pointerId);
            this.spin(false);
            this.drag=[e.clientX,e.clientY];
        };
        area.onpointermove=e=>{
            if(!this.drag || !area.hasPointerCapture(e.pointerId))return;
            this.angle-=(e.clientX-this.drag[0])*.009;
            this.elevation=T.MathUtils.clamp(this.elevation+(e.clientY-this.drag[1])*.006,.07,1.14);
            this.drag=[e.clientX,e.clientY];this.dirty=true;
        };
        area.onlostpointercapture=()=>this.drag=null;
    }
    fit(build){
        this.car=this.models[build.model];
        for(const m of this.models)m.visible=m===this.car;
        this.fitters[build.model](build);
        el('switchCar').textContent=build.model?'VELO SPORT  ⇄  Switch car':'VELO R  ⇄  Switch car';
        if(!this.active)return;
        this.room.scene.add(this.car);
        this.car.position.set(0,0,0);this.car.rotation.set(0,0,0);
        if(this.car.steering){
            if(this.car.mirror)this.car.mirror.panel.visible=false;
            this.car.steering.rotation.z=0;
            this.car.instruments(0,0,'P');
        }
        this.car.body.position.y=0;
        this.car.body.rotation.set(0,0,0);
        this.car.lamps.emissive.setHex(0x9a1f0a);
        for(let i=0;i<4;i++)poseWheel(this.car,i,i%2?halfTrack:-halfTrack,radius,i<2?-axle:axle,0,0);
    }
    enter(){
        if(this.active)return;
        this.room??=studio();
        this.active=true;this.draft={...this.saved};
        document.body.classList.add('tuning');el('shop').hidden=false;
        this.fit(this.draft);
        this.spin(false);
        this.category('paint');el('departments').firstChild.focus();
    }
    exit(save){
        if(!this.active)return;
        let message='Changes discarded';
        if(save){
            this.saved={...this.draft};message='Build saved';
            try{localStorage.setItem(storage,JSON.stringify({...this.saved,handlingVersion}));}
            catch{message='Applied for this session';}
        }else this.fit(this.saved);
        this.active=false;this.world.scene.add(this.car);
        el('shop').hidden=true;document.body.classList.remove('tuning');
        this.close(message);
    }
    keydown(e){
        if(e.code==='Escape'){this.exit(false);return;}
        if(e.target.tagName==='INPUT')return;
        if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
            e.preventDefault();this.cycle(e.code==='ArrowLeft'?-1:1);
        }
    }
    category(key){
        this.key=key;this.angle=cameraAngles[key];this.scale=1;
        this.elevation=key==='graphics'?.64:key==='wheels'?.14:.24;
        this.dirty=true;
        const list=el('choices');
        list.replaceChildren();list.scrollTop=0;
        list.classList.toggle('swatches',key==='paint' || key==='glass');
        for(const button of el('departments').children)button.setAttribute('aria-pressed',button.dataset.key===key);
        el('previous').disabled=el('next').disabled=key==='setup';
        if(key==='setup'){
            el('partName').textContent='Handling';
            const reset=document.createElement('button');
            reset.className='resetHandling';
            reset.textContent='Reset handling';
            const update=()=>{
                reset.disabled=Object.keys(setup).every(k=>this.draft[k]===defaults[k]);
                el('partIndex').textContent=reset.disabled?'Stock · 100%':'Custom';
            };
            reset.onclick=()=>{
                for(const k of Object.keys(setup))this.draft[k]=defaults[k];
                this.category('setup');
            };
            for(const [k,name] of Object.entries(setup)){
                const label=document.createElement('label');
                label.innerHTML=name+'<output>'+this.draft[k]+'%</output><input type="range" min="70" max="130" value="'+this.draft[k]+'">';
                label.querySelector('input').oninput=e=>{
                    this.draft[k]=Number(e.target.value);label.querySelector('output').value=e.target.value+'%';
                    update();
                };
                list.append(label);
            }
            update();
            const tip=document.createElement('p');
            tip.textContent='Reset handling keeps your paint and parts. Select Apply & drive to save.';
            list.append(reset,tip);return;
        }
        const items=catalog[key];
        for(let i=-1;i<items.length;i++){
            const item=items[i],button=document.createElement('button');
            const title=item?.name||'Stock';
            button.title=title;button.setAttribute('aria-label',title);
            if(!item)button.textContent='Stock';
            else if(list.classList.contains('swatches'))button.style.setProperty('--swatch',item.color);
            else button.innerHTML=thumbnail(key,item)+title;
            button.onclick=()=>this.choose(i);
            list.append(button);
        }
        this.choose(this.draft[key],true);
    }
    cycle(step){
        if(!catalog[this.key])return;
        const len=catalog[this.key].length+1;
        this.choose((this.draft[this.key]+step+1+len)%len-1,true);
    }
    choose(index,scroll=false){
        const items=catalog[this.key];
        this.draft[this.key]=index;
        this.fit(this.draft);this.dirty=true;
        el('partName').textContent=items[index]?.name||'Stock '+labels[this.key].toLowerCase();
        el('partIndex').textContent=labels[this.key]+'  /  '+(index===-1?'Stock':(index+1)+' of '+items.length);
        const buttons=el('choices').children;
        for(let i=0;i<buttons.length;i++)buttons[i].setAttribute('aria-pressed',i===index+1);
        if(scroll)buttons[index+1].scrollIntoView({block:'nearest'});
    }
    zoom(factor){this.scale=T.MathUtils.clamp(this.scale*factor,.46,1.18);this.dirty=true;}
    spin(on){this.auto=on;el('turntable').setAttribute('aria-pressed',on);}
    draw(renderer,dt){
        if(!this.auto && !this.dirty)return;
        const {camera,scene}=this.room;
        if(this.auto)this.angle+=dt*.42;
        const {clientWidth:w,clientHeight:h}=el('view');
        camera.aspect=w/h;
        camera.fov=T.MathUtils.radToDeg(2*Math.atan(.292/Math.min(1,camera.aspect/1.52)));
        const r=(7.45+.84*Math.sin(this.elevation))*this.scale,side=r*Math.cos(this.elevation);
        camera.position.set(side*Math.sin(this.angle),.72+r*Math.sin(this.elevation),side*Math.cos(this.angle));
        camera.lookAt(0,.72,0);camera.updateProjectionMatrix();
        renderer.render(scene,camera);
        this.dirty=false;
        return true;
    }
}
