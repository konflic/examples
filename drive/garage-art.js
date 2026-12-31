import {random} from './roads.js';

// One atlas for both buildings. Deck coordinates are metres from the centre,
// so signs, wheel stops, parked cars and light pools share the same grid.
export const colors=['#775ac3','#167eb8','#078675','#dc5836','#2559a5'];
export const levels=['B2','B1','G','01','02'];
export const uv=(x,y,w,h)=>[(x+1)/2048,1-(y+h-1)/2048,(x+w-1)/2048,1-(y+1)/2048];
export const panel=i=>uv(i*256,1416,256,256);
export const board=i=>uv(i%4*512,1680+Math.floor(i/4)*136,512,128);
export const hazard=uv(0,1952,768,96);

function arrow(c,x,y,angle,size,color){
    c.save();c.translate(x,y);c.rotate(angle);c.scale(size,size);
    c.fillStyle=color;
    c.beginPath();c.moveTo(0,-1);
    for(const [x,y] of [[.62,-.09],[.25,-.25],[.25,1],[-.25,1],[-.25,-.25],[-.62,-.09]])c.lineTo(x,y);
    c.fill();c.restore();
}

function pool(c,x,y,w,d,color){
    c.save();c.translate(x,y);c.scale(w,d);
    const gradient=c.createRadialGradient(0,0,0,0,0,1);
    gradient.addColorStop(0,color);gradient.addColorStop(1,'transparent');
    c.fillStyle=gradient;c.fillRect(-1,-1,2,2);c.restore();
}
function floor(c,roof,rand){
    c.save();c.translate(roof?1024:0,0);
    c.beginPath();c.rect(0,0,1024,614);c.clip();
    c.translate(512,307);c.scale(12.8,614/48);
    c.fillStyle=roof?'#999796':'#394252';c.fillRect(-40,-24,80,48);
    for(const s of [-1,1]){
        for(let i=-3;i<=3;i++){
            const x=i*10;
            if(!roof){
                pool(c,x,4*s,10,7,'#f3f5ff55');
                if(Math.abs(i)>1)pool(c,x,16*s,10,10,'#f0fcff64');
            }
        }
        // Paired scuffs around the turning aisles.
        for(let i=0;i<42;i++){
            c.lineWidth=.09+rand()*.16;c.strokeStyle='#1016290c';
            const r=6+rand()*7;
            c.beginPath();c.arc(s*17,0,r,-Math.PI/2,Math.PI/2,s<0);c.stroke();
        }
        c.fillStyle='#18223456';c.fillRect(-16,s*4.2,32,s*4.8);
        for(let i=-5;i<=5;i++){
            c.fillStyle='#faf1d9';c.fillRect(i*3-.055,4.14*s,.11,4.9*s);
            c.fillRect(i*3-.28,4.14*s,.56,.14*s);
            if(i===5)continue;
            c.fillStyle='#f6eee5b0';c.font='bold .48px sans-serif';c.textAlign='center';
            c.fillText(String(1+i+5+(s>0?10:0)).padStart(2,'0'),i*3+1.5,4.8*s);
        }
        for(let i=-3;i<=3;i++){
            c.fillStyle='#fbf2da';c.fillRect(34.6*s,3*i,5.4*s,.12);
        }
        for(const z of [-15,15]){
            c.save();c.translate(s*16,z);c.scale(s,1);
            for(const b of [-1,1]){
                c.fillStyle='#ffc63d';c.fillRect(0,b*5.5,3,b*.14);
                c.beginPath();c.moveTo(0,b*5.5);c.lineTo(3,b*5.5);c.lineTo(0,b*4.2);c.fill();
                for(let l=0;l<5;l++)c.fillRect(.55+l*.54,b*5.62,.24,b*.36);
            }
            c.restore();
            arrow(c,21*s,z+s*2.7,-s*Math.PI/2,1.42,'#fff9ea');
        }
        arrow(c,10*s,1.8*s,s*Math.PI/2,1.36,'#fffae7');
    }
    c.fillStyle='#15182b38';
    for(let i=-40;i<40;i+=8)c.fillRect(i,-24,.056,48);
    for(let j=-24;j<24;j+=8)c.fillRect(-40,j,80,.056);
    for(let i=-3;i<=3;i++){
        c.fillStyle='#ffd151';c.fillRect(i*4.6-.98,-.064,1.96,.128);
    }
    c.restore();
}

