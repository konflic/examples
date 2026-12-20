'use strict';

function makeFinderBoard(word,alphabet,random=Math.random) {
    // Each occurrence has its own block. Keep a clear aisle down the middle.
    const sites = [[0,1],[6,1],[2,2],[4,2],[0,4],[6,4],[2,5],[4,5],
        [0,6],[6,6],[0,3],[6,3],[2,4],[4,4]];
    const extras = shuffle([...alphabet].filter(c=>!word.includes(c)),random);
    const letters = shuffle([...word,...extras.slice(0,Math.max(2,8-word.length))],random);
    return {
        cols:7, rows:7, tiles:[], switchTile:{x:3,y:0}, player:{x:3,y:3,dx:0,dy:1},
        blocks:letters.map((text,i)=>({text,x:sites[i][0],y:sites[i][1]})),
        word, remaining:shuffle(Array.from(word,(_,i)=>i),random), held:null, solved:false, busy:false
    };
}

function finderTarget(board,x,y) {
    if (x<0 || y<0 || x>=board.cols || y>=board.rows) return;
    if (x===board.switchTile.x && y===board.switchTile.y) return board.held ? board.switchTile : null;
    return board.blocks.find(b=>b.x===x && b.y===y) || (board.held ? {x,y,empty:true} : null);
}

function moveFinderBlock(board,target) {
    if (!target.empty) board.blocks.splice(board.blocks.indexOf(target),1);
    if (board.held) board.blocks.push({...board.held,x:target.x,y:target.y});
    board.held = target.empty ? null : target;
}

