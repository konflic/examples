'use strict';

(() => {
    const byId = id => document.getElementById(id);
    const language = byId('language'), picker = byId('level'), field = byId('playfield');
    const action = byId('interact'), next = byId('next-picture');
    const instruction = byId('instruction'), count = missingLetterLevels.length;
    const scene = createLetterBoardView(field);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const directions = {up:[0,-1], down:[0,1], left:[-1,0], right:[1,0]};
    const keys = {arrowup:'up', w:'up', arrowdown:'down', s:'down', arrowleft:'left', a:'left', arrowright:'right', d:'right'};
    const physicalKeys = {KeyW:'up', KeyS:'down', KeyA:'left', KeyD:'right'};
    const copy = {
        en: {
            title:'Missing Letter', language:'Language', level:'Level', credits:'Picture credits', rulesTitle:'How to play',
            rules:'Look at the picture and read the word on the board. Move next to a letter block and press Space or Pick up. Carry it next to the gap, place it with Space, then walk onto the ✓ button to check the word. You can swap letters before checking.',
            hint:'Arrows or WASD to move · Space to pick up or place', touchHint:'Swipe or use the arrows to move. Tap the action to pick up or place.',
            progress:'Pictures solved', prompt:'Find the letter missing from the word.',
            take:'Pick up', put:'Place', back:'Return', swap:'Swap for', use:'Pick up / place', blank:'blank',
            carrying:l=>'Carry '+l+' to the gap.', ready:'Walk onto the green ✓ button to check the word.', check:'Check button',
            retry:'Try another letter. Bring it to the gap to swap.', correct:'Correct!', next:'Next picture', complete:'You completed every picture!', again:'Play again',
            controls:'Move the robot', directions:['Up','Left','Down','Right'], space:'Space', robot:'Robot', blocks:'Letter blocks', position:(x,y)=>'column '+x+', row '+y,
            alphabet:'abcdefghijklmnopqrstuvwxyz'
        },
        ru: {
            title:'Пропущенная буква', language:'Язык', level:'Уровень', credits:'Иллюстрации', rulesTitle:'Как играть',
            rules:'Посмотри на картинку и прочитай слово на поле. Подойди к кубику с буквой и нажми пробел или «Взять». Поднеси кубик к пропуску, поставь его пробелом и встань на кнопку с галочкой, чтобы проверить слово. Букву можно заменить.',
            hint:'Стрелки или WASD — ходить · Пробел — взять или поставить', touchHint:'Ходи стрелками или свайпами. Кнопкой действия можно взять или поставить букву.',
            progress:'Решено', prompt:'Найди букву, которой не хватает в слове.',
            take:'Взять', put:'Поставить', back:'Вернуть', swap:'Взять взамен', use:'Взять / поставить', blank:'пропуск',
            carrying:l=>'Поднеси '+l+' к пропуску.', ready:'Встань на зелёную кнопку с галочкой, чтобы проверить слово.', check:'Кнопка проверки',
            retry:'Попробуй другую букву. Принеси её к пропуску.', correct:'Верно!', next:'Дальше', complete:'Все картинки разгаданы!', again:'Играть снова',
            controls:'Движение робота', directions:['Вверх','Влево','Вниз','Вправо'], space:'Пробел', robot:'Робот', blocks:'Кубики', position:(x,y)=>'столбец '+x+', строка '+y,
            alphabet:'абвгдеёжзийклмнопрстуфхцчшщъыьэюя'
        }
    };
    let lang, labels, level, cleared, board, motion, frame = 0, following;
    const validLevel = n => Number.isInteger(n) && n >= 0 && n < count;
    const storageKey = () => 'missing-letter-v1-' + lang;
    function save(resumeAt) {
        try { localStorage.setItem(storageKey(), JSON.stringify({level:resumeAt,cleared:[...cleared]})); }
        catch { /* Play still works without storage. */ }
    }
    function levelName(i) { return labels.level+' '+(i+1)+(cleared.has(i) ? ' ✓' : ''); }
    function progress() { byId('progress').textContent = labels.progress+' · '+cleared.size+' / '+count; }
    function draw(now) {
        frame = 0;
        const p = board.player;
        let x = p.x, y = p.y;
        if (motion) {
            const t = Math.min(1,(now-motion.start)/100);
            x = motion.x+(p.x-motion.x)*t; y = motion.y+(p.y-motion.y)*t;
            if (t < 1) redraw(); else motion = null;
        }
        scene.draw(board,x,y);
    }
    function redraw() { if (!frame) frame = requestAnimationFrame(draw); }

    function update(message) {
        const {player,slot,held,placed,solved} = board;
        const target = nearbyLetterTile(board);
        let verb = labels.use, letter = '';
        if (target === slot) {
            verb = held ? labels.put : labels.take;
            letter = (held || placed).letter;
        } else if (target) {
            verb = held === target ? labels.back : held ? labels.swap : labels.take;
            letter = target.letter;
        }
        byId('action-label').textContent = (verb+' '+letter.toUpperCase()).trim();
        action.disabled = !target || solved;
        byId('directions').hidden = solved;
        byId('controls-hint').hidden = solved;
        action.hidden = solved;
        next.hidden = !solved;
        instruction.textContent = message || (held ? labels.carrying(held.letter.toUpperCase()) :
            board.wrong ? labels.retry : placed ? labels.ready : labels.prompt);
        const position = t => labels.position(t.x+1,t.y+1);
        field.setAttribute('aria-label',labels.robot+' · '+position(player));
        const spelled = board.word.map(t=>t===slot ? placed?.letter || labels.blank : t.letter);
        byId('board-description').textContent = spelled.join(', ')+'. '+labels.blank+' · '+position(slot)+'. '+
            labels.check+' · '+position(board.switchTile)+'. '+labels.blocks+' · '+board.blocks.filter(b=>b!==held && b!==placed).map(b=>b.letter+' · '+position(b)).join('. ');
        redraw();
    }
    function move(direction) {
        if (board.solved) return;
        const p = board.player, [dx,dy] = directions[direction];
        p.dx = dx; p.dy = dy;
        const x = p.x+dx, y = p.y+dy;
        const occupied = tile => tile.x===x && tile.y===y;
        if (x>=0 && x<board.cols && y>=0 && y<board.rows && !board.word.some(occupied) && !board.blocks.some(occupied)) {
            motion = reduced.matches ? null : {x:p.x,y:p.y,start:performance.now()};
            p.x = x; p.y = y;
            uiAudio.robotStep(Boolean(board.held));
            if (x===board.switchTile.x && y===board.switchTile.y && board.placed && !board.wrong) {
                checkWord();
                return;
            }
        }
        update();
    }
    function interact() {
        if (board.solved) return;
        const target = nearbyLetterTile(board);
        if (!target) return;
        if (target === board.slot) {
            if (board.held) {
                board.placed = board.held;
                board.held = null;
            } else {
                board.held = board.placed;
                board.placed = null;
            }
            board.wrong = false;
        } else {
            // A swapped block returns to its own rack.
            board.held = target === board.held ? null : target;
        }
        update();
    }
    function checkWord() {
        if (board.placed.letter !== board.slot.letter) {
            board.wrong = true;
            uiAudio.error();
            update(labels.retry);
            field.focus({preventScroll:true});
            return;
        }
        board.solved = true;
        const finished = !cleared.has(level) && cleared.size+1 === count;
        cleared.add(level);
        picker.options[level].textContent = levelName(level);
        progress();
        following = (level+1)%count;
        if (cleared.size<count) while (cleared.has(following)) following = (following+1)%count;
        save(following);
        next.textContent = finished ? labels.again : labels.next;
        update(finished ? labels.complete : labels.correct+' '+board.word.map(t=>t.letter).join('').toUpperCase());
        next.focus({preventScroll:true});
        uiAudio.success();
        celebrateWin(finished ? labels.complete : '');
    }
    function showLevel(index) {
        level = index;
        picker.value = String(index);
        const pair = missingLetterLevels[index], marked = pair[lang==='ru' ? 1 : 0];
        const random = makePRNG((index+1)*317+(lang==='ru' ? 83 : 0));
        motion = null;
        board = makeLetterBoard(marked,index,labels.alphabet,random);
        const image = byId('picture-clue');
        image.alt = marked.toLowerCase();
        image.src = 'pictures/mystery/'+pair[0].toLowerCase()+'.webp';
        save(index);
        update();
    }
    const coarse = matchMedia('(pointer: coarse)');
    function showHint() { byId('controls-hint').textContent = coarse.matches ? labels.touchHint : labels.hint; }
    function setLanguage(value) {
        lang = value==='ru' ? 'ru' : 'en';
        labels = copy[lang];
        let saved;
        try {
            saved = JSON.parse(localStorage.getItem(storageKey()));
            localStorage.setItem('missing-letter-language',lang);
        } catch { /* Start a fresh session. */ }
        cleared = new Set(Array.isArray(saved?.cleared) ? saved.cleared.filter(validLevel) : []);
        document.documentElement.lang = language.value = lang;
        document.title = byId('game-title').textContent = labels.title;
        const title = document.querySelector('.collection-location');
        if (title) title.textContent = labels.title;
        byId('language-label').textContent = labels.language;
        byId('level-label').textContent = labels.level;
        byId('credits').textContent = labels.credits;
        byId('rules-title').textContent = labels.rulesTitle;
        byId('letter-rules').textContent = labels.rules;
        byId('directions').setAttribute('aria-label',labels.controls);
        byId('directions').querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-label',labels.directions[i]));
        action.querySelector('kbd').textContent = labels.space;
        picker.replaceChildren(...missingLetterLevels.map((_,i)=>new Option(levelName(i),String(i))));
        showHint(); progress();
        showLevel(validLevel(saved?.level) ? saved.level : 0);
    }
    function focusBoard() {
        const menu = byId('game-menu');
        if (menu?.matches(':popover-open')) menu.hidePopover();
        field.focus({preventScroll:true});
    }
    language.onchange = () => { setLanguage(language.value); focusBoard(); };
    picker.onchange = () => { showLevel(Number(picker.value)); focusBoard(); };
    action.onclick = () => { interact(); focusBoard(); };
    next.onclick = () => { showLevel(following); focusBoard(); };
    document.addEventListener('keydown', e => {
        if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.isComposing ||
            e.target.closest('input, select, textarea, .collection-bar')) return;
        const direction = keys[e.key.toLowerCase()] || physicalKeys[e.code];
        if (direction) { e.preventDefault(); move(direction); }
        else if (e.code==='Space' || e.key===' ') {
            if (e.target.closest('button,summary,a')) return;
            e.preventDefault();
            if (!e.repeat) interact();
        }
    });
    let initial = navigator.language.startsWith('ru') ? 'ru' : 'en';
    try { initial = localStorage.getItem('missing-letter-language') || initial; } catch { /* Use browser language. */ }
    setLanguage(initial);
    coarse.addEventListener('change',showHint);
    enableBoardDirections(field,move);
    new ResizeObserver(redraw).observe(field);
    enableThreeGrid(field,redraw);
})();
