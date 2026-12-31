import {circuits,driveway} from './circuits.js';

export function titles(c){
    c.font='italic bold 16px sans-serif';c.textAlign='center';c.fillStyle='white';
    for(const [i,course] of circuits.entries()){
        const y=1800+i*32;
        c.fillStyle='#192339';c.fillRect(1922,y,124,32);
        c.fillStyle='white';c.fillText(course.name.toUpperCase(),1984,y+22,117);
    }
}
function stripe(c,path,w,color,dash=[]){
    c.lineWidth=w;c.strokeStyle=color;c.setLineDash(dash);c.stroke(path);
}
function* shelters(course){
    const w=course.width;
    for(const p of course.sections){
        if(p.link || p.at>42)continue;
        if(!p.at || Math.floor(p.at/8)===Math.floor((p.at+p.len)/8))continue;
        const d=w/2+10,X=p.x-d*p.dz,Z=p.z+d*p.dx;
        if(driveway(X,Z,5))continue;
        if(course.sections.some(o=>Math.hypot(X-o.x,Z-o.z)<w/2+5))continue;
        yield {p,X,Z};
    }
}
export function paintCourse(c,course,asphalt){
    c.save();
    c.lineCap='butt';c.lineJoin='round';
    const {path,entry,width:w,tint}=course;
    const track=new Path2D(),link=new Path2D();
    for(const p of path)track.lineTo(...p);
    track.closePath();
    for(const p of entry)link.lineTo(...p);
    const texture=c.createPattern(asphalt,'repeat');
    texture.setTransform(new DOMMatrix().scale(.017));
    c.fillStyle=course===circuits[2]?'#86965c':'#8c8981';
    c.fill(track,'evenodd');
    stripe(c,track,w+22,'#acaa99');
    stripe(c,link,11.8,'#faf4dc');
    stripe(c,link,11,texture);
    stripe(c,track,w+11,'#817f74');
    stripe(c,track,w+6,tint);
    stripe(c,track,w+2,'#fff5df');
    stripe(c,track,w+2,'#e74335',[3.4,3.4]);
    stripe(c,track,w,texture);
    stripe(c,track,w-.8,'#29273229');
    stripe(c,track,w-1.6,'#ffeccf');
    stripe(c,track,w-2,texture);
    // Rubber laid down along the usual racing line.
    for(const offset of [-.92,.92]){
        const marks=new Path2D();
        for(const s of course.sections)if(!s.link){
            const d=offset+Math.sin(s.at*.026)*2.1;
            marks.lineTo(s.x-s.dz*d,s.z+s.dx*d);
        }
        stripe(c,marks,.36,'#18172545',[36,9,15,37]);
        stripe(c,marks,1.3,'#15141c15');
    }
    // Keep the access lane open across the outer curbing.
    stripe(c,link,10,texture);
    let next=32;
    for(const s of course.sections){
        if(s.link || s.at<next || s.at>course.length-25)continue;
        next=s.at+49;
        c.save();c.transform(s.dx,s.dz,-s.dz,s.dx,s.x,s.z);
        c.beginPath();c.moveTo(-2,-1.6);c.lineTo(1.3,0);c.lineTo(-2,1.6);
        c.lineTo(-.5,1.6);c.lineTo(2.8,0);c.lineTo(-.5,-1.6);c.closePath();
        c.fillStyle='#fff9dcce';c.fill();c.restore();
    }
    // Paint the gantry and canopy shadows into the same pavement tile.
    c.fillStyle='#19243952';
    for(const {p,X,Z} of shelters(course)){
        c.save();c.transform(p.dx,p.dz,-p.dz,p.dx,X+1.25,Z+1.96);
        c.fillRect(-3.3,-3,6.6,6);c.restore();
    }
    const s=course.sections[0];
    c.save();c.transform(s.dx,s.dz,-s.dz,s.dx,s.x+2.6,s.z+3.9);
    c.fillRect(-.65,-w/2-1.6,1.3,w+3.2);c.restore();
    c.transform(s.dx,s.dz,-s.dz,s.dx,s.x,s.z);
    const step=(w-2)/24;
    for(let i=0;i<4;i++)for(let j=-12;j<12;j++){
        c.fillStyle=(i+j)%2?'#181c24':'#fff9e9';c.fillRect(i*step,j*step,step+.02,step+.02);
    }
    for(let i=0;i<6;i++){
        c.fillStyle='#fff9e9';
        const x=-6-6*i,z=i%2?2:-4;
        c.fillRect(x,z,.18,2);c.fillRect(x-1,z,1,.14);c.fillRect(x-1,z+1.86,1,.14);
    }
    c.restore();
}