(() => {
    const byId = id=>document.getElementById(id);
    const monitor = byId('monitor'), secret = byId('secret'), next = byId('next');
    const language = byId('language'), picker = byId('level');
    const alphabets = {en:'ABCDEFGHIJKLMNOPQRSTUVWXYZ',ru:'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ'};
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const game = createDeliveryGame(deliver,target=>moveFinderBlock(board,target));
    const labels = {...deliveryEnglish,check:'Deliver',put:'Put down',
        hint:'Click a block, then the screen. Or face the block and press Space, then face the pad and press Space.',
        touchHint:'Tap a block, then the screen. Tap empty ground to put it down.',
        carrying:letter=>'Carrying '+letter+' · Bring '+requested()+' to the screen.'
    };
    let board,level,cleared,cargo,timer;
    const requested = ()=>board.word[board.remaining[0]];

    function drawStation(v,x,y,b) {
        const rim = ['#254958','#153549','#0c2536'], mint = ['#9effce','#51d3ae','#31b48e'];
        const center = b.wrong ? ['#ff706c','#e74451','#982c3c'] : ['#198573','#0b615a','#094c48'];
        v.box(x,y,0,1.15,1.15,.055,rim);
        v.box(x,y,.055,1.04,1.04,.05,mint);
        v.box(x,y,.105,.90,.90,.045,center);
        for (const i of [-1,1]) for (const j of [-1,1])
            v.box(x+i*.46,y+j*.46,.105,.12,.12,.08,mint);
        for (const i of [-1,0,1]) v.box(x,y+i*.17,.15,.55-Math.abs(i)*.22,.07,.015,mint);
        const [u,w] = v.project(x,y);
        monitor.style.left = u+'px';
        monitor.style.top = (w-v.scale*1.12)+'px';
        monitor.style.fontSize = Math.min(60,v.scale*.88)+'px';
    }
    function display(text,mood='') {
        monitor.firstElementChild.textContent = text;
        monitor.dataset.mood = mood;
        monitor.disabled = board.busy || board.solved;
        monitor.setAttribute('aria-label',board.solved ? 'Word complete' : 'Delivery pad · '+requested());
    }
    function prompt() {
        display(requested());
        labels.prompt = 'Find '+requested()+' and bring it to the screen.';
    }
    function feedback(letter,correct,slot) {
        const screen = monitor.getBoundingClientRect(), end = slot.getBoundingClientRect();
        cargo = document.createElement('span');
        cargo.className = correct ? 'cargo' : 'cargo wrong';
        cargo.textContent = letter;
        cargo.setAttribute('aria-hidden','true');
        cargo.style.fontSize = getComputedStyle(secret).fontSize;
        document.body.append(cargo);
        const size = cargo.getBoundingClientRect();
        const x = screen.left+(screen.width-size.width)/2, y = screen.bottom+screen.height*.38;
        cargo.style.left = x+'px';
        cargo.style.top = y+'px';
        if (reduced.matches) return;
        const dx = end.left-x, dy = end.top-y;
        cargo.animate(correct ? [
            {transform:'scale(.7)'}, {transform:'scale(1.25) rotate(-12deg)',offset:.18},
            {transform:'translate('+(dx*.5-36)+'px,'+(dy*.65)+'px) rotate(12deg) scale(1.2)',offset:.58},
            {transform:'translate('+dx+'px,'+dy+'px)'}
        ] : [0,-12,10,-7,4,0].map(x=>({transform:'translateX('+x+'px)'})),
        {duration:correct?760:430,easing:'ease-in-out',fill:'forwards'});
    }
    function deliver() {
        const block = board.held, letter = block.text, slot = secret.children[board.remaining[0]];
        const correct = letter===requested();
        board.busy = true;
        board.wrong = !correct;
        board.held = null;
        display(correct?'😄':'😢',correct?'happy':'sad');
        feedback(letter,correct,slot);
        if (correct) {
            [523,784,659,1047].forEach((pitch,j)=>setTimeout(()=>uiAudio.beep(pitch,.10,.17),j*85));
            game.update('Hooray! You found '+letter+'!');
        } else {
            uiAudio.lose();
            game.update('Oops! That’s '+letter+'. Try '+requested()+'.');
        }
        timer = setTimeout(()=>{
            cargo.remove();
            board.busy = board.wrong = false;
            if (correct) {
                slot.textContent = letter;
                slot.classList.add('found');
                board.remaining.shift();
            } else board.held = block;
            if (!board.remaining.length) {
                board.solved = true;
                display('★','happy');
                cleared.add(level);
                picker.options[level].textContent = levelName(level);
                save((level+1)%missingLetterLevels.length);
                next.hidden = false;
                game.update('You found the secret word '+board.word+'!');
                uiAudio.win();
                celebrateWin();
                next.focus({preventScroll:true});
            } else {
                prompt();
                game.update();
            }
        },correct ? (reduced.matches?300:760) : 1200);
    }
    const levelName = i=>'Word '+(i+1)+(cleared.has(i)?' ✓':'');
    const storageKey = ()=>'letter-finder-v1-'+language.value;
    function save(index) {
        const total = missingLetterLevels.length;
        byId('progress').textContent = cleared.size+' of '+total+' words found';
        players.record({cleared:cleared.size,total});
        gameStorage.setItem(storageKey(),JSON.stringify({level:index,cleared:[...cleared]}));
        gameStorage.setItem('letter-finder-language',language.value);
    }
    function start(index) {
        clearTimeout(timer);
        cargo?.remove();
        document.querySelector('.win-salute')?.remove();
        level = index;
        picker.value = String(level);
        next.hidden = true;
        const word = missingLetterLevels[level][language.value==='ru'?1:0].toUpperCase();
        board = makeFinderBoard(word,alphabets[language.value]);
        board.station = {target:finderTarget,draw:drawStation};
        secret.lang = language.value;
        secret.style.setProperty('--length',word.length);
        secret.replaceChildren(...[...word].map(()=>{
            const slot = document.createElement('span');
            slot.textContent = '?';
            return slot;
        }));
        prompt();
        game.start(board,labels);
        save(index);
    }
    function loadLanguage() {
        let saved;
        try { saved = JSON.parse(gameStorage.getItem(storageKey())); } catch { /* Start fresh. */ }
        const valid = i=>Number.isInteger(i) && i>=0 && i<missingLetterLevels.length;
        cleared = new Set(Array.isArray(saved?.cleared) ? saved.cleared.filter(valid) : []);
        picker.replaceChildren(...missingLetterLevels.map((_,i)=>new Option(levelName(i),String(i))));
        start(valid(saved?.level)?saved.level:0);
    }
    monitor.onclick = ()=>{game.focusBoard(); game.walkToPad();};
    next.onclick = ()=>{start((level+1)%missingLetterLevels.length); game.focusBoard();};
    byId('restart').onclick = ()=>{start(level); game.focusBoard();};
    picker.onchange = ()=>{start(Number(picker.value)); game.focusBoard();};
    language.onchange = ()=>{loadLanguage(); game.focusBoard();};
    const savedLanguage = gameStorage.getItem('letter-finder-language');
    language.value = savedLanguage==='ru' || (!savedLanguage && navigator.language.startsWith('ru')) ? 'ru' : 'en';
    loadLanguage();
})();
