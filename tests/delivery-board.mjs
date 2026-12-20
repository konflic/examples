import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

// Drive the shared input handlers on a grid with one pixel per square.
const elements = {};
function element() {
    return {
        addEventListener(type,fn){this[type]=fn;},
        setAttribute(name,value){this[name]=value;},
        querySelector:()=>({}), closest:()=>({append(button){elements.help=button;}}),
        focus(){}, getBoundingClientRect:()=>({left:0,top:0})
    };
}
const document = {...element(),createElement:element,getElementById:id=>elements[id]??=element()};
const window = element(), reduced = {matches:true,addEventListener(){}};
const timers = new Map();
let timer = 0;
const script = ['robot-board.js','delivery-board.js'].map(file=>readFileSync(new URL('../'+file,import.meta.url),'utf8')).join('\n');
const {makeDeliveryBoard,createDeliveryGame,deliveryEnglish,deliveryHint} = runInNewContext(script+`
    createDeliveryBoardView = ()=>({tileAt:(x,y)=>[x,y],arrowAt(){}});
    ({makeDeliveryBoard,createDeliveryGame,deliveryEnglish,deliveryHint})
`,{
    document,window,matchMedia:()=>reduced,performance,
    ResizeObserver:class{observe(){}}, requestAnimationFrame:()=>1,
    setTimeout(fn){timers.set(++timer,fn);return timer;},clearTimeout:id=>timers.delete(id),
    enableThreeGrid(){},enableBoardDirections(){},uiAudio:{robotStep(){},success(){},error(){}}
});
const field = elements.playfield = element();
let checks=0;
const game = createDeliveryGame(board=>{
    checks++;
    return board.solved ? 'Done' : 'Try again';
});
const labels = {...deliveryEnglish,carrying:s=>s,prompt:'Choose',retry:'Retry'};
const start = ()=>{
    const b=makeDeliveryBoard(['C','A','T'],1,['A','B','Z'],()=>0);
    game.start(b,labels);
    return b;
};
function tap(tile) {
    const event={clientX:tile.x,clientY:tile.y,isPrimary:true,button:0};
    field.pointerdown(event);
    field.pointerup(event);
}
function key(key,repeat=false) {
    document.keydown({key,repeat,preventDefault(){},target:{closest:()=>false}});
}

const b=start();
const [correct,wrong]=b.blocks;
const help=elements.help;
tap(b.slot);
assert.equal(help['aria-pressed'],'false');
tap(b.slot);
assert.equal(help['aria-pressed'],'true');
assert.equal(deliveryHint(b).targets.length,3);
help.onclick();
tap(b.slot);
tap(b.slot);
assert.equal(help['aria-pressed'],'false','Respect a dismissal until the action changes');
help.onclick();
tap(wrong);
assert.equal(help['aria-pressed'],'false');
assert.equal(b.held,wrong);
key(' ',true);
assert.equal(b.held,wrong,'A repeated press cannot undo a pickup');
help.onclick();
assert.equal(deliveryHint(b).targets[0],b.slot);
tap(b.slot);
assert.equal(deliveryHint(b).step,'check');
tap(b.switchTile);
assert.equal(b.wrong,true);
assert.equal(checks,1);
const choices=deliveryHint(b).targets;
assert.equal(choices.length,2);
assert.ok(!choices.includes(wrong));
tap(correct);
tap(b.slot);
tap(b.switchTile);
assert.equal(checks,2);
assert.equal(b.solved,true);
assert.equal(help.hidden,true);

// A path across the pad must not grade a pending answer.
const next=start();
next.placed=next.blocks[1];
next.switchTile.x=2;
tap({x:0,y:3});
assert.equal(next.player.x,0);
assert.equal(checks,2);
help.onclick();
assert.equal(help['aria-pressed'],'true');
reduced.matches=false;
const moving=start();
assert.equal(help['aria-pressed'],'false');
for(const interrupt of [()=>window.blur(),()=>{document.hidden=true;document.visibilitychange();}]){
    tap(moving.blocks[2]);
    assert.ok(timers.size);
    interrupt();
    assert.equal(timers.size,0);
    assert.equal(moving.held,null);
}

// Letter Finder uses a solid station instead of a walk-on check button.
const finder = readFileSync(new URL('../letter-finder.js',import.meta.url),'utf8');
const target = runInNewContext(finder.slice(0,finder.indexOf('(() =>'))+'\nfinderTarget');
const station = {cols:7,rows:7,tiles:[],blocks:[],station:{target},switchTile:{x:3,y:0},
    player:{x:3,y:2,dx:0,dy:-1},held:null};
const robot = station.player;
let deliveries=0;
const finderGame = createDeliveryGame(()=>{
    assert.ok(station.held);
    assert.equal(Math.abs(robot.x-3)+Math.abs(robot.y),1);
    station.held=null;
    deliveries++;
});
reduced.matches=true;
finderGame.start(station,labels);
key('ArrowUp');
key('ArrowUp',true);
assert.equal(robot.y,1);
finderGame.walkToPad();
assert.equal(robot.y,1);
station.held={text:'A'};
key('ArrowUp');
assert.equal(robot.y,1);
assert.equal(deliveries,0);
key(' ');
assert.equal(deliveries,1);
for(const deliver of [()=>tap(station.switchTile),()=>finderGame.walkToPad()]){
    key('ArrowDown');
    station.held={text:'B'};
    deliver();
    assert.equal(robot.y,1);
    assert.equal(robot.dy,-1);
}
assert.equal(deliveries,3);
// The shortest legal route across the top row must detour around the pad.
key('ArrowLeft');
key('ArrowUp');
reduced.matches=false;
tap({x:4,y:0});
assert.equal(robot.y,1);
