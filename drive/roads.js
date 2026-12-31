export const SIZE = 160;
export const key = (i,j) => i*1000+j;
export const clamp = (v,a,b) => Math.min(b,Math.max(a,v));
export const cell = v => Math.floor(v/SIZE);
export function random(seed) {
    return () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
}

export function terrain(data) {
    return (x,z) => {
        const u = clamp(1024+x/8,0,2047.99), v = clamp(1024+z/8,0,2047.99);
        const i = Math.floor(u), j = Math.floor(v), n = j*2049+i;
        const a = u-i, b = v-j;
        return ((data[n]*(1-a)+data[n+1]*a)*(1-b)+(data[n+2049]*(1-a)+data[n+2050]*a)*b)*.1;
    };
}

// Flatten the road camber without erasing its longitudinal grade. Blend back
// to the shared DEM at junctions, where projecting onto one street creates seams.
export function surface(data,roads) {
    const raw=terrain(data);
    return (x,z)=>{
        const y=raw(x,z), n=roads.nearest(x,z);
        if(!n)return y;
        const along=clamp(Math.min(n.t,n.s.len-n.t)/12,0,1);
        const across=clamp((n.s.w/2+6-n.d)/6,0,1);
        return y+.87*along*across*(raw(n.px,n.pz)-y);
    };
}

export function index(grid,item,x,z,X=x,Z=z,pad=0) {
    for(let i=cell(Math.min(x,X)-pad);i<=cell(Math.max(x,X)+pad);i++)
        for(let j=cell(Math.min(z,Z)-pad);j<=cell(Math.max(z,Z)+pad);j++){
            const id = key(i,j);
            if(!grid.has(id)) grid.set(id,[]);
            grid.get(id).push(item);
        }
}

export function network(streets) {
    const grid = new Map(), all = [];
    for(const [name,type,w,one,a,b,...pts] of streets) {
        for(let i=2;i<pts.length;i+=2){
            const x=pts[i-2]/10, z=pts[i-1]/10, X=pts[i]/10, Z=pts[i+1]/10;
            const len=Math.hypot(X-x,Z-z);
            if(len<.1) continue;
            const seg={name,type,w,one,x,z,X,Z,len,dx:(X-x)/len,dz:(Z-z)/len,
                a:i===2?a:0,b:i===pts.length-2?b:0,seed:all.length+1};
            index(grid,seg,x,z,X,Z,32);
            all.push(seg);
        }
    }
    function nearest(x,z) {
        let best=Infinity, result;
        for(const s of grid.get(key(cell(x),cell(z)))||[]){
            const t=clamp((x-s.x)*s.dx+(z-s.z)*s.dz,0,s.len);
            const px=s.x+t*s.dx, pz=s.z+t*s.dz;
            const d=(x-px)**2+(z-pz)**2;
            if(d<best){
                best=d;
                result={s,t,px,pz,d:Math.sqrt(d)};
            }
        }
        return result;
    }
    return {grid,all,nearest,solids:new Map()};
}

// Both the collision solver and street builder use the same parking spaces.
export function parking(s) {
    if(s.type<3 || s.type>7 || s.w<10 || s.len<32) return [];
    const slots=[], rand=random(s.seed*713);
    for(const side of [-1,1]){
        for(let t=16+rand()*6;t<s.len-14;t+=7.8){
            if(rand()>.51) continue;
            const d=side*(s.w/2-1.22);
            slots.push({x:s.x+s.dx*t-s.dz*d,z:s.z+s.dz*t+s.dx*d,side:s.one?1:side,t,color:rand()});
        }
    }
    return slots;
}

export function spawn(roads,x=2587,z=-3537,heading=1.414) {
    const match=roads.nearest(x,z);
    if(!match)throw new RangeError('Choose a starting position on a mapped street');
    const {s,px,pz}=match;
    const dir=Math.sin(heading)*s.dx-Math.cos(heading)*s.dz>0?1:-1;
    const angle=Math.atan2(dir*s.dx,-dir*s.dz);
    const d=clamp(s.w/2-3.6,0,2.45);
    return {x:px+Math.cos(angle)*d,z:pz+Math.sin(angle)*d,angle,v:0,steer:0,road:s,braking:false,slip:0,yaw:0,pitch:0,roll:0,
        safeX:px,safeZ:pz,offroad:false};
}

