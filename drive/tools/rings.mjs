// node drive/tools/rings.mjs /path/to/f1-circuits.geojson [output.json]
// Omit the input to re-time the existing layouts after handling changes.
// Reference geometry by Tomislav Bacinger, MIT (see circuits.LICENSE).
import {readFileSync,writeFileSync} from 'node:fs';
import {drive,network,spawn} from '../roads.js';
import {steeringLock} from '../dynamics.js';
import {racePath,Trial} from '../road-path.js';

const circuits=[
    ['monaco','Monaco',12],
    ['monza','Monza',15],
    ['silverstone','Silverstone',16],
    ['montreal','Montreal',14],
    ['spielberg','Spielberg',15],
    ['spa','Spa Francorchamps',15],
    ['hockenheim','Hockenheim',15],
    ['interlagos','São Paulo',14],
    ['melbourne','Melbourne',14],
    ['baku','Baku',13]
];
const distance=([x,z],[X,Z])=>Math.hypot(X-x,Z-z);
const mix=([x,z],[X,Z],t)=>[x+(X-x)*t,z+(Z-z)*t];

// Preserve the reference grid straight. The Monaco source loop starts
// near Casino Square, so use the boulevard opposite the harbour there.
function straight(points,anchor){
    let best=0,from,to;
    const n=points.length;
    const at=i=>points[(anchor+i+n)%n];
    for(let i=0;i>-n && distance(at(i),at(0))<1400;i--){
        const [x,z]=at(i);
        for(let j=0;j-i<n && distance(at(j),at(0))<1400;j++){
            const [X,Z]=at(j),len=distance(at(i),at(j));
            if(len<=best)continue;
            let good=true;
            for(let k=i+1;k<j;k++){
                const [u,v]=at(k);
                if(Math.abs((v-z)*(X-x)-(u-x)*(Z-z))>5*len){good=false;break;}
            }
            if(good){best=len;from=i;to=j;}
        }
    }
    if(best<120)throw Error('Missing starting straight');
    const start=at(to),end=at(from);
    // Keep room for rounding off the first and last corner.
    const inset=Math.min(.09,14/best);
    return [mix(start,end,inset),...Array.from({length:n+from-to+1},(_,i)=>at(to+i)),mix(end,start,inset)];
}

// Two parallel stretches of a street circuit can be closer than the width
// of the racing surface. Spread them apart gradually for runoff and rails.
function separate(points,width){
    const target=width+12;
    for(let pass=0;pass<8;pass++){
        const offsets=points.map(()=>[0,0]);
        const arcs=[0];
        for(let i=1;i<points.length;i++)arcs.push(arcs[i-1]+distance(points[i-1],points[i]));
        let close=false;
        for(let i=0;i<points.length;i++){
            const [x,z]=points[i];
            let best=target;
            for(let j=0;j<points.length;j++){
                if(Math.abs(arcs[i]-arcs[j])<45)continue;
                const u=x-points[j][0],v=z-points[j][1];
                if(u*u+v*v>=best*best)continue;
                best=Math.hypot(u,v);
                if(!best)throw Error('Overlapping circuit points');
                const f=(target-best)/best*.6;
                offsets[i]=[u*f,v*f];
                close=true;
            }
        }
        if(!close)break;
        // A triangular kernel blends each change into the adjacent bends.
        // Move the grid straight with the ends to avoid a sudden kink.
        for(let i=0;i<points.length;i++){
            for(let j=-9;j<=9;j++){
                const dv=offsets[Math.max(0,Math.min(points.length-1,i+j))];
                const weight=(10-Math.abs(j))*.01;
                points[i][0]+=dv[0]*weight;
                points[i][1]+=dv[1]*weight;
            }
        }
    }
}

function outline(feature,anchor,width){
    const coords=feature.geometry.coordinates;
    const [[lon,lat]]=coords;
    const east=111320*Math.cos(lat*Math.PI/180);
    const points=coords.slice(0,-1).map(([x,y])=>[(x-lon)*east,(lat-y)*111100]);
    const spine=straight(points,anchor);
    // Use distance-based samples so dense hairpin data and long straights
    // retain similar precision. Soften hard survey vertices over a few metres.
    const samples=[];
    for(let i=1;i<spine.length;i++){
        const a=spine[i-1],b=spine[i],count=Math.ceil(distance(a,b)/2);
        for(let k=0;k<count;k++)samples.push(mix(a,b,k/count));
    }
    samples.push(spine.at(-1));
    const result=[];
    for(let i=0;i<samples.length-2;i+=2){
        const p=[0,0],r=Math.min(i,samples.length-i-1,7);
        for(let j=-r;j<=r;j++){
            const weight=(r+1-Math.abs(j))/(r+1)**2;
            p[0]+=samples[i+j][0]*weight;
            p[1]+=samples[i+j][1]*weight;
        }
        result.push(p);
    }
    result.push(samples.at(-1));
    separate(result,width);
    const length=result.reduce((sum,p,i)=>sum+distance(p,result.at(i-1)),0);
    const center=[0,1].map(k=>{
        const values=result.map(p=>p[k]);
        return (Math.min(...values)+Math.max(...values))/2;
    });
    return result.flatMap(p=>p.map((v,k)=>Math.round((v-center[k])*feature.properties.length*10/length)));
}

