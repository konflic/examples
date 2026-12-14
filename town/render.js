import * as T from '../vendor/three-0.187.0/three.module.js';
import { model } from './models.js';
import { landscape, actors } from './stage.js';

// Round only the edges so small details still read at a distance.
function roundedCube() {
    const geometry = new T.BoxGeometry(1, 1, 1, 4, 4, 4),
        p = geometry.attributes.position;
    const point = new T.Vector3(),
        inside = new T.Vector3();
    for (let i = 0; i < p.count; i++) {
        point.fromBufferAttribute(p, i);
        inside.copy(point).clampScalar(-0.37, 0.37);
        point.sub(inside).normalize().multiplyScalar(0.13).add(inside);
        p.setXYZ(i, point.x, point.y, point.z);
    }
    geometry.computeVertexNormals();
    return geometry;
}
function graphics(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false });
    if (!gl) return null;
    const renderer = new T.WebGLRenderer({ canvas, context: gl, antialias: true });
    const scene = new T.Scene(),
        sun = new T.DirectionalLight('#fff0d6', 2.03);
    sun.position.set(-5, 9, 4);
    scene.add(sun, new T.HemisphereLight('#fffafa', '#c1cced', 1.8));
    scene.background = new T.Color('#bfe4ef');
    const material = new T.MeshStandardMaterial({ roughness: 0.86 });
    const meshes = {},
        colors = new Map();
    const shapes = {
        box: roundedCube(),
        ball: new T.SphereGeometry(0.5, 16, 10),
        disc: new T.CylinderGeometry(0.5, 0.5, 1, 20),
        cone: new T.ConeGeometry(0.5, 1, 16)
    };
    for (const [type, geometry] of Object.entries(shapes)) {
        const mesh = (meshes[type] = new T.InstancedMesh(geometry, material, 1800));
        mesh.frustumCulled = false;
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
        scene.add(mesh);
    }
    const transform = new T.Object3D();
    return {
        resize(w, h) {
            renderer.setSize(w, h, false);
        },
        paint(frame, camera) {
            for (const mesh of Object.values(meshes)) mesh.count = 0;
            for (const [parts, parent] of frame)
                for (const [type, c, x, y, z, w, h, d, rx, ry, rz] of parts) {
                    transform.position.set(x, y, z);
                    transform.scale.set(w, h, d);
                    transform.rotation.set(rx, ry, rz);
                    transform.updateMatrix();
                    transform.matrix.premultiply(parent);
                    const mesh = meshes[type];
                    if (!colors.has(c)) colors.set(c, new T.Color(c));
                    mesh.setColorAt(mesh.count, colors.get(c));
                    mesh.setMatrixAt(mesh.count++, transform.matrix);
                }
            for (const mesh of Object.values(meshes)) {
                mesh.instanceMatrix.needsUpdate = true;
                if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
            }
            renderer.render(scene, camera);
        }
    };
}

// Software rendering keeps the same models and hit targets on desktops without WebGL2.
function software(canvas, project) {
    const c = canvas.getContext('2d'),
        point = new T.Vector3();
    return {
        resize(w, h) {
            canvas.width = w;
            canvas.height = h;
        },
        paint(frame) {
            const list = [];
            for (const [parts, parent] of frame)
                for (const [type, color, x, y, z, w, h, d, rx, ry, rz] of parts) {
                    point.set(x, y, z).applyMatrix4(parent);
                    const { x: px, y: py, z: pz } = point;
                    const s = parent.getMaxScaleOnAxis(),
                        [u, v] = project(px, py, pz),
                        unit = project(px + 1, py, pz)[0] - u;
                    const width = s * unit * (rz ? Math.max(h, w) : w);
                    const height = s * unit * (type === 'ball' ? h : 0.65 * h + 0.76 * d);
                    list.push({ type, color, u, v, width, height, depth: py < 0.1 ? py - 50 : py + pz * 0.75 });
                }
            c.fillStyle = '#bfe4ef';
            c.fillRect(0, 0, canvas.width, canvas.height);
            for (const { type, color, u, v, width, height } of list.sort((a, b) => a.depth - b.depth)) {
                c.beginPath();
                c.fillStyle = color;
                if (type === 'ball' || type === 'disc') c.ellipse(u, v, width / 2, height / 2, 0, 0, Math.PI * 2);
                else c.roundRect(u - width / 2, v - height / 2, width, height, Math.min(width, height) * 0.13);
                c.fill();
                c.strokeStyle = '#21334c24';
                c.stroke();
            }
        }
    };
}

