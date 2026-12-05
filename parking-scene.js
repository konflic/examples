'use strict';

function drawParkingLot(canvas, columns, rows, exitRow, cars, selected, range, drag, departure, topView) {
    // The extra column frames the exit ramp. The viewing direction matches Sokoban.
    const lotWidth = columns + 1.35;
    const view = canvasBoardView(canvas, lotWidth, rows, topView ? lotWidth / 2 : (columns + 1) / 2, rows / 2, .94, topView);
    if (!view) return null;
    const {box, face, ctx, scale, project} = view;
    const ground = (x, y, w, h, z) => [[x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z]];
    box(columns/2, rows/2, -.28, columns+.15, rows+.15, .26, ['#525c6e', '#384356', '#293445']);
    const ramp = ['#657f7a', '#425a58', '#334b49'];
    box(columns+.66, exitRow+.5, -.23, 1.34, .98, .24, ramp);
    for (let y = 0; y < rows; y++) {
        for (let x = 0; x < columns; x++) {
            const axis = selected.horizontal ? x : y;
            const onLane = (selected.horizontal ? y : x) === selected.lane &&
                axis >= range.min && axis < range.max + selected.length && departure === null;
            const shade = onLane ? '#578478' : ((x + y) % 2 ? '#515e70' : '#556375');
            face(shade, ground(x + .012, y + .012, .976, .976, 0));
            if (onLane) face('#b1d9c3', ground(x + .43, y + .46, .14, .08, .01));
        }
    }

    // Low curbs leave exactly one opening in the star car’s lane.
    const stone = ['#c5c6b7', '#8f978f', '#737e79'];
    const ochre = ['#dfbb75', '#ac8c55', '#937346'];
    for (let i = 0; i < columns*2; i++) {
        const c = i % 2 ? stone : ochre, at = .25 + i/2;
        box(at, -.025, 0, .49, .10, .10, c);
        box(at, rows+.025, 0, .49, .10, .10, c);
    }
    for (let i = 0; i < rows*2; i++) {
        const c = i % 2 ? stone : ochre, at = .25 + i/2;
        box(-.025, at, 0, .10, .49, .10, c);
        if (Math.floor(i/2) !== exitRow) box(columns+.025, at, 0, .10, .49, .10, c);
    }
    const arrow = [[.16,.4],[.68,.4],[.68,.24],[1.04,.5],[.68,.76],[.68,.60],[.16,.60]];
    face('#dcf3ce', arrow.map(([x,y]) => [columns+x,exitRow+y,.025]));
    box(columns+.92, exitRow-.06, -.12, .07, .07, .82, ['#cad9d9','#9cadb1','#677981']);
    const [signX,signY] = project(columns+.92,exitRow-.06,.76);
    const font = Math.max(10, Math.min(19, scale*.23));
    ctx.font = '800 '+font+'px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const signW = ctx.measureText('EXIT').width + font;
    ctx.fillStyle = '#224d46'; ctx.strokeStyle = '#9bceb6'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(signX-signW/2,signY-font*.75,signW,font*1.5,3);
    ctx.fill(); ctx.stroke(); ctx.fillStyle = '#f2ffe8'; ctx.fillText('EXIT',signX,signY);

    const objects = cars.map(car => {
        let pos = drag?.car === car ? drag.pos : car.pos;
        if (car.id === 'X' && departure !== null) pos += departure * 2.35;
        const x = car.horizontal ? pos : car.lane, y = car.horizontal ? car.lane : pos;
        const w = car.horizontal ? car.length : 1, h = car.horizontal ? 1 : car.length;
        return {car, x, y, w, h, depth: view.depth(x+w/2, y+h/2)};
    });
    for (const {x,y,w,h} of objects) {
        face('#303b4baa', ground(x+.13,y+.19,w-.18,h-.23,.012));
    }
    // A long van can straddle the center of the next car. Order by their footprints.
    const behind = (a,b) => (a.x+a.w <= b.x && a.y < b.y+b.h) ||
        (a.y+a.h <= b.y && a.x < b.x+b.w);
    objects.sort((a,b) => a.depth-b.depth);
    let layer = 1;
    while (objects.length) {
        const next = objects.findIndex(b => !objects.some(a => a !== b && behind(a,b)));
        const [item] = objects.splice(Math.max(0,next),1);
        const {car,x,y,w,h} = item;
        if (car.id === 'X' && departure === 1) {
            car.button.style.visibility = 'hidden';
            continue;
        }
        car.button.style.visibility = 'visible';
        drawParkingCar(view, car, x+w/2, y+h/2, car === selected && departure === null, layer++);
    }
    return view;
}

