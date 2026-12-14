'use strict';

(() => {
    const byId = id=>document.getElementById(id);
    const difficulty = byId('difficulty'), next = byId('next');
    const game = createDeliveryGame(check);
    const cards = [['🐈','cat'],['🐕','dog'],['🦊','fox'],['🐸','frog'],['🦉','owl'],['🐝','bee'],
        ['🐟','fish'],['🦀','crab'],['☀','sun'],['🌙','moon'],['🚌','bus'],['🍐','pear']];
    const art = new Map(cards.map(([emoji,name])=>{
        const image = new Image();
        image.onload = game.redraw;
        image.src = 'pictures/mystery/'+name+'.webp';
        return [emoji,image];
    }));
    const patterns = [[0,0,1],[0,1,1],[0,1,2],[0,1,0,2],[0,1,2,2],[0,0,1,2]];
    const labels = {...deliveryEnglish, blocks:'Emoji cards', carrying:c=>'Carry '+c+' to the gap.',
        ready:'Walk onto the green ✓ button to check.', retry:'Look for the group that repeats. Try a different card.'};
    let round, points, firstTry, deck;

    function startRound() {
        round++;
        firstTry = true;
        const harder = difficulty.selectedIndex===1;
        const easyCycles = [[0,1], [0,1], [0,0,1], [0,1,1], [0,1,2], [0,1,0,2]];
        const cycle = (harder ? deck : easyCycles)[round-1];
        const choices = shuffle([...art.keys()]).slice(0,3);
        const sequence = Array.from({length:cycle.length*2+1},(_,i)=>choices[cycle[i%cycle.length]]);
        const gap = harder ? 1+Math.floor(Math.random()*(sequence.length-2)) : sequence.length-1;
        const board = makeDeliveryBoard(sequence,gap,shuffle(choices));
        board.art = art;
        labels.prompt = harder ? 'Which card belongs in the gap?' : 'Which card comes next?';
        byId('round').textContent = 'Pattern '+round+' of '+patterns.length;
        byId('score').textContent = 'First try · '+points;
        next.hidden = true;
        game.start(board,labels);
    }
    function check(board) {
        if (!board.solved) { firstTry=false; return labels.retry; }
        if (firstTry) points++;
        byId('score').textContent = 'First try · '+points;
        celebrateWin();
        if (round===patterns.length) {
            const result=points+' of '+patterns.length+' on your first try.';
            showReplayDialog('All patterns solved!',result,()=>{ restart(); game.focusBoard(); });
            return result;
        }
        next.hidden = false;
        next.focus({preventScroll:true});
        return 'Correct! '+board.slot.text+' completes the pattern.';
    }
    function restart() {
        round = points = 0;
        deck = shuffle(patterns);
        startRound();
    }
    next.onclick = ()=>{ startRound(); game.focusBoard(); };
    byId('restart').onclick = difficulty.onchange = ()=>{ restart(); game.focusBoard(); };
    restart();
})();