function benchmark(roads,track,pace){
    const dt=1/90,flat=()=>2,start=track.point(0);
    const car=spawn(roads,start.x,start.z,Math.atan2(start.dx,-start.dz));
    const trial=new Trial(track);
    // Look at the curvature of an arc around each sample. Work back from
    // each corner to allow for braking distance on the approach.
    const at=d=>track.point((d+track.length)%track.length);
    const speeds=[];
    for(let d=Math.floor(track.length);d>=0;d--){
        const a=at(d-9),b=at(d),c=at(d+9);
        const turn=Math.atan2(c.x-b.x,c.z-b.z)-Math.atan2(b.x-a.x,b.z-a.z);
        const curvature=Math.abs(Math.sin(turn/2))*2/9;
        speeds[d]=Math.min(41,pace*Math.sqrt(8/curvature),Math.hypot(speeds[d+1]??41,3.8));
    }
    let steer,gas,brake,maxGap=0;
    const keys=k=>k==='gas'?gas:k==='stop'?brake:k==='left'?steer<0:k==='right'?steer>0:false;
    for(let step=0;step<track.length*10;step++){
        const d=trial.distance;
        if(step%2===0){
            const limit=speeds[Math.min(speeds.length-1,Math.floor(d+car.v*.18))];
            const look=Math.max(5.5,car.v*.54);
            const aim=at(d+look);
            const delta=Math.atan2(aim.x-car.x,car.z-aim.z)-car.angle;
            const target=2*2.78*Math.sin(delta)/(look*steeringLock(car.v))-.1*car.yaw;
            const u=target-car.steer;
            steer=Math.abs(u)<.04?0:Math.sign(u);
            gas=car.v<limit-.45;
            brake=car.v>limit+.6;
        }
        if(drive(car,keys,roads,flat,dt))return null;
        trial.step(car,dt);
        maxGap=Math.max(maxGap,track.nearest(car,d-4,d+4).gap);
        if(trial.missed || car.offroad || maxGap>start.road.w*.5-1.6)return null;
        if(trial.finished)return {ms:Math.round(trial.elapsed*1000),maxGap};
    }
    return null;
}

const output=new URL('../rings.json',import.meta.url);
const refs=process.argv[2]?JSON.parse(readFileSync(process.argv[2])).features:null;
const existing=refs?null:JSON.parse(readFileSync(output));
const data=[];
for(const [id,name,width] of circuits){
    const ref=refs?.find(r=>r.properties.Location===name) || existing?.find(r=>r.id===id);
    if(!ref)throw Error('Missing reference '+name);
    const path=refs?outline(ref,id==='monaco'?116:0,width):ref.path;
    const length=refs?ref.properties.length:ref.length;
    const roads=network([[name,2,width,1,0,0,...path,...path.slice(0,2)]]);
    const track=racePath(roads,path);
    if(Math.abs(track.length-length)>1)throw Error('Length mismatch '+name);
    for(const [i,leg] of track.legs.entries()){
        const prev=track.legs.at(i-1);
        if(prev.dx*leg.dx+prev.dz*leg.dz<Math.cos(25*Math.PI/180))
            throw Error('Abrupt corner in '+name+' at '+leg.at);
    }
    const times=[.82,.93,1.04].map(pace=>benchmark(roads,track,pace)).filter(Boolean);
    if(!times.length)throw Error('Missing clean time '+name);
    const best=Math.min(...times.map(t=>t.ms));
    console.log(name,track.length.toFixed(2)+' m, straight',(track.legs[0].len*2).toFixed(2)+' m,',
        times.length+' clean laps, best '+best+' ms, max gap',Math.max(...times.map(t=>t.maxGap)).toFixed(2)+' m');
    data.push({id,name,length,width,best,path});
}
writeFileSync(process.argv[3]??output,JSON.stringify(data)+'\n');
