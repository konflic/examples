import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const read = file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const ui = read('ui.js');
const shuffle = ui.slice(ui.indexOf('function shuffle('),ui.indexOf('if (document.readyState'));
const script = read('blocks.js')+read('numorder.js');
const {deliveryHint,BlockStacks} = runInNewContext(read('blocks.js')+read('delivery-board.js')+'\n({deliveryHint,BlockStacks})');

// Exercise the board callbacks without a canvas.
function openGame(search) {
    const elements = {sequence:{value:'up',replaceChildren(first){this.value=first.value;}},'last-number':{value:10}};
    const game = {focusBoard(){},start(board){this.board=board;}};
    runInNewContext(shuffle+script,{
        document:{getElementById:id=>elements[id]??={}},location:{search},URLSearchParams,
        Option:class{constructor(text,value){this.value=value;}},deliveryEnglish:{},performance,
        createDeliveryGame(check,place){return Object.assign(game,{check,place});},
        celebrateWin(){},showReplayDialog(title,detail,replay){game.replay=replay;}
    });
    function start(sequence,count){
        elements.sequence.value=sequence;
        elements['last-number'].value=count;
        elements.sequence.onchange?.();
        elements.setup.onsubmit({preventDefault(){}});
        return game.board;
    }
    return {start,game};
}

const {start,game}=openGame('?game=letters');
for(const [language,alphabet] of [['en','ABCDEFGHIJKLMNOPQRSTUVWXYZ'],['ru','АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ']]){
    for(const reverse of [false,true]){
        const sequence=language+(reverse?'-down':'');
        const expected=reverse?[...alphabet].reverse().join(''):alphabet;
        assert.equal(start(sequence,5).tiles.map(t=>t.text).join(''),expected.slice(0,5));
        const board=start(sequence,100);
        assert.equal(deliveryHint(board).targets[0],board.blocks[0]);
        const later=board.blocks[10];
        BlockStacks.move(board,later);
        assert.equal(deliveryHint(board).step,'return','Do not suggest a hidden row');
        BlockStacks.move(board,deliveryHint(board).targets[0]);
        assert.equal(board.tiles.map(t=>t.text).join(''),expected);
        assert.equal(new Set([...board.tiles,...board.blocks].map(t=>[t.x,t.y].join(','))).size,2*expected.length);
        const [first,second]=board.blocks;
        BlockStacks.move(board,second);
        BlockStacks.move(board,first);
        assert.equal(deliveryHint(board).step,'uncover');
        assert.equal(deliveryHint(board).targets[0],second);
        BlockStacks.move(board,second);
        game.place(board.tiles[0]);
        game.check();
        assert.equal(board.tiles[0].mark,'wrong');
        assert.equal(deliveryHint(board).targets[0],board.blocks[0]);
        game.place(board.tiles[0]);
        assert.equal(deliveryHint(board).targets[0],board.tiles[1]);
        BlockStacks.move(board,board.racks[1]);
        for(const [i,tile] of board.tiles.entries()){
            assert.equal(tile.hidden,false);
            BlockStacks.move(board,board.blocks.find(b=>b.text===expected[i]));
            game.place(tile);
            if((i+1)%10===0 || i===expected.length-1){
                assert.equal(deliveryHint(board).step,'check');
                game.check();
            }
            assert.equal(board.solved,i===expected.length-1);
        }
        game.replay();
        assert.equal(game.board.solved,false);
        assert.equal(game.board.tiles.length,expected.length);
    }
}

const numbers=openGame('');
for(const [sequence,expected] of Object.entries({up:'1,2,3',down:'3,2,1',even:'2,4,6',odd:'1,3,5',3:'3,6,9',5:'5,10,15',10:'10,20,30'})){
    assert.equal(numbers.start(sequence,3).tiles.map(t=>t.text).join(','),expected);
}
