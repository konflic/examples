import {board,hazard,panel,uv} from './garage-art.js';
import {random} from './roads.js';

const dark='#1b2b3c',steel='#476070',cream='#f8eed5',gold='#ecaa35';
function arcade(m,s){
    // Deep, shaded openings between the painted precast piers.
    for(const a of [-39,-17,-8,0,8,16,24,32,39]){
        m.box(a,0,s*24.16,1.04,10.94,.76,'#e1ba91');
        m.box(a,0,s*24.3,1.18,1.54,.8,'#ad4834');
        for(const y of [4,9])m.box(a,y,s*24.28,1.44,.45,.82,cream);
    }
    for(const h of [4.23,9.12]){
        m.box(0,h,s*24.3,80,.97,.76,'#efe0c4');
        m.box(0,h+.89,s*24.54,80,.18,.78,'#b44b39');
    }
    for(let i=0;i<6;i++){
        const a=-4+i*8;
        for(let j=0;j<5;j++)m.box(a-2.8+1.4*j,5.25,s*24.44,.19,3.88,.5,'#c26342');
        m.box(a,5.22,s*24.24,7.6,.83,.5,'#f8e9be');
    }
    m.box(-28,4.76,s*24.02,21.6,6.12,.66,dark);
    m.face(-28,4.88,s*24.38,s,0,21.2,5.88,uv(0,1010,1024,400));
    for(let i=-9;i<=9;i+=3)m.box(-28+i,4.85,s*24.4,.046,5.94,.04,'#763b36');
    m.box(-28,10.75,s*24.19,22.4,.32,1.03,cream);
}

// Each folded panel has an open diamond cut-out. Rotate the pattern and
// change its depth in waves so the screen changes as the camera passes.
function screen(m,s){
    const palette=['#164968','#1c718d','#36a6b0','#8bd2d3','#deedf0'];
    for(let i=0;i<32;i++)for(let j=0;j<3;j++){
        const x=-38.75+i*2.5,y=5.28+j*2.25;
        const wave=.5+.5*Math.sin(i*.47+j*.89),r=.21+.28*wave;
        const col=palette[Math.min(4,Math.floor(wave*2.6+j))];
        const p=(a,b,d)=>[x+a*1.25,y+b*1.125,s*(24.43+d)];
        const corners=[p(-1,-1,0),p(1,-1,0),p(1,1,0),p(-1,1,0)];
        const aperture=[p(-r,-r,.46),p(r,-r,.79),p(r,r,.46),p(-r,r,.79)];
        for(let k=0;k<4;k++){
            const l=(k+1)%4;
            m.quad(corners[k],corners[l],aperture[l],aperture[k],col,[.49,.8,1.19,.66][k]);
        }
    }
    for(const h of [3.87,8.96,11.02])m.box(0,h,s*24,80,.3,1.29,'#c0dce5');
    for(let a=-15;a<=39;a+=6)m.box(a,0,s*24,.69,4,.78,steel);
    for(const a of [-26,26])for(const x of [-4,4]){
        const X=a+x*.7;
        for(const z of [-8,8]){
            m.box(X,9.6,z,.26,3.43,.28,steel);
            m.wall(X,z,X,z,.21,9.6);
        }
    }
    for(const s of [-1,1]){
        m.box(26*s,12.85,0,7.2,.19,20,dark);
        for(let i=-3;i<=3;i++)m.box(26*s+i,13.07,0,.065,.033,20,'#99bacd');
        for(let i=-5;i<=5;i++)m.box(26*s,13.07,i*2,7.2,.034,.07,'#99bacd');
    }
}

