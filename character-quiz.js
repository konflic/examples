function pictureKey(name) {
    return name.replace(/\.[a-z0-9]+$/i, '').toLowerCase().replace(/^the[ _-]+/, '').replace(/[^a-z0-9]/g, '');
}

// Older saves may point at the retired demo. Only resume a playable collection.
function quizSelection(saved, pictures) {
    const [name, index] = Array.isArray(saved) ? saved : [];
    const collections = Object.keys(characterReferences);
    const ready = key => characterReferences[key].filter(entry => pictures.has(entry)).length >= 3;
    if (collections.includes(name)) return {name, index, play:ready(name)};
    const playable = collections.find(ready);
    return {name:playable || 'Transformers', index:0, play:!!playable};
}

// Keep the published order and avoid leaving only one or two choices in the last set.
function quizSets(entries) {
    const sets = [];
    for (let i = 0; i < entries.length; i += 10) sets.push(entries.slice(i, i + 10));
    const last = sets.at(-1);
    if (sets.length > 1 && last.length < 3) last.unshift(...sets.at(-2).splice(last.length - 3));
    return sets;
}

function quizRound(set, misses = null) {
    const deck = shuffle(misses || set);
    const answers = [];
    return {
        deck, answers, practice: !!misses,
        get score() { return answers.filter(Boolean).length; },
        get misses() { return deck.filter((_, i) => answers[i] === false); },
        options(index) {
            const others = shuffle(set.filter(entry => entry !== deck[index]));
            return shuffle([deck[index], ...others.slice(0, 2)]);
        },
        answer(index, entry) {
            if (index !== answers.length || index >= deck.length) return;
            answers.push(deck[index] === entry);
            return answers[index];
        }
    };
}

