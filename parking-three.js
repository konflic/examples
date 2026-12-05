import {
    BoxGeometry, BufferGeometry, CanvasTexture, Color, CylinderGeometry, Float32BufferAttribute,
    Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Sprite, SpriteMaterial, SRGBColorSpace
} from './vendor/three-0.187.0/three.module.js';
import {createThreeBoard} from './three-board.js?v=top-view-1';

// A beveled footprint with a narrower roof gives the bodywork and windows sloping sides.
function bodyGeometry(length, width, topLength, topWidth) {
    function ring(l, w, height) {
        const x = l / 2, z = w / 2, cut = Math.min(.13, z * .4);
        return [[-x+cut,-z],[-x,-z+cut],[-x,z-cut],[-x+cut,z],
            [x-cut,z],[x,z-cut],[x,-z+cut],[x-cut,-z]].map(([u,v]) => [u,height,v]);
    }
    const base = ring(length, width, 0), top = ring(topLength, topWidth, 1);
    const vertices = [];
    for (let i = 0; i < 8; i++) {
        const j = (i + 1) % 8;
        vertices.push(...base[i], ...base[j], ...top[j], ...base[i], ...top[j], ...top[i]);
        vertices.push(0,1,0, ...top[i], ...top[j]);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
    geometry.computeVertexNormals();
    return geometry;
}

export function createParkingScene(canvas) {
    const board = createThreeBoard(canvas);
    if (!board) return null;
    const cube = new BoxGeometry(1,1,1);
    const wheel = new CylinderGeometry(1,1,1,16).rotateX(Math.PI / 2);
    const materials = new Map(), shapes = new Map(), labels = new Map();
    function paint(color) {
        if (!materials.has(color)) materials.set(color, new MeshStandardMaterial({color, roughness: .8}));
        return materials.get(color);
    }
    function mesh(parent, geometry, color, x, y, z, w, h, d) {
        const m = new Mesh(geometry, paint(color));
        m.position.set(x,y,z);
        m.scale.set(w,h,d);
        parent.add(m);
        return m;
    }
    function label(text, background, width, height) {
        if (!labels.has(text)) {
            const c = document.createElement('canvas');
            c.width = text === 'EXIT' ? 192 : 96;
            c.height = 96;
            const ctx = c.getContext('2d');
            ctx.fillStyle = background;
            ctx.beginPath();
            ctx.roundRect(4,4,c.width-8,88, text === 'EXIT' ? 14 : 42);
            ctx.fill();
            ctx.lineWidth = 5; ctx.strokeStyle = '#fff4d8'; ctx.stroke();
            ctx.fillStyle = '#fff9e8';
            ctx.font = 'bold ' + (text === 'EXIT' ? 62 : 68) + 'px system-ui, sans-serif';
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(text,c.width/2,49);
            const texture = new CanvasTexture(c);
            texture.colorSpace = SRGBColorSpace;
            labels.set(text, new SpriteMaterial({map: texture, depthWrite: false}));
        }
        const sprite = new Sprite(labels.get(text));
        sprite.scale.set(width,height,1);
        return sprite;
    }
    function vehicle(car) {
        const group = new Group();
        const length = car.length - .14, color = car.paint[0], van = car.length === 3;
        const cab = van ? length * .31 : -.04, cabLength = van ? .83 : 1.12;
        function shell(x, y, height, l, w, tl, tw, shade) {
            const key = [l,w,tl,tw].join(',');
            if (!shapes.has(key)) shapes.set(key, bodyGeometry(l,w,tl,tw));
            return mesh(group, shapes.get(key), shade, x,y,0, 1,height,1);
        }
        group.userData.pad = shell(0,.026,.008,length+.11,.93,length+.11,.93,'#374657');
        shell(0,.14,.12,length-.04,.76,length,.8,'#243348');
        shell(0,.24,.21,length,.80,length-.09,.77,color);
        shell(cab,.45,.26,cabLength,.69,cabLength-.28,.52,'#395e72');
        shell(cab,.71,.055,cabLength-.28,.52,cabLength-.32,.49,color);
        for (const side of [-1, 1]) {
            const pillar = mesh(group, cube, car.paint[1], cab,.58,side*.305,.054,.277,.019);
            pillar.rotation.x = -side * .316;
            if (car.id === 'X') {
                mesh(group, cube, '#fff0d6',length*.345,.453,side*.12,.34,.009,.05);
            }
        }
        if (van) {
            shell(-.46,.45,.34,1.66,.72,1.61,.68,color);
            for (const x of [-1.03,-.83,-.63])
                mesh(group,cube,car.paint[1],x,.795,0,.045,.009,.52);
        }
        for (const z of [-1,1]) {
            for (const axle of [-length*.31,length*.31]) {
                mesh(group,wheel,'#202a37',axle,.20,z*.385,.188,.188,.086);
                mesh(group,wheel,'#b4c6cf',axle,.20,z*.433,.103,.103,.016);
            }
            mesh(group,cube,'#ffecaa',length/2-.022,.34,z*.23,.028,.082,.14);
            mesh(group,cube,'#af302e',-length/2+.022,.33,z*.23,.026,.072,.12);
        }
        const badge = label(car.id === 'X' ? '★' : car.id, car.id === 'X' ? '#9c342f' : '#263c50', 1, 1);
        badge.position.set(van ? -.37 : cab, van ? .88 : .84, 0);
        badge.center.set(.5, .15);
        group.userData.badge = badge;
        group.add(badge);
        group.rotation.y = car.horizontal ? 0 : -Math.PI/2;
        group.userData.car = car;
        return group;
    }

    let lot, tiles, laneMarks, models, currentCars;
    const transform = new Matrix4(), color = new Color();
    function buildLot(columns, rows, exitRow, cars) {
        if (lot) {
            lot.traverse(object => { if (object.isInstancedMesh) object.dispose(); });
            board.scene.remove(lot);
        }
        lot = new Group();
        board.scene.add(lot);
        // Tiles and curbs share one cube and material per batch, even in the largest lots.
        function batch(count) {
            const instances = new InstancedMesh(cube, paint('#ffffff'), count);
            lot.add(instances);
            return instances;
        }
        function instance(group, index, x, y, z, w, h, d, shade) {
            transform.makeScale(w,h,d).setPosition(x,y,z);
            group.setMatrixAt(index,transform);
            group.setColorAt(index,color.set(shade));
        }
        mesh(lot,cube,'#364357',columns/2,-.17,rows/2,columns+.14,.29,rows+.14);
        mesh(lot,cube,'#568579',columns+.62,-.13,exitRow+.5,1.25,.25,1.01);
        tiles = batch(columns*rows);
        for (let z=0; z<rows; z++) for (let x=0; x<columns; x++)
            instance(tiles,z*columns+x,x+.5,-.012,z+.5,.98,.035,.98,'#536275');
        const curbs = batch(4*columns + 4*rows - 2);
        let index = 0;
        for (let i=0; i<columns*2; i++) for (const z of [0,rows])
            instance(curbs,index++,i/2+.25,.055,z,.485,.11,.13,i%2 ? '#c5c6b7' : '#dfb86e');
        for (let i=0; i<rows*2; i++) for (const x of [0,columns]) {
            if (x===columns && Math.floor(i/2)===exitRow) continue;
            instance(curbs,index++,x,.055,i/2+.25,.13,.11,.485,i%2 ? '#c5c6b7' : '#dfb86e');
        }
        laneMarks = batch(Math.max(columns,rows));
        laneMarks.frustumCulled = false; // Its active instances follow the selected vehicle.
        for (let i=0; i<laneMarks.count; i++) laneMarks.setColorAt(i,color.set('#c7e9c9'));
        const arrowColor = '#e0f6cd', az = exitRow+.5;
        mesh(lot,cube,arrowColor,columns+.54,.018,az,.69,.024,.10);
        for (const side of [-1,1]) {
            const tip = mesh(lot,cube,arrowColor,columns+.74,.019,az+side*.09,.31,.025,.10);
            tip.rotation.y = side*.60;
        }
        mesh(lot,cube,'#adcac7',columns+.96,.37,exitRow-.03,.07,.8,.07);
        const sign = label('EXIT','#21594e',.87,.435);
        sign.position.set(columns+.96,.88,exitRow-.03);
        lot.add(sign);
        models = cars.map(vehicle);
        lot.add(...models);
        currentCars = cars;
    }

    function draw(columns, rows, exitRow, cars, selected, range, drag, departure, now, reduced, topView) {
        const lotWidth = columns + 1.35;
        if (!board.frame(lotWidth, rows, topView ? lotWidth/2 : (columns+1)/2, rows/2, .94, topView)) return null;
        if (currentCars !== cars) buildLot(columns,rows,exitRow,cars);
        for (let z=0; z<rows; z++) for (let x=0; x<columns; x++) {
            const axis = selected.horizontal ? x : z;
            const onLane = departure === null && (selected.horizontal ? z : x) === selected.lane &&
                axis >= range.min && axis < range.max+selected.length;
            tiles.setColorAt(z*columns+x,color.set(onLane ? '#589381' : ((x+z)%2 ? '#526377' : '#5c6d80')));
        }
        tiles.instanceColor.needsUpdate = true;
        laneMarks.count = departure === null ? range.max-range.min+selected.length : 0;
        for (let i=0; i<laneMarks.count; i++) {
            const axis = range.min+i+.5, lane = selected.lane+.5;
            transform.makeScale(.12,.014,.12).setPosition(selected.horizontal ? axis : lane,.018,selected.horizontal ? lane : axis);
            laneMarks.setMatrixAt(i,transform);
        }
        laneMarks.instanceMatrix.needsUpdate = true;
        view.animating = false;
        for (const model of models) {
            const state = model.userData, car = state.car;
            if (state.target !== car.pos) {
                state.from = state.shown ?? car.pos;
                state.target = car.pos;
                state.start = now;
            }
            const progress = reduced ? 1 : Math.min(1, (now-state.start)/145);
            let pos = drag?.car === car ? drag.pos : state.target+(state.from-state.target)*(1-progress)**2;
            if (drag?.car !== car && state.from !== state.target && progress < 1) view.animating = true;
            state.shown = pos;
            if (car.id === 'X' && departure !== null) pos += departure*2.35;
            const along = pos+car.length/2, across = car.lane+.5;
            model.position.set(car.horizontal ? along : across,0,car.horizontal ? across : along);
            model.visible = car.id !== 'X' || departure !== 1;
            state.pad.material = paint(selected === car && departure === null ? '#ffe19a' : '#374657');
            const badgeSize = Math.max(car.id === 'X' ? .43 : .34, 15 / board.pixelsPerUnit);
            state.badge.center.y = topView ? .5 : .15;
            state.badge.scale.set(badgeSize, badgeSize, 1);
            // Keep the accessible button at the roof for keyboard and assistive touch navigation.
            const [px,py] = board.project(model.position.x,.85,model.position.z);
            car.button.style.left = px+'px'; car.button.style.top = py+'px';
            car.button.style.visibility = model.visible ? 'visible' : 'hidden';
        }
        board.render();
        return view;
    }
    function pick(x,y) {
        const hits = board.rayAt(x,y).intersectObjects(models,true);
        for (const hit of hits) {
            const group = hit.object.parent;
            if (group.visible) return group.userData.car;
        }
        return null;
    }
    const view = {ground: board.ground, pick};
    return {draw};
}
