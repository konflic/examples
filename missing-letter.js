'use strict';

function makeLetterBoard(markedWord, level, alphabet, random) {
    const letters = [...markedWord.toLowerCase()];
    const missing = letters.findIndex((letter, i) => letter !== markedWord[i]);
    const others = shuffle([...alphabet].filter(c => c !== letters[missing]), random);
    const choices = shuffle([letters[missing], ...others.slice(0, level < 30 ? 2 : 3)], random);
    return LetterBlock.enable(makeDeliveryBoard(letters, missing, choices, random));
}

(() => {
    const byId = id => document.getElementById(id);
    const language = byId('language'), picker = byId('level');
    const next = byId('next-picture'), count = missingLetterLevels.length;
    const game = createDeliveryGame(checkWord);
    const copy = {
        en: {
            ...deliveryEnglish,
            title:'Missing Letter', language:'Language', level:'Level', credits:'Picture credits', rulesTitle:'How to play',
            rules:'Look at the picture and read the word on the board. Tap a letter, then the gap, then ✓. Or face a letter block and press Space or Pick up. Carry it to the gap and face it, place it with Space, then walk onto the ✓ button to check the word. Place a loose letter on another to stack them. Pick up the top letter first. The gap holds one letter at a time.',
            progress:'Pictures solved', prompt:'Find the letter missing from the word.',
            carrying:l=>'Carry '+l+' to the gap.', ready:'Tap or walk onto ✓ to check the word.',
            retry:'Try another letter. Bring it to the gap to swap.', correct:'Correct!', next:'Next picture', complete:'You completed every picture!', again:'Play again', backToBoard:'Back to board',
            alphabet:'abcdefghijklmnopqrstuvwxyz'
        },
        ru: {
            title:'Пропущенная буква', language:'Язык', level:'Уровень', credits:'Иллюстрации', rulesTitle:'Как играть',
            rules:'Посмотри на картинку и прочитай слово на поле. Нажми на букву, затем на пропуск и на ✓. Или повернись к кубику с буквой и нажми пробел или «Взять». Встань лицом к пропуску, поставь кубик пробелом и встань на кнопку с галочкой, чтобы проверить слово. Ставь кубики друг на друга и снимай их сверху. В пропуск помещается одна буква.',
            hint:'Нажми на кубик или используй стрелки и пробел.', touchHint:'Нажми на букву, затем на пропуск и на ✓.',
            help:'Подсказка', guide:{
                pick:'Выбери кубик со стрелкой.',
                place:'Нажми на пропуск со стрелкой, чтобы поставить букву.',
                check:'Нажми на ✓, чтобы проверить слово.'
            },
            progress:'Решено', prompt:'Найди букву, которой не хватает в слове.',
            take:'Взять', stack:'Поставить сверху', put:'Поставить', back:'Вернуть', swap:'Взять взамен', use:'Взять / поставить', blank:'пропуск',
            carrying:l=>'Поднеси '+l+' к пропуску.', ready:'Нажми на ✓ или встань на неё, чтобы проверить слово.', check:'Кнопка проверки',
            retry:'Попробуй другую букву. Принеси её к пропуску.', correct:'Верно!', next:'Дальше', complete:'Все картинки разгаданы!', again:'Играть снова', backToBoard:'Вернуться к полю',
            controls:'Движение робота', directions:['Вверх','Влево','Вниз','Вправо'], space:'Пробел', robot:'Робот', blocks:'Кубики', position:(x,y)=>'столбец '+x+', строка '+y,
            alphabet:'абвгдеёжзийклмнопрстуфхцчшщъыьэюя'
        }
    };
    let lang, labels, level, cleared, following;
    const validLevel = n => Number.isInteger(n) && n >= 0 && n < count;
    const storageKey = () => 'missing-letter-v1-' + lang;
    function save(resumeAt) {
        players.record({cleared: cleared.size, total: count});
        try { gameStorage.setItem(storageKey(), JSON.stringify({level:resumeAt,cleared:[...cleared]})); }
        catch { /* Play still works without storage. */ }
    }
    function levelName(i) { return labels.level+' '+(i+1)+(cleared.has(i) ? ' ✓' : ''); }
    function progress() { byId('progress').textContent = labels.progress+' · '+cleared.size+' / '+count; }
    function checkWord(board) {
        if (!board.solved) return;
        const finished = !cleared.has(level) && cleared.size+1 === count;
        cleared.add(level);
        picker.options[level].textContent = levelName(level);
        progress();
        following = (level+1)%count;
        if (cleared.size<count) while (cleared.has(following)) following = (following+1)%count;
        save(following);
        celebrateWin();
        if (finished) {
            showReplayDialog(labels.complete, byId('progress').textContent, nextPicture, labels.again, labels.backToBoard);
            return labels.complete;
        }
        next.textContent = labels.next;
        next.hidden = false;
        next.focus({preventScroll:true});
        return labels.correct+' '+board.tiles.map(t=>t.text).join('').toUpperCase();
    }
    function showLevel(index) {
        level = index;
        picker.value = String(index);
        const pair = missingLetterLevels[index], marked = pair[lang==='ru' ? 1 : 0];
        const random = makePRNG((index+1)*317+(lang==='ru' ? 83 : 0));
        const board = makeLetterBoard(marked,index,labels.alphabet,random);
        const image = byId('picture-clue');
        image.alt = marked.toLowerCase();
        image.src = 'pictures/mystery/'+pair[0].toLowerCase()+'.webp';
        save(index);
        next.hidden = true;
        game.start(board,labels);
    }
    function setLanguage(value) {
        lang = value==='ru' ? 'ru' : 'en';
        labels = copy[lang];
        let saved;
        try {
            saved = JSON.parse(gameStorage.getItem(storageKey()));
            gameStorage.setItem('missing-letter-language',lang);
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
        byId('interact').querySelector('kbd').textContent = labels.space;
        picker.replaceChildren(...missingLetterLevels.map((_,i)=>new Option(levelName(i),String(i))));
        progress();
        showLevel(validLevel(saved?.level) ? saved.level : 0);
    }
    language.onchange = () => { setLanguage(language.value); game.focusBoard(); };
    picker.onchange = () => { showLevel(Number(picker.value)); game.focusBoard(); };
    function nextPicture() { showLevel(following); game.focusBoard(); }
    next.onclick = nextPicture;
    let initial = navigator.language.startsWith('ru') ? 'ru' : 'en';
    try { initial = gameStorage.getItem('missing-letter-language') || initial; } catch { /* Use browser language. */ }
    setLanguage(initial);
})();
