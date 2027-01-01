import {cities,venues,selected,rings,stationNames} from './cities.js';
import {engineButtons,preference,remember} from './physics.js';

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

// Tiny course diagrams keep the launch menu independent of Three and WebGPU.
const diagrams=[
    'M3 9H47M3 17H47M47 4V22M54 4V22',
    'M2 13Q7-6 13 13T24 13T35 13T46 13T57 13',
    'M3 21H11C18 21 17 5 24 5H35C42 5 41 21 48 21H56',
    'M27 13a11 11 0 1 1-22 0a11 11 0 1 1 22 0M54 13a11 11 0 1 1-22 0a11 11 0 1 1 22 0',
    'M29.5 13C42 27 57 27 57 13S42-1 29.5 13S2 27 2 13S17-1 29.5 13Z'
];
function station(name,index,dialog,goStation){
    const button=document.createElement('button'),number=document.createElement('span');
    const title=document.createElement('strong');
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    const path=document.createElementNS(svg.namespaceURI,'path');
    svg.setAttribute('viewBox','0 0 59 26');
    svg.setAttribute('aria-hidden','true');
    path.setAttribute('d',diagrams[index]);
    svg.append(path);
    number.textContent=String(index+1).padStart(2,'0');
    title.textContent=name;
    button.setAttribute('data-station',String(index+1));
    button.append(number,title,svg);
    button.onclick=()=>{
        if(selected==='proving')return goStation(index);
        const url='?city=proving&station='+(index+1);
        if(dialog)location.replace(url);
        else location.assign(url);
    };
    return button;
}

function choices(dialog,goStation){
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
    stationNames.forEach((name,index)=>el('practiceMenu').append(station(name,index,dialog,goStation)));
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
    el('welcome').append(el('enginePicker'));
    const showEngine=engineButtons(el('startPhysics'),id=>{
        remember(id);
        showEngine(id);
    });
    showEngine(preference());
    // Back may restore the old menu after another engine was chosen in-game.
    window.addEventListener('pageshow',()=>showEngine(preference()));
    el('welcome').after(el('cities'));
    el('closePicker').remove();
    picker.setAttribute('role','main');
    document.body.replaceChildren(picker);
    choices();
}

export function selector(dialog,pause,goStation){
    const options=el('region');
    for(const [label,places] of [['City drives',cities],['Racing circuits',venues]]){
        const group=document.createElement('optgroup');
        group.label=label;
        for(const [id,p] of Object.entries(places))group.append(new Option(p.name,id,false,id===selected));
        options.append(group);
    }
    options.add(new Option('Proving ground','proving',false,selected==='proving'));
    options.onchange=()=>choose(options.value);
    el('closePicker').onclick=()=>dialog.close();
    el('circuits').onclick=()=>{
        pause();
        if(!dialog.open)return;
        dialog.classList.add('picker');
        dialog.scrollTop=0;
        el('closePicker').focus({preventScroll:true});
        choices(dialog,goStation);
    };
}
