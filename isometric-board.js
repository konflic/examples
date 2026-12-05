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
function isometricBoard(canvas, columns, rows, centerX = (columns + 1) / 2, centerY = (rows + 1) / 2, fit = .86) {
    const three = threeGridViews.get(canvas);
    if (three) return three.begin(columns, rows, centerX, centerY, fit);
    return canvasBoardView(canvas, columns, rows, centerX, centerY, fit);
}

function canvasBoardView(canvas, columns, rows, centerX, centerY, fit, topView = false) {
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
    const scale = topView ? fit * Math.min(width / columns, height / rows) :
        Math.min(width * fit / (columns + rows * skew), height * .82 / (columns * slopeX + rows * slopeY + 1.2));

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
    return {ctx, scale, project, ground, face, box, topView, depth: (x, y) => x * skew + y};
}

function drawBoardRobot({box}, x, y, [dx,dy]) {
    const robot = ['#c5b7ff','#9988d3','#7463ad'];
    const ink = ['#344055','#293347','#20283a'], lamp = ['#bcfff0','#9bedda','#6ab9a8'];
    box(x-.17,y,.01,.20,.43,.14,ink); box(x+.17,y,.01,.20,.43,.14,ink);
    box(x,y,.14,.53,.45,.32,robot); box(x,y,.46,.60,.53,.33,robot);
    box(x+dx*.27,y+dy*.245,.54,dx ? .08 : .42,dy ? .08 : .40,.16,ink);
    for (const side of [-.11,.11]) {
        box(x+dx*.307+(dy?side:0),y+dy*.285+(dx?side:0),.59,.055,.055,.05,lamp);
    }
    box(x,y,.79,.19,.16,.045,lamp);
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
