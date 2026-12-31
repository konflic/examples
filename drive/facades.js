import {localFinish,cells,unit,slotX,slotY} from './fronts.js';
import {region} from './cities.js';
import {random} from './roads.js';

// Each material occupies a 6 by 6 block in the existing 2048 px atlas.
// Bay width, glazing, frames, lintels and floor heights are independent
// of the footprint so one material can wrap every wall of the building.
// wall, frame, glass, window width and height, panes, bay pitch, floor
const styles=[
    ['#f7f5ea','#fffdf4','#53748a',68,75,2,3.15,3.45], // timber siding
    ['#f2ebde','#c9bcaa','#597185',91,65,3,3.7,3.25], // stucco
    ['#374858','#1f3345','#95bdd6',124,102,3,4.55,3.95], // curtain wall
    ['#d89371','#503c35','#455769',61,79,2,3.1,3.5], // red brick
    ['#d4c7ad','#fff2db','#54727c',43,92,1,2.2,3.82], // fluted limestone
    ['#744539','#382f32','#65808a',98,78,4,4.25,4.15], // warehouse
    ['#cad2ce','#4b5b67','#457486',128,61,3,4.8,3.5], // ribbon windows
    ['#e1d5bc','#fff5dc','#758697',68,66,2,2.85,3.3], // punched stone
    ['#1e4046','#233e42','#76b9b6',126,104,2,3.4,4.08], // jade glass
    ['#e5e2dc','#a8aba8','#4b5f74',92,90,2,3.65,3.76], // precast
    ['#3d3530','#714c36','#b69675',116,96,3,4.1,3.9], // bronze mullions
    ['#cbc0a7','#463f3e','#496171',94,68,3,3.8,3.25], // walk-up
    ['#263443','#1a2636','#586977',128,76,4,5.6,3.7], // dark bands
    ['#a85e49','#e5c4a0','#70696a',66,81,1,2.7,3.6], // brick arches
    ['#d3dddb','#f5faf7','#598da1',102,101,2,3.12,3.95], // fins
    ['#a69789','#d4c6b6','#50626d',55,72,2,2.5,3.4] // rusticated masonry
];
const towers=[2,4,6,8,9,10,12,14],mid=[1,2,3,4,5,6,7,9,11,13,14,15],low=[0,0,1,3,5,7,11,13,15];
const pale=['#ffd6ae','#d0dfdd','#ffedcf','#dea891','#e1dfd0','#bdd3df','#d3c3ba','#f3c477','#c2d4b8'];
const tint=['#ffffff','#efe6d8','#e3edf6','#d3e2e0','#f8daca','#dad7dd'];

export function facade(h,x,z){
    const seed=Math.imul(x*4,73856093)^Math.imul(z*4,19349663);
    const rand=random(seed),options=h>=47?towers:(region.facades || (h>=16?mid:low));
    const picked=localFinish(h,x,z,random(seed^0x7b41d1));
    const id=picked?.id??options[Math.floor(rand()*options.length)];
    const kind=towers.includes(id)?2:id===0?0:1;
    const colors=id===0 || id===1 || id===7?pale:tint;
    const color=colors[Math.floor(rand()*colors.length)];
    const pitch=(picked?.pitch??styles[id][6])*(.92+.19*rand());
    const floor=styles[id][7]*(.96+.08*rand());
    return {id,slot:picked?.slot??id,kind,color,pitch,floor,rand,trim:styles[id][1]};
}

export function panel(id,cols,rows,rand){
    const i=slotX(id)+unit*Math.floor(rand()*(cells+1-cols));
    const j=slotY(id)+unit*Math.floor(rand()*(cells+1-rows));
    const u=i/2048+.0004,U=(i+cols*unit)/2048-.0004;
    const v=1-(j+rows*unit)/2048+.0004,V=1-j/2048-.0004;
    return rand()<.5?[u,v,U,V]:[U,v,u,V];
}

export function paintFacades(c){
    const rand=random(83);
    function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h);}
    for(const [id,[wall,frame,glass,w,h,panes]] of styles.entries()){
        const brick=[3,5,13].includes(id),tower=towers.includes(id);
        const x=(128-w)/2,y=(112-h)/2;
        for(let i=0;i<cells;i++)for(let j=0;j<cells;j++){
            c.save();
            c.translate(slotX(id)+i*unit,slotY(id)+j*unit);
            c.scale(unit/128,unit/112);
            c.beginPath();c.rect(0,0,128,112);c.clip();
            rect(0,0,128,112,wall);
            if(brick)for(let l=0;l<14;l++){
                rect(0,l*8,128,1,'#eed0a850');
                for(let m=l%2?-12:0;m<128;m+=24)rect(m,l*8+1,23,7,'rgba(70,24,16,'+rand()*.32+')');
            }
            if(id===0 || id===15)for(let l=0;l<112;l+=id===0?10:22)rect(0,l,128,2,'#432a2422');
            if(id===4 || id===14){
                rect(0,0,9,112,'#ffffffaa');rect(9,0,5,112,'#322f2c55');
            }
            if(id===13){
                c.fillStyle=frame;c.beginPath();c.arc(64,34,41,Math.PI,2*Math.PI);c.fill();
                rect(56,0,16,19,'#fff0cc');
            }
            rect(x-5,y-5,w+10,h+12,'#00000045');
            rect(x-3,y-3,w+6,h+6,frame);
            rect(x,y,w,h,'#233040');
            const sky=c.createLinearGradient(0,y,0,y+h);
            sky.addColorStop(0,glass);sky.addColorStop(1,tower?'#192a38':'#172231');
            rect(x+2,y+2,w-4,h-4,sky);
            if(tower){
                for(let k=0;k<6;k++){
                    const rise=h*(.4+rand()*.33),pitch=(w-6)/6;
                    rect(x+3+k*pitch,y+rise,pitch,h-rise-3,'#18212f55');
                    for(let l=rise+4;l<h-6;l+=7)rect(x+5+k*pitch,y+l,pitch*.68,2,'#bad0c740');
                }
            }
            for(let k=0;k<panes;k++){
                const px=x+k*w/panes;
                if(rand()<.15)rect(px+2,y+2,w/panes-4,h-4,rand()<.25?'#ffd18a91':'#121b2c69');
                if(rand()<(tower?.16:.53)){
                    const shade=rand()*(h-10);
                    rect(px+2,y+3,w/panes-4,shade,tower?'#b4c4c538':'#c3c0aecc');
                    for(let l=0;l<shade;l+=5)rect(px+2,y+3+l,w/panes-4,1.7,'#24263a80');
                }
                if(k)rect(px-1.6,y,3.2,h,frame);
            }
            if(!tower || id===2 || id===9)rect(x,y+h*(id===5?.3:.52),w,4,frame);
            if(id===5)rect(x,y+h*.68,w,3,frame);
            if(!tower)rect(x-8,y+h,w+16,6,id===5?'#b77754':'#f3e7d4');
            if(id===11 || id===7)rect(0,103,128,5,'#fffff445');
            rect(0,109,128,3,'#14192042');
            c.restore();
        }
    }
}
