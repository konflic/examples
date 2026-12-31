import {Batch} from './architecture.js';
import {clamp} from './roads.js';

const red='#e34b2b',dark='#a82e21';
export function goldenGate(roads,surface) {
    // Interpolate between the mapped northbound and southbound carriageways.
    const ways=roads.all.filter(s=>s.name==='Golden Gate Bridge');
    function center(d){
        let left=Infinity,right=-Infinity;
        for(const s of ways){
            if((d+s.z)*(d+s.Z)>0 || !s.dz)continue;
            const x=s.x-(d+s.z)*s.dx/s.dz;
            left=Math.min(left,x);right=Math.max(right,x);
        }
        return (left+right)*.5;
    }
    const south=5350,north=8010;
    function elevation(x,d){
        const blend=clamp(Math.min((d-south)/285,(north-d)/282),0,1);
        const deck=77-((d-6650)/426)**2;
        return blend===1?deck:surface(x,-d)*(1-blend)+deck*blend;
    }
    const height=(x,z)=>{
        if(-z>=south && -z<=north && Math.abs(x-center(-z))<16)return elevation(x,-z);
        return surface(x,z);
    };
    const mesh=new Batch(),pavement=new Batch();
    roads.rails=[];
    const point=(d,w,h)=>[center(d)+w,h,-d];
    function beam(d,w,y,end,W,Y,size,color){
        const a=point(d,w-size/2,y),b=point(end,W-size/2,Y);
        const c=point(end,W+size/2,Y),e=point(d,w+size/2,y);
        const up=([x,h,z])=>[x,h+size,z];
        mesh.quad(a,b,c,e,color,.66);
        mesh.quad(up(a),up(b),up(c),up(e),color);
        mesh.quad(a,b,up(b),up(a),color,.71);
        mesh.quad(c,e,up(e),up(c),color,.97);
    }
    for(let d=south;d<north;d+=10){
        const v=d+10, base=elevation(center(d),d), next=elevation(center(v),v);
        function slab(w,W,y,color){
            mesh.quad(point(d,w,base+y),point(d,W,base+y),point(v,W,next+y),point(v,w,next+y),color);
        }
        const shade=Math.abs(d-6010)<10 || Math.abs(d-7290)<10?'#a1a0af':'#ffffff';
        pavement.quad(point(d,-13.5,base),point(d,13.5,base),point(v,13.5,next),point(v,-13.5,next),
            shade,1,[0,d/18,1.5,v/18]);
        if(d%40===0)mesh.quad(point(d,-9.5,base+.022),point(d,9.5,base+.022),
            point(d+.13,9.5,base+.022),point(d+.13,-9.5,base+.022),'#33333b');
        slab(-.22,.22,.036,'#efaa39');
        for(const side of [-1,1]){
            const w=12*side;
            roads.rails.push(center(d)+w,-d,center(v)+w,-v,.14);
            slab(side*9.5,side*13.5,.04,'#b7a294');
            slab(side*9.2,side*9.39,.06,'#fff5db');
            for(const line of [3.1,6.2]){
                const x=line*side,top=base+(next-base)*.4;
                mesh.quad(point(d,x,base+.029),point(d,x+.16,base+.029),point(d+4,x+.16,top+.029),point(d+4,x,top+.029),'#f8f6e8');
            }
            beam(d,w,base-3,v,w,next-3,2.8,dark);
            for(const h of [.31,.96])beam(d,w,base+h,v,w,next+h,.18,red);
            mesh.box(center(d)+w,base,-d,.29,1.15,.31,red);
            if(d%30===0)mesh.box(center(d)+w,base+.5,-d,.36,.19,.37,'#ffe7a7');
            if(d%60===0){
                mesh.box(center(d)+w,base,-d,.24,7.87,.26,red);
                mesh.box(center(d)+w-side*1.5,base+7.75,-d,3.2,.18,.28,red);
                mesh.box(center(d)+w-side*2.7,base+7.55,-d,1.1,.22,.54,'#efe5c3');
            }
        }
    }
    for(const tower of [6010,7290]){
        const x=center(tower);
        mesh.box(x,-4,-tower,42,19,25,'#968979');
        for(const s of [-1,1]){
            for(let k=0;k<5;k++){
                const w=8-.76*k;
                mesh.box(x+s*15,12+k*43,-tower,w,43,13-k,red);
                for(const offset of [-1,1])mesh.box(x+s*15+offset*w*.37,12+k*43,-tower,.48,43,13.8-k,dark);
            }
        }
        for(const h of [25,52,105,131,157,183,209]){
            mesh.box(x,h,-tower,28,5,7,red);
            mesh.box(x,h,-tower,27,.56,7.7,dark);
        }
    }
    function cable(d){
        const t=Math.abs(d-6650);
        return t<=640 ? 85+141*(t/640)**2 : 78+148*((985-t)/345)**1.56;
    }
    for(let d=5670;d<7630;d+=5){
        for(const w of [-12,12]){
            beam(d,w,cable(d),d+5,w,cable(d+5),1.08,red);
            if(d%15===0){
                const y=elevation(center(d),d);
                mesh.box(center(d)+w,y,-d,.17,cable(d)-y,.17,red);
            }
        }
    }
    return {height,geometry:mesh.pack(),pavement:pavement.pack()};
}
