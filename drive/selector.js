import {cities,venues,selected,rings} from './cities.js';
import {engineOptions,preference,remember} from './physics.js';

const el=id=>document.getElementById(id);
const choose=id=>location.replace('?city='+encodeURIComponent(id));

// The previews and driving surface share the same centerline. Only the
// chosen circuit constructs meshes, barriers and a lap timer.
function outline(path){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    const line=document.createElementNS(svg.namespaceURI,'polygon');
    const x=[],z=[];
    for(let i=0;i<path.length;i+=2){x.push(path[i]);z.push(path[i+1]);}
    const u=Math.min(...x),v=Math.min(...z);
    svg.setAttribute('viewBox',[u,v,Math.max(...x)-u,Math.max(...z)-v].join(' '));
    svg.setAttribute('aria-hidden','true');
    line.setAttribute('points',path.join(' '));
    line.setAttribute('vector-effect','non-scaling-stroke');
    svg.append(line);
    return svg;
}

function card(id,place,dialog){
    const button=document.createElement('button');
    const title=document.createElement('strong');
    title.textContent=place.name;
    if(selected===id){
        button.setAttribute('aria-current','location');
        button.onclick=()=>dialog.close();
    }else{
        // Back returns to the lightweight menu. Subsequent switches replace
        // the loaded game so the browser doesn't retain a stack of worlds.
        button.onclick=()=>dialog?choose(id):location.assign('?city='+id);
    }
    button.append(title);
    return button;
}

function choices(dialog){
    const list=el('freeDrive');
    if(list.childElementCount)return;
    for(const [id,city] of Object.entries(cities)){
        const button=card(id,city,dialog);
        if(!dialog){
            const image=document.createElement('img');
            image.src='drive/previews/'+id+'.jpg';
            image.alt='';
            button.prepend(image);
        }
        list.append(button);
    }
    loadCircuits(dialog);
}

async function loadCircuits(dialog){
    const list=el('rings');
    list.textContent='Loading circuits…';
    try{
        const catalog=await rings();
        list.replaceChildren(...catalog.map(({id,length,path})=>{
            const button=card(id,venues[id],dialog),detail=document.createElement('span');
            detail.textContent=venues[id].country+' · '+(length/1000).toFixed(2)+' km';
            button.prepend(outline(path));
            button.append(detail);
            return button;
        }));
    }catch{
        const retry=document.createElement('button');
        retry.textContent='Retry loading circuits';
        retry.onclick=()=>loadCircuits(dialog);
        list.replaceChildren(retry);
    }
}

export function startPicker(){
    const picker=el('picker');
    document.title='Bay Drive · Choose a location';
    document.body.classList.add('landing');
    el('welcome').prepend(el('brand'));
    const physics=el('startPhysics');
    engineOptions(physics,preference());
    physics.onchange=()=>remember(physics.value);
    el('openPractice').onclick=()=>location.assign('?city=proving');
    el('welcome').after(el('cities'));
    el('practiceLink').remove();
    el('closePicker').remove();
    picker.setAttribute('role','main');
    document.body.replaceChildren(picker);
    choices();
}

export function selector(dialog,pause){
    const options=el('region');
    for(const [label,places] of [['City drives',cities],['Racing circuits',venues]]){
        const group=document.createElement('optgroup');
        group.label=label;
        for(const [id,p] of Object.entries(places))group.append(new Option(p.name,id,false,id===selected));
        options.append(group);
    }
    options.add(new Option('Proving ground','proving',false,selected==='proving'));
    options.onchange=()=>choose(options.value);
    el('practiceLink').onclick=()=>selected==='proving'?dialog.close():choose('proving');
    el('closePicker').onclick=()=>dialog.close();
    el('circuits').onclick=()=>{
        pause();
        if(!dialog.open)return;
        dialog.classList.add('picker');
        dialog.scrollTop=0;
        el('closePicker').focus({preventScroll:true});
        choices(dialog);
    };
}
