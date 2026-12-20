'use strict';

(() => {
    const byId = id => document.getElementById(id);
    const levelSelect = byId('level-select');
    const negatives = byId('negatives');
    const game = createDeliveryGame(check);
    const labels = {...deliveryEnglish,
        prompt:'Find the number that fills the gap.', blocks:'Number tiles',
        carrying:n=>'Bring '+n+' to the gap.', ready:'Tap or walk onto ✓ to check.',
        retry:'Try another number. Bring it to the gap to swap.'
    };
    let score, solved, totalTime, started, nextRound;

    function stats() {
        byId('score').textContent = score;
        byId('solved').textContent = solved;
        byId('avg-time').textContent = (solved ? totalTime/solved : 0).toFixed(2);
    }
    function restart() {
        clearTimeout(nextRound);
        score = solved = totalTime = 0;
        stats();
        nextQuestion();
    }
    function nextQuestion() {
        const cfg = getLevelConfig(levelSelect.value);
        let question, answer;
        if (Math.random() < cfg.xChance) {
            ({question, correct:answer} = generateXEquation(cfg));
        } else {
            ({expression:question, value:answer} = generateExpression(cfg));
        }
        const tokens = prettify(question).replace('x','?').replaceAll('-','−').split(' ');
        const gap = tokens.indexOf('?');
        byId('expression').textContent = tokens.join(' ');
        const number = n => String(n).replace('-','−');
        // Even a zero answer needs five distinct alternatives without negative numbers.
        const variance = Math.max(5,Math.floor(cfg.max/6));
        const alternatives = [];
        for (let offset=1; offset<=variance; offset++) {
            alternatives.push(answer+offset);
            if (negatives.checked || answer>=offset) alternatives.push(answer-offset);
        }
        if (negatives.checked && Math.abs(answer)*2>variance) alternatives.push(-answer);
        const choices = [answer, ...shuffle(alternatives).slice(0,5)];
        tokens[gap] = number(answer);
        const board = makeDeliveryBoard(tokens,gap,shuffle(choices.map(number)));
        const middle = board.tiles[Math.floor(board.tiles.length/2)].x;
        board.switchTile.x = middle===board.slot.x ? middle+1 : middle;
        board.switchTile.y = 1;
        game.start(board,labels);
        started = performance.now();
    }
    function check(board) {
        if (!board.solved) {
            if (!board.placed.rejected) score--;
            board.placed.rejected = true;
            stats();
            const value = Number(board.placed.text.replace('−', '-'));
            const correct = Number(board.slot.text.replace('−', '-'));
            return (value < correct ? 'Try a larger number. ' : 'Try a smaller number. ') +
                'Bring it to the gap to swap.';
        }
        solved++;
        score += 2;
        totalTime += (performance.now()-started)/1000;
        stats();
        byId('expression').textContent = board.tiles.map(tile=>tile.text).join(' ');
        celebrateAnswer();
        nextRound = setTimeout(nextQuestion,1200);
        return 'Correct! +2 points';
    }

    function randInt(min, max) {
        return Math.floor(Math.random() * (max - min + 1)) + min;
    }
    function choice(arr){ return arr[Math.floor(Math.random()*arr.length)]; }

    function prettify(text){
        return String(text).replaceAll('*','×').replaceAll('/','÷');
    }

    function getLevelConfig(level) {
        const L = Number(level);
        if (L === 1) return {max:9, ops:['+','-'], terms:[2,2], par:false, xChance:0};
        if (L === 2) return {max:20, ops:['+','-'], terms:[2,3], par:false, xChance:0};
        if (L === 3) return {max:30, ops:['+','-','*'], terms:[2,3], par:false, xChance:0};
        if (L === 4) return {max:50, ops:['+','-','*','/'], terms:[2,3], par:false, xChance:0};
        if (L === 5) return {max:70, ops:['+','-','*','/'], terms:[3,4], par:true, xChance:0};
        if (L === 6) return {max:99, ops:['+','-','*','/'], terms:[3,4], par:true, xChance:0.25};
        if (L === 7) return {max:150, ops:['+','-','*','/'], terms:[3,4], par:true, xChance:0.4};
        if (L === 8) return {max:300, ops:['+','-','*','/'], terms:[3,4], par:true, xChance:0.6};
        if (L === 9) return {max:600, ops:['+','-','*','/'], terms:[3,4], par:true, xChance:0.7};
        return {max:999, ops:['+','-','*','/'], terms:[3,4], par:true, xChance:0.8};
    }

    function generateExpression(cfg) {
        // Try until integer value and within safe range
        for (let tries=0; tries<100; tries++) {
            const termCount = randInt(cfg.terms[0], cfg.terms[1]);
            const nums = Array.from({length: termCount}, ()=>randInt(1, cfg.max));
            const ops = Array.from({length: termCount-1}, ()=>choice(cfg.ops));

            // Fix divisions to be integer: when op is '/', set left as product
            for (let i=0;i<ops.length;i++){
                if (ops[i] === '/') {
                    const b = nums[i+1] || 1;
                    const k = randInt(1, Math.max(2, Math.floor(cfg.max / b)));
                    nums[i] = b * k;
                }
            }

            // Assemble expression string
            let parts = [];
            for (let i=0;i<nums.length;i++){
                parts.push(String(nums[i]));
                if (i<ops.length) parts.push(ops[i]);
            }
            // Optionally add parentheses around a random sub-sequence
            if (cfg.par && parts.length >= 5 && Math.random() < 0.6) {
                // choose a start index at a number position (even indices)
                const numberPositions = [];
                for (let i=0;i<parts.length;i+=2){ numberPositions.push(i); }
                const startIdx = choice(numberPositions.slice(0, -1));
                const endIdx = choice(numberPositions.filter(i=>i>startIdx));
                parts[startIdx] = '(' + parts[startIdx];
                parts[endIdx] = parts[endIdx] + ')';
            }
            const expr = parts.join(' ');
            try {
                const val = Function('return (' + expr + ')')();
                if ((negatives.checked || val >= 0) && Math.abs(val) <= 9999 && Number.isInteger(val)) {
                    return {expression: expr + ' = ?', value: val};
                }
            } catch(e){ /* retry */ }
        }
        // fallback
        return {expression: '1 + 1 = ?', value: 2};
    }

    function generateXEquation(cfg) {
        // Equation forms: x ± a = b, a ± x = b, x * a = b, a * x = b, x / a = b, a / x = b
        const forms = ['x+a=b','a+x=b','x-a=b','a-x=b','x*a=b','a*x=b','x/a=b','a/x=b'];
        for (let tries=0; tries<200; tries++){
            const form = choice(forms);
            const a = randInt(1, cfg.max);
            const b = randInt(1, cfg.max);
            let x = null, question = '';
            switch(form){
                case 'x+a=b': x = b - a; question = `x + ${a} = ${b}`; break;
                case 'a+x=b': x = b - a; question = `${a} + x = ${b}`; break;
                case 'x-a=b': x = b + a; question = `x - ${a} = ${b}`; break;
                case 'a-x=b': x = a - b; question = `${a} - x = ${b}`; break;
                case 'x*a=b': if (b % a === 0){ x = Math.floor(b / a); question = `x × ${a} = ${b}`; } break;
                case 'a*x=b': if (b % a === 0){ x = Math.floor(b / a); question = `${a} × x = ${b}`; } break;
                case 'x/a=b': x = a * b; question = `x ÷ ${a} = ${b}`; break;
                case 'a/x=b': if (a % b === 0){ x = Math.floor(a / b); question = `${a} ÷ x = ${b}`; } break;
            }
            if (x !== null && (negatives.checked || x >= 0) && Number.isInteger(x) && Math.abs(x) <= 9999) {
                return {question, correct: x};
            }
        }
        // fallback to normal expression
        const {expression, value} = generateExpression(cfg);
        return {question: expression, correct: value};
    }
    byId('start-btn').onclick = levelSelect.onchange = negatives.onchange = () => { restart(); game.focusBoard(); };
    restart();
})();
