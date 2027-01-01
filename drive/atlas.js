import {cell,key} from './roads.js';

const extent=17400;
const clamp=(v,min,max)=>Math.max(min,Math.min(v,max));

// Coordinates passed by the UI are fractions of the canvas. Use the same
// transform for drawing, zoom anchoring, dragging and selecting a road.
export class MapView {
    x=0;z=0;zoom=1;
    get span(){return extent/this.zoom;}
    point(u,v){return [this.x+(u-.5)*this.span,this.z+(v-.5)*this.span];}
    center(x,z,zoom=this.zoom){
        this.zoom=clamp(zoom,1,48);
        const limit=(extent-this.span)*.5;
        this.x=clamp(x,-limit,limit);this.z=clamp(z,-limit,limit);
    }
    scale(factor,u=.5,v=.5){
        const [x,z]=this.point(u,v);
        const zoom=clamp(this.zoom*factor,1,48);
        this.center(x-(u-.5)*extent/zoom,z-(v-.5)*extent/zoom,zoom);
    }
}

export function carArrow(c,x,y,angle,size){
    c.save();c.translate(x,y);c.rotate(angle);c.scale(size,size);
    c.lineJoin='round';
    c.beginPath();c.moveTo(0,-1);c.lineTo(.68,.75);c.lineTo(0,.42);c.lineTo(-.68,.75);c.closePath();
    c.strokeStyle='#132133';c.lineWidth=.36;c.stroke();
    c.fillStyle='#ff7525';c.fill();c.strokeStyle='white';c.lineWidth=.15;c.stroke();
    c.restore();
}

function shoreline(world){
    const path=new Path2D();
    for(let z=-8192;z<8192;z+=32){
        let start;
        for(let x=-8192;x<=8192;x+=32){
            if(x<8192 && world.rawHeight(x+16,z+16)>-.31)start??=x;
            else if(start!==undefined){
                path.rect(start,z,x-start,33);start=undefined;
            }
        }
    }
    const rivers=new Path2D();
    for(const p of world.waterRings){
        rivers.moveTo(p[1]/4,p[2]/4);
        for(let i=3;i<p.length;i+=2)rivers.lineTo(p[i]/4,p[i+1]/4);
        rivers.closePath();
    }
    return {path,rivers};
}

function routes(segments){
    const paths=[new Path2D(),new Path2D(),new Path2D()];
    for(const s of segments){
        const p=paths[s.course?2:s.type>=6?1:0];
        p.moveTo(s.x,s.z);p.lineTo(s.X,s.Z);
    }
    return paths;
}