function drawParkingCar(view, car, cx, cy, selected, layer) {
    const {ctx, scale, face, project} = view;
    const length = car.length - .13, width = .77;
    const truck = car.length === 3;
    // Local u runs from the rear bumper to the headlights, v runs across the axle.
    const world = (u,v,z) => car.horizontal ? [cx+u,cy+v,z] : [cx-v,cy+u,z];
    const hit = [];
    function part(u, baseZ, topZ, baseLength, baseWidth, topLength, topWidth, colors) {
        function octagon(l, w, z) {
            const a=l/2, b=w/2, k=Math.min(.14,l*.15,w*.22);
            return [[-a+k,-b],[a-k,-b],[a,-b+k],[a,b-k],[a-k,b],[-a+k,b],[-a,b-k],[-a,-b+k]]
                .map(([x,y]) => world(u+x,y,z));
        }
        const base=octagon(baseLength,baseWidth,baseZ), top=octagon(topLength,topWidth,topZ);
        for (let i=0; i<base.length; i++) {
            const j=(i+1)%base.length;
            const nx=base[j][1]-base[i][1], ny=base[i][0]-base[j][0];
            if (view.topView || view.depth(nx,ny)>0) face(nx>ny ? colors[2] : colors[1], [base[i],base[j],top[j],top[i]]);
        }
        face(colors[0],top);
        for (const point of [...base,...top]) hit.push(project(...point));
    }
    function panel(color, points) { face(color, points.map(([u,v,z]) => world(u,v,z))); }
    function wheel(u, v, radius, color, outside = false) {
        const disc = [];
        for (let i=0; i<24; i++) {
            const angle = i*Math.PI/12;
            const point = [u+radius*Math.cos(angle),v,.215+radius*Math.sin(angle)];
            disc.push(point);
            if (outside) hit.push(project(...world(...point)));
        }
        panel(color,disc);
    }
    const {paint} = car;
    part(0,.12,.19,length-.07,width-.03,length,width,['#354356','#26313e','#202a36']);
    part(0,.19,.42,length,width,length-.08,width-.02,paint);
    const cabinCenter=truck ? length*.30 : -.02;
    if (truck) {
        part(-length*.17,.42,.77,length*.60,width-.08,length*.58,width-.12,paint);
        for (let i=0;i<4;i++) {
            const u=-length*.4+i*length*.145;
            panel('#ffffff40',[[u,-.28,.778],[u+.034,-.28,.778],[u+.034,.28,.778],[u,.28,.778]]);
        }
    }
    const cabinLength = truck ? length*.32 : length*.61;
    part(cabinCenter,.425,.70,cabinLength,.63,cabinLength-.30,.50,['#4b626e','#486777','#63899a']);
    part(cabinCenter,.70,.745,cabinLength-.30,.50,cabinLength-.34,.47,paint);
    const nearSide = car.horizontal ? 1 : -1;
    panel('#263a49', [[cabinCenter-.025,nearSide*.317,.43],[cabinCenter+.035,nearSide*.317,.43],
        [cabinCenter+.035,nearSide*.252,.70],[cabinCenter-.025,nearSide*.252,.70]]);
    for (const v of [-.23,.23]) {
        const u=(length-.06)/2;
        panel('#fff0bc',[[u,v-.07,.295],[u,v+.07,.295],[u-.015,v+.07,.39],[u-.015,v-.07,.39]]);
        if (car.id==='X') panel('#fff0d6',[[length*.29,v-.022,.423],[length*.43,v-.022,.423],
            [length*.43,v+.022,.423],[length*.29,v+.022,.423]]);
    }
    for (const axle of [-length*.31,length*.31]) {
        const side=nearSide*(width/2+.009);
        wheel(axle,side,.193,'#202732',true);
        wheel(axle,side+nearSide*.006,.105,'#b3c4cc');
        wheel(axle,side+nearSide*.01,.049,'#526776');
    }
    const [lx,ly] = project(...world(truck ? -length*.17 : cabinCenter,0,truck ? .781 : .75));
    const font = Math.max(10, Math.min(24, scale*(car.id==='X' ? .34 : .26)));
    ctx.font='800 '+font+'px system-ui, sans-serif'; ctx.textAlign='center';ctx.textBaseline='middle';
    if (car.id==='X') {
        ctx.fillStyle='#883931';ctx.beginPath();ctx.arc(lx,ly,font*.58,0,Math.PI*2);ctx.fill();
    }
    ctx.fillStyle=car.id==='X' ? '#fff1be' : '#193643';
    ctx.fillText(car.id==='X' ? '★' : car.id,lx,ly);
    const hull = parkingSilhouette(hit);
    if (selected) {
        ctx.beginPath();
        hull.forEach(([x,y],i) => {if (i) ctx.lineTo(x,y); else ctx.moveTo(x,y);});
        ctx.closePath();ctx.lineWidth=2;ctx.strokeStyle='#ffebae';ctx.stroke();
    }
    // Pointer targets follow the visible 3D silhouettes in the same back-to-front order.
    const left=Math.min(...hull.map(p=>p[0])), top=Math.min(...hull.map(p=>p[1]));
    const right=Math.max(...hull.map(p=>p[0])), bottom=Math.max(...hull.map(p=>p[1]));
    const style=car.button.style;
    style.left=left+'px'; style.top=top+'px'; style.width=(right-left)+'px'; style.height=(bottom-top)+'px';
    style.clipPath='polygon('+hull.map(([x,y])=>(x-left)+'px '+(y-top)+'px').join(',')+')';
    style.zIndex=String(layer);
}

function parkingSilhouette(points) {
    const sorted = points.sort((a,b) => a[0]-b[0] || a[1]-b[1]);
    function edge(sequence) {
        const hull=[];
        for (const point of sequence) {
            while (hull.length>=2) {
                const a=hull[hull.length-2], b=hull[hull.length-1];
                if ((b[0]-a[0])*(point[1]-a[1])-(b[1]-a[1])*(point[0]-a[0])>0) break;
                hull.pop();
            }
            hull.push(point);
        }
        hull.pop();
        return hull;
    }
    return edge(sorted).concat(edge(sorted.reverse()));
}