(() => {
    const get = id => document.getElementById(id);
    const universe = get('universe'), picker = get('set'), choices = get('answers');
    const library = get('library'), dialog = get('library-panel'), files = get('files');
    const reference = get('reference'), find = get('find');
    const preview = get('preview');
    preview.querySelector('button').onclick = () => preview.close();
    function zoomable(image) {
        image.tabIndex = 0;
        image.setAttribute('role','button');
        image.title = 'View full picture';
        image.onclick = () => {
            const large = preview.querySelector('img');
            large.src = image.src;
            large.alt = image.alt;
            preview.showModal();
        };
        image.onkeydown = event => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                if (!event.repeat) image.click();
            }
        };
    }
    zoomable(get('portrait'));
    const pictures = new Map();
    for (const name of Object.keys(characterReferences)) {
        universe.add(new Option(name));
        library.add(new Option(name));
    }
    function available(name) {
        return characterReferences[name].filter(item => pictures.has(item));
    }
    function saved(key, fallback) {
        try { return JSON.parse(gameStorage.getItem(key)) ?? fallback; }
        catch { return fallback; }
    }

    let current, sets, round, index, history, attempted, recordKey;
    function stats() {
        get('known').textContent = available(current).filter(([name]) => history.known.includes(name)).length +
            ' / ' + available(current).length + ' identified';
        get('best').textContent = 'Set best  ' + (history.best[recordKey] || 0) + ' / ' + sets[picker.selectedIndex].length;
    }
    function select(name, setIndex = 0) {
        document.querySelector('main').hidden = false;
        current = universe.value = name;
        sets = quizSets(available(name));
        picker.replaceChildren(...sets.map((_,i) => new Option('Set ' + (i+1))));
        picker.hidden = sets.length === 1;
        picker.selectedIndex = sets[setIndex] ? setIndex : 0;
        history = saved('quiz-' + name, {known:[],best:{}});
        start();
    }
    function start(misses) {
        const set = sets[picker.selectedIndex];
        recordKey = set.map(item => item[0]).join('|');
        gameStorage.setItem('quiz-selection', JSON.stringify([current, picker.selectedIndex]));
        round = quizRound(set, misses);
        index = 0;
        get('game').hidden = false;
        get('results').hidden = true;
        get('review').replaceChildren();
        get('progress').replaceChildren(...round.deck.map(() => document.createElement('i')));
        get('prompt').textContent = current === 'Transformers' ? 'Who is this Transformer?' : 'Who is this character?';
        stats();
        question();
    }
    function showScore() {
        get('score').textContent = 'Score ' + round.score + ' / ' + round.deck.length;
    }
    function question() {
        const entry = round.deck[index], image = get('portrait');
        get('counter').textContent = (round.practice ? 'Practice ' : 'Question ') + (index+1) + ' of ' + round.deck.length;
        showScore();
        get('progress').children[index].className = 'current';
        get('verdict').textContent = get('description').textContent = '';
        get('next').hidden = true;
        choices.replaceChildren();
        for (const option of round.options(index)) {
            const button = document.createElement('button'), number = document.createElement('span');
            number.textContent = choices.children.length + 1;
            button.append(number, option[0]);
            button.disabled = true;
            button.onclick = () => guess(option);
            choices.append(button);
        }
        get('retry').hidden = true;
        image.hidden = true;
        image.alt = current + ' character to identify';
        image.onload = () => {
            image.hidden = false;
            for (const button of choices.children) button.disabled = false;
            if (index > 0) {
                choices.firstChild.focus({preventScroll:true});
                if (get('frame').getBoundingClientRect().top < 0) get('frame').scrollIntoView();
            }
        };
        image.onerror = () => { get('retry').hidden = false; };
        image.src = pictures.get(entry);
    }
    function guess(option) {
        const correct = round.answer(index, option);
        if (correct === undefined) return;
        const [name, description] = round.deck[index];
        for (const button of choices.children) {
            const label = button.lastChild.textContent;
            button.disabled = true;
            if (label === name || label === option[0]) {
                button.className = label === name ? 'hit' : 'miss';
                button.firstChild.textContent = label === name ? '✓' : '×';
            }
        }
        get('progress').children[index].className = correct ? 'hit' : 'miss';
        get('verdict').textContent = (correct ? 'Correct! ' : 'It’s ') + name + '.';
        get('description').textContent = description;
        get('portrait').alt = name;
        get('next').textContent = index + 1 === round.deck.length ? 'Results →' : 'Next →';
        get('next').hidden = false;
        get('next').focus({preventScroll:true});
        if (get('next').getBoundingClientRect().bottom > innerHeight)
            get('next').scrollIntoView({block:'end'});
        showScore();
        if (!round.practice) {
            if (correct && !history.known.includes(name)) history.known.push(name);
            if (index + 1 === round.deck.length) {
                history.best[recordKey] = Math.max(history.best[recordKey] || 0, round.score);
                players.record({score:round.score});
            }
            gameStorage.setItem('quiz-' + current, JSON.stringify(history));
            stats();
        }
        if (correct) uiAudio.success();
        else uiAudio.error();
    }
    function finish() {
        get('game').hidden = true;
        get('results').hidden = false;
        get('result-title').textContent = (round.practice ? 'Practice' : round.score === round.deck.length ?
            'Perfect!' : 'You scored') + ' ' + round.score + ' / ' + round.deck.length;
        get('practice').hidden = get('review-title').hidden = !round.misses.length;
        get('advance').hidden = picker.selectedIndex === sets.length - 1;
        for (const entry of round.misses) {
            const card = document.createElement('article'), image = new Image();
            const copy = document.createElement('div'), label = document.createElement('b');
            image.src = pictures.get(entry);
            image.alt = entry[0];
            zoomable(image);
            label.textContent = entry[0];
            copy.append(label, entry[1]);
            card.append(image, copy);
            get('review').append(card);
        }
        get('result-title').focus();
    }
    get('next').onclick = () => {
        if (index !== round.answers.length - 1) return;
        if (++index === round.deck.length) finish();
        else question();
    };
    get('retry').onclick = question;
    get('practice').onclick = () => start(round.misses);
    get('replay').onclick = () => start();
    get('advance').onclick = () => { picker.selectedIndex++; start(); };
    picker.onchange = () => { picker.blur(); start(); };
    universe.onchange = () => {
        const name = universe.value;
        universe.blur();
        if (available(name).length >= 3) select(name);
        else {
            universe.value = current;
            openLibrary(name);
        }
    };
    document.addEventListener('keydown', event => {
        if (!round || dialog.open || preview.open || get('game').hidden || event.ctrlKey || event.altKey || event.metaKey ||
            event.target.matches('select,input') || document.querySelector('#game-menu:popover-open')) return;
        if (event.repeat && ['Enter',' '].includes(event.key)) event.preventDefault();
        if (!/^[123]$/.test(event.key) || event.repeat || !get('next').hidden) return;
        event.preventDefault();
        choices.children[Number(event.key)-1].click();
    });

    // Keep pictures local. The active player owns both the blobs and the scores.
    let db;
    function writePicture(key, blob) {
        return new Promise((resolve,reject) => {
            const tx = db.transaction('portraits','readwrite');
            const store = tx.objectStore('portraits');
            if (blob) store.put(blob,key);
            else store.delete(key);
            tx.oncomplete = resolve;
            tx.onabort = reject;
        });
    }
    function setPicture(entry, blob) {
        if (pictures.has(entry)) URL.revokeObjectURL(pictures.get(entry));
        if (blob) pictures.set(entry,URL.createObjectURL(blob));
        else pictures.delete(entry);
    }
    async function save(entry,blob) {
        setPicture(entry,blob);
        if (db) {
            try { await writePicture(library.value + '/' + entry[0],blob); }
            catch {
                db = null;
                get('message').textContent = 'Could not save changes. They apply to this visit only.';
            }
        }
    }
    function rowFor(entry) {
        const row = document.createElement('div'), link = document.createElement('a');
        const button = document.createElement('button');
        const name = entry[0];
        link.href = characterSource(library.value,entry);
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = name + ' ↗';
        link.title = 'Open reference for ' + name;
        row.append(link,button);
        const art = reference.value === 'art';
        const visual = link.cloneNode();
        visual.className = 'visual';
        visual.href = art ? artworkSource(library.value,entry) : figureReferences[library.value][name];
        visual.textContent = art ? 'Art ↗' : 'Figure ↗';
        visual.title = 'View ' + name + (art ? ' artwork' : ' figure gallery');
        visual.setAttribute('aria-label',visual.title);
        row.insertBefore(visual,button);
        if (pictures.has(entry)) {
            const image = new Image();
            image.src = pictures.get(entry);
            image.alt = name;
            zoomable(image);
            row.prepend(image);
            button.textContent = 'Remove';
            button.onclick = () => {
                save(entry,null);
                row.replaceWith(rowFor(entry));
                counts();
            };
        } else {
            button.textContent = 'Add';
            button.onclick = () => choose(entry);
        }
        button.setAttribute('aria-label',button.textContent + ' picture for ' + name);
        return row;
    }
    function counts() {
        const count = available(library.value).length;
        get('count').textContent = count < 3 ? 'Add ' + (3 - count) + ' more to play' : count + ' pictures ready';
        get('play').disabled = count < 3;
    }
    function list(message = '') {
        const entries = characterReferences[library.value];
        get('message').textContent = message + (db ? '' : ' Pictures are available for this visit only.');
        get('example').textContent = entries[0][0] + '.png';
        reference.options[0].textContent = 'Illustrations (' + entries.length + ')';
        reference.options[1].textContent = 'Figures (' + Object.keys(figureReferences[library.value]).length + ')';
        const search = find.value.trim().toLowerCase();
        const rows = entries.filter(([name]) => name.toLowerCase().includes(search) &&
            (reference.value === 'art' || figureReferences[library.value][name]));
        get('characters').replaceChildren(...rows.map(rowFor));
        if (!rows.length) get('characters').textContent = 'No matching names in this list.';
        counts();
    }
    function openLibrary(name,initial = false) {
        dialog.classList.toggle('initial',initial);
        get('library-title').textContent = initial ? 'Character Quiz' : 'Picture library';
        library.value = name;
        find.value = '';
        reference.value = 'art';
        list();
        if (initial) dialog.show();
        else dialog.showModal();
        get('characters').scrollTop = 0;
    }
    reference.onchange = find.oninput = () => { list(); get('characters').scrollTop = 0; };
    get('pictures').onclick = () => openLibrary(current);
    library.onchange = () => { find.value = ''; list(); get('characters').scrollTop = 0; };
    get('close').onclick = () => dialog.close();
    get('play').onclick = () => { select(library.value); dialog.close(); };
    dialog.onclose = () => {
        const remaining = available(current);
        if (remaining.length < 3) {
            document.querySelector('main').hidden = true;
            openLibrary(current,true);
        }
        else if (sets.flat().length !== remaining.length || sets.flat().some(entry => !pictures.has(entry))) select(current);
    };
    function choose(entry) {
        attempted = entry;
        files.multiple = !entry;
        files.value = '';
        files.click();
    }
    get('import').onclick = () => choose(null);
    async function resize(file) {
        const image = await createImageBitmap(file);
        const scale = Math.min(1,900 / Math.max(image.width,image.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1,Math.round(image.width*scale));
        canvas.height = Math.max(1,Math.round(image.height*scale));
        canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
        image.close();
        return new Promise(resolve => canvas.toBlob(resolve,'image/webp',.9));
    }
    files.onchange = async () => {
        if (!files.files.length) return;
        const entries = characterReferences[library.value];
        const skipped = [];
        dialog.oncancel = event => event.preventDefault();
        dialog.querySelectorAll('button,select,#find').forEach(control => control.disabled = true);
        let added = 0;
        for (const file of files.files) {
            const entry = attempted || entries.find(([name]) => pictureKey(name) === pictureKey(file.name));
            get('message').textContent = 'Reading ' + file.name;
            if (entry && !pictures.has(entry)) {
                const blob = await resize(file).catch(() => null);
                if (blob) {
                    await save(entry,blob);
                    added++;
                    continue;
                }
            }
            skipped.push(file.name);
        }
        dialog.oncancel = null;
        dialog.querySelectorAll('button,select,#find').forEach(control => control.disabled = false);
        list('Added ' + added + '.' + (skipped.length ? ' Skipped ' + skipped.length +
            ' duplicate, unknown or unreadable files including ' + skipped[0] + '.' : ''));
    };
    function restore() {
        const {name,index,play} = quizSelection(saved('quiz-selection', []), pictures);
        if (play) select(name,index);
        else openLibrary(name,true);
    }
    function loadPictures() {
        const request = indexedDB.open('quiz-pictures-' + players.id,1);
        request.onupgradeneeded = () => request.result.createObjectStore('portraits');
        request.onerror = restore;
        request.onsuccess = () => {
            db = request.result;
            const tx = db.transaction('portraits');
            const store = tx.objectStore('portraits');
            for (const [name,entries] of Object.entries(characterReferences)) {
                for (const entry of entries) {
                    const read = store.get(name + '/' + entry[0]);
                    read.onsuccess = () => { if (read.result) setPicture(entry,read.result); };
                }
            }
            tx.oncomplete = restore;
            tx.onabort = () => { db = null; restore(); };
        };
    }
    try { loadPictures(); } catch { restore(); }
})();
