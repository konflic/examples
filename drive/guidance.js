import * as T from '../vendor/three-0.187.0/three.webgpu.js';

// Reuse one local ribbon. Sample the same height profile as the tires, on
// the selected road layer, with short segments at bends and grade changes.
export class Ribbon extends T.Mesh {
    constructor(){
        const geometry=new T.BufferGeometry();
        const material=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.88,
            depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
        super(geometry,material);
        for(const k of ['position','color'])geometry.setAttribute(k,new T.BufferAttribute(new Float32Array(18000),3).setUsage(T.DynamicDrawUsage));
        this.visible=false;this.frustumCulled=false;
    }
    show(track,d,height,racing){
        this.visible=!!track?.legs.length;
        if(!this.visible)return;
        if(this.track===track && Math.abs(d-this.distance)<2)return;
        this.track=track;this.distance=d;
        const {position,color}=this.geometry.attributes;
        const cyan=new T.Color(racing?'#ff852a':'#12cdeb'),white=new T.Color(0xffffff),dark=new T.Color(0x132339);
        let n=0;
        const point=(p,w,t,h)=>{
            const x=p.x+p.dx*t-p.dz*w,z=p.z+p.dz*t+p.dx*w;
            return [x,height(x,z,p)+h,z];
        };
        function quad(a,b,c,e,tint){
            for(const p of [a,b,c,a,c,e]){
                position.setXYZ(n,...p);color.setXYZ(n++,tint.r,tint.g,tint.b);
            }
        }
        const end=Math.min(d+260,track.length);
        for(let i=track.index(d);i<track.legs.length && track.legs[i].at<end;i++){
            const l=track.legs[i],to=Math.min(l.at+l.len,end);
            const left=Math.max(l.at,d),count=Math.ceil((to-left)/1.15);
            const p={x:l.x,z:l.z,dx:l.dx,dz:l.dz,road:l.s};
            const at=(k,w)=>point(p,w,left-l.at+(to-left)*k/count,.078);
            for(let k=0;k<count;k++)quad(at(k,-.4),at(k,.4),at(k+1,.4),at(k+1,-.4),cyan);
        }
        for(let t=Math.ceil((d+1)/11)*11;t<end-2;t+=11){
            const p=track.point(t),at=(w,u)=>point(p,w,u,.117);
            for(const s of [-1,1])quad(at(0,.3),at(s*.86,-.65),at(s*.86,-.08),at(0,.87),white);
        }
        if(end===track.length || racing && d<40){
            const p=track.point(track.length),w=Math.min(p.road.w*.42,5);
            const at=(i,j)=>point(p,(i-8)*w/8,j*.55,.14);
            for(let i=0;i<16;i++)for(let j=0;j<3;j++)
                quad(at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1),racing?(i+j)%2?white:dark:cyan);
        }
        this.geometry.setDrawRange(0,n);
        for(const a of [position,color]){a.clearUpdateRanges();a.addUpdateRange(0,n*3);a.needsUpdate=true;}
    }
}

export function drawLine(c,track,d,width,racing,until=track?.length){
    if(!track?.legs.length)return;
    const p=track.point(d);
    c.lineJoin='round';c.beginPath();c.moveTo(p.x,p.z);
    for(let i=track.index(d);i<track.legs.length && track.legs[i].at<until;i++){
        const l=track.legs[i];
        c.lineTo(l.x+l.dx*l.len,l.z+l.dz*l.len);
    }
    c.lineWidth=width*1.6;c.strokeStyle='#071a32';c.stroke();
    c.lineWidth=width;c.strokeStyle=racing?'#ff972b':'#22dff4';c.stroke();
    if(until>=track.length){
        const q=track.point(track.length);
        c.beginPath();c.arc(q.x,q.z,width*1.7,0,2*Math.PI);
        c.fillStyle=c.strokeStyle;c.fill();
        c.strokeStyle='white';c.lineWidth=width*.47;c.stroke();
    }
}
