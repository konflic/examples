import {Batch} from './architecture.js';
import {clamp} from './roads.js';

const cream='#fff2ca',red='#c73b2b',glass='#263949',silver='#c5cace',black='#273039';
function rollingStock(route){
    const train=route==='Caltrain',cable=route==='C',historic=cable || route==='E'||route==='F';
    const color=train?red:cable?'#943727':historic?'#397356':'#dc412e';
    const length=train?19:cable?8:historic?11.8:12.4,width=train?3:cable?2.36:2.55;
    const h=train?4.38:3.24,r=length/2,b=width/2,m=new Batch();
    const box=(...args)=>m.box(...args);
    box(0,.1,0,length-.2,.49,width-.22,black);
    box(0,.48,0,length,h-.7,width,train?silver:historic?cream:'#e9e9e4');
    box(0,.55,0,length+.06,historic?.97:.58,width+.04,color);
    box(0,h-.3,0,length+.12,.27,width+.16,historic?'#6b5545':silver);
    box(0,h-.03,0,length*.62,.23,width*.62,historic?cream:'#888c8b');
    for(const s of [-1,1]){
        for(const a of [-1,1]){
            box(a*(r-1.6),.04,s*(b-.18),1.86,.55,.27,'#181e28');
            box(a*(r-1.6),.14,s*(b-.02),.44,.36,.06,'#77797a');
            box(s*(r+.06),.92,a*b*.69,.09,.19,.3,'#fff6b8');
        }
        box(s*(r+.035),1.59,0,.1,1.14,width*.86,glass);
        box(s*(r+.11),1.59,0,.05,1.14,.067,silver);
        box(s*(r+.06),.42,0,.17,.22,width*.94,black);
        box(s*(r+.07),2.73,0,.08,.23,width*.55,'#ecad4c');
        const count=Math.floor(length/1.26);
        for(let i=0;i<count;i++){
            const t=(i+.5)*length/count-r;
            const door=i===1||i===count-2;
            if(door)box(t,.51,s*(b+.04),1.15,2.25,.09,historic?'#90542d':black);
            box(t,1.61,s*(b+.09),length/count-.15,1.05,.05,i%3?'#344d60':glass);
            box(t,2.46,s*(b+.13),length/count-.22,.075,.05,'#849dac');
            if(door)box(t,.51,s*(b+.14),.07,2.24,.06,silver);
            if(train)box(t,3.16,s*(b+.04),length/count-.17,.78,.06,glass);
        }
    }
    if(!cable){
        for(const z of [-.42,.42]){
            const a=r*.34;
            for(const s of [-1,1])m.quad([a,h+.2,z],[a+s*1.1,h+.89,z],
                [a+s*1.1,h+1,z],[a,h+.31,z],black);
        }
        box(r*.34,h+.93,0,2.18,.08,1.08,black);
    }
    return {shape:m.pack(),length,width,count:train?3:historic?1:2};
}

export function linePath(points){
    const distances=[0];
    for(let i=1;i<points.length;i++){
        const [x,z]=points[i-1],[X,Z]=points[i];
        distances.push(distances[i-1]+Math.hypot(X-x,Z-z));
    }
    const length=distances.at(-1);
    function at(t){
        let a=0,b=distances.length-1;
        while(b-a>1){
            const m=(a+b)>>1;
            if(distances[m]<=t)a=m;
            else b=m;
        }
        const u=clamp((t-distances[a])/(distances[b]-distances[a]||1),0,1);
        return points[a].map((x,i)=>x+(points[b][i]-x)*u);
    }
    return {at,length};
}

// Independent local services shuttle between spaced stops. A cosine profile
// provides dwell, acceleration and braking without integrating distant cars.
export class Transit {
    constructor(roads,add){
        this.visible=roads.transit=[];
        this.lines=roads.rail.map(([route,points],i)=>{
            const path=linePath(points),stock=rollingStock(route);
            const {length,width,count}=stock;
            const units=Math.max(1,Math.round(path.length/(count===3?1100:535)));
            const sector=path.length/units,run=sector-count*(length+1)-4;
            const duration=run/(count===3?14:route==='C'?6:9);
            const cars=[];
            for(let j=0;j<units;j++)for(let k=0;k<count;k++){
                const mesh=add(stock.shape,route);
                cars.push({mesh,length,width,rail:true,offset:sector*j+(length+1)*(k+.5)+2});
            }
            return {path,cars,run,duration,phase:(i*.318+.21)%1};
        });
    }
    update(car,height,time,closed=false){
        this.visible.length=0;
        for(const {path,cars,run,duration,phase} of this.lines){
            const clock=(time+phase*duration*2)%(2*(duration+4));
            const sign=clock>duration+4?-1:1;
            const f=Math.min(1,(clock%(duration+4))/duration);
            const travel=run*(.5-sign*.5*Math.cos(f*Math.PI));
            const speed=sign*.5*Math.PI*run/duration*Math.sin(f*Math.PI);
            for(const a of cars){
                const t=travel+a.offset,[x,z]=path.at(t);
                const m=a.mesh;
                m.visible=!closed && (x-car.x)**2+(z-car.z)**2<750**2;
                if(!m.visible)continue;
                const d=a.length*.36,[u,v]=path.at(t-d),[U,V]=path.at(t+d);
                const angle=Math.atan2(V-v,U-u),dx=Math.cos(angle),dz=Math.sin(angle);
                const y=height(x,z);
                const slope=Math.atan2(height(U,V)-height(u,v),2*d);
                m.position.set(x,y+.06,z);
                m.rotation.set(0,-angle,slope,'YXZ');
                Object.assign(a,{x,z,y,dx,dz,vx:speed*dx,vz:speed*dz});
                if(Math.abs(x-car.x)<550 && Math.abs(z-car.z)<550)this.visible.push(a);
            }
        }
    }
}
