'use strict';

// Phones use the existing Canvas board. Fetch the 3D library only for the desktop layout.
function useDesktopBoard(load, change) {
    if (location.protocol === 'file:') return;
    let loading, revision = 0;
    function sync() {
        const request = ++revision;
        if (!desktopGameLayout.matches) { change(null); return; }
        loading ??= load();
        loading.then(module => {
            if (request === revision) change(module);
        }).catch(error => console.warn('Using the Canvas board.', error));
    }
    desktopGameLayout.addEventListener('change', sync);
    sync();
}

const threeGridViews = new WeakMap();
function enableThreeGrid(canvas, redraw) {
    let scene, unavailable = false;
    useDesktopBoard(() => import('./three-grid.js'), module => {
        if (module && !scene && !unavailable) {
            scene = module.createThreeGrid(canvas, () => {
                unavailable = true;
                threeGridViews.delete(canvas);
                scene.surface.remove();
                redraw();
            });
            unavailable = !scene;
        }
        if (!scene || unavailable) return;
        scene.surface.hidden = !module;
        if (module) {
            canvas.width = canvas.width; // Clear the fallback's last frame.
            threeGridViews.set(canvas, scene);
        } else {
            threeGridViews.delete(canvas);
        }
        redraw();
    });
}

// One orthographic camera for the grid puzzle games. World Z is height.
function isometricBoard(canvas, columns, rows, centerX = (columns + 1) / 2, centerY = (rows + 1) / 2, fit = .86, zoom = 1) {
    const three = threeGridViews.get(canvas);
    if (three) return three.begin(columns, rows, centerX, centerY, fit, zoom);
    return canvasBoardView(canvas, columns, rows, centerX, centerY, fit, false, zoom);
}

function canvasBoardView(canvas, columns, rows, centerX, centerY, fit, topView = false, zoom = 1) {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return null;
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const skew = .58, slopeX = .34, slopeY = .59, vertical = .92;
    const scale = zoom * (topView ? fit * Math.min(width / columns, height / rows) :
        Math.min(width * fit / (columns + rows * skew), height * .82 / (columns * slopeX + rows * slopeY + 1.2)));

    function project(x, y, z = 0) {
        if (topView) return [width / 2 + scale * (x - centerX), height / 2 + scale * (y - centerY)];
        return [width / 2 + scale * ((x - centerX) - (y - centerY) * skew),
            height * .52 + scale * ((x - centerX) * slopeX + (y - centerY) * slopeY - z * vertical)];
    }
    function ground(px, py) {
        if (topView) return [centerX + (px - width / 2) / scale, centerY + (py - height / 2) / scale];
        const u = (px - width / 2) / scale;
        const v = (py - height * .52) / scale;
        const dy = (v - slopeX * u) / (slopeY + slopeX * skew);
        return [centerX + u + skew * dy, centerY + dy];
    }
    function face(color, vertices) {
        ctx.fillStyle = color;
        ctx.beginPath();
        vertices.forEach(([x, y, z], i) => {
            const [u, v] = project(x, y, z);
            if (i) ctx.lineTo(u, v);
            else ctx.moveTo(u, v);
        });
        ctx.closePath();
        ctx.fill();
    }
    function box(x, y, z, width, length, height, colors) {
        const l = x - width / 2, r = x + width / 2, back = y - length / 2, front = y + length / 2, top = z + height;
        face(colors[1], [[l,front,z],[r,front,z],[r,front,top],[l,front,top]]);
        face(colors[2], [[r,front,z],[r,back,z],[r,back,top],[r,front,top]]);
        face(colors[0], [[l,back,top],[r,back,top],[r,front,top],[l,front,top]]);
    }
    function surfaceImage(image, x, y, z, width, yaw = 0, length = width) {
        const [u,v] = project(x,y,z);
        const [rightX,rightY] = project(x+1,y,z);
        const [frontX,frontY] = project(x,y+1,z);
        ctx.save();
        ctx.transform(rightX-u,rightY-v,frontX-u,frontY-v,u,v);
        ctx.rotate(-yaw);
        ctx.drawImage(image,-width/2,-length/2,width,length);
        ctx.restore();
    }
    function frontImage(image,x,y,z,size) {
        const [u,v]=project(x,y,z), [right,bottom]=project(x+1,y,z);
        ctx.save();
        ctx.transform(right-u,bottom-v,0,vertical*scale,u,v);
        ctx.drawImage(image,-size/2,-size/2,size,size);
        ctx.restore();
    }
    return {ctx, scale, project, ground, face, box, surfaceImage, frontImage, topView, depth: (x, y) => x * skew + y};
}

