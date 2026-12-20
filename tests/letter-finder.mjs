import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const read = file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const ui = read('ui.js'), finder = read('letter-finder.js');
const {levels,makeFinderBoard,BlockStacks,LetterBlock,makePRNG} = runInNewContext([
    ui.slice(ui.indexOf('function makePRNG'),ui.indexOf('if (document.readyState')),
    read('blocks.js'),read('missing-letter-levels.js'),finder.slice(0,finder.indexOf('(() =>')),
    '({levels:missingLetterLevels,makeFinderBoard,BlockStacks,LetterBlock,makePRNG})'
].join('\n'));

const english='ABCDEFGHIJKLMNOPQRSTUVWXYZ', russian='АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ';
const random=makePRNG(42);
for(const pair of levels) for(const [i,alphabet] of [english,russian].entries()){
    const word=pair[i].toUpperCase(), b=makeFinderBoard(word,alphabet,random);
    assert.equal(new Set(b.remaining).size,word.length);
    assert.equal(new Set(b.blocks.map(t=>t.x+','+t.y)).size,b.blocks.length);
    assert.ok(b.blocks.every(t=>alphabet.includes(t.text)));
    // Both the platform and every letter need an open approach from the start.
    const open=new Set([b.player.y*b.cols+b.player.x]);
    const neighbors=(x,y)=>[[x-1,y],[x+1,y],[x,y-1],[x,y+1]]
        .filter(([a,bY])=>a>=0 && a<b.cols && bY>=0 && bY<b.rows);
    for(const n of open) for(const [x,y] of neighbors(n%b.cols,Math.floor(n/b.cols))){
        if(x===b.switchTile.x && y===b.switchTile.y)continue;
        if(!BlockStacks.target(b,x,y))open.add(y*b.cols+x);
    }
    for(const block of [b.switchTile,...b.blocks])assert.ok(neighbors(block.x,block.y).some(([x,y])=>open.has(y*b.cols+x)),word);
    for(const index of b.remaining){
        const block=b.blocks.find(t=>t.text===word[index]);
        assert.ok(block,word+' needs a separate block for each occurrence');
        BlockStacks.move(b,block);
        assert.equal(b.held.text,word[index]);
        assert.equal(BlockStacks.target(b,3,0),b.switchTile);
        assert.ok(b.held instanceof LetterBlock);
        BlockStacks.deliver(b);
        assert.equal(b.switchTile.block,block);
        assert.equal(BlockStacks.stack(b,b.switchTile).length,1);
        assert.equal(BlockStacks.target(b,3,0),null);
        assert.equal(b.held,null);
    }
    assert.ok(b.blocks.length>=2);
}

const board=makeFinderBoard('BEE',english,random);
const [first,second]=board.blocks, count=board.blocks.length;
BlockStacks.move(board,first);
assert.equal(BlockStacks.target(board,first.x,first.y).empty,true);
assert.equal(BlockStacks.target(board,-1,0),undefined);
BlockStacks.move(board,second);
assert.equal(board.held,null);
assert.equal(BlockStacks.target(board,second.x,second.y),first);
assert.equal(BlockStacks.stack(board,second).length,2);
BlockStacks.move(board,second);
assert.equal(board.held,first);
assert.equal(BlockStacks.target(board,second.x,second.y),second);
BlockStacks.move(board,BlockStacks.target(board,5,3));
assert.equal(board.held,null);
assert.equal(board.blocks.length,count);
assert.equal(BlockStacks.target(board,5,3),first);
BlockStacks.move(board,first);
BlockStacks.deliver(board);
BlockStacks.move(board,second);
const reject=BlockStacks.deliver(board);
assert.equal(board.switchTile.block,second);
assert.equal(BlockStacks.stack(board,board.switchTile).length,1);
reject();
assert.equal(board.held,second);
assert.equal(board.switchTile.block,first);
assert.equal(BlockStacks.stack(board,board.switchTile).length,1);