export function createRenderer(canvas, overlay) {
    let width,
        height,
        ratio,
        theme,
        base,
        camera,
        hits = [];
    const ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
    const racing = new T.PerspectiveCamera(42, 1, 0.1, 100);
    const point = new T.Vector3(),
        ray = new T.Raycaster(),
        floor = new T.Plane(new T.Vector3(0, 1, 0), 0);
    const ctx = overlay.getContext('2d');
    function project(x, y, z) {
        point.set(x, y, z).project(camera);
        return [((point.x + 1) * width) / 2, ((1 - point.y) * height) / 2];
    }
    const gpu = graphics(canvas);
    const painter = gpu || software(canvas, project);
    canvas.dataset.renderer = gpu ? 'three' : 'canvas';
    function frameCamera(v) {
        const aspect = width / height;
        if (v.theme === 'race' && gpu) {
            camera = racing;
            camera.aspect = aspect;
            camera.position.set(0, 8.5, Math.max(14, 19 / aspect));
            camera.lookAt(0, 0.1, 0);
        } else {
            const unit = Math.min(width / 21.2, height / 11.9);
            camera = ortho;
            camera.left = -width / 2 / unit;
            camera.right = -camera.left;
            camera.top = height / 2 / unit;
            camera.bottom = -camera.top;
            camera.position.set(0, 23, 19);
            camera.lookAt(0, 0.8, 0);
        }
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();
    }
    function badge(text, x, y, size, fill, ink, border) {
        ctx.font = '800 ' + size + 'px system-ui, sans-serif';
        const w = ctx.measureText(text).width + size * 1.12,
            h = size * 1.62;
        x = Math.max(w / 2 + 2, Math.min(width - 2 - w / 2, x));
        y = Math.max(h / 2 + 3, Math.min(height - 3 - h / 2, y));
        ctx.beginPath();
        ctx.roundRect(x - w / 2, y - h / 2, w, h, h * 0.35);
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.strokeStyle = border;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'center';
        ctx.fillStyle = ink;
        ctx.fillText(text, x, y + 0.5);
        return { x, y, w, h };
    }
    function draw(g, v, near, hover, time) {
        const w = canvas.clientWidth,
            h = canvas.clientHeight,
            r = Math.min(devicePixelRatio || 1, 2);
        if (!w || !h) return;
        if (w !== width || h !== height || ratio !== r) {
            width = w;
            height = h;
            ratio = r;
            overlay.width = Math.round(width * r);
            overlay.height = Math.round(height * r);
            ctx.setTransform(r, 0, 0, r, 0, 0);
            painter.resize(Math.round(w * (gpu ? r : 1)), Math.round(h * (gpu ? r : 1)));
        }
        if (theme !== v.theme) {
            theme = v.theme;
            base = landscape(theme);
        }
        frameCamera(v);
        const unit = Math.min(w / 21.2, h / 11.9);
        const frame = [[base, new T.Matrix4()]],
            items = actors(g, v, time);
        const labels = [];
        hits = [];
        for (const o of items) {
            const { x, y = 0, z, scale = 1, angle = 0, roll = 0 } = o;
            if (scale < 0.01) continue;
            const pivot = new T.Object3D();
            pivot.position.set(x, y, z);
            pivot.rotation.set(0, angle, roll, 'YXZ');
            pivot.scale.setScalar(scale);
            pivot.updateMatrix();
            const lit = o.action && (o.action === near || o.action === hover || o.highlight);
            const shadow = o.player ? '#fce06d' : lit ? '#fff39b' : theme === 'town' ? '#638760' : '#6e8689';
            const footprint = o.type === 'shop' ? 3.76 : o.wide ? 3.5 : 2;
            if (!['belt', 'pond', 'pad', 'pizza', 'bridge', 'platform'].includes(o.type))
                frame.push([
                    [
                        [
                            'disc',
                            shadow,
                            x,
                            0.071,
                            z + 0.07,
                            footprint * scale,
                            0.045,
                            (o.type === 'shop' ? 2.29 : 1.55) * scale,
                            0,
                            0,
                            0
                        ]
                    ],
                    new T.Matrix4()
                ]);
            frame.push([model(o), pivot.matrix]);
            const [u, b] = project(x, y + 0.75 * scale, z);
            if (o.action)
                hits.push({ x: u, y: b, w: unit * scale * footprint, h: unit * 1.86 * scale, action: o.action });

            if (!o.label) continue;
            const tile = ['tile', 'wagon'].includes(o.type);
            const yOffset = tile
                ? 0.89
                : o.type === 'shop'
                  ? 0.25
                  : o.type === 'pad'
                    ? 0.28
                    : ['machine', 'oven', 'gate', 'tunnel'].includes(o.type)
                      ? 2.49
                      : o.type === 'platform'
                        ? 0.04
                        : 2.08;
            let py = project(x, y + yOffset * scale, z + (o.type === 'shop' ? 1.06 : 0))[1];
            const size =
                tile && o.label.length === 1
                    ? Math.max(17, unit * 0.62 * scale)
                    : Math.max(12, Math.min(23, unit * (o.type === 'shop' ? 0.305 : o.type === 'gate' ? 0.51 : 0.38)));
            labels.push({ text: o.label, x: u, y: py, size, lit, action: o.action, tile });
        }
        painter.paint(frame, camera);
        ctx.clearRect(0, 0, width, height);
        for (const { text, x, y, size, lit, action, tile, sign } of labels) {
            const light = lit || tile;
            const rect = badge(
                text,
                x,
                y,
                size,
                lit ? '#ffe386' : light ? '#fff6dc' : '#233c52',
                light ? '#253449' : '#fff8df',
                lit ? '#b46c22' : light ? '#dca456' : '#ffffff66'
            );
            if (action) hits.push({ ...rect, action });
        }
    }
    function hit(x, y) {
        return hits.findLast((h) => Math.abs(h.x - x) <= h.w / 2 && Math.abs(h.y - y) <= h.h / 2)?.action;
    }
    function ground(x, y) {
        ray.setFromCamera({ x: (x / width) * 2 - 1, y: 1 - (y / height) * 2 }, camera);
        ray.ray.intersectPlane(floor, point);
        return { x: Math.max(-9.4, Math.min(9.4, point.x)), z: Math.max(-5.65, Math.min(5.7, point.z)) };
    }
    return { draw, hit, ground };
}
