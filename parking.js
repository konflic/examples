'use strict';

(() => {
    let columns, rows, exitRow;
    const paint = [
        ['#f0c868','#d2a449','#a98139'], ['#9bc7ea','#6fa2cf','#497796'],
        ['#b2d8a1','#83b284','#608b67'], ['#d3b6e2','#b18dbe','#896e9c'],
        ['#f1ae7c','#da8e61','#b76c4c'], ['#8ad6cb','#63afaa','#49868b'],
        ['#e1ba95','#c0987a','#9a7661']
    ];
    const lot = document.getElementById('lot');
    const flatCanvas = document.getElementById('parking-scene');
    let canvas = flatCanvas, threeScene, pendingScene;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let view, frame = 0, exitStart = 0;
    const backward = document.getElementById('backward');
    const forward = document.getElementById('forward');
    const topView = document.getElementById('top-view');
    try { topView.checked = localStorage.getItem('parking-view') === 'top'; } catch { /* Optional preference. */ }
    let cars, selected, history, spaces, solved, drag, level, groundTap;
    const campaign = createPuzzleCampaign({
        levels: parkingLevels,
        storageKey: 'parking-escape-campaign-v1',
        loadLevel, undo,
        focusBoard: () => selected.button.focus({preventScroll: true})
    });

    function loadLevel(layout) {
        cancelDrag();
        view = null;
        groundTap = false;
        lot.querySelectorAll('.vehicle').forEach(button => button.remove());
        level = layout;
        columns = layout.rows[0].length;
        rows = layout.rows.length;
        exitRow = layout.rows.findIndex(row => row.includes('X'));
        lot.setAttribute('aria-label', columns + ' by ' + rows + ' parking lot. Exit at the right of row ' + (exitRow + 1) + '.');
        cars = [];
        history = [];
        spaces = 0;
        solved = false;
        layout.rows.forEach((row, y) => [...row].forEach((id, x) => {
            if (id === '.' || row[x - 1] === id || layout.rows[y - 1]?.[x] === id) return;
            const horizontal = row[x + 1] === id;
            let length = 1;
            while ((horizontal ? row[x + length] : layout.rows[y + length]?.[x]) === id) length++;
            const car = {
                id, horizontal, length, lane: horizontal ? y : x, pos: horizontal ? x : y,
                name: id === 'X' ? 'Star car' : (length === 3 ? 'Van ' : 'Car ') + id,
                button: document.createElement('button')
            };
            const button = car.button;
            button.type = 'button';
            button.className = 'vehicle ' + (horizontal ? 'horizontal' : 'vertical');
            button.classList.toggle('truck', length === 3);
            button.classList.toggle('target', id === 'X');
            button.dataset.id = id;
            car.paint = id === 'X' ? ['#ef7667','#dc594d','#b34743'] : paint[(id.charCodeAt(0) - 65) % paint.length];
            button.addEventListener('focus', () => select(car));
            button.addEventListener('click', () => select(car));
            cars.push(car);
            lot.append(button);
        }));
        selected = cars.find(car => car.id === 'X');
        refresh();
    }

    function draw(now) {
        frame = 0;
        if (pendingScene && !drag) {
            switchCanvas(pendingScene.canvas, pendingScene.scene);
            pendingScene = null;
        }
        const departure = solved ? (reduced.matches ? 1 : Math.max(0, Math.min(1, (now - exitStart) / 480))) : null;
        const range = travelRange(selected);
        view = threeScene
            ? threeScene.draw(columns, rows, exitRow, cars, selected, range, drag, departure, now, reduced.matches, topView.checked)
            : drawParkingLot(canvas, columns, rows, exitRow, cars, selected, range, drag, departure, topView.checked);
        if (view?.animating || (departure !== null && departure < 1)) redraw();
    }
    function redraw() {
        if (!frame) frame = requestAnimationFrame(draw);
    }
    function groundAt(event) {
        const bounds = canvas.getBoundingClientRect();
        return view.ground(event.clientX - bounds.left, event.clientY - bounds.top);
    }
    function carAt(event) {
        if (!view?.pick) return cars.find(item => item.button === event.target);
        const bounds = canvas.getBoundingClientRect();
        return view.pick(event.clientX - bounds.left, event.clientY - bounds.top);
    }

    // Only the two ends of the vehicle can enter a new square.
    function travelRange(car) {
        const occupied = new Set();
        for (const other of cars) {
            if (other === car) continue;
            for (let i = 0; i < other.length; i++) {
                const x = other.horizontal ? other.pos + i : other.lane;
                const y = other.horizontal ? other.lane : other.pos + i;
                if ((car.horizontal ? y : x) === car.lane) occupied.add(car.horizontal ? x : y);
            }
        }
        let min = car.pos, max = car.pos;
        while (min > 0 && !occupied.has(min - 1)) min--;
        while (max + car.length < (car.horizontal ? columns : rows) && !occupied.has(max + car.length)) max++;
        return {min, max};
    }

    function showSelection() {
        const {min, max} = travelRange(selected);
        const horizontal = selected.horizontal;
        const directions = horizontal ? ['left', 'right'] : ['up', 'down'];
        const arrows = topView.checked ? ['←','→','↑','↓'] : ['↖','↘','↗','↙'];
        [backward, forward].forEach((button, i) => {
            button.textContent = arrows[(horizontal ? 0 : 2) + i];
            button.setAttribute('aria-label', 'Move ' + selected.name + ' ' + directions[i]);
        });
        backward.disabled = solved || selected.pos === min;
        forward.disabled = solved || selected.pos === max;
        document.getElementById('selected-name').textContent = selected.name;
        for (const car of cars) car.button.setAttribute('aria-pressed', String(car === selected));
        redraw();
    }

    function select(car) {
        if (solved || selected === car || drag) return;
        selected = car;
        showSelection();
    }
    function refresh() {
        const allCleared = campaign.update(history.length > 0, solved);
        const room = document.getElementById('room');
        document.getElementById('drive-controls').hidden = solved;
        if (solved) {
            const result = 'Escaped in ' + spaces + ' spaces.';
            room.textContent = allCleared ? 'Every lot cleared! ' + result : result +
                (spaces === level.par ? ' Shortest route!' : ' Shortest route is ' + level.par + '.');
        } else {
            room.textContent = '';
        }
        for (const car of cars) {
            const row = car.horizontal ? car.lane : car.pos;
            const col = car.horizontal ? car.pos : car.lane;
            car.button.setAttribute('aria-label', car.name + ', ' + (car.horizontal ? 'horizontal' : 'vertical') +
                ', length ' + car.length + ', row ' + (row + 1) + ', column ' + (col + 1));
        }
        showSelection();
    }

    function slide(car, destination) {
        if (solved) return;
        const {min, max} = travelRange(car);
        const pos = Math.max(min, Math.min(max, destination));
        if (car.pos === pos) {
            redraw();
            return;
        }
        history.push({car, from: car.pos});
        spaces += Math.abs(pos - car.pos);
        car.pos = pos;
        solved = car.id === 'X' && pos + car.length === columns;
        refresh();
        if (solved) {
            exitStart = performance.now();
            celebrateWin(document.getElementById('room').textContent);
        }
    }

    function undo() {
        cancelDrag();
        const move = history.pop();
        if (!move) return;
        selected = move.car;
        spaces -= Math.abs(selected.pos - move.from);
        selected.pos = move.from;
        solved = false;
        refresh();
    }

    function cancelDrag() {
        if (!drag) return;
        const {car, pointerId} = drag;
        drag = null;
        lot.style.cursor = '';
        if (car.button.hasPointerCapture(pointerId)) car.button.releasePointerCapture(pointerId);
        redraw();
    }
    function beginDrag(event, car) {
        if (!view || solved || drag || !event.isPrimary || event.button !== 0) return;
        event.preventDefault();
        select(car);
        car.button.focus({preventScroll: true});
        car.button.setPointerCapture(event.pointerId);
        if (threeScene) lot.style.cursor = 'grabbing';
        drag = {
            car, pointerId: event.pointerId, pos: car.pos,
            start: groundAt(event)[car.horizontal ? 0 : 1], range: travelRange(car)
        };
    }
    function pointerPosition(event) {
        const {car, start, range} = drag;
        const distance = groundAt(event)[car.horizontal ? 0 : 1] - start;
        return Math.max(range.min, Math.min(range.max, car.pos + distance));
    }

    lot.addEventListener('pointerdown', event => {
        if (!event.isPrimary || event.button !== 0 || drag) return;
        const car = carAt(event);
        groundTap = !car;
        if (car) beginDrag(event, car);
    });
    // A drag is handled by the vehicle. Keep the next tap available for Undo or another car.
    lot.addEventListener('touchstart', event => {
        if (event.target.closest('.vehicle') && event.touches.length === 1) event.preventDefault();
    }, {passive: false});
    lot.addEventListener('pointermove', event => {
        if (threeScene && !drag && event.pointerType === 'mouse') {
            lot.style.cursor = !solved && carAt(event) ? 'grab' : '';
        }
        if (drag?.pointerId !== event.pointerId) return;
        drag.pos = pointerPosition(event);
        redraw();
    });
    lot.addEventListener('pointerup', event => {
        if (drag?.pointerId !== event.pointerId) return;
        const car = drag.car, pos = Math.round(pointerPosition(event));
        drag = null;
        lot.style.cursor = '';
        slide(car, pos);
    });
    for (const type of ['pointercancel', 'lostpointercapture']) {
        lot.addEventListener(type, event => {
            if (drag?.pointerId === event.pointerId) cancelDrag();
        });
    }
    lot.addEventListener('click', event => {
        if (event.target !== lot || !groundTap || !view || solved || drag) return;
        const [x,y] = groundAt(event).map(Math.floor);
        if (x < 0 || y < 0 || y >= rows || x >= columns) return;
        if ((selected.horizontal ? y : x) !== selected.lane) return;
        const cell = selected.horizontal ? x : y;
        const destination = cell < selected.pos ? cell : cell - selected.length + 1;
        const {min, max} = travelRange(selected);
        if (destination >= min && destination <= max) slide(selected, destination);
    });
    lot.addEventListener('keydown', event => {
        if (drag || solved || event.altKey || event.ctrlKey || event.metaKey) return;
        const keys = selected.horizontal ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown'];
        if (!event.key.startsWith('Arrow')) return;
        event.preventDefault();
        if (event.key === keys[0]) slide(selected, selected.pos - 1);
        if (event.key === keys[1]) slide(selected, selected.pos + 1);
    });
    backward.addEventListener('click', () => slide(selected, selected.pos - 1));
    forward.addEventListener('click', () => slide(selected, selected.pos + 1));
    topView.addEventListener('change', () => {
        cancelDrag();
        view = null;
        groundTap = false;
        try { localStorage.setItem('parking-view', topView.checked ? 'top' : 'angled'); } catch { /* Optional preference. */ }
        showSelection();
    });
    const resize = new ResizeObserver(redraw);
    resize.observe(lot);
    campaign.restart();

    // Keep the playable Canvas board while the local Three.js module loads.
    function switchCanvas(next, scene) {
        cancelDrag();
        canvas.replaceWith(next);
        canvas = next;
        threeScene = scene;
        view = null;
        groundTap = false;
        lot.classList.toggle('three-lot', !!scene);
        for (const car of cars) car.button.removeAttribute('style');
        redraw();
    }
    let desktopScene, unavailable = false;
    useDesktopBoard(() => import('./parking-three.js?v=top-view-1'), module => {
        if (!module) {
            pendingScene = null;
            if (threeScene) switchCanvas(flatCanvas, null);
            return;
        }
        if (unavailable) return;
        if (!desktopScene) {
            const next = flatCanvas.cloneNode(false);
            const scene = module.createParkingScene(next);
            if (!scene) { unavailable = true; return; }
            next.addEventListener('webglcontextlost', () => {
                unavailable = true;
                pendingScene = null;
                if (threeScene) switchCanvas(flatCanvas, null);
            }, {once: true});
            desktopScene = {canvas: next, scene};
        }
        pendingScene = desktopScene;
        redraw();
    });
})();
