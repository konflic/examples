// Cars follow their route plus a short-lived displacement after a hit.
// The driver brakes, then steers back once the impact velocity has died out.
export function shove(a,x,z,spin){
    const mass=Math.max(1,a.length/4.5);
    a.kickX=(a.kickX||0)+x/mass;
    a.kickZ=(a.kickZ||0)+z/mass;
    a.spin=(a.spin||0)+spin/mass;
    a.wait=Math.max(a.wait||0,1.35);
    a.braking=true;
}

export function displace(a,dt){
    if(a.kickX===undefined)return;
    const fade=Math.exp(-dt*3.4),returning=a.wait>0?1:Math.exp(-dt*1.35);
    a.shiftX=((a.shiftX||0)+a.kickX*dt)*returning;
    a.shiftZ=((a.shiftZ||0)+a.kickZ*dt)*returning;
    a.twist=((a.twist||0)+a.spin*dt)*returning;
    const cs=Math.cos(a.twist),sn=Math.sin(a.twist);
    const dx=a.dx*cs-a.dz*sn;
    a.dz=a.dx*sn+a.dz*cs;a.dx=dx;
    a.x+=a.shiftX;a.z+=a.shiftZ;
    a.kickX*=fade;a.kickZ*=fade;a.spin*=fade;
    a.vx+=a.kickX;a.vz+=a.kickZ;
}

// Separating axes of two oriented rectangles. Only close pairs get here.
export function collide(a,b,hit){
    const x=b.x-a.x,z=b.z-a.z;
    let nx,nz,overlap=Infinity;
    for(const c of [a,b]){
        const d=c===a?b:a;
        const along=Math.abs(c.dx*d.dx+c.dz*d.dz),cross=Math.abs(c.dx*d.dz-c.dz*d.dx);
        for(let i=0;i<2;i++){
            const u=i?-c.dz:c.dx,v=i?c.dx:c.dz;
            const size=i?c.width+d.width*along+d.length*cross:c.length+d.length*along+d.width*cross;
            const dot=x*u+z*v,depth=size*.5-Math.abs(dot);
            if(depth<=0)return;
            if(depth<overlap){overlap=depth;nx=dot<0?-u:u;nz=dot<0?-v:v;}
        }
    }
    const speed=(a.vx-b.vx)*nx+(a.vz-b.vz)*nz;
    if(speed<.35)return;
    const impulse=Math.min(9,speed*.52);
    shove(a,-nx*impulse,-nz*impulse,(nx*a.dz-nz*a.dx)*impulse*.39);
    shove(b,nx*impulse,nz*impulse,(nz*b.dx-nx*b.dz)*impulse*.39);
    a.speed*=.46;b.speed*=.46;
    if(speed>2)hit?.(a.x+x*.5,a.z+z*.5,speed,nx,nz,'metal');
}
