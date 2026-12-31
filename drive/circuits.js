import {sanFrancisco} from './cities.js';
// Fictional practice courses in open areas of the city. Centerlines are in
// the same east/south metres as the street extract, including the pit roads.
const tau=Math.PI*2;
function spline(anchors){
    const path=[],n=anchors.length;
    for(let i=0;i<n;i++){
        const a=anchors[(i+n-1)%n],b=anchors[i],c=anchors[(i+1)%n],d=anchors[(i+2)%n];
        for(let j=0;j<20;j++){
            const t=j/20;
            path.push([0,1].map(k=>b[k]+.5*t*(c[k]-a[k]+t*(2*a[k]-5*b[k]+4*c[k]-d[k]+
                t*(3*b[k]-a[k]-3*c[k]+d[k])))));
        }
    }
    return path;
}
function oval(){
    const path=[];
    for(const side of [1,-1]){
        for(let i=0;i<12;i++)path.push([4540+side*(i*4-24),-1542-side*46]);
        for(let i=0;i<40;i++){
            const t=Math.PI*i/40;
            path.push([4540+side*(24+46*Math.sin(t)),-1542-side*46*Math.cos(t)]);
        }
    }
    return path;
}
function eight(){
    // Two circles joined by their common internal tangents.
    const path=[],r=76,h=128,a=Math.acos(r/h),span=tau-2*a;
    for(const side of [1,-1]){
        for(let i=0;i<68;i++){
            const t=a+span*i/68;
            path.push([5390+side*(h-r*Math.cos(t)),1100+r*Math.sin(t)]);
        }
        for(let i=0;i<42;i++){
            const u=1-i/21;
            path.push([5390+side*(h-r*Math.cos(a))*u,1100-r*Math.sin(a)*u]);
        }
    }
    return path;
}
function course(name,tint,width,points,start,entry){
    const path=points.slice(start).concat(points.slice(0,start));
    path.push(path[0]);
    const sections=[];
    let length=0;
    for(const line of [path,entry])for(let i=1;i<line.length;i++){
        const [x,z]=line[i-1],[X,Z]=line[i],len=Math.hypot(X-x,Z-z);
        const link=line===entry;
        sections.push({x,z,X,Z,len,dx:(X-x)/len,dz:(Z-z)/len,at:length,link,w:link?11:width});
        if(!link)length+=len;
    }
    const grid=sections.find(s=>s.at>length-20);
    const spawn=[grid.x,grid.z,Math.atan2(grid.dx,-grid.dz)];
    return {name,tint,width,path,entry,sections,length,spawn};
}
export const circuits=!sanFrancisco?[]:[
    course('Mission Rock Oval','#ee6538',16,oval(),6,[[4540,-1444],[4540,-1496]]),
    course('Pier 80 Figure Eight','#00a6a8',19,eight(),80,[[5045,1046],[5090,1054],[5186,1100]]),
    course('Candlestick Circuit','#4476dc',18,spline([
        [4830,4960],[4915,4988],[4984,5020],[5030,5112],[5023,5195],
        [4963,5278],[4892,5261],[4881,5204],[4940,5167],[4948,5101],[4895,5087],
        [4813,5146],[4756,5211],[4687,5181],[4690,5098],[4786,5068],
        [4794,5028],[4733,4983],[4759,4947]
    ]),12,[[4936,4898],[4895,4947],[4860,4970]])
];

// Only add the courses to the spatial grid. Civilian routes, generated
// sidewalks and the original city database stay separate.
export function addCircuits(roads,index){
    for(const course of circuits)for(const edge of course.sections){
        const s={...edge,course,name:course.name,type:0,one:false};
        index(roads.grid,s,s.x,s.z,s.X,s.Z,32);
    }
}
const links=circuits.flatMap(c=>c.sections.filter(s=>s.link));
export function driveway(x,z,margin=0){
    for(const s of links){
        const t=Math.max(0,Math.min(s.len,(x-s.x)*s.dx+(z-s.z)*s.dz));
        if((x-s.x-t*s.dx)**2+(z-s.z-t*s.dz)**2<(s.w/2+margin)**2)return true;
    }
    return false;
}

// Advance through ordered checkpoints. Crossing the middle of the eight
// cannot skip a lobe, and reversing over the line cannot complete a lap.
export function timeLap(car,dt){
    const road=car.road,c=road.course;
    // Give drivers crossing a driveway at the edge of a bend room to slide.
    if(!c || (road.link && Math.hypot(car.x-c.entry.at(-1)[0],car.z-c.entry.at(-1)[1])>16)){
        car.lap=null;car.progress=null;return;
    }
    const lap=car.lap;
    if(lap && lap.course===c)lap.elapsed+=dt;
    if(car.offroad || road.link)return;
    const t=road.at+(car.x-road.x)*road.dx+(car.z-road.z)*road.dz;
    const progress=t/c.length;
    const previous=car.progress;
    car.progress=progress;
    if(previous>.94 && progress<.05 && car.v>0){
        if(lap?.course===c && lap.next===10){
            c.best=Math.min(c.best??Infinity,lap.elapsed);
            c.last=lap.elapsed;
        }
        car.lap={course:c,next:1,elapsed:0};
    }else if(lap && Math.abs(progress-lap.next/10)<.026 && lap.next<10){
        lap.next++;
    }
}
export function stopwatch(t){
    const cs=Math.floor(t*100);
    return Math.floor(cs/6000)+':'+String(Math.floor(cs/100)%60).padStart(2,'0')+'.'+String(cs%100).padStart(2,'0');
}
