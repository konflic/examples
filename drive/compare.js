import {engines} from './physics.js';
import {measure} from './handling-test.js';

const el=id=>document.getElementById(id);
const colors={bay:'#ff883f',jolt:'#66dbff',rapier:'#e5b3ff',cannon:'#a4e875'};
const data=new Map();

function chart(){
    const c=el('response').getContext('2d');
    c.setTransform(2,0,0,2,0,0);
    c.clearRect(0,0,720,195);
    const limit=Math.max(50,...Array.from(data.values(),d=>10*Math.ceil(Math.max(...d.samples.map(Math.abs))/10)));
    const x=t=>62+t*350,y=v=>104-v*65/limit;
    c.font='600 11px Arial';
    for(const [caption,t,end] of [['RIGHT',0,.4],['LEFT',.4,.8],['RELEASE',.8,1.8]]){
        c.fillStyle='#b9ccdf';c.fillText(caption,x(t)+10,20);
        c.fillStyle='#94bbd612';c.fillRect(x(t)+1,28,x(end)-x(t)-2,149);
        c.fillStyle='#afc3d6';c.fillText(t.toFixed(1)+' s',x(t),190);
    }
    for(const v of [-limit,0,limit]){
        c.fillStyle='#b9ccdf';c.fillText(v+'°/s',10,y(v)+4);
        c.fillStyle=v?'#b9ccdf22':'#b9ccdf66';c.fillRect(x(0),y(v),630,1);
    }
    for(const [id,d] of data){
        c.strokeStyle=colors[id];c.lineWidth=2;c.beginPath();
        d.samples.forEach((v,i)=>c.lineTo(x(i/90),y(v)));
        c.stroke();
    }
}

export function comparison(change){
    const modal=el('comparison'),status=el('runStatus'),body=el('results');
    let running=false;
    el('closeTest').onclick=()=>modal.close();
    return async()=>{
        modal.showModal();
        if(running)return;
        running=true;
        const assist=el('cornerAssist').checked;
        body.replaceChildren();
        chart();
        for(const [id,name] of Object.entries(engines)){
            const row=body.insertRow(),button=document.createElement('button');
            button.textContent=name;
            button.style.setProperty('--series',colors[id]);
            button.onclick=()=>{modal.close();change(id);};
            row.insertCell().append(button);
            status.textContent='Testing '+name+'…';
            try{
                if(!data.has(id)){
                    await new Promise(resolve=>requestAnimationFrame(resolve));
                    if(!modal.open)break;
                    data.set(id,await measure(id));
                }
                const d=data.get(id);
                const value=(n,unit,places,scale=1)=>row.insertCell().textContent=n===null?'—':(n*scale).toFixed(places)+' '+unit;
                value(d.acceleration,'s',2);
                value(d.dry,'m',1);value(d.wet,'m',1);
                value(assist?d.assisted:d.manual,'m',1);
                value(d.turn,'ms',0,1000);value(d.reversal,'ms',0,1000);
                chart();
            }catch(error){
                console.error(error);
                const cell=row.insertCell();
                cell.colSpan=6;cell.textContent='Unavailable · Reopen to retry';
                button.disabled=true;
            }
        }
        status.textContent='Corner assist '+(assist?'on':'off')+' · 90 Hz simulation · Wet grip 55% · Driver reaction time excluded';
        running=false;
    };
}
