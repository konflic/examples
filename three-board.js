import {
    HemisphereLight, DirectionalLight, OrthographicCamera, Plane, Raycaster,
    Scene, Vector2, Vector3, WebGLRenderer
} from './vendor/three-0.187.0/three.module.js';

// Board columns run along +X, rows along +Z, and height along +Y.
export function createThreeBoard(canvas) {
    const gl = canvas.getContext('webgl2', {alpha: true, antialias: true, powerPreference: 'low-power'});
    if (!gl) return null;
    const renderer = new WebGLRenderer({canvas, context: gl, alpha: true});
    renderer.setClearColor(0, 0);
    const scene = new Scene();
    const camera = new OrthographicCamera(-1, 1, 1, -1, .1, 80);
    const isoDirection = new Vector3(5.8, 8.6, 10);
    const defaultDistance = isoDirection.length();
    isoDirection.normalize();
    const sun = new DirectionalLight(0xfff0d7, 1.8);
    sun.position.set(-4, 9, 5);
    scene.add(sun, new HemisphereLight(0xffffff, 0xb1bdce, 1.9));

    const raycaster = new Raycaster();
    const floor = new Plane(new Vector3(0, 1, 0), 0);
    const pointer = new Vector2(), point = new Vector3();
    let width, height, ratio, pixelsPerUnit;
    function frame(columns, rows, centerX, centerZ, fit = .94, topView = false, zoom = 1) {
        const w = canvas.clientWidth, h = canvas.clientHeight;
        if (!w || !h) return false;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        if (w !== width || h !== height || dpr !== ratio) {
            width = w; height = h; ratio = dpr;
            renderer.setDrawingBufferSize(w, h, dpr);
        }
        // Match the fixed viewing angle and margins of the hub's isometric boards.
        const scale = zoom * (topView ? fit * Math.min(w / columns, h / rows) :
            Math.min(w * fit / (columns + rows * .58), h * .82 / (columns * .34 + rows * .59 + 1.2)) / .865);
        pixelsPerUnit = scale;
        camera.left = -w / (2 * scale);
        camera.right = -camera.left;
        camera.top = h * (topView ? .5 : .52) / scale;
        camera.bottom = camera.top - h / scale;
        if (topView) {
            camera.up.set(0, 0, -1);
            camera.position.set(centerX, 15, centerZ);
        } else {
            camera.up.set(0, 1, 0);
            // Panning across a large board must keep the near edge in front of the camera.
            const span = Math.hypot(columns, rows), distance = Math.max(defaultDistance, span + 2);
            camera.position.set(centerX, 0, centerZ).addScaledVector(isoDirection, distance);
            camera.far = Math.max(80, distance + span + 2);
        }
        camera.lookAt(centerX, 0, centerZ);
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();
        return true;
    }
    function rayAt(x, y) {
        pointer.set(x / width * 2 - 1, 1 - y / height * 2);
        raycaster.setFromCamera(pointer, camera);
        return raycaster;
    }
    function ground(x, y) {
        rayAt(x, y).ray.intersectPlane(floor, point);
        return [point.x, point.z];
    }
    function project(x, y, z) {
        point.set(x, y, z).project(camera);
        return [(point.x + 1) * width / 2, (1 - point.y) * height / 2];
    }
    return {
        scene, frame, rayAt, ground, project,
        get pixelsPerUnit() { return pixelsPerUnit; },
        render: () => renderer.render(scene, camera)
    };
}
