import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const read = file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const {Block,LetterBlock,MovingBlock,BlockStacks}=runInNewContext(
    read('blocks.js')+'\n({Block,LetterBlock,MovingBlock,BlockStacks})');

const floor=(x,y)=>x>=0 && x<4 && y===0;
const crate=new MovingBlock(0,0,.77,.65);
const crates=[crate,new MovingBlock(2,0)];
assert.ok(crate instanceof Block);
assert.ok(crate.push(1,0,crates,floor));
assert.ok(!crate.push(1,0,crates,floor),'Cannot push through another crate');
assert.ok(!crate.push(0,1,crates,floor),'Cannot push into a wall');
assert.ok(!crate.push(2,0,crates,floor),'Cannot skip a square');
assert.equal(Block.at(crates,1,0),crate);

const slot={x:1,y:0};
const board=LetterBlock.enable({
    cols:5,rows:4,blocks:['A','B','Ё'].map((text,x)=>({x,y:2,text})),
    slot,tiles:[slot],held:null,placed:null,switchTile:{x:4,y:3,stand:true}
});
const [a,b,c]=board.blocks;
assert.ok(a instanceof Block);
const boxes=[],faces=[];
const view={
    box(...args){boxes.push(args);},
    surfaceImage(){},
    frontImage(glyph){faces.push(glyph);},
    project:(x,y,z)=>[x-.58*y,.34*x+.59*y-.92*z],
    ground(u,v){const y=(v-.34*u)/(.59+.34*.58);return [u+.58*y,y];}
};
const print=text=>text;
const move=spot=>BlockStacks.move(board,spot);
const dimensions=()=>boxes.at(-1).slice(3,6);
BlockStacks.drawStack(view,print,board,a);
const size=dimensions();
move(a);
board.held.draw(view,2,2,1.08,null,print);
assert.deepEqual(dimensions(),size);
BlockStacks.exchange(board,slot);
assert.equal(board.placed,a);
board.placed.draw(view,1.5,.5,.12,null,print);
assert.deepEqual(dimensions(),size);
move(b);
BlockStacks.exchange(board,slot);
assert.equal(board.held,a,'Swapping an answer must keep the original block');
assert.equal(board.placed,b);
move(c);
BlockStacks.exchange(board,slot);
move(c);
faces.length=0;
BlockStacks.drawStack(view,print,board,c);
assert.deepEqual(faces,['Ё','A','B']);
assert.deepEqual(dimensions(),size);
const top=BlockStacks.topZ(board,c);
for (const pt of [[2.5,2.5,top],[2.5,2.85,.25]]) {
    assert.equal(BlockStacks.hit(board,view,...view.project(...pt)),b,'Top and side taps select the top block');
}
for (const [i,expected] of [b,a,c].entries()) {
    move(c);
    assert.equal(board.held,expected);
    move(board.racks[i]);
}
assert.equal(board.blocks.length,3);
assert.equal(new Set(board.blocks).size,3);

// Exercise the actual Sokoban callbacks, including reuse of one crate over
// several pushes, the win condition, and undo back to the original cell.
let campaign, movePlayer, solved;
const fields={};
runInNewContext([read('blocks.js'),read('robot-board.js'),read('sokoban.js')].join('\n'),{
    document:{
        getElementById:id=>fields[id]??={getContext:()=>({})},
        addEventListener(){}
    },
    matchMedia:()=>({matches:true}),performance,requestAnimationFrame:()=>1,
    ResizeObserver:class{observe(){}},enableThreeGrid(){},
    createPuzzleCampaign(options){
        campaign=options;
        return {restart(){},update(canUndo,won){solved=won;}};
    },
    warehouseLevels:[],enableBoardDirections(canvas,move){movePlayer=move;},
    uiAudio:{robotStep(){}},celebrateWin(){}
});
campaign.loadLevel({rows:['#######','#@ $ .#','#######']});
for (const key of ['up','right','right','right']) movePlayer(key);
assert.equal(fields.moves.textContent,3);
assert.equal(fields.pushes.textContent,2);
assert.equal(solved,true);
campaign.undo();
assert.equal(solved,false);
assert.equal(fields.pushes.textContent,1);
campaign.undo();
assert.equal(fields.pushes.textContent,0);
movePlayer('right');
assert.equal(fields.pushes.textContent,1);
campaign.loadLevel({rows:['######','#@$$.#','######']});
movePlayer('right');
assert.equal(fields.moves.textContent,0);
