import {
    BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Color,
    CylinderGeometry, DoubleSide, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial,
    MeshStandardMaterial, PlaneGeometry, RingGeometry, Sprite, SpriteMaterial, SRGBColorSpace
} from './vendor/three-0.187.0/three.module.js';
import {createThreeBoard} from './three-board.js';

// The original canvas keeps its layout, keyboard focus and pointer handlers.
// A sibling canvas draws the 3D scene at exactly the same position.
export function createThreeGrid(canvas, onLoss) {
    const surface = document.createElement('canvas');
    surface.className = 'three-board-layer';
    surface.setAttribute('aria-hidden', 'true');
    const board = createThreeBoard(surface);
    if (!board) return null;
    canvas.after(surface);
    surface.addEventListener('webglcontextlost', onLoss, {once: true});

    const solid = new MeshStandardMaterial({roughness: .88});
    const shade = new MeshBasicMaterial({color: '#263842', transparent: true, opacity: .16, depthWrite: false});
    const matrix = new Matrix4(), rotation = new Matrix4(), color = new Color();
    const batches = new Map(), labels = new Map();
    function batch(key, geometry, material = solid) {
        let group = batches.get(key);
        if (!group) {
            group = {geometry: geometry(), material, used: 0, terrain: 0};
            batches.set(key, group);
        }
        return group;
    }
    function place(group, x, y, z, width, length, height, tint, yaw = 0) {
        let mesh = group.mesh;
        if (!mesh || group.used === mesh.instanceMatrix.count) {
            const next = new InstancedMesh(group.geometry, group.material, mesh ? group.used*2 : 16);
            next.frustumCulled = false;
            if (mesh) {
                next.instanceMatrix.array.set(mesh.instanceMatrix.array);
                next.setColorAt(0, color);
                next.instanceColor.array.set(mesh.instanceColor.array);
                board.scene.remove(mesh);
                mesh.dispose();
            }
            board.scene.add(next);
            group.mesh = mesh = next;
        }
        matrix.makeScale(width, height, length);
        if (yaw) matrix.premultiply(rotation.makeRotationY(yaw));
        matrix.setPosition(x, z, y);
        mesh.setMatrixAt(group.used, matrix);
        mesh.setColorAt(group.used++, color.set(tint));
    }
    const cubes = batch('box', () => new BoxGeometry(1,1,1));
    function box(x,y,z,w,l,h,colors) {
        place(cubes, x,y,z+h/2, w,l,h, colors[0]);
    }
    function imageBatch(image) {
        let group = batches.get(image);
        if (!group) {
            const texture = new CanvasTexture(image);
            texture.colorSpace = SRGBColorSpace;
            const ink = new MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,
                polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
            group = batch(image,() => new PlaneGeometry(1,1).rotateX(-Math.PI/2),ink);
        }
        return group;
    }
    function surfaceImage(image,x,y,z,width,yaw,length=width) {
        place(imageBatch(image),x,y,z,width,length,1,'#ffffff',yaw);
    }
    function frontImage(image,x,y,z,size) {
        const top=imageBatch(image);
        const front=batch(top,()=>new PlaneGeometry(1,1),top.material);
        place(front,x,y,z,size,1,size,'#ffffff');
    }
    function prism(x,y,z,base,top,h,colors,sides=8) {
        const widest = Math.max(base, top), a = base/widest, b = top/widest;
        const group = batch('prism/'+sides+'/'+a+'/'+b, () => new CylinderGeometry(b,a,1,sides));
        place(group,x,y,z+h/2,widest,widest,h,colors[0]);
    }
    function ring(x,y,r,z,tint,width) {
        const ratio = (r-width/2)/(r+width/2);
        const group = batch('ring/'+ratio, () => new RingGeometry(ratio,1,32).rotateX(-Math.PI/2));
        place(group,x,y,z,r+width/2,r+width/2,1,tint);
    }
    const shadows = batch('shadow', () => new CircleGeometry(1,20).rotateX(-Math.PI/2), shade);
    function shadow(x,y) { place(shadows,x,y,.018,.34,.26,1,'#ffffff'); }

    // Flat decorations share one vertex buffer and one draw call.
    const decals = new Mesh(new BufferGeometry(), new MeshBasicMaterial({
        vertexColors: true, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
    }));
    decals.frustumCulled = false;
    board.scene.add(decals);
    let usedVertices = 0, terrainVertices = 0;
    function face(tint, points) {
        const needed = usedVertices + (points.length-2)*3;
        let {position, color: colors} = decals.geometry.attributes;
        if (!position || needed > position.count) {
            const capacity = Math.max(needed, position ? position.count*2 : 128);
            const next = new BufferGeometry();
            for (const name of ['position','color']) {
                const data = new Float32Array(capacity*3);
                const previous = decals.geometry.getAttribute(name);
                if (previous) data.set(previous.array);
                next.setAttribute(name,new BufferAttribute(data,3));
            }
            decals.geometry.dispose();
            decals.geometry = next;
            position = next.attributes.position; colors = next.attributes.color;
        }
        color.set(tint);
        for (let i=1; i<points.length-1; i++) {
            for (const [x,y,z] of [points[0],points[i],points[i+1]]) {
                position.setXYZ(usedVertices,x,z,y);
                colors.setXYZ(usedVertices++,color.r,color.g,color.b);
            }
        }
        position.needsUpdate = colors.needsUpdate = true;
    }

    function badge(x,y,z,text,active) {
        const key = String(active)+'/'+text;
        let entry = labels.get(key);
        if (!entry) {
            const image = document.createElement('canvas'), ctx = image.getContext('2d');
            ctx.font = 'bold 48px system-ui, sans-serif';
            image.width = Math.ceil(ctx.measureText(text).width)+42; image.height = 65;
            ctx.fillStyle = active ? '#785439' : '#283a43';
            ctx.beginPath(); ctx.roundRect(0,0,image.width,65,21); ctx.fill();
            ctx.fillStyle = active ? '#fff1c1' : '#fff9ec';
            ctx.font = 'bold 48px system-ui, sans-serif';
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(text,image.width/2,33);
            const texture = new CanvasTexture(image);
            texture.colorSpace = SRGBColorSpace;
            entry = {material: new SpriteMaterial({map:texture,depthTest:false,depthWrite:false}),
                aspect:image.width/65, sprites:[], used:0};
            labels.set(key,entry);
        }
        let sprite = entry.sprites[entry.used++];
        if (!sprite) {
            sprite = new Sprite(entry.material);
            sprite.renderOrder = 2;
            entry.sprites.push(sprite); board.scene.add(sprite);
        }
        const height = Math.max(11, Math.min(18, view.scale*.29))*1.35;
        const width = height*entry.aspect;
        sprite.scale.set(width/board.pixelsPerUnit,height/board.pixelsPerUnit,1);
        sprite.position.set(x,z,y);
        sprite.visible = true;
        return [...view.project(x,y,z),width,height];
    }

    function reset(terrain) {
        for (const group of batches.values()) group.used = terrain ? group.terrain : 0;
        usedVertices = terrain ? terrainVertices : 0;
        for (const entry of labels.values()) {
            for (let i=0; i<entry.used; i++) entry.sprites[i].visible=false;
            entry.used=0;
        }
    }
    function saveTerrain() {
        for (const group of batches.values()) group.terrain = group.used;
        terrainVertices = usedVertices;
    }
    function finish() {
        for (const {mesh,used} of batches.values()) {
            if (!mesh) continue;
            mesh.count = used;
            mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
        }
        decals.geometry.setDrawRange(0,usedVertices);
        decals.visible = usedVertices > 0;
        board.render();
    }
    const view = {
        ground:board.ground, project:(x,y,z=0)=>board.project(x,z,y), depth:(x,y)=>x*.58+y,
        box, prism, face, ring, shadow, badge, surfaceImage, frontImage, saveTerrain, beginActors:()=>reset(true), finish,
        get scale() { return board.pixelsPerUnit*.865; }
    };
    function begin(cols, rows, cx, cy, fit, zoom = 1) {
        surface.style.left = canvas.offsetLeft+'px'; surface.style.top = canvas.offsetTop+'px';
        surface.style.width = canvas.clientWidth+'px'; surface.style.height = canvas.clientHeight+'px';
        if (!board.frame(cols,rows,cx,cy,fit,false,zoom)) return null;
        reset(false);
        return view;
    }
    return {surface, begin};
}
