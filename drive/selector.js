import {cities,venues,cityId,rings} from './cities.js';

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

export function selector(dialog,pause){
    const options=el('region');
    for(const [label,places] of [['City drives',cities],['Racing circuits',venues]]){
        const group=document.createElement('optgroup');
        group.label=label;
        for(const [id,p] of Object.entries(places))group.append(new Option(p.name,id,false,id===cityId));
        options.append(group);
    }
    options.onchange=()=>choose(options.value);
    const card=(id,place)=>{
        const button=document.createElement('button');
        const title=document.createElement('strong');
        title.textContent=place.name;
        if(cityId===id)button.setAttribute('aria-current','location');
        button.onclick=()=>cityId===id?dialog.close():choose(id);
        button.append(title);
        return button;
    };
    for(const [id,city] of Object.entries(cities))el('freeDrive').append(card(id,city));
    el('closePicker').onclick=()=>dialog.close();
    el('circuits').onclick=async()=>{
        pause();
        if(!dialog.open)return;
        dialog.classList.add('picker');
        dialog.scrollTop=0;
        el('closePicker').focus({preventScroll:true});
        const list=el('rings');
        if(list.childElementCount)return;
        list.textContent='Loading circuits…';
        try{
            const catalog=await rings();
            list.replaceChildren(...catalog.map(({id,length,path})=>{
                const button=card(id,venues[id]),detail=document.createElement('span');
                detail.textContent=venues[id].country+' · '+(length/1000).toFixed(2)+' km';
                button.prepend(outline(path));
                button.append(detail);
                return button;
            }));
        }catch{
            list.textContent='Circuits could not load. Reopen to retry.';
        }
    };
}
