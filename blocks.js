'use strict';

// Grid coordinates identify a cell. Drawing accepts a separate world position
// so carrying, walking and undo never have to resize or replace a block.
class Block {
    constructor(x,y,width=1,height=1) {
        this.x=x;
        this.y=y;
        this.width=width;
        this.height=height;
    }
    static at(blocks,x,y) {
        return blocks.findLast(b=>b.x===x && b.y===y);
    }
    moveTo(x,y) {
        this.x=x;
        this.y=y;
    }
    draw(view,x,y,z,paint) {
        view.box(x,y,z,this.width,this.width,this.height,paint);
    }
}

class MovingBlock extends Block {
    push(dx,dy,blocks,canEnter) {
        const x=this.x+dx, y=this.y+dy;
        if (!Number.isInteger(dx) || !Number.isInteger(dy) || Math.abs(dx)+Math.abs(dy)!==1 || !canEnter(x,y) || Block.at(blocks,x,y)) return false;
        this.moveTo(x,y);
        return true;
    }
}

class LetterBlock extends Block {
    constructor({x,y,text}) {
        super(x,y,.70,.30);
        this.text=text;
    }
    draw(view,x,y,z,paint,print) {
        super.draw(view,x,y,z,paint);
        const glyph=print(this.text.toUpperCase());
        view.surfaceImage(glyph,x,y,z+this.height,.56);
        view.frontImage(glyph,x,y+this.width/2,z+this.height/2,.24);
    }
    static enable(board,{free=false,deliveries=0}={}) {
        board.blocks=board.blocks.map(b=>new LetterBlock(b));
        if (!board.sorting) {
            for (const tile of board.tiles) if (tile!==board.slot) tile.fixed=new LetterBlock(tile);
        }
        board.racks=free ? [] : board.blocks.map(({x,y})=>({x,y,empty:true}));
        if (deliveries) {
            board.switchTile.stack=[];
            board.switchTile.reserveHeight=deliveries*board.blocks[0].height;
        }
        return board;
    }
}

// board.blocks stores loose pieces in bottom-to-top order. A platform may
// own a separate stack to keep accepted pieces out of the pickup area.
const BlockStacks = (() => {
    const rackHeight=.085;
    function stack(board,spot) {
        return spot.stack || board.blocks.filter(b=>b.x===spot.x && b.y===spot.y);
    }
    function spots(board) {
        const tops=board.blocks.filter(b=>Block.at(board.blocks,b.x,b.y)===b);
        return tops.concat(board.racks.filter(r=>!Block.at(board.blocks,r.x,r.y)));
    }
    function target(board,x,y) {
        if (x<0 || y<0 || x>=board.cols || y>=board.rows) return;
        const pad=board.switchTile;
        if (x===pad.x && y===pad.y) return pad.stack && board.held ? pad : null;
        const top=Block.at(board.blocks,x,y);
        if (top || !board.held) return top;
        return board.racks.length ? board.racks.find(r=>r.x===x && r.y===y) : {x,y,empty:true};
    }
    function move(board,spot) {
        const {x,y}=spot;
        if (board.held) {
            board.held.moveTo(x,y);
            (spot.stack || board.blocks).push(board.held);
            board.held=null;
        } else if (spot.stack) {
            board.held=spot.stack.pop() || null;
        } else {
            const block=Block.at(board.blocks,x,y);
            if (block) board.held=board.blocks.splice(board.blocks.indexOf(block),1)[0];
        }
    }
    function exchange(board,tile) {
        const owner=board.sorting ? tile : board;
        const key=board.sorting ? 'block' : 'placed';
        [board.held,owner[key]]=[owner[key],board.held];
        owner[key]?.moveTo(tile.x,tile.y);
    }
    function base(board,spot) {
        return spot.stack ? .15 : board.racks.length ? rackHeight : 0;
    }
    function topZ(board,spot) {
        return stack(board,spot).reduce((z,b)=>z+b.height,base(board,spot));
    }
    function drawStack(view,print,board,spot,paint,highlight,seam) {
        const blocks=stack(board,spot);
        const x=spot.x+.5,y=spot.y+.5;
        let z=base(board,spot);
        blocks.forEach((block,i)=>{
            const top=i===blocks.length-1;
            block.draw(view,x,y,z,top && highlight ? highlight : paint,print);
            z+=block.height;
            if (!top) view.box(x,y,z-.018,block.width+.002,block.width+.002,.018,seam);
        });
    }
    // Reserve room for the whole word from the start so the camera stays
    // fixed as the tower grows under the monitor.
    function fit(board,loose,view,screenHeight) {
        const center=screenHeight*.52;
        let top=center;
        const pad=board.switchTile;
        if (pad.stack) {
            const z=base(board,pad)+pad.reserveHeight;
            top=view.project(pad.x+.5,pad.y+.5,z)[1]-view.scale*2.15;
        }
        for (const spot of loose) {
            if (spot.empty) continue;
            const y=view.project(spot.x+.5,spot.y+.5,topZ(board,spot))[1];
            top=Math.min(top,y-view.scale*.5);
        }
        return top<6 ? (center-6)/(center-top) : 1;
    }
    // Intersect the pointer ray with the top and sides of each visible piece.
    // Always return the top block of the nearest stack, even on a side hit.
    function hit(board,view,u,v) {
        if (!view) return;
        const [gx,gy]=view.ground(u,v);
        const origin=view.project(0,0,0), up=view.project(0,0,1);
        const [ax,ay]=view.ground(u+origin[0]-up[0],v+origin[1]-up[1]);
        const dx=ax-gx,dy=ay-gy;
        let nearest=-Infinity, picked;
        for (const spot of [...spots(board),board.switchTile]) {
            if (spot.empty || (spot===board.switchTile && !spot.stack?.length)) continue;
            const x=spot.x+.5-gx, y=spot.y+.5-gy;
            let z=base(board,spot);
            for (const block of stack(board,spot)) {
                const r=block.width/2;
                const low=Math.max(z,(x-r)/dx,(y-r)/dy);
                z+=block.height;
                const high=Math.min(z,(x+r)/dx,(y+r)/dy);
                if (high>=low && high>nearest) { nearest=high; picked=spot; }
            }
        }
        return picked;
    }
    return {spots,stack,target,move,exchange,drawStack,hit,fit,topZ,rackHeight};
})();
