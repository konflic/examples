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
    return {grid,all,nearest};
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
    const {s,px,pz}=roads.nearest(x,z);
    const dir=Math.sin(heading)*s.dx-Math.cos(heading)*s.dz>0?1:-1;
    const angle=Math.atan2(dir*s.dx,-dir*s.dz);
    const d=clamp(s.w/2-3.6,0,2.45);
    return {x:px+Math.cos(angle)*d,z:pz+Math.sin(angle)*d,angle,v:0,steer:0,road:s,braking:false};
}

export function drive(car,keys,roads,height,dt) {
    const direction=Number(keys('right'))-Number(keys('left'));
    const brake=keys('stop'), gas=Number(keys('gas'))-Number(keys('reverse'));
    car.braking=brake || gas*car.v<0;
    const speed=Math.abs(car.v);
    car.steer+=(direction-car.steer)*(1-Math.exp(-dt*9));
    const dx=Math.sin(car.angle), dz=-Math.cos(car.angle);
    const slope=(height(car.x+dx*2,car.z+dz*2)-height(car.x-dx*2,car.z-dz*2))/4;
    let v=car.v+(gas*(gas*car.v<0?12:6.7)-car.v*speed*.0037-slope*7)*dt;
    const drag=(brake ? 18 : gas ? .27 : 1.55)*dt;
    v=clamp(Math.sign(v)*Math.max(0,Math.abs(v)-drag),-10,45);
    if(!gas && speed<.02) v=0;
    const angle=car.angle+car.steer*v*.206*dt/(1+speed**2*.006);
    const x=car.x+Math.sin(angle)*v*dt,z=car.z-Math.cos(angle)*v*dt;
    const near=roads.nearest(x,z);
    let crash=!near || near.d>near.s.w/2-.65 || Math.max(Math.abs(x),Math.abs(z))>8050;
    if(!crash && near.d>near.s.w/2-3.8) {
        const s=near.s;
        s.parked??=parking(s);
        crash=s.parked.some(p=>Math.abs(p.t-near.t)<3.85 && Math.abs((x-p.x)*s.dz-(z-p.z)*s.dx)<1.86);
    }
    if(crash) {
        car.v=-v*.16;
        return speed>2;
    }
    Object.assign(car,{x,z,angle,v,road:near.s});
    return false;
}