function drawBoardRobot(view, x, y, [dx,dy], drawHeld, overhead=false) {
    const shell = ['#bbaafb','#9785ce','#6f609f'], trim = ['#ece4ff','#c6b8eb','#9d8bbd'];
    const steel = ['#53677a','#394c61','#2b394d'], glass = ['#253c50','#182e40','#152636'];
    const mint = ['#b9fff0','#82edda','#65cfc2'], amber = ['#ffd487','#ecad58','#bc7946'];
    // Positive forward follows the robot's gaze. Both palms support the item at this height.
    const reach = overhead ? 0 : .44, palmTop = overhead ? 1.08 : .405;
    function part(side, forward, z, width, length, height, paint) {
        view.box(x+dy*side+dx*forward,y-dx*side+dy*forward,z,
            dx ? length : width, dx ? width : length,height,paint);
    }
    const nearSide = view.depth(dy,-dx)>0 ? 1 : -1;
    const facingCamera = view.depth(dx,dy)>0;
    for (const side of [-nearSide,nearSide]) {
        part(side*.15,.025,.01,.21,.38,.095,steel);
        part(side*.15,.08,.105,.19,.28,.065,shell);
        part(side*.15,0,.17,.12,.15,.085,steel);
    }
    function arm(side) {
        part(side*.285,-.015,.405,.13,.18,.13,shell);
        if (drawHeld && overhead) {
            part(side*.36,0,.53,.105,.15,.43,steel);
            part(side*.36,0,.89,.135,.18,.145,trim);
            part(side*.30,0,1.005,.20,.26,.075,steel);
            return;
        }
        if (drawHeld) {
            part(side*.29,.11,.375,.11,.24,.105,steel);
            part(side*.27,.26,.34,.14,.22,.115,trim);
            part(side*.20,reach-.035,palmTop-.075,.18,.21,.075,steel);
            return;
        }
        part(side*.31,.005,.315,.095,.12,.09,steel);
        part(side*.31,.045,.24,.14,.19,.09,trim);
        part(side*.31,.10,.215,.105,.08,.045,steel);
    }
    function battery() {
        part(0,-.205,.28,.26,.115,.22,steel);
        for (const z of [.32,.40]) part(0,-.268,z,.17,.018,.024,mint);
    }
    function chest() {
        part(0,.189,.34,.25,.032,.105,steel);
        part(-.05,.212,.375,.09,.014,.032,amber);
    }
    function item() {
        drawHeld({
            x:x+dx*reach, y:y+dy*reach, z:palmTop, yaw:Math.atan2(dx,dy),
            box: (side,forward,z,w,l,h,paint) => part(side,reach+forward,palmTop+z,w,l,h,paint)
        });
    }
    arm(-nearSide);
    if (drawHeld && !overhead && !facingCamera) item();
    if (facingCamera) battery(); else chest();
    part(0,0,.245,.44,.36,.25,shell);
    if (facingCamera) chest(); else battery();
    arm(nearSide);
    if (drawHeld && !overhead && facingCamera) item();
    part(0,0,.495,.21,.21,.055,steel);
    function visor() {
        part(0,.224,.61,.45,.065,.185,glass);
        for (const side of [-.115,.115]) part(side,.259,.666,.085,.022,.062,mint);
    }
    if (!facingCamera) visor();
    part(0,0,.55,.55,.44,.28,shell);
    part(nearSide*.284,-.015,.625,.046,.16,.12,amber);
    if (facingCamera) visor();
    part(0,-.015,.83,.47,.37,.065,trim);
    part(-.17,-.135,.895,.042,.042,.12,steel);
    part(-.17,-.135,1.015,.088,.088,.065,amber);
    if (drawHeld && overhead) item();
}

function enableBoardDirections(canvas, move) {
    let swipe;
    document.querySelectorAll('[data-dir]').forEach(b => b.onclick=() => move(b.dataset.dir));
    // Consume a board swipe so the browser does not treat the next tap as a fling stop.
    canvas.addEventListener('touchstart', event => event.preventDefault(), {passive: false});
    canvas.addEventListener('pointerdown', e => {
        if (!e.isPrimary || e.button !== 0) return;
        canvas.setPointerCapture(e.pointerId); swipe={x:e.clientX,y:e.clientY};
    });
    canvas.addEventListener('pointercancel', () => { swipe=null; });
    canvas.addEventListener('pointerup', e => {
        if (!e.isPrimary || !swipe) return;
        const x=e.clientX-swipe.x, y=e.clientY-swipe.y; swipe=null;
        if (Math.max(Math.abs(x),Math.abs(y))<14) return;
        move(Math.abs(x)>Math.abs(y) ? (x>0?'right':'left') : (y>0?'down':'up'));
    });
}
