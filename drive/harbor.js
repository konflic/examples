import {random} from './roads.js';
import {cargo} from './places.js';

const steel='#354558',orange='#d65626',gold='#ec9c2c',white='#ede8db';
export const cranes=[[5220,1232],[5300,1232],[5405,1232],[5490,1220],[5558,1222],
    [5230,987],[5330,984],[5480,982],[5555,982]];
function crane(m,x,y,z,dir,lod){
    const arm=dir*17;
    const beam=(X,h,d,l,b,w,color=orange)=>m.box(x+X,y+h,z+d,l,b,w,color);
    m.finish();
    for(const k of [-1,1]){
        for(const j of [-1,1]){
            m.obstacles.push(x+k*7,z+j*7,x+k*7,z+j*7,1.24);
            beam(k*7,-.5,j*7,2.6,3.9,4,steel);
            beam(k*7,2,j*7,1.61,28,1.6);
        }
        beam(k*7,5,0,1.4,2,17);
        beam(k*7,27,arm,1.6,1.5,82);
        beam(k*7,29,dir*5,1.5,19,1.33);
        const tie=(d,h,r)=>[x+k*7+r,y+h,z+d*dir];
        for(const end of [-23,31,56]){
            m.quad(tie(5,48,-.17),tie(5,48,.17),tie(end,28,.17),tie(end,28,-.17),steel);
            m.quad(tie(5,48,0),tie(5,47.52,0),tie(end,27.52,0),tie(end,28,0),steel);
        }
        if(!lod)for(let j=0;j<15;j++)beam(k*7,28.6,dir*(-21+j*5.45),1.87,.46,2.72,white);
    }
    for(let j=0;j<11;j++)beam(0,27.5,dir*(-21+j*7.7),15,.68,.64);
    beam(0,46,5*dir,15,2.2,1.53);
    beam(0,28.6,-16*dir,15,5.5,9,white);
    beam(0,31.1,-16*dir,15.2,1.5,9.16,steel);
    beam(0,24,31*dir,10,3.34,4,gold);
    for(const j of [-1,1])beam(j*3,11,31*dir,.12,14,.12,steel);
    beam(0,10,31*dir,8,1.4,3.3,gold);
}
function freighter(m,x,z){
    m.finish();
    m.box(x,-2,z,156,6,25,'#943627');
    m.box(x,3,z,157,6,26,steel);
    m.box(x-54,9,z,22,17,21,white);
    for(let j=0;j<4;j++)m.box(x-54,12+4*j,z,22.2,1.56,21.2,'#345467');
    m.box(x-58,23,z,6,12,5,'#c74426');
    const rng=random(x*z);
    for(let k=0;k<15;k++)for(let j=-3;j<=3;j++){
        cargo(m,x-35+k*7,9,z+j*3,1,0,1+Math.floor(rng()*4),rng,true);
    }
}
export function harbor(mesh,x,z,owns,height,lod,roads){
    if(x>4570 && x<5700 && z>780 && z<1550){
        for(const [u,v] of cranes)if(owns(u,v))crane(mesh,u,height(u,v),v,v<1100?-1:1,lod);
        if(owns(5420,1315))freighter(mesh,5420,1315);
    }
    if(lod===2 || (x<3150 && z> -4900 && x> -6200))return;
    const rng=random(x*7343+z*167);
    for(let n=0;n<3;n++){
        if(x>7000 && z< -5700 && rng()<.89)continue;
        const u=x+rng()*160,v=z+rng()*160;
        if(height(u,v)>-1.1 || Math.abs(v-1315)<45 && Math.abs(u-5420)<130)continue;
        const nearest=roads?.nearest(u,v);
        if(nearest?.s.layer && nearest.d<nearest.s.w/2+15)continue;
        const a=rng()*6.28,dx=Math.sin(a),dz=Math.cos(a);
        // Keep the entire hull in the bay, including the bow and stern.
        if([-5,5].some(t=>[-1.5,1.5].some(d=>height(u+t*dx-d*dz,v+t*dz+d*dx)>-.7)))continue;
        mesh.finish();
        mesh.box(u,-.76,v,9.5,1.06,2.7,white,dx,dz);
        mesh.box(u,.26,v,4,.72,2,'#45647b',dx,dz);
        mesh.box(u,.75,v,.14,11,.14,steel);
        const p=(t,h)=>[u+dx*t,h,v+dz*t];
        mesh.quad(p(.15,1.28),p(4,1.38),p(.26,11.4),p(.15,11.4),white);
        mesh.quad(p(-.15,1.81),p(-3.9,2),p(-.24,10.5),p(-.15,10.5),n%2?orange:'#f2c055');
    }
}
