# Building a grid robot game

Load `ui.js`, `isometric-board.js`, and `robot-board.js` in that order before your game script. These are plain browser scripts and work offline. For another carry-and-check puzzle, also load `delivery-board.js` and use `createDeliveryGame` as in `pattern-detective.js`. For different rules, use `RobotBoard.create` directly as in `board-adventures.js`.

## Choose how the robot uses an object

| Object | Definition | What `robot.approach(object)` does |
| --- | --- | --- |
| A letter, rack or delivery station | `{x:3, y:0}` | Stops on a neighboring square and turns to face it |
| A check pad, bridge post or flag | `{x:4, y:3, stand:true}` | Walks onto the square |
| Open ground | No object | Use `robot.walkTo(x,y)` to move without activating anything |

Return all current objects from `objects()`. Hidden objects do not block movement. A floor predicate can exclude terrain such as water. Manual movement and pathfinding use the same bounds, floor and object checks. Only the game decides what a successful interaction does.

## Minimal example

This example uses a canvas with ID `board` and a button with ID `deliver`. Click the button to approach the platform or use arrows and Space to deliver manually.

```js
const canvas = document.getElementById('board');
const player = {x:1, y:2, dx:0, dy:1};
const platform = {x:3, y:0};
let frame = 0;
const robot = RobotBoard.create({
    cols:5, rows:4, player,
    objects:()=>[platform],
    onChange:redraw,
    onStep:()=>uiAudio.robotStep(),
    onArrive(target) {
        if (target===platform) deliver();
    }
});
function deliver() {
    robot.cancel();
    if (player.x+player.dx===platform.x && player.y+player.dy===platform.y) uiAudio.success();
}
function redraw() {
    if (!frame) frame=requestAnimationFrame(draw);
}
function draw(now) {
    frame=0;
    const view=isometricBoard(canvas,5,4,2.5,2);
    if (!view) return;
    view.box(2.5,2,-.2,5,4,.2,['#91aaa8','#627c80','#445c61']);
    view.box(platform.x+.5,platform.y+.5,0,.9,.9,.15,['#50bd95','#398369','#285749']);
    const {x,y}=robot.position(now);
    drawBoardRobot(view,x+.5,y+.5,[player.dx,player.dy]);
    view.finish?.();
    if (robot.moving) redraw();
}
RobotBoard.bindKeys({move:robot.move, act:deliver, cancel:robot.cancel});
enableBoardDirections(canvas,robot.move);
document.getElementById('deliver').onclick=()=>robot.approach(platform);
new ResizeObserver(redraw).observe(canvas);
enableThreeGrid(canvas,redraw);
redraw();
```

## Input and timing

- Coordinates start at zero. Use `player` for game rules and `robot.position(now)` for drawing between cells. Reduced motion skips the animation.
- `robot.move(direction)` cancels a route, faces the direction and returns whether the robot moved. Pass `{turnOnly:true}` as the second argument to turn in place.
- `onArrive` runs once after a successful route. It receives the object for `approach` or `null` for a ground trip. A manual step calls `onStep` and returns directly. Use `onBlocked` for unreachable routes.
- Cancel the old robot before restarting, undoing or replacing a level. Bind controls once per page. The function returned by `bindKeys` removes its listeners.
- Sokoban and Labyrinth share direction mapping with the other games. Crate pushes and maze gates stay in their individual rules.

Run `node --test tests/*.mjs` after changing movement. The library tests exercise both animation modes, obstacles, approach distances, cancellation and a complete bridge crossing.
