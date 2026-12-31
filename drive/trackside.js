import {random} from './roads.js';

const dark='#233245',concrete='#adb4b5',white='#fffae5',red='#cf4237';
const shirts=['#f1ce5a','#c54728','#207fac','#eff4ea','#453c62','#dd8554','#447365'];
function grandstand(m,box,lod,rng,tint,wall){
    wall(0,0,9,3.2);
    wall(0,3.8,9,2.1);
    for(let i=0;i<6;i++){
        const y=.62+i*.72,d=i*1.35-2.6;
        box(0,-.67,d,24,y+.67,1.42,i%2?concrete:'#858e9b');
        box(0,y,d,23.8,.24,.71,i%2?tint:dark);
        if(!lod)for(let k=-13;k<=13;k++){
            if(!k || rng()<.24)continue;
            const x=k*.82+rng()*.16,b=y+.24;
            const col=shirts[Math.floor(rng()*shirts.length)];
            box(x,b,d,.5,.75,.39,col);
            box(x,b+.73,d,.35,.37,.31,rng()<.5?'#b47a56':'#ffd1a5');
            if(rng()<.5)box(x,b+1.04,d,.38,.14,.36,dark);
        }
    }
    for(const k of [-11.6,-5.9,0,5.9,11.6]){
        box(k,0,4.52,.23,8,.27,dark);
        box(k,7.78,.5,.24,.28,9.3,dark);
    }
    box(0,8,.5,25,.32,9.6,'#ece3cc');
    box(0,7.49,-4.18,25,.64,.28,tint);
    for(let i=0;i<6;i++)box(i*4-10,7.5,-4.34,2.4,.15,.09,white);
    box(0,.27,-3.35,24,.81,.21,dark);
    for(let j=0;j<12;j++)box(j*2-11,.33,-3.52,1.92,.68,.21,j%2?tint:white);
}
function mast(box,wall,lod){
    wall(0,0,.1,.56);
    box(0,-.42,0,1.18,1.7,1.18,concrete);
    box(0,.22,0,.31,18,.31,'#475361');
    box(0,17,0,5.6,2.4,.53,dark);
    if(lod){box(0,17.1,-.28,5.42,2.17,.1,white);return;}
    for(let row=0;row<3;row++)for(let col=-3;col<=3;col++){
        box(col*.77,17.11+row*.76,-.34,.66,.65,.16,white);
    }
    for(const s of [-1,1])box(s*.45,12,0,.095,5,.095,dark);
}
function barrier(box,wall,style,lod){
    wall(0,0,5.5,.51);
    for(let j=0;j<6;j++){
        const d=j*2-5;
        box(d,-.28,0,1.98,.93,.95,j%2?style:white);
        box(d,.65,0,1.98,.31,.57,j%2?style:white);
        if(!lod)box(d,.84,0,.28,.13,.61,'#f9b832');
    }
}
function board(m,x,y,z,dx,dz,side,box,wall,n){
    for(const k of [-4,4]){
        wall(k,0,0,.19);box(k,-.4,0,.29,5.8,.29,dark);
    }
    box(0,1.4,0,12.5,3.54,.35,dark);
    const pt=(t,h)=>[x+t*dx+dz*side*.2,y+h,z+t*dz-dx*side*.2];
    const u=n%8*240;
    m.quad(pt(6*side,1.57),pt(-6*side,1.57),pt(-6*side,4.76),pt(6*side,4.76),'white',1,
        [(u+1)/2048,185/2048,(u+239)/2048,247/2048]);
}

export function trackside(m,course,owns,height,shadow,lod,roads){
    let next=0,n=0;
    for(const s of course.sections){
        if(s.link || s.at<next)continue;
        next=s.at+19;n++;
        for(const side of [-1,1]){
            // Keep the crossing, shelters and street entrance open.
            if(side===1 && s.at<50)continue;
            const kind=n===2 && side<0?0:(n+(side>0?4:0))%9;
            const stand=kind===0,offset=(course.width*.5+(stand?16:kind===3?10:6.5))*side;
            const x=s.x-s.dz*offset,z=s.z+s.dx*offset;
            if(!owns(x,z))continue;
            const clearance=stand?10:kind===3?2.5:5.7;
            const closest=roads.nearest(x,z);
            if(!closest || closest.s.course!==course || closest.s.link || closest.d<closest.s.w/2+clearance)continue;
            if(course.sections.some(o=>o.link && Math.hypot(o.x-x,o.z-z)<clearance+8))continue;
            const {dx,dz}=s,y=height(x,z);
            if(y<.3)continue;
            const point=(t,d)=>[x+t*dx-dz*side*d,z+t*dz+dx*side*d];
            const box=(t,h,d,w,b,r,col)=>{
                const [X,Z]=point(t,d);
                m.box(X,y+h,Z,w,b,r,col,dx,dz);
            };
            const wall=(t,d,w,r)=>m.obstacles.push(...point(t-w,d),...point(t+w,d),r);
            m.finish();
            const angle=Math.atan2(dz,dx);
            if(stand){
                grandstand(m,box,lod,random(n*301),course.tint,wall);
                shadow(x+1.8,z+2.6,14,7.2,angle,.4);
            }else if(kind===3){
                mast(box,wall,lod);
                shadow(x+3.1,z+4.4,6,.22,.93,.34);
            }else if(kind===6 || kind===1){
                board(m,x,y,z,dx,dz,side,box,wall,n);
                shadow(x+1,z+1.45,6.6,1.75,angle,.31);
            }else{
                barrier(box,wall,n%2?red:course.tint,lod);
                shadow(x+.25,z+.46,6.24,.84,angle,.42);
            }
        }
    }
}