function gate(m,s,id,accent){
    const Z=s*(id?26.4:27.6),depth=Math.abs(Z)-23.9;
    m.box(-28,3.87,Z-s*depth/2,20.44,.58,depth,dark);
    m.box(-28,3.14,Z,20.44,1.32,.42,dark);
    m.box(-28,4.41,Z,20.54,.14,.53,accent);
    m.box(-28,3.09,Z,20.49,.072,.46,'#fff3cf');
    m.face(-28,3.23,Z+s*.23,s,0,5.15,1.15,board(3));
    for(const dir of [-1,1]){
        const a=-28+dir*9.39;
        m.box(a,0,Z-s*1.4,1.48,4.27,3.3,dark);
        m.box(a,0,Z-s*1.4,1.52,.41,3.34,accent);
        m.face(a,.64,Z+s*.27,s,0,1.21,.86,hazard);
        m.face(a,1.92,Z+s*.27,s,0,1.22,1.16,panel(7));
        m.wall(a,Z,a,23.98*s,.76);
        m.box(a-dir*1.44,0,Z+s*.56,.62,1.45,.64,'#313b43');
        m.box(a-dir*1.44,1.28,Z+s*.56,.65,.27,.68,gold);
        m.box(a-dir*1.44,1.55,Z+s*.56,.64,.26,.68,dark);
        m.box(a-dir*1.44,1.68,Z+s*.91,.38,.07,.07,'#74f8b8');
        m.wall(a-dir*1.44,Z+s*.56,a-dir*1.44,Z+s*.56,.37);
        const x=-28+dir*5.45;
        m.face(x,3.23,Z+s*.24,s,0,1.18,1.15,panel(7));
        m.box(x,3.79,Z-s*1.46,4.7,.09,.21,cream);
    }
    m.box(-28,3,23.18*s,5.66,1.33,.16,dark);
    m.face(-28,3.08,23.08*s,-s,0,4.76,1.16,board(2));
}

function forecourt(m,s,id){
    const rand=random(225);
    for(const d of [-1,1]){
        const a=-28+d*11.75;
        m.box(a,-.52,30*s,3.56,1.09,9.1,cream);
        m.box(a,.51,30*s,3.38,.22,8.98,steel);
        m.wall(a,26*s,a,34.2*s,1.78);
        for(let j=0;j<11;j++)m.crown(a+rand()-.5,.85,(26+j*.79)*s,1.26,.68,j%2?'#689040':'#397153',rand);
        if(d===s)continue;
        m.box(a,.55,30*s,.42,4.15,.42,'#71452c');
        for(let j=0;j<4;j++)m.crown(a+rand()*1.7-.85,4+j*.44,30*s+rand()*1.7-.85,1.98,1.95,j%2?'#558a38':'#80a44a',rand);
    }
}

export function garageExterior(m,id){
    const s=m.g.side,accent=id?'#0c8b9b':'#df5731';
    if(id)screen(m,s);else arcade(m,s);
    for(const dir of [-1,1]){
        for(let i=-3;i<=3;i++){
            const z=i*7.6;
            m.box(dir*40.12,0,z,.62,10.6,id?.46:1.04,id?steel:'#c98b62');
            if(id)for(let k=1;k<=4 && i<3;k++)
                m.box(dir*40.38,4,z+k*1.52,1.19,6.58,.2,'#83bec7',.75,.6614);
        }
        m.box(dir*40.18,4,0,.74,.98,48,cream);
        m.box(dir*40.18,9.2,0,.74,1.1,48,cream);
    }
    // A tall marker rises above the roof beside each portal.
    const a=-13;
    m.box(a,-.28,23*s,7.63,14.4,3.9,dark);
    m.wall(-16.8,21.12*s,-9.2,21.12*s,.13);
    m.box(a,0,25*s,6.94,14.28,1.04,accent);
    m.box(a,14.14,24*s,8.26,.39,4.73,id?steel:cream);
    m.face(a,6.95,s*25.55,s,0,6.03,6.03,panel(5));
    m.face(a,5.15,s*25.55,s,0,6.03,1.61,board(id?5:4));
    for(const b of [-1,1])m.box(a+b*3.23,.04,s*25.55,.09,13.91,.1,cream);
    gate(m,s,id,accent);
    forecourt(m,s,id);
}
