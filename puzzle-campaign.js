'use strict';

// Shared level selector and campaign actions in the game menu.
function createPuzzleCampaign({levels, storageKey, loadLevel, undo, focusBoard, showNextButton = true, onRestart}) {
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
    const progress = panel.querySelector('#campaign-progress');
    picker.parentElement.after(actions);
    const valid = index => Number.isInteger(index) && index >= 0 && index < levels.length;
    let saved;
    try {
        saved = JSON.parse(gameStorage.getItem(storageKey)) || {};
    } catch {
        saved = {};
    }
    let level = valid(saved.level) ? saved.level : 0;
    let levelSolved = false;
    const cleared = new Set(Array.isArray(saved.cleared) ? saved.cleared.filter(valid) : []);
    function save() {
        players.record({cleared: cleared.size, total: levels.length});
        try {
            gameStorage.setItem(storageKey, JSON.stringify({level, cleared: [...cleared]}));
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
        levelSolved = false;
        picker.value = String(level);
        save();
        loadLevel(levels[level]);
    }
    function restartCurrent() {
        onRestart?.(levels[level]);
        restart();
    }
    function next() {
        if (!levelSolved) return;
        if (level + 1 < levels.length) level++;
        else level = Math.max(0, levels.findIndex((_, index) => !cleared.has(index)));
        restart();
    }
    function update(canUndo, solved) {
        levelSolved = solved;
        if (solved && !cleared.has(level)) {
            cleared.add(level);
            picker.options[level].textContent = optionName(level);
            save();
        }
        if (progress) progress.textContent = cleared.size + ' of ' + levels.length + ' levels cleared';
        undoButton.disabled = !canUndo;
        nextButton.hidden = !solved || !showNextButton;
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
    restartButton.addEventListener('click', restartCurrent);
    document.addEventListener('keydown', event => {
        if (event.altKey || event.ctrlKey || event.metaKey ||
            event.target.closest('.collection-bar, details, select, input, textarea')) return;
        const key = event.key.toLowerCase();
        if (key === 'z') undo();
        else if (key === 'r') restartCurrent();
        else if (key === 'enter' && !nextButton.hidden && !event.target.closest('button')) next();
        else return;
        event.preventDefault();
    });
    return {restart, update, next, get nextLabel() { return nextButton.textContent; }};
}