function mural(c){
    c.save();c.translate(0,1010);
    c.beginPath();c.rect(0,0,1024,400);c.clip();
    c.fillStyle='#faac54';c.fillRect(0,0,1024,400);
    for(let i=0;i<28;i++){
        const a=i*Math.PI/14;
        c.fillStyle=i%2?'#ffcd76':'#f8934a';
        c.beginPath();c.moveTo(610,192);
        for(const t of [a,a+.227])c.lineTo(610+900*Math.cos(t),192+900*Math.sin(t));
        c.fill();
    }
    c.fillStyle='#fff5bd';c.beginPath();c.arc(610,192,132,0,7);c.fill();
    for(const [i,tint] of ['#ee6942','#b63c48','#6d395f','#313156','#144554','#14877e'].entries()){
        c.fillStyle=tint;c.beginPath();c.moveTo(0,400);
        for(let x=0;x<=1024;x+=8)c.lineTo(x,171+40*i+45*Math.sin(x/143+i*.73)+23*Math.sin(x/69+i*.6));
        c.lineTo(1024,400);c.fill();
    }
    for(const [x,y,r] of [[172,94,104],[272,154,79],[888,130,86]]){
        c.fillStyle='#202e48';c.beginPath();c.moveTo(x,y);c.lineTo(x-25,400);c.lineTo(x-8,400);c.lineTo(x+6,y);c.fill();
        for(let i=0;i<10;i++){
            const a=i*.628;
            const X=x+Math.sin(a)*r,Y=y+Math.cos(a)*r*.62;
            c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(X,Y-44,X,Y+28);
            c.quadraticCurveTo(X+(x-X)*.4,Y-6,x,y);c.fill();
        }
    }
    c.restore();
}

export function garageAtlas(){
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=2048;
    const c=canvas.getContext('2d'),rand=random(579);
    const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
    const type=(str,x,y,size,color,width)=>{
        c.fillStyle=color;c.textAlign='center';c.font='900 '+size+'px Arial,sans-serif';
        c.fillText(str,x,y,width);
    };
    rect(0,0,2048,2048,'white');
    floor(c,false,rand);floor(c,true,rand);
    // Inclined lane, overhead panels and fair-faced concrete.
    rect(0,620,1024,384,'#353f50');
    rect(1024,620,1024,384,'#313b49');
    for(let i=0;i<4;i++){
        pool(c,128+256*i,812,221,225,'#e6f4ff72');
        for(const y of [710,914])pool(c,1152+256*i,y,196,105,'#ecffff6e');
    }
    for(let x=0;x<1024;x+=12)rect(x,620,2,384,'#171a2738');
    for(const y of [642,978,806,814])rect(0,y,1024,4,'#ffca4e');
    for(const y of [662,955])for(let x=6;x<1024;x+=62)rect(x,y,36,6,'#ffeccd');
    for(const x of [180,814]){
        arrow(c,x,900,Math.PI/2,49,'#fffcee');
        arrow(c,x,724,-Math.PI/2,49,'#fffcee');
    }
    mural(c);
    const wall=c.createLinearGradient(0,1010,0,1410);
    for(const [t,col] of [[0,'#616674'],[.32,'#d7d4ca'],[.79,'#acaeaf'],[1,'#646771']])wall.addColorStop(t,col);
    rect(1024,1010,1024,400,wall);
    for(let i=1024;i<2048;i+=256){
        rect(i,1010,3,400,'#1518265c');
        for(const x of [i+30,i+226])for(const y of [1060,1340])rect(x,y,5,5,'#18213673');
    }
    const pixels=c.getImageData(0,0,2048,1410);
    for(let i=0;i<pixels.data.length;i+=4){
        const d=(rand()+rand()-1)*21;
        for(let k=0;k<3;k++)pixels.data[i+k]+=d;
    }
    c.putImageData(pixels,0,0);
    for(let i=0;i<5;i++){
        const x=i*256;
        rect(x,1416,256,256,colors[i]);
        type('L E V E L',x+128,1465,28,'#ffffff',210);
        type(levels[i],x+128,1630,168,'white',226);
        rect(x+25,1650,206,5,'white');
    }
    rect(1280,1416,256,256,'#17273b');
    type('P',1408,1626,226,'white',234);
    for(let i=0;i<2;i++){
        const g=c.createLinearGradient(1536,1416,1788,1670);
        for(const [t,col] of [[0,'#495c6a'],[.4,'#a5bac4'],[.61,'#647888'],[1,'#485562']])g.addColorStop(t,col);
        rect(1536+i*128,1416,126,256,g);
    }
    rect(1792,1416,256,256,'#1c3744');
    type('OPEN',1920,1524,63,'#51ffb6',234);
    arrow(c,1920,1599,Math.PI,45,'#51ffb6');
    const words=['UP','DOWN','EXIT','PARKING','MISSION','MISSION BAY','LIFTS','CLEARANCE   2.4 m'];
    words.forEach((word,i)=>{
        const x=i%4*512,y=1680+Math.floor(i/4)*136;
        rect(x,y,512,128,'#132032');
        if(i<3){
            const tint=['#31e3af','#ffad54','#ffffff'][i];
            arrow(c,x+70,y+64,i===1?Math.PI:0,42,tint);
            rect(x+126,y+24,3,80,'#788899');
        }
        type(word,x+(i<3?318:256),y+94,82,i===7?'#ffc641':'white',i<3?325:462);
    });
    rect(0,1952,768,96,'#232936');
    for(let i=0;i<8;i++){
        c.fillStyle='#ffc139';c.beginPath();c.moveTo(96*i,2048);c.lineTo(96*i+48,2048);
        c.lineTo(96*i+96,1952);c.lineTo(96*i+48,1952);c.fill();
    }
    rect(776,1952,768,96,'#141e2f');
    type('MOTOR',964,2025,72,'white',318);
    type('WORKS',1301,2025,72,'#ff762b',330);
    return canvas;
}