// Furniture stays outside the driveable line, including the other branch at
// the crossover of the figure eight. All poles have matching colliders.
export function courseObjects(mesh,course,owns,height,cone){
    const s=course.sections[0],{x,z,dx,dz}=s;
    const {width:w,tint}=course;
    if(owns(x,z)){
        mesh.finish();
        const y=height(x,z)+5.7;
        for(const side of [-1,1]){
            const X=x-dz*side*(w/2+1.4),Z=z+dx*side*(w/2+1.4);
            const ground=height(X,Z);
            mesh.box(X,ground,Z,.53,y-ground,.53,'#242b39',dx,dz);
            mesh.box(X,ground,Z,.86,1.15,.86,tint,dx,dz);
            mesh.obstacles.push(X,Z,X,Z,.4);
        }
        mesh.box(x,y-.25,z,.55,1.95,w+3.4,'#192339',dx,dz);
        mesh.box(x,y-.32,z,.62,.18,w+3.5,tint,dx,dz);
        const point=(d,h)=>[x-dz*d-dx*.29,y+h,z+dx*d-dz*.29];
        const v=1800+circuits.indexOf(course)*32;
        mesh.quad(point(-4.3,-.13),point(4.3,-.13),point(4.3,1.63),point(-4.3,1.63),'white',1,
            [1923/2048,1-(v+31)/2048,2045/2048,1-(v+1)/2048]);
        for(const side of [-1,1])for(let i=0;i<6;i++)for(let j=0;j<4;j++){
            if((i+j)%2)continue;
            const d=side*(4.7+i*.42),h=j*.42-.1;
            mesh.quad(point(d,h),point(d+.42*side,h),point(d+.42*side,h+.42),point(d,h+.42),'white');
        }
    }
    // A row of canvas pit shelters with tool cabinets and open fronts.
    for(const {p,X,Z} of shelters(course)){
        if(!owns(X,Z))continue;
        mesh.finish();
        const Y=height(X,Z);
        const point=(u,h,v)=>[X+p.dx*u-p.dz*v,Y+h,Z+p.dz*u+p.dx*v];
        const shade=Math.floor(p.at/8)%2?'#f8f6e8':tint;
        for(const side of [-1,1]){
            for(const sign of [-1,1]){
                const [a,b,c]=point(side*3,0,sign*2.7);
                mesh.box(a,b-.35,c,.12,3.55,.12,'#364152');
                mesh.obstacles.push(a,c,a,c,.07);
            }
            mesh.quad(point(-3.3,3,side*3),point(3.3,3,side*3),
                point(2.5,4.35,0),point(-2.5,4.35,0),shade,side===1 ? .79 : 1);
            mesh.quad(point(side*3.3,3,-3),point(side*3.3,3,3),
                point(side*2.5,4.35,.04),point(side*2.5,4.35,-.04),shade,.68);
        }
        mesh.box(X,Y+2.72,Z,6.6,.29,6,shade,p.dx,p.dz);
        const [a,b,c]=point(.8,0,1.6);
        mesh.box(a,b-.24,c,2,1.31,1,'#324053',p.dx,p.dz);
        mesh.box(a,b+1.07,c,2.1,.12,1.06,tint,p.dx,p.dz);
        mesh.obstacles.push(a-p.dx*.63,c-p.dz*.63,a+p.dx*.63,c+p.dz*.63,.5);
    }
    let next=12,n=0;
    for(const p of course.sections){
        if(p.link || p.at<next || p.at>course.length-8)continue;
        next=p.at+11;n++;
        for(const side of [-1,1]){
            const flag=n%4===0,d=side*(w/2+(flag?3.5:.65));
            const X=p.x-d*p.dz,Z=p.z+d*p.dx;
            if(!owns(X,Z) || driveway(X,Z,2))continue;
            if(course.sections.some(o=>!o.link && Math.hypot(X-o.x,Z-o.z)<w/2+.24))continue;
            mesh.finish();
            if(!flag){cone(0,X,Z);continue;}
            const y=height(X,Z);
            mesh.box(X,y,Z,.1,4.35,.1,'#303341');
            mesh.box(X,y+1.24,Z,.08,3.1,.96,tint,p.dx,p.dz);
            for(let k=0;k<3;k++)mesh.box(X,y+1.52+.22*k,Z,.091,.092,.97,'#fffae9',p.dx,p.dz);
            mesh.obstacles.push(X,Z,X,Z,.07);
        }
    }
}
