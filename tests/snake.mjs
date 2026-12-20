import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const fields={}, events={};
const listen=(type,handler)=>{events[type]=handler;};
const context={
    document:{
        getElementById:id=>fields[id]??={focus(){},matches:()=>false},
        addEventListener:listen
    },
    window:{addEventListener:listen},
    matchMedia:()=>({matches:true}),performance,requestAnimationFrame:()=>1,
    ResizeObserver:class{observe(){}},enableThreeGrid(){},enableBoardDirections(){},
    uiAudio:{resume(){},beep(){},lose(){}},showReplayDialog(){},
    setTimeout(){assert.fail('Movement must never schedule another step');}
};
runInNewContext(readFileSync(new URL('../snake.js',import.meta.url),'utf8'),context);
const state=context.newSnake();
context.newSnake=()=>state;
fields.restart.onclick();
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
