import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const ui = read('ui.js');
const {characterReferences, characterSource, artworkSource, figureReferences, quizSelection,
    quizSets, quizRound, pictureKey} = runInNewContext([
    ui.slice(ui.indexOf('function makePRNG'), ui.indexOf('if (document.readyState')),
    'Math.random = makePRNG(24);',
    read('character-references.js'),
    read('character-quiz.js').split('(() =>')[0],
    '({characterReferences, characterSource, artworkSource, figureReferences, quizSelection, quizSets, quizRound, pictureKey})'
].join('\n'));

const artwork = new Set();
const checklist = read('character-list.md').split('\n').filter(line => line.startsWith('- [ ]'));
const csv = read('character-list.csv').trimEnd().split('\n').slice(1);
assert.equal(checklist.length, 200);
assert.equal(csv.length, 200);
for (const [universe, size] of Object.entries({Transformers:100, Marvel:50, DC:50})) {
    const entries = characterReferences[universe];
    assert.equal(entries.length, size);
    assert.equal(new Set(entries.map(([name]) => pictureKey(name))).size, size);
    for (const [i,entry] of entries.entries()) {
        const [name, description] = entry;
        assert.ok(description.length > 20, name);
        assert.equal(new URL(characterSource(universe, entry)).protocol, 'https:');
        const page = new URL(artworkSource(universe, entry));
        const row = csv[artwork.size].split(',');
        assert.deepEqual(row.slice(0,4), [universe,String(Math.floor(i/10)+1),name,name+'.png']);
        assert.ok(row[4]);
        assert.equal(row[5],page.href);
        assert.ok(checklist[artwork.size].startsWith('- [ ] ' + name + ' · '));
        assert.ok(checklist[artwork.size].endsWith('(' + page.href + ')'));
        assert.equal(page.protocol, 'https:');
        assert.ok(!artwork.has(page.href), name + ' needs its own illustration page');
        artwork.add(page.href);
        assert.doesNotMatch(page.pathname, /\.(jpg|webp|png|gif)$/i);
        if (page.hostname === 'www.ntfa.net') {
            assert.equal(page.searchParams.get('char'), name.replace(/[ -]/g, '_'));
        }
        assert.equal(pictureKey(name.toUpperCase().replaceAll(' ', '_') + '.webp'), pictureKey(name));
    }
    for (const [name, link] of Object.entries(figureReferences[universe])) {
        assert.ok(entries.some(([n]) => name === n), name);
        assert.equal(new URL(link).protocol, 'https:');
    }
    for (let length = 3; length <= size; length++) {
        const partial = entries.slice(0, length);
        const sets = quizSets(partial);
        assert.deepEqual(sets.flat(), partial);
        for (const set of sets) {
            assert.ok(set.length >= 3 && set.length <= 10);
            if (length % 10 === 0) assert.equal(set.length, 10);
        }
    }
}
assert.equal(pictureKey('Spider-Man'), pictureKey('spider_man.jpg'));
assert.equal(pictureKey('The Flash'), pictureKey('flash.PNG'));
assert.equal(pictureKey('Mr. Freeze'), pictureKey('mr-freeze.avif'));
const oldSave = ['Original robots', 0];
const pictures = new Set(characterReferences.Marvel.slice(0, 2));
assert.deepEqual({...quizSelection(oldSave, pictures)}, {name:'Transformers', index:0, play:false});
pictures.add(characterReferences.Marvel[2]);
assert.deepEqual({...quizSelection(oldSave, pictures)}, {name:'Marvel', index:0, play:true});
assert.equal(quizSelection(['DC', 0], pictures).play, false);
assert.doesNotMatch(read('transformers-quiz.html'), /robot-portraits|Original robots|id="demo"/i);

for (const pool of Object.values(characterReferences)) {
    for (const set of quizSets(pool)) {
        for (const missed of [0, 1, set.length]) {
            const round = quizRound(set);
            assert.equal(new Set(round.deck).size, set.length);
            for (const [i, correct] of round.deck.entries()) {
                const choices = round.options(i);
                assert.equal(choices.length, 3);
                assert.equal(new Set(choices).size, 3);
                assert.ok(choices.every(item => set.includes(item)));
                assert.ok(choices.includes(correct));
                const guess = i < missed ? choices.find(item => item !== correct) : correct;
                assert.equal(round.answer(i, guess), i >= missed);
                assert.equal(round.answer(i, correct), undefined);
            }
            assert.equal(round.score, set.length - missed);
            assert.equal(round.misses.length, missed);
            if (missed) {
                const practice = quizRound(set, round.misses);
                assert.ok(practice.practice);
                for (const [i, entry] of practice.deck.entries()) {
                    assert.ok(round.misses.includes(entry));
                    assert.equal(new Set(practice.options(i)).size, 3);
                    assert.ok(practice.answer(i, entry));
                }
                assert.equal(practice.score, missed);
                assert.equal(round.score, set.length - missed);
            }
        }
    }
}
console.log('Character quiz rosters, file matching, partial sets, scoring and practice passed.');
