'use strict';

// A game can put its play actions next to the board, keeping its side panel compact.
function createPuzzleCampaign({levels, storageKey, loadLevel, undo, focusBoard, boardActions}) {
    const panel = document.getElementById('campaign-panel');
    panel.insertAdjacentHTML('afterbegin', '<label class="level-picker">Level <select id="level-picker"></select></label>');
    const picker = panel.querySelector('#level-picker');
    const actions = document.createElement('div');
    actions.className = 'board-actions';
    actions.innerHTML = `
        <button id="undo" title="Undo move (Z)">Undo</button>
        <button id="restart" title="Restart level (R)">Restart</button>
        <button class="ui-primary" id="next-level" hidden>Next level</button>`;
    const nextButton = actions.querySelector('#next-level');
    const undoButton = actions.querySelector('#undo');
    const restartButton = actions.querySelector('#restart');
    let progress;
    if (boardActions) {
        panel.append(restartButton);
        boardActions.append(undoButton, nextButton);
    } else {
        picker.parentElement.dataset.gameMenu = '';
        restartButton.dataset.gameMenu = '';
        progress = document.createElement('span');
        progress.id = 'campaign-progress';
        progress.dataset.gameMenu = '';
        picker.parentElement.after(progress);
        panel.append(actions);
        panel.insertAdjacentHTML('beforeend', '<p id="room" role="status"></p>');
    }
    const valid = index => Number.isInteger(index) && index >= 0 && index < levels.length;
    let saved;
    try {
        saved = JSON.parse(localStorage.getItem(storageKey)) || {};
    } catch {
        saved = {};
    }
    let level = valid(saved.level) ? saved.level : 0;
    const cleared = new Set(Array.isArray(saved.cleared) ? saved.cleared.filter(valid) : []);
    function save() {
        try {
            localStorage.setItem(storageKey, JSON.stringify({level, cleared: [...cleared]}));
        } catch { /* Play can continue with browser storage disabled. */ }
    }
    function optionName(index) {
        return (index + 1) + '. ' + levels[index].title + (cleared.has(index) ? ' ✓' : '');
    }
    let group = picker;
    levels.forEach((layout, index) => {
        if (layout.chapter) {
            group = document.createElement('optgroup');
            group.label = layout.chapter;
            picker.append(group);
        }
        group.append(new Option(optionName(index), String(index)));
    });

    function restart() {
        picker.value = String(level);
        save();
        loadLevel(levels[level]);
    }
    function next() {
        if (nextButton.hidden) return;
        if (level + 1 < levels.length) level++;
        else level = Math.max(0, levels.findIndex((_, index) => !cleared.has(index)));
        restart();
    }
    function update(canUndo, solved) {
        if (solved && !cleared.has(level)) {
            cleared.add(level);
            picker.options[level].textContent = optionName(level);
            save();
        }
        if (progress) progress.textContent = cleared.size + ' of ' + levels.length + ' levels cleared';
        undoButton.disabled = !canUndo;
        nextButton.hidden = !solved;
        const allCleared = cleared.size === levels.length;
        nextButton.textContent = level < levels.length - 1 ? 'Next level' :
            (allCleared ? 'Play again' : 'Next unsolved level');
        return allCleared;
    }

    picker.addEventListener('change', () => {
        level = Number(picker.value);
        restart();
        focusBoard();
    });
    undoButton.addEventListener('click', undo);
    nextButton.addEventListener('click', next);
    restartButton.addEventListener('click', restart);
    document.addEventListener('keydown', event => {
        if (event.altKey || event.ctrlKey || event.metaKey ||
            event.target.closest('.collection-bar, details, select, input, textarea')) return;
        const key = event.key.toLowerCase();
        if (key === 'z') undo();
        else if (key === 'r') restart();
        else if (key === 'enter' && !nextButton.hidden && !event.target.closest('button')) next();
        else return;
        event.preventDefault();
    });
    return {restart, update};
}
