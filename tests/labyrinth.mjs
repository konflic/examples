import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

// Drive actual moves and animation completions with the rendering layer stubbed.
const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const script = read('labyrinth.html').match(/<script>([\s\S]*?)<\/script>/)[1];
const ui = read('ui.js');
const library = ui.slice(ui.indexOf('function makePRNG'),ui.indexOf('if (document.readyState'));
const noop = () => {};
const elements = new Map();
function element(id) {
    if (!elements.has(id)) elements.set(id, {
        options:[], value:'1', add(option){ this.options.push(option); },
        classList:{add:noop, remove:noop}, style:{setProperty:noop}, focus:noop,
        getContext:()=>({}), replaceChildren:noop, addEventListener:noop
    });
    return elements.get(id);
}
let save = JSON.stringify({unlocked:120,best:{}});
const context = {
    document:{getElementById:element, createElement:element, addEventListener:(event,fn)=>fn()},
    window:{addEventListener:noop}, Option:class{constructor(text,value){this.value=value;}},
    matchMedia:()=>({matches:false}), ResizeObserver:class{observe(){}},
    players:{record:noop}, gameStorage:{getItem:()=>save, setItem:(key,value)=>save=value},
    clearInterval:noop, setInterval:noop, performance:{now:()=>0}, requestAnimationFrame:()=>1,
    uiAudio:{robotStep:noop,success:noop,win:noop,error:noop}, celebrateWin:noop,
    enableBoardDirections:noop, enableThreeGrid:noop, drawBoardRobot:noop, drawMazeTerrain:noop,
    isometricBoard:()=>({saveTerrain:noop,beginActors:noop}), assert
};

function solveAll() {
    const cell = () => player.y*cols + player.x;
    function walk(target) {
        const route = searchLabyrinth(walls,cols,[target]);
        while (cell() !== target) {
            const before = cell(), delta = route.parent[before]-before;
            tryMove([delta%cols, Math.trunc(delta/cols)],false);
            while (anim) tick(anim.t0+200);
            assert.ok(route.distance[cell()] < route.distance[before], 'Blocked on level ' + level);
        }
    }
    for (let n=1; n<=120; n++) {
        loadLevel(n,true);
        for (let i=0; i<locks.length; i++) {
            const lock = locks[i];
            // Some gold keys are on a branch beyond the exit. Visit the optional
            // items first so returning through the exit doesn't finish too soon.
            if (lock.b===-1) {
                for (const item of mission.pickups) if (!item.taken) walk(item.cell);
            }
            walk(lock.keyCell);
            assert.ok(lock.collected && !lock.open, 'The key alone must leave its gate closed');
            if (currentPad()) {
                padButton.onclick();
                assert.equal(cell(),lock.pad);
            }
            if (lock.b!==-1) {
                walk(lock.b);
                assert.ok(lock.open);
            }
            if (i===0) {
                const at=cell(), count=moves;
                loadLevel(n);
                assert.equal(cell(),at);
                assert.equal(moves,count);
                assert.ok(locks[0].collected);
            }
        }
        walk(walls.length-1);
        assert.ok(won && !runs[level], 'Failed to finish level ' + n);
        assert.equal(stars[level],3);
    }
    return true;
}
const init = 'enableThreeGrid(canvas, fitCanvas);';
assert.ok(script.includes(init));
const test = script.replace(init, 'globalThis.passed = (' + solveAll.toString() + ')();');
runInNewContext(library + read('robot-board.js') + read('labyrinth-levels.js') + test,context,{timeout:15000});
assert.equal(context.passed,true);
console.log('Labyrinth passed 120 three-star runs with gate, return pad and save checks');
