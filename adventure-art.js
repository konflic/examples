'use strict';

const adventureColors = {
    grass:['#91bd79','#b28963','#8b684e'],
    water:['#65b9c3','#418d9f','#337689'],
    wood:['#dbac6e','#ad784d','#885b3a'],
    marble:['#b9b2c4','#918799','#716779'],
    marbleLight:['#d4ccda','#a396ab','#8e8095'], cream:['#fff1c8','#ddcaa3','#b7a688'],
    sea:['#58b9b1','#389994','#337b7e'], red:['#e97963','#c75248','#9e4744'],
    blue:['#83bde1','#5996bc','#467495'], gold:['#efc465','#c49347','#a67836'],
    lilac:['#b8a4da','#8e79b1','#6f6093'], green:['#6da776','#4e8660','#396e57'],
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
        case 'gallery':
            box(0,0,-.02,1,.14,1.12,'lilac');
            box(0,.085,.32,.54,.10,.55,'gold');box(0,.15,.37,.45,.055,.45,'blue');
            box(.08,.19,.41,.16,.03,.20,'cream');break;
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
        case 'pedestal':
            box(0,0,0,.84,.78,.12,'lilac');box(0,0,.12,.64,.59,.31,'cream');box(0,0,.43,.78,.70,.08,'cream');
            if (obj.exhibit) drawAdventureExhibit(v,x,y,.51,obj.exhibit);
            break;
        case 'bell':
            prism(0,.39,.34,.15,'wood');prism(.15,.31,.16,.29,'gold');prism(.44,.14,.08,.08,'gold');break;
        case 'turntable':
            prism(0,.44,.44,.13,'lilac');prism(.13,.33,.31,.07,'gold');break;
    }
}

function drawAdventureExhibit(v,x,y,z,exhibit) {
    const c=adventureColors, turn=exhibit.turn;
    function box(u,w,d,a,b,h,col) {
        const angle=turn*Math.PI/2, dx=u*Math.cos(angle)-w*Math.sin(angle), dy=u*Math.sin(angle)+w*Math.cos(angle);
        v.box(x+dx,y+dy,z+d,turn%2?b:a,turn%2?a:b,h,c[col]);
    }
    const prism=(d,r0,r1,h,col,n)=>adventurePrism(v,x,y,z+d,r0,r1,h,c[col],n);
    switch(exhibit.kind) {
        case 'rocket':
            prism(.06,.19,.19,.36,'cream');prism(.42,.20,0,.29,'red');
            box(0,.18,.18,.12,.05,.12,'blue');box(-.17,0,.02,.15,.10,.18,'red');box(.17,0,.02,.15,.10,.18,'red');break;
        case 'boat':
            box(0,0,0,.60,.34,.14,'blue');box(0,0,.14,.055,.055,.52,'wood');
            box(.10,0,.24,.21,.045,.25,'cream');box(.05,0,.49,.11,.045,.10,'cream');break;
        case 'gem': prism(0,.05,.31,.19,'sea',6);prism(.19,.31,.17,.22,'blue',6);break;
        case 'flower':
            prism(0,.16,.21,.22,'red');box(0,0,.22,.055,.055,.34,'green');
            for (const [a,b] of [[-.12,0],[.12,0],[0,-.12],[0,.12]]) box(a,b,.51,.15,.15,.11,'lilac');
            box(0,0,.56,.14,.14,.10,'gold');break;
        case 'drum':
            prism(0,.24,.24,.07,'gold');prism(.07,.22,.22,.26,'red');prism(.33,.25,.25,.06,'cream');
            box(.03,0,.40,.42,.045,.045,'wood');break;
        case 'cup':
            prism(0,.20,.16,.07,'gold');prism(.07,.065,.065,.14,'gold');prism(.21,.10,.26,.28,'gold');
            for(const a of [-.25,.25])box(a,0,.32,.09,.08,.13,'gold');break;
        case 'fish':
            box(0,0,.12,.45,.20,.24,'sea');box(-.27,0,.14,.10,.31,.22,'blue');
            box(.14,.11,.25,.065,.03,.06,'ink');break;
        case 'lamp':
            prism(0,.21,.17,.08,'wood');box(0,0,.08,.06,.06,.28,'gold');prism(.36,.29,.15,.25,'gold');break;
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

function drawCarriedExhibit(view,x,y,exhibit) {
    const scale=.62;
    const miniature={
        depth:view.depth,
        box:(u,v,z,w,l,h,col)=>view.box(x+u*scale,y+v*scale,.35+z*scale,w*scale,l*scale,h*scale,col),
        face:(col,points)=>view.face(col,points.map(([u,v,z])=>[x+u*scale,y+v*scale,.35+z*scale]))
    };
    if (view.prism) {
        miniature.prism=(u,v,z,base,top,h,col,sides)=>view.prism(x+u*scale,y+v*scale,.35+z*scale,
            base*scale,top*scale,h*scale,col,sides);
    }
    drawAdventureExhibit(miniature,0,0,0,exhibit);
}
