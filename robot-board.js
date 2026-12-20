'use strict';

// Shared grid movement for the isometric games. See robot-board.md for a small example.
const RobotBoard = (() => {
    const directions = {up:[0,-1], down:[0,1], left:[-1,0], right:[1,0]};
    const keys = {arrowup:'up', w:'up', arrowdown:'down', s:'down', arrowleft:'left', a:'left', arrowright:'right', d:'right'};
    const physicalKeys = {KeyW:'up', KeyS:'down', KeyA:'left', KeyD:'right'};
    function directionFor(event) {
        return keys[event.key.toLowerCase()] || physicalKeys[event.code];
    }

    function bindKeys({move,act,cancel,enter=false,active=()=>true}) {
        function keydown(event) {
            if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.isComposing ||
                event.target.closest('input, select, textarea, .collection-bar, [contenteditable]') || !active(event)) return;
            const direction = directionFor(event);
            if (direction) {
                event.preventDefault();
                move(direction,event);
            } else if (act && (event.code==='Space' || event.key===' ' || (enter && event.key==='Enter')) &&
                       !event.target.closest('button,summary,a')) {
                event.preventDefault();
                if (!event.repeat) act();
            }
        }
        document.addEventListener('keydown',keydown);
        function visibility() { if (document.hidden) cancel(); }
        if (cancel) {
            window.addEventListener('blur',cancel);
            document.addEventListener('visibilitychange',visibility);
        }
        return () => {
            document.removeEventListener('keydown',keydown);
            if (cancel) {
                window.removeEventListener('blur',cancel);
                document.removeEventListener('visibilitychange',visibility);
            }
        };
    }

    function create({cols,rows,player,objects=()=>[],floor=()=>true,stepMs=100,
                     reduced=matchMedia('(prefers-reduced-motion: reduce)'),
                     onChange=()=>{},onStep=()=>{},onArrive=()=>{},onBlocked=()=>{}}) {
        let timer, motion, destination;
        // An object is solid unless the game explicitly lets the robot stand on it.
        function canEnter(x,y,items=objects()) {
            return x>=0 && y>=0 && x<cols && y<rows && floor(x,y) &&
                !items.some(o=>!o.stand && !o.hidden && o.x===x && o.y===y);
        }
        function route(x,y,adjacent) {
            if (x<0 || y<0 || x>=cols || y>=rows) return null;
            const items = objects();
            const start = player.y*cols+player.x;
            const queue = [start], previous = new Map([[start,null]]);
            for (const cell of queue) {
                const cx=cell%cols, cy=Math.floor(cell/cols);
                if (Math.abs(x-cx)+Math.abs(y-cy)===(adjacent ? 1 : 0)) {
                    const steps=[];
                    for (let at=cell;at!==start;at=previous.get(at).from) steps.push(previous.get(at).direction);
                    return steps;
                }
                for (const [direction,[dx,dy]] of Object.entries(directions)) {
                    const nx=cx+dx, ny=cy+dy, next=ny*cols+nx;
                    if (previous.has(next) || !canEnter(nx,ny,items)) continue;
                    previous.set(next,{from:cell,direction});
                    queue.push(next);
                }
            }
            return null;
        }
        function cancel() {
            clearTimeout(timer);
            destination=null;
            motion=null;
        }
        function step(direction,turnOnly=false) {
            const [dx,dy] = directions[direction];
            player.dx=dx; player.dy=dy;
            const x=player.x+dx, y=player.y+dy;
            const moved=!turnOnly && canEnter(x,y);
            if (moved) {
                motion=reduced.matches ? null : {x:player.x,y:player.y,start:performance.now()};
                player.x=x; player.y=y;
                onStep();
            }
            onChange();
            return moved;
        }
        function position(now) {
            if (!motion) return player;
            const t=Math.max(0,Math.min(1,(now-motion.start)/stepMs));
            if (t===1 || reduced.matches) {
                motion=null;
                return player;
            }
            return {x:motion.x+(player.x-motion.x)*t,y:motion.y+(player.y-motion.y)*t};
        }
        function travel(x,y,target) {
            cancel();
            const adjacent=target && !target.stand;
            const steps=route(x,y,adjacent);
            if (!steps) return onBlocked();
            destination=target;
            function arrive() {
                destination=null;
                onArrive(target);
            }
            function advance() {
                while (steps.length) {
                    // Movable blocks may have changed since we planned the route.
                    if (!step(steps.pop())) {
                        cancel();
                        return onBlocked();
                    }
                    if (!reduced.matches) {
                        timer=setTimeout(advance,stepMs);
                        return;
                    }
                }
                motion=null;
                const turn=adjacent && (player.dx!==x-player.x || player.dy!==y-player.y);
                if (turn) {
                    player.dx=x-player.x; player.dy=y-player.y;
                }
                onChange();
                if (turn && !reduced.matches) timer=setTimeout(arrive,120);
                else arrive();
            }
            advance();
        }
        return {
            canEnter,position,cancel,
            move(direction,{turnOnly=false}={}) { cancel(); return step(direction,turnOnly); },
            walkTo(x,y) { travel(x,y,null); },
            approach(target) { travel(target.x,target.y,target); },
            get moving() { return Boolean(motion); },
            get destination() { return destination; }
        };
    }

    return {create,directions,directionFor,bindKeys};
})();
