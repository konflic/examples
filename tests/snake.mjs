import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const fields={}, events={}, timers=new Map();
let nextTimer=0;
const listen=(type,handler)=>{events[type]=handler;};
const context={
    document:{
        getElementById:id=>fields[id]??={checked:false,focus(){},setAttribute(){},matches:()=>false},
        addEventListener:listen
    },
    window:{addEventListener:listen},
    matchMedia:()=>({matches:true}),performance,requestAnimationFrame:()=>1,
    ResizeObserver:class{observe(){}},enableThreeGrid(){},enableBoardDirections(){},
    uiAudio:{resume(){},beep(){},lose(){}},showReplayDialog(){},
    setTimeout(callback,delay){timers.set(++nextTimer,{callback,delay});return nextTimer;},
    clearTimeout(id){timers.delete(id);}
};
runInNewContext(readFileSync(new URL('../snake.js',import.meta.url),'utf8'),context);
const initialSnake=context.newSnake;
let state=initialSnake();
context.newSnake=()=>state;
fields.restart.onclick();
fields['manual-control'].checked=true;
fields['manual-control'].onchange();
state.pickup={x:7,y:5,band:1};

function press(code,repeat=false) {
    events.keydown({code,repeat,target:{closest:()=>null},preventDefault(){}});
}
function check(x,y,phase='running') {
    assert.deepEqual([state.body[0].x,state.body[0].y,state.phase],[x,y,phase]);
}

press('ArrowRight');
check(6,5);
press('ArrowRight',true);
check(6,5);
press('KeyD');
check(7,5);
assert.equal(state.score,1);
assert.equal(state.body.length,4);
state.pickup={x:0,y:0,band:2};
for(let i=0;i<4;i++) press('KeyD');
check(11,5);
const atWall=JSON.stringify(state);
press('ArrowRight');
press('ArrowLeft');
assert.equal(JSON.stringify(state),atWall,'A wall or direct reversal should leave the snake in place');

press('KeyW');
press('ArrowLeft');
check(10,4);
events.blur();
press('ArrowDown');
press('KeyS',true);
check(10,4,'paused');
press('Space');
press('ArrowLeft',true);
check(10,4);

// Grow again so the next turn hits a body segment instead of the departing tail.
press('KeyA');
state.pickup={x:9,y:5,band:2};
press('KeyS');
check(9,5);
press('KeyD');
check(10,5);
press('KeyW');
check(10,5,'lost');
assert.equal(timers.size,0,'Manual input must never schedule movement');

function tick() {
    assert.equal(timers.size,1,'Automatic movement must have exactly one pending step');
    const [id,{callback}]=timers.entries().next().value;
    timers.delete(id);
    callback();
}
function reset() {
    state=initialSnake();
    state.pickup={x:0,y:0,band:1};
    fields.restart.onclick();
}
fields['manual-control'].checked=false;
fields['manual-control'].onchange();
reset();
assert.equal(fields['always-slow'].disabled,false);
fields.play.onclick();
check(5,5);
tick();
check(6,5);
press('ArrowUp');
press('ArrowLeft');
check(6,5);
tick();
check(6,4);
tick();
check(5,4);
fields['always-slow'].checked=true;
fields['always-slow'].onchange();
assert.equal([...timers.values()][0].delay,500);

fields['manual-control'].checked=true;
fields['manual-control'].onchange();
assert.equal(timers.size,0,'Enabling manual control cancels automatic movement');
assert.equal(fields['always-slow'].disabled,true);
press('ArrowLeft');
check(4,4);
fields['manual-control'].checked=false;
fields['manual-control'].onchange();
tick();
check(3,4);
press('ArrowUp');
assert.equal(state.turns.length,1);
fields['manual-control'].checked=true;
fields['manual-control'].onchange();
assert.equal(state.turns.length,0,'Mode changes discard queued turns');
fields['manual-control'].checked=false;
fields['manual-control'].onchange();
events.blur();
check(3,4,'paused');
assert.equal(timers.size,0);
fields['manual-control'].onchange();
assert.equal(timers.size,0,'Changing options while paused must not start movement');
press('Space');
tick();
check(2,4);
reset();
assert.equal(timers.size,0,'Restart cancels automatic movement');
press('ArrowRight');
for(let i=0;i<6;i++) tick();
check(11,5);
tick();
check(11,5,'lost');
assert.equal(state.collision,'wall');
assert.equal(timers.size,0,'Game over stops automatic movement');
