'use strict';

const adventureColors = {
    grass:['#91bd79','#b28963','#8b684e'],
    water:['#65b9c3','#418d9f','#337689'],
    wood:['#dbac6e','#ad784d','#885b3a'],
    cream:['#fff1c8','#ddcaa3','#b7a688'],
    sea:['#58b9b1','#389994','#337b7e'], red:['#e97963','#c75248','#9e4744'],
    green:['#6da776','#4e8660','#396e57'],
    ink:['#536273','#394956','#2c3949']
};

function adventurePrism(v,x,y,z,base,top,height,colors,sides=8) {
    if (v.prism) { v.prism(x,y,z,base,top,height,colors,sides); return; }
    const bottom=[], lid=[];
    for (let i=0;i<sides;i++) {
        const a=i*2*Math.PI/sides;
        bottom.push([x+base*Math.cos(a),y+base*Math.sin(a),z]);
        lid.push([x+top*Math.cos(a),y+top*Math.sin(a),z+height]);
    }
    for (let i=0;i<sides;i++) {
        const j=(i+1)%sides, dx=bottom[j][0]-bottom[i][0], dy=bottom[j][1]-bottom[i][1];
        if (v.depth(dy,-dx)>0) v.face(dy > -dx ? colors[2] : colors[1],[bottom[i],bottom[j],lid[j],lid[i]]);
    }
    if (top) v.face(colors[0],lid);
}

function drawAdventureGround(v,game,s) {
    const c=adventureColors;
    for (let y=0;y<s.height;y++) for (let x=0;x<s.width;x++) {
        const tile=game.tile(s,x,y);
        const z=tile==='water' ? -.15 : 0;
        v.box(x+.5,y+.5,-.35,.997,.997,.35+z,c[tile]);
        if (tile==='water') {
            const shift=(x*3+y*7)%5*.1;
            v.face('#a0dcda',[[x+.12+shift,y+.35,z+.005],[x+.43+shift,y+.35,z+.005],
                [x+.41+shift,y+.39,z+.005],[x+.10+shift,y+.39,z+.005]]);
        } else if (tile==='wood') {
            for (const off of [.23,.75]) v.box(x+off,y+.5,.006,.42,.78,.045,c.wood);
            v.box(x+.5,y+.5,.053,.055,.75,.015,c.cream);
        } else if (tile==='grass' && (x+y)%3===0) {
            v.face('#a3ca86',[[x+.17,y+.77,0],[x+.27,y+.63,0],[x+.32,y+.79,0]]);
        }
    }
}

function adventureTree(v,x,y) {
    const c=adventureColors;
    v.box(x,y,0,.15,.15,.50,c.wood);
    adventurePrism(v,x,y,.24,.46,.05,.57,c.green,6);
    adventurePrism(v,x,y,.54,.35,0,.58,['#8bb77b','#679d70','#4e8060'],6);
}

function drawAdventureProp(v,obj) {
    const c=adventureColors,x=obj.x+.5,y=obj.y+.5;
    const box=(dx,dy,z,w,l,h,col)=>v.box(x+dx,y+dy,z,w,l,h,c[col]);
    const prism=(z,r0,r1,h,col,n)=>adventurePrism(v,x,y,z,r0,r1,h,c[col],n);
    switch (obj.art) {
        case 'tree': adventureTree(v,x,y);break;
        case 'plank': case 'rack': {
            box(0,0,0,.72,.44,.10,'ink');
            if (obj.art==='rack') break;
            const size=.25+.125*obj.value;
            box(0,0,.10,size,.39,.17,'wood');
            for (let i=0;i<obj.value;i++) box(-size/2+size*(i+.5)/obj.value,0,.27,.04,.32,.015,'cream');
            break;
        }
        case 'post':
            box(0,0,0,.16,.16,.49,'wood');box(0,0,.40,.65,.16,.28,'sea');break;
        case 'flag':
            prism(0,.31,.26,.12,'cream');box(0,0,.12,.065,.065,1.05,'wood');
            v.face(c.red[0],[[x,y,1.13],[x+.48,y,1.03],[x+.33,y,.80],[x,y,.87]]);break;
    }
}

function adventureBadge(v,x,y,z,text,active=false) {
    if (v.badge) return v.badge(x,y,z,text,active);
    const {ctx}=v, [u,w]=v.project(x,y,z), size=Math.max(11,Math.min(18,v.scale*.29));
    ctx.font='750 '+size+'px system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
    const width=ctx.measureText(text).width+size*.86, height=size*1.35;
    ctx.fillStyle=active?'#785439':'#283a43';ctx.beginPath();
    ctx.roundRect(u-width/2,w-height/2,width,height,height*.34);ctx.fill();
    ctx.fillStyle=active?'#fff1c1':'#fff9ec';ctx.fillText(text,u,w);
    return [u,w,width,height];
}