// Three overlapping circles approximate the coupe. Walls are segments, posts
// are points and vehicles are capsules. Resolve the incoming component of
// relative velocity along the contact normal, preserving tangential momentum.
function contacts(car,roads,dt){
    const dx=Math.sin(car.angle),dz=-Math.cos(car.angle);
    let vx=dx*car.v-dz*car.slip,vz=dz*car.v+dx*car.slip,impact=0;
    car.x+=vx*dt;car.z+=vz*dt;
    function segment(x,z,X,Z,r,other=null){
        if(car.x<Math.min(x,X)-r-2.4 || car.x>Math.max(x,X)+r+2.4 ||
           car.z<Math.min(z,Z)-r-2.4 || car.z>Math.max(z,Z)+r+2.4)return;
        const u=X-x,w=Z-z,len=u*u+w*w;
        for(let t=-1.24;t<=1.25;t+=1.24){
            const a=car.x+t*dx-x,b=car.z+t*dz-z;
            const f=len?clamp((a*u+b*w)/len,0,1):0;
            const ax=a-f*u,az=b-f*w,d2=ax*ax+az*az;
            if(d2>=(r+.96)**2 || d2<1e-10)continue;
            const d=Math.sqrt(d2),nx=ax/d,nz=az/d;
            car.x+=nx*(r+.961-d);car.z+=nz*(r+.961-d);
            const closing=((other?.vx||0)-vx)*nx+((other?.vz||0)-vz)*nz;
            if(closing<=0)continue;
            impact=Math.max(impact,closing);
            vx+=nx*closing*1.13;vz+=nz*closing*1.13;
            car.yaw*=.45;
            if(other)other.wait=.8;
        }
    }
    function check(list){
        for(let k=0;k<list.length;k+=5)segment(list[k],list[k+1],list[k+2],list[k+3],list[k+4]);
    }
    const id=key(cell(car.x),cell(car.z));
    const local=roads.solids.get(id);
    if(local)check(local.walls);
    if(roads.rails && car.z< -5340 && car.x< -3100)check(roads.rails);
    for(let i=cell(car.x-4);i<=cell(car.x+4);i++)for(let j=cell(car.z-4);j<=cell(car.z+4);j++){
        const tile=roads.solids.get(key(i,j));
        if(tile)check(tile.obstacles);
    }
    for(const s of roads.grid.get(id)||[]){
        if(Math.abs((car.x-s.x)*s.dz-(car.z-s.z)*s.dx)>s.w/2+3)continue;
        s.parked??=parking(s);
        for(const p of s.parked)segment(p.x-1.3*s.dx,p.z-1.3*s.dz,p.x+1.3*s.dx,p.z+1.3*s.dz,.92);
    }
    for(const a of roads.traffic||[]){
        const half=a.length/2-a.width/2;
        segment(a.x-a.dx*half,a.z-a.dz*half,a.x+a.dx*half,a.z+a.dz*half,a.width/2,a);
    }
    if(impact){
        car.v=dx*vx+dz*vz;
        car.slip=dx*vz-dz*vx;
    }
    return impact>2;
}

export function drive(car,keys,roads,height,dt) {
    const direction=Number(keys('right'))-Number(keys('left'));
    const brake=keys('stop'),gas=Number(keys('gas'))-Number(keys('reverse'));
    car.braking=brake || gas*car.v<0;
    const near=roads.nearest(car.x,car.z);
    const paved=near && near.d<=near.s.w/2;
    car.offroad=!paved;
    if(near){
        car.road=near.s;
        if(paved){car.safeX=near.px;car.safeZ=near.pz;}
    }
    const grip=paved?1:.52,previous=car.v,speed=Math.abs(previous);
    car.steer+=(direction-car.steer)*(1-Math.exp(-dt*9));
    const dx=Math.sin(car.angle),dz=-Math.cos(car.angle);
    const grade=(height(car.x+dx*2,car.z+dz*2)-height(car.x-dx*2,car.z-dz*2))/4;
    const accel=gas*(gas*car.v<0?12:6.7)*grip-car.v*speed*.0037-grade*7;
    const drag=(brake ? 18*grip : gas ? .27 : 1.55)+(paved?0:1+speed*.12);
    const v=car.v+accel*dt;
    let next=clamp(Math.sign(v)*Math.max(0,Math.abs(v)-drag*dt),-10,45);
    if(!gas && speed<.02)next=0;
    const yawTarget=car.steer*next*.21/(1+speed*speed*.006);
    car.yaw+=(yawTarget-car.yaw)*(1-Math.exp(-dt*11*grip));
    const turn=car.yaw*dt;
    car.angle+=turn;
    if(speed<.01 && Math.abs(car.yaw)<.001)car.yaw=0;
    // Rotate velocity into the new body frame before applying tire friction.
    const lateral=car.slip*Math.cos(turn)-next*Math.sin(turn);
    const correction=clamp(lateral*(1-Math.exp(-dt*14*grip)),-12*grip*dt,12*grip*dt);
    car.v=next*Math.cos(turn)+car.slip*Math.sin(turn);
    car.slip=lateral-correction;
    if(Math.abs(car.slip)<.001)car.slip=0;
    const hit=contacts(car,roads,dt);
    const spring=1-Math.exp(-dt*8);
    car.pitch+=(clamp((car.v-previous)/dt*.003,-.06,.035)-car.pitch)*spring;
    car.roll+=(clamp(-correction/dt*.005,-.065,.065)-car.roll)*spring;
    return hit;
}

// Retract the chase camera before it crosses a building façade.
export function chaseDistance(roads,x,z,angle,distance){
    if(distance<=0)return distance;
    const dx=-Math.sin(angle),dz=Math.cos(angle);
    const X=x+distance*dx,Z=z+distance*dz;
    for(let i=cell(Math.min(x,X));i<=cell(Math.max(x,X));i++){
        for(let j=cell(Math.min(z,Z));j<=cell(Math.max(z,Z));j++){
            const walls=roads.solids.get(key(i,j))?.walls;
            if(!walls)continue;
            for(let k=0;k<walls.length;k+=5){
                const ax=walls[k]-x,az=walls[k+1]-z;
                const u=walls[k+2]-walls[k],v=walls[k+3]-walls[k+1];
                const det=dx*v-dz*u;
                if(Math.abs(det)<.00001)continue;
                const d=(ax*v-az*u)/det,t=(ax*dz-az*dx)/det;
                if(t>=0 && t<=1 && d>0)distance=Math.min(distance,d-.4);
            }
        }
    }
    return Math.max(.5,distance);
}
