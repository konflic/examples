// Run with node tests/physics-workshop.mjs. Exercise the same fixed-step worlds used by the browser.
import assert from 'node:assert/strict';
import {games} from '../physics/games.js';

function simulate(scene) {
    scene.launch();
    for(let i=0;i<1200 && !scene.outcome;i++)scene.step();
    assert.ok(scene.outcome,'every launch must finish');
    return scene.outcome.win;
}
for(const [id,game] of Object.entries(games)) {
    assert.equal(game.levels.length,20);
    for(const level of game.levels) {
        if(id==='pinball') assert.equal(level.word.length,level.path.length-1);
        const controls=game.controls(level);
        let wins=0, misses=0;
        function trySettings(values) {
            if(values.length<controls.length) {
                controls[values.length].labels.forEach((_,i)=>trySettings([...values,i]));
                return;
            }
            if(id==='domino' && values.reduce((a,b)=>a+b,0)>level.gaps.length)return;
            if(simulate(game.build(level,values))) wins++; else misses++;
        }
        trySettings([]);
        assert.ok(wins && misses,game.title+' / '+level.title+' needs a physical solution and a miss');
        if(id==='crane') {
            const scene=game.build(level,controls.map(s=>s.start));
            scene.adjust([level.letters.indexOf(level.word[level.gap]),level.gap]);
            for(let i=0;i<900;i++)scene.step();
            assert.ok(simulate(scene),'the moving crane must settle over '+level.word);
        }
    }
    console.log(game.title+' passed '+game.levels.length+' levels');
}
