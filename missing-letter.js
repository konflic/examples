'use strict';

(() => {
    const byId = id => document.getElementById(id);
    const language = byId('language'), picker = byId('level'), field = byId('playfield');
    const bank = byId('letters'), spelling = byId('spelling'), instruction = byId('instruction');
    const count = missingLetterLevels.length;
    const copy = {
        en: {
            title: 'Missing Letter', language: 'Language', level: 'Level', credits: 'Picture credits',
            progress: 'Pictures solved', prompt: 'Choose the missing letter.', retry: 'Try another letter.',
            correct: 'Correct!', next: 'Next picture →', complete: 'You completed every picture!', again: 'Play again',
            blank: 'blank', letters: 'Letter choices', alphabet: 'abcdefghijklmnopqrstuvwxyz'
        },
        ru: {
            title: 'Пропущенная буква', language: 'Язык', level: 'Уровень', credits: 'Иллюстрации',
            progress: 'Решено', prompt: 'Выбери пропущенную букву.', retry: 'Попробуй другую букву.',
            correct: 'Верно!', next: 'Дальше →', complete: 'Все картинки разгаданы!', again: 'Играть снова',
            blank: 'пропуск', letters: 'Буквы на выбор', alphabet: 'абвгдеёжзийклмнопрстуфхцчшщъыьэюя'
        }
    };
    let lang, labels, level, cleared, answer, word, solved;
    const validLevel = n => Number.isInteger(n) && n >= 0 && n < count;
    const storageKey = () => 'missing-letter-v1-' + lang;

    function save(resumeAt) {
        try {
            localStorage.setItem(storageKey(), JSON.stringify({level:resumeAt, cleared:[...cleared]}));
        } catch { /* Play still works without storage. */ }
    }
    function levelName(i) { return labels.level + ' ' + (i + 1) + (cleared.has(i) ? ' ✓' : ''); }
    function showProgress() { byId('progress').textContent = labels.progress + ' · ' + cleared.size + ' / ' + count; }
    function showWord() {
        const marked = missingLetterLevels[level][lang === 'ru' ? 1 : 0];
        word = marked.toLowerCase();
        const hole = [...marked].findIndex(c => c !== c.toLowerCase());
        answer = word[hole];
        const slot = document.createElement('span');
        slot.id = 'blank';
        slot.textContent = solved ? answer : '?';
        slot.classList.toggle('filled', solved);
        spelling.replaceChildren(word.slice(0, hole), slot, word.slice(hole + 1));
        spelling.setAttribute('aria-label', solved ? word : [...word].map((c,i) => i === hole ? labels.blank : c).join(', '));
    }
    function choose(letter) {
        const button = [...bank.children].find(b => b.dataset.letter === letter);
        if (solved || !button || button.disabled) return;
        if (letter !== answer) {
            button.disabled = true;
            instruction.textContent = labels.retry;
            return;
        }
        solved = true;
        const finished = !cleared.has(level) && cleared.size + 1 === count;
        cleared.add(level);
        picker.options[level].textContent = levelName(level);
        showProgress();
        showWord();
        let next = (level + 1) % count;
        if (cleared.size < count) while (cleared.has(next)) next = (next + 1) % count;
        save(next);
        instruction.textContent = finished ? labels.complete : labels.correct;
        const advance = document.createElement('button');
        advance.type = 'button';
        advance.className = 'ui-primary';
        advance.textContent = finished ? labels.again : labels.next;
        advance.onclick = () => { showLevel(next); field.focus({preventScroll:true}); };
        bank.replaceChildren(advance);
        advance.focus({preventScroll:true});
        celebrateWin(finished ? labels.complete : '');
    }
    function showLevel(index) {
        level = index;
        solved = false;
        picker.value = String(index);
        showWord();
        const image = byId('picture-clue');
        image.alt = word;
        image.src = 'pictures/mystery/' + missingLetterLevels[level][0].toLowerCase() + '.webp';
        instruction.textContent = labels.prompt;
        bank.replaceChildren();
        const random = makePRNG((level + 1) * 317 + (lang === 'ru' ? 83 : 0));
        const pool = shuffle([...labels.alphabet].filter(c => c !== answer), random);
        const choices = shuffle([answer, ...pool.slice(0, level < 30 ? 2 : 3)], random);
        for (const letter of choices) {
            const button = document.createElement('button');
            button.type = 'button';
            button.dataset.letter = button.textContent = letter;
            button.draggable = true;
            button.onclick = () => choose(letter);
            bank.append(button);
        }
        save(index);
    }
    function setLanguage(value) {
        lang = value === 'ru' ? 'ru' : 'en';
        labels = copy[lang];
        let saved;
        try {
            saved = JSON.parse(localStorage.getItem(storageKey()));
            localStorage.setItem('missing-letter-language', lang);
        } catch { /* Start a fresh session. */ }
        cleared = new Set(Array.isArray(saved?.cleared) ? saved.cleared.filter(validLevel) : []);
        document.documentElement.lang = language.value = lang;
        document.title = byId('game-title').textContent = labels.title;
        const title = document.querySelector('.collection-location');
        if (title) title.textContent = labels.title;
        byId('language-label').textContent = labels.language;
        byId('level-label').textContent = labels.level;
        byId('credits').textContent = labels.credits;
        bank.setAttribute('aria-label', labels.letters);
        picker.replaceChildren(...missingLetterLevels.map((_, i) => new Option(levelName(i), String(i))));
        showProgress();
        showLevel(validLevel(saved?.level) ? saved.level : 0);
    }
    bank.addEventListener('dragstart', event => {
        if (!event.target.dataset.letter || event.target.disabled) return;
        event.dataTransfer.setData('text/plain', event.target.dataset.letter);
        event.dataTransfer.effectAllowed = 'copy';
        spelling.classList.add('receiving');
    });
    bank.addEventListener('dragend', () => spelling.classList.remove('receiving'));
    spelling.addEventListener('dragover', event => {
        if (event.target.id === 'blank' && !solved) event.preventDefault();
    });
    spelling.addEventListener('drop', event => {
        if (event.target.id !== 'blank') return;
        event.preventDefault();
        spelling.classList.remove('receiving');
        choose(event.dataTransfer.getData('text/plain'));
    });
    function returnToField() {
        const menu = document.getElementById('game-menu');
        if (menu.matches(':popover-open')) menu.hidePopover();
        field.focus({preventScroll:true});
    }
    language.onchange = () => { setLanguage(language.value); returnToField(); };
    picker.onchange = () => { showLevel(Number(picker.value)); returnToField(); };
    document.addEventListener('keydown', event => {
        if (event.altKey || event.ctrlKey || event.metaKey || event.repeat || event.isComposing ||
            event.target.closest('.collection-bar, input, select, textarea')) return;
        if (event.key.length === 1 && labels.alphabet.includes(event.key.toLowerCase())) {
            event.preventDefault();
            choose(event.key.toLowerCase());
        }
    });
    let initial = navigator.language.startsWith('ru') ? 'ru' : 'en';
    try { initial = localStorage.getItem('missing-letter-language') || initial; } catch { /* Use browser language. */ }
    setLanguage(initial);
})();