export class Atlas {
    view=new MapView();
    constructor(canvas,world,pins,locate,travel){
        this.canvas=canvas;this.world=world;this.pins=pins;this.locate=locate;
        const point=e=>{
            const b=canvas.getBoundingClientRect();
            return [(e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height];
        };
        const v=this.view;
        const zoom=(factor,u,w)=>{v.scale(factor,u,w);this.request();};
        canvas.addEventListener('wheel',e=>{
            if(e.ctrlKey||e.metaKey||e.altKey)return;
            e.preventDefault();
            const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?400:1);
            zoom(Math.exp(-clamp(delta,-300,300)*.0024),...point(e));
        },{passive:false});
        let drag;
        canvas.onpointerdown=e=>{
            if(!e.isPrimary || e.button!==0)return;
            const [u,w]=point(e);
            drag={u,w,x:v.x,z:v.z,id:e.pointerId};
            canvas.setPointerCapture(e.pointerId);
        };
        canvas.onpointermove=e=>{
            if(drag?.id!==e.pointerId)return;
            const [u,w]=point(e),dx=drag.u-u,dz=drag.w-w;
            if(!drag.moved && Math.hypot(dx,dz)*canvas.clientWidth<5)return;
            drag.moved=true;
            v.center(drag.x+dx*v.span,drag.z+dz*v.span);
            this.request();
        };
        canvas.onpointerup=e=>{
            if(drag?.id!==e.pointerId)return;
            const [u,w]=point(e);
            const moved=drag.moved || Math.hypot(u-drag.u,w-drag.w)*canvas.clientWidth>=5;
            drag=null;
            if(moved)return;
            const [x,z]=v.point(u,w);
            const tolerance=v.span*14/canvas.clientWidth;
            const pin=pins.find(p=>Math.hypot(p.x-x,p.z-z)<=tolerance);
            if(pin)pin.go();
            else travel(x,z,clamp(tolerance,18,250));
        };
        canvas.onlostpointercapture=()=>drag=null;
        document.getElementById('mapIn').onclick=()=>zoom(1.6);
        document.getElementById('mapOut').onclick=()=>zoom(1/1.6);
        document.getElementById('mapHome').onclick=()=>this.reset(true);
        document.getElementById('mapAll').onclick=()=>this.reset(false);
    }
    reset(follow){
        const car=this.locate();
        if(this.world.stations){
            this.view.center(follow?car.x:0,follow?car.z:0,follow?46:17);
        }else if(this.world.venue && !follow){
            const {legs}=this.world.track;
            const x=legs.map(p=>p.x),z=legs.map(p=>p.z);
            const w=Math.min(...x),e=Math.max(...x),n=Math.min(...z),s=Math.max(...z);
            this.view.center((w+e)/2,(s+n)/2,extent/(Math.max(e-w,s-n)*1.32));
        }else this.view.center(car.x,car.z,follow?(this.world.venue?32:6):1);
        this.draw();
    }
    request(){
        if(this.pending)return;
        this.pending=requestAnimationFrame(()=>{
            this.pending=null;
            if(this.canvas.clientWidth)this.draw();
        });
    }
    draw(){
        const {canvas,world,view:v}=this;
        if(!canvas.clientWidth)return;
        const width=canvas.clientWidth,res=Math.round(width*Math.min(devicePixelRatio*1.5,2));
        if(canvas.width!==res)canvas.width=canvas.height=res;
        const c=canvas.getContext('2d'),scale=width/v.span;
        const [x,z]=v.point(0,0),[X,Z]=v.point(1,1);
        const water='#244e68',ink='#122638';
        const {path,rivers}=this.land??=shoreline(world);
        c.setTransform(res/width,0,0,res/width,0,0);
        c.fillStyle=water;c.fillRect(0,0,width,width);
        c.save();c.scale(scale,scale);c.translate(-x,-z);
        c.fillStyle=ink;c.fill(path);c.fillStyle=water;c.fill(rivers);
        let nearby,paths;
        if(v.zoom<3)paths=this.paths??=routes(world.roads.all);
        else{
            nearby=new Set();
            for(let i=cell(x);i<=cell(X);i++)for(let j=cell(z);j<=cell(Z);j++)
                for(const s of world.roads.grid.get(key(i,j))||[])nearby.add(s);
            paths=routes(nearby);
        }
        c.lineCap='round';
        for(const [i,tint] of ['#637e91','#d7e5ea','#ffa254'].entries()){
            c.strokeStyle=tint;c.lineWidth=Math.max([.75,1.65,2.4][i]/scale,[6,11,12][i]);
            c.stroke(paths[i]);
        }
        this.overlay?.(c,scale);
        c.restore();
        c.textAlign='center';c.textBaseline='middle';
        const car=this.locate();
        if(v.zoom>=5 && !world.venue && !world.stations){
            const used=new Set();
            const boxes=[...this.pins,car].map(p=>[(p.x-x)*scale,(p.z-z)*scale,23,23]);
            boxes.push([width/2,width-31,145,27],[width-25,25,25,25],[115,23,115,23]);
            c.font='600 11px Arial';c.lineJoin='round';c.lineWidth=3.5;
            c.strokeStyle=ink;c.fillStyle='#ebf5f8';
            const labels=[...nearby].filter(s=>s.name && s.len*scale>=27);
            labels.sort((a,b)=>b.type-a.type || b.len-a.len);
            for(const s of labels){
                if(used.has(s.name))continue;
                const a=((s.x+s.X)/2-x)*scale,b=((s.z+s.Z)/2-z)*scale;
                const half=Math.min(127,c.measureText(s.name).width)*.5+7;
                const w=half*Math.abs(s.dx)+18*Math.abs(s.dz),h=half*Math.abs(s.dz)+18*Math.abs(s.dx);
                if(a<w || b<h || a>width-w || b>width-h)continue;
                if(boxes.some(([u,v,W,H])=>Math.abs(u-a)<w+W && Math.abs(v-b)<h+H))continue;
                boxes.push([a,b,w,h]);used.add(s.name);
                c.save();c.translate(a,b);c.rotate(Math.atan(s.dz/s.dx));
                c.strokeText(s.name,0,-9,127);c.fillText(s.name,0,-9,127);c.restore();
            }
        }
        c.font='bold 13px Arial';
        for(const pin of this.pins){
            const a=(pin.x-x)*scale,b=(pin.z-z)*scale;
            c.beginPath();c.arc(a,b,11,0,Math.PI*2);
            c.fillStyle=pin.label==='P'?'#50c0fd':'#ff964a';c.fill();
            c.lineWidth=2;c.strokeStyle=ink;c.stroke();c.fillStyle=ink;c.fillText(pin.label,a,b+1);
        }
        carArrow(c,(car.x-x)*scale,(car.z-z)*scale,car.angle,17);
        document.getElementById('zoomLevel').textContent=v.zoom.toFixed(1)+'×';
    }
}
