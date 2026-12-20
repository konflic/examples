'use strict';

const alphabets = {
    en:'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    ru:'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ'
};

function orderSymbols(count, sequence) {
    const [language,direction] = sequence.split('-');
    if (alphabets[language]) {
        const letters = [...alphabets[language]];
        if (direction==='down') letters.reverse();
        return letters.slice(0,count);
    }
    function numberAt(i) {
        if (sequence === 'down') return String(count - i);
        if (sequence === 'odd') return String(2 * i + 1);
        if (sequence === 'even') return String(2 * i + 2);
        return String((i + 1) * (Number(sequence) || 1));
    }
    return Array.from({length:count},(_,i)=>numberAt(i));
}

function makeOrderBoard(symbols) {
    const count = symbols.length;
    const lineWidth = Math.min(count,10), lines = Math.ceil(count/10);
    const cols = Math.max(5,lineWidth+1,Math.ceil(Math.sqrt(count*3)));
    const tiles = symbols.map((text,i)=>({
        x:i%10, y:Math.floor(i/10)*2, text, block:null, mark:null, hidden:i>=10
    }));
    // Leave the last column and every odd row open, giving each tile an approach square.
    const sites = [];
    let rows = 0;
    while (sites.length<Math.ceil(count*1.35)) {
        const first = rows<lines*2 ? lineWidth : 0;
        for (let x=first;x<cols-1;x++) sites.push({x,y:rows});
        rows += 2;
    }
    const positions = shuffle(sites).slice(0,count);
    if (count>1 && positions.every((p,i)=>!i || p.y*cols+p.x>positions[i-1].y*cols+positions[i-1].x)) {
        [positions[0],positions[1]] = [positions[1],positions[0]];
    }
    const blocks = positions.map((p,i)=>({...p,text:symbols[i]}));
    return {cols, rows, tiles, blocks, slot:tiles[0], switchTile:{x:cols-1,y:rows-1,stand:true},
        player:{x:Math.min(cols-1,lineWidth),y:1,dx:0,dy:1}, held:null, placed:null,
        rowStart:0, sorting:true, canConfirm:false, solved:false, camera:'overview'};
}

(() => {
    const byId = id=>document.getElementById(id);
    const last = byId('last-number'), camera = byId('camera');
    const sequence = byId('sequence');
    const letters = new URLSearchParams(location.search).get('game')==='letters';
    function updateLimit() {
        const limit = alphabets[sequence.value.split('-')[0]].length;
        if (Number(last.value)>limit) last.value = limit;
        last.max = limit;
        byId('count-label').textContent = 'Number of tiles (1–'+limit+')';
    }
    if (letters) {
        document.title = byId('game-title').textContent = 'Letter Order';
        byId('stack-rule').hidden = false;
        const other = byId('other-order');
        other.href = 'numorder.html';
        other.textContent = 'Play Number Order';
        sequence.replaceChildren(
            new Option('English · A–Z','en'), new Option('English · Z–A','en-down'),
            new Option('Russian · А–Я','ru'), new Option('Russian · Я–А','ru-down')
        );
        sequence.onchange = updateLimit;
        updateLimit();
    }
    const unit = letters ? 'letter' : 'number';
    const game = createDeliveryGame(checkRow,placeTile);
    let board;
    const labels = {...deliveryEnglish,
        blocks:'Loose '+unit+'s', blank:'empty space', check:'Check row',
        hint:'Tap a tile to walk to it, or use arrows / WASD and Space.',
        touchHint:'Tap a '+unit+', then a space. Tap ✓ to send the robot to check.',
        carrying:n=>'Carrying '+n+'. Choose a space in this row.'
    };
    function activeRow() { return board.tiles.slice(board.rowStart,board.rowStart+10); }
    function rowPrompt() {
        const row = activeRow();
        byId('row-range').textContent = 'Row '+row[0].text+'–'+row[row.length-1].text;
        board.slot = row.find(t=>t.mark==='wrong') || row.find(t=>!t.block);
        board.canConfirm = row.some(t=>t.block && t.mark!=='correct');
        labels.prompt = board.slot ? 'Find '+board.slot.text+' for the highlighted space.' :
            'Tap or walk onto ✓ to check the row.';
    }
    function start() {
        board = makeOrderBoard(orderSymbols(Number(last.value),sequence.value));
        if (letters) LetterBlock.enable(board);
        board.sequence = sequence.value;
        board.camera = camera.value;
        rowPrompt();
        game.start(board,labels);
    }
    function placeTile(tile) {
        if (letters) BlockStacks.exchange(board,tile);
        else {
            const previous = tile.block;
            tile.block = board.held;
            if (tile.block) tile.block.onTile = true;
            if (previous) previous.onTile = false;
            board.held = previous;
        }
        tile.mark = null;
        board.wrong = false;
        rowPrompt();
    }
    function checkRow() {
        const row = activeRow();
        for (const tile of row) {
            if (tile.block) tile.mark = tile.block.text===tile.text ? 'correct' : 'wrong';
        }
        board.wrong = row.some(t=>t.mark==='wrong');
        board.checkedAt = board.wrong ? performance.now() : undefined;
        rowPrompt();
        if (board.wrong) return 'Swap the × tiles. Find '+board.slot.text+' first.';
        if (row.some(t=>!t.block)) return '✓ tiles are locked in. '+labels.prompt;
        board.rowStart += row.length;
        if (board.rowStart===board.tiles.length) {
            board.solved = true;
            celebrateWin();
            const message = 'Every '+unit+' is in order!';
            showReplayDialog(message, 'You placed '+board.tiles.length+' '+unit+
                (board.tiles.length===1 ? '.' : 's.'), () => {
                sequence.value = board.sequence;
                if (letters) updateLimit();
                last.value = board.tiles.length;
                start();
                game.focusBoard();
            });
            return message;
        }
        activeRow().forEach(t=>{ t.hidden=false; });
        rowPrompt();
        return labels.prompt;
    }
    byId('setup').onsubmit = event=>{ event.preventDefault(); start(); game.focusBoard(); };
    camera.onchange = ()=>{ board.camera=camera.value; game.redraw(); game.focusBoard(); };
    start();
})();
