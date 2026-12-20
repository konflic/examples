import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const read = file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const ui = read('ui.js'), finder = read('letter-finder.js');
const {levels,makeFinderBoard,finderTarget,moveFinderBlock,makePRNG} = runInNewContext([
    ui.slice(ui.indexOf('function makePRNG'),ui.indexOf('if (document.readyState')),
    read('missing-letter-levels.js'),finder.slice(0,finder.indexOf('(() =>')),
    '({levels:missingLetterLevels,makeFinderBoard,finderTarget,moveFinderBlock,makePRNG})'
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
        if(!finderTarget(b,x,y))open.add(y*b.cols+x);
    }
    for(const block of [b.switchTile,...b.blocks])assert.ok(neighbors(block.x,block.y).some(([x,y])=>open.has(y*b.cols+x)),word);
    for(const index of b.remaining){
        const block=b.blocks.find(t=>t.text===word[index]);
        assert.ok(block,word+' needs a separate block for each occurrence');
        moveFinderBlock(b,block);
        assert.equal(b.held.text,word[index]);
        assert.equal(finderTarget(b,3,0),b.switchTile);
        b.held=null;
    }
    assert.ok(b.blocks.length>=2);
}

const board=makeFinderBoard('BEE',english,random);
const [first,second]=board.blocks, count=board.blocks.length;
moveFinderBlock(board,first);
assert.equal(finderTarget(board,first.x,first.y).empty,true);
assert.equal(finderTarget(board,-1,0),undefined);
moveFinderBlock(board,second);
assert.equal(board.held,second);
assert.equal(finderTarget(board,second.x,second.y).text,first.text);
moveFinderBlock(board,finderTarget(board,5,3));
assert.equal(board.held,null);
assert.equal(board.blocks.length,count);
assert.equal(finderTarget(board,5,3).text,second.text);
assert.equal(finderTarget(board,first.x,first.y),null);
