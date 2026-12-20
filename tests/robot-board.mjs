import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const timers = new Map();
let time=0, serial=0;
function tick() {
    const [id,{fn,delay}] = timers.entries().next().value;
    timers.delete(id);
    time+=delay;
    fn();
}
const read = file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const {RobotBoard,plankPatrol} = runInNewContext(
    read('robot-board.js')+read('plank-patrol.js')+'\n({RobotBoard,plankPatrol})',{
        performance:{now:()=>time},
        setTimeout(fn,delay){timers.set(++serial,{fn,delay});return serial;},
        clearTimeout(id){timers.delete(id);}
    });

assert.equal(RobotBoard.directionFor({key:'ц',code:'KeyW'}),'up');
assert.equal(RobotBoard.directionFor({key:'ArrowRight'}),'right');
assert.equal(RobotBoard.directionFor({key:'D'}),'right');

for (const matches of [false,true]) {
    const player={x:0,y:0,dx:1,dy:0};
    const station={x:1,y:0}, pad={x:2,y:0,stand:true}, tile={x:0,y:1,hidden:true};
    const path=[], arrivals=[];
    let blocked=0;
    const robot=RobotBoard.create({
        player,cols:3,rows:2,reduced:{matches},objects:()=>[station,pad,tile],
        onStep:()=>path.push([player.x,player.y]),
        onArrive:target=>arrivals.push(target),
        onBlocked:()=>blocked++
    });
    const finish=()=>{while(timers.size)tick();};
    assert.equal(robot.move('right'),false);
    assert.equal(robot.move('down',{turnOnly:true}),false);
    assert.equal(player.dy,1);
    robot.approach(station);
    finish();
    assert.equal(player.dx,1);
    assert.deepEqual(arrivals,[station]);
    robot.approach(pad);
    if(!matches)assert.equal(robot.position(time+50).y,.5);
    finish();
    assert.deepEqual(path,[[0,1],[1,1],[2,1],[2,0]]);
    assert.deepEqual(arrivals,[station,pad]);
    tile.hidden=false;
    robot.walkTo(0,0);
    assert.equal(blocked,1);
    assert.equal(player.x,2);
    if (!matches) {
        robot.approach(station);
        robot.cancel();
        assert.equal(timers.size,0,'Cancelled turn cannot trigger an action');
        tile.hidden=true;
        robot.walkTo(0,0);
        tile.hidden=false;
        finish();
        assert.equal(blocked,2,'A new obstacle stops a running route');
        assert.equal(arrivals.length,2);
    }
}

// Build a bridge using only the public movement API and the game's own rules.
const state=plankPatrol.create(plankPatrol.levels[0]);
const player={x:state.start[0],y:state.start[1],dx:0,dy:1};
const objects=()=>plankPatrol.objects(state);
const robot=RobotBoard.create({
    cols:state.width,rows:state.height,player,objects,reduced:{matches:true},
    floor:(x,y)=>plankPatrol.tile(state,x,y)!=='water',
    onArrive:target=>plankPatrol.act(state,target.id)
});
const visit=id=>robot.approach(objects().find(o=>o.id===id));
visit('flag');
assert.ok(!state.won);
visit('rack0');
assert.equal(state.held,0);
visit('span0');
assert.equal(player.x,state.bridges[0].x);
visit('flag');
assert.equal(state.won,true);
