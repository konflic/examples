'use strict';

function makeWordIsland(lang) {
    const ru=lang==='ru';
    const scenes=ru ? [
        ['Через залив','water','Кто может перевезти робота через залив?', 'КИТ', [['КОТ','🐈'],['КИТ','🐋']]],
        ['Через ручей','log','Положи над ручьём крепкую ветку.', 'СУК', [['ЛУК','🧅'],['ЖУК','🪲'],['СУК','🪵']]],
        ['Тёмная тропа','light','Что поможет увидеть тропу в темноте?', 'СВЕТ', [['ЦВЕТ','🎨'],['СВЕТ','💡']]],
        ['У ворот','music','Сыграй мелодию, чтобы открылись ворота.', 'ЛИРА', [['ЛИСА','🦊'],['ЛИРА','🪕'],['ЛИПА','🌳']]],
        ['Нарисуй дорогу','draw','Чем можно нарисовать дорожку?', 'МЕЛ', [['МЕХ','🧣'],['МЕЧ','⚔️'],['МЕЛ','🖍️']]],
        ['Тайный ход','animal','Кто пролезет в норку и откроет калитку?', 'МЫШКА', [['МИШКА','🐻'],['МОШКА','🪰'],['МЫШКА','🐭']]],
        ['Камни в воде','map','Найди план с безопасным путём через реку.', 'КАРТА', [['ПАРТА','🪑'],['КАРТА','🗺️']]],
        ['Заросший мост','garden','Позови того, кто съест траву у моста.', 'КОЗА', [['КОРА','🪵'],['КОСА','👧'],['КОЗА','🐐']]]
    ] : [
        ['The Ferry','water','The river is too deep to wade. Make something you can sail.', 'BOAT', [['GOAT','🐐'],['BOAT','⛵'],['COAT','🧥']]],
        ['Fallen Timber','log','Make a piece of wood long enough to cross the brook.', 'LOG', [['DOG','🐕'],['FOG','🌫️'],['LOG','🪵']]],
        ['Lantern Lane','light','The stepping stones are dark. Make something that gives light.', 'LAMP', [['CAMP','⛺'],['LAMP','💡'],['RAMP','🛝']]],
        ['The Windmill','wind','Make a breeze to turn the windmill and lift its gate.', 'FAN', [['VAN','🚐'],['CAN','🥫'],['FAN','🪭']]],
        ['Bell Tower','music','Make something you can ring to call the gatekeeper.', 'BELL', [['WELL','🪣'],['BELL','🔔'],['CELL','🔋']]],
        ['The Mouse Door','animal','The mice have blocked the door. Who could chase them away?', 'CAT', [['HAT','🎩'],['BAT','🦇'],['CAT','🐈']]],
        ['Hidden Stones','map','Find something that shows a safe path through the water.', 'MAP', [['CAP','🧢'],['MAP','🗺️'],['TAP','🚰']]],
        ['The Missing Path','draw','Make something with ink to draw the missing path.', 'PEN', [['HEN','🐔'],['TEN','🔟'],['PEN','🖊️']]]
    ];
    const levels=scenes.map(([title,kind,clue,answer,forms]) => ({
        title,kind,clue,answer,forms,slot:[...forms[0][0]].findIndex((ch,i)=>forms.some(([word])=>word[i]!==ch))
    }));
    return {
        title:ru?'Остров слов':'Word Island', lang, levels,
        intro:ru?'Возьми букву, подойди к слову и замени одну букву. Используй то, что получилось.':
            'Pick up a letter and swap it into the word. Use what it becomes to open the way.',
        create(level) { return {width:8,height:5,start:[1,2],level,form:0,held:null,open:false}; },
        mission(s) { return s.level.clue; },
        tip(s) { return (ru?'Начальное слово — ':'Your starting word is ')+s.level.forms[0][0]+'.'; },
        tile(s,x,y) {
            if (x===4) {
                if (y===2 && s.open) return s.level.kind==='log' ? 'wood' : s.level.kind==='water' ? 'ferry' : 'path';
                return ['water','log','map'].includes(s.level.kind) ? 'water' : 'ravine';
            }
            return 'sand';
        },
        objects(s) {
            const l=s.level;
            const objects = l.forms.map(([word],i) => ({
                id:'tile'+i,x:1+i,y:0,art:'letter',badge:word[l.slot],
                label:(ru?'Буква ':'Letter ')+word[l.slot],selected:i===s.held
            }));
            const [word,icon]=l.forms[s.form];
            objects.push({id:'word',x:3,y:2,art:'word',icon,word,badge:word,
                label:s.held!==null ? (ru?'Заменить букву в ':'Swap into ')+word : (ru?'Использовать ':'Use ')+word});
            objects.push({id:'flag',x:6,y:2,art:'flag',label:ru?'К флагу':'Reach the flag',stand:true});
            return objects;
        },
        carried(s) { return s.held===null ? '' : s.level.forms[s.held][0][s.level.slot]; },
        act(s,id) {
            const l=s.level;
            if (id==='flag') { s.won=true;return {text:ru?'Путь открыт. Ты на месте!':'You made it across!'}; }
            if (id.startsWith('tile')) {
                const i=Number(id.slice(4)); s.held=i;
                const letter=l.forms[i][0][l.slot];
                return {text:ru?'Буква '+letter+' у робота. Выбери слово.':'Carrying '+letter+'. Select the word to swap it in.'};
            }
            if (s.held!==null) {
                s.form=s.held; s.held=null; s.open=false;
                const word=l.forms[s.form][0];
                return {text:ru?'Получилось '+word+'! Попробуй использовать слово.':'You made '+word+'! Select it again to try it.'};
            }
            const word=l.forms[s.form][0];
            if (word!==l.answer) {
                const reaction = {
                    GOAT:'The goat nibbles the reeds.', COAT:'The robot tries on the coat.', DOG:'The dog wags its tail.',
                    FOG:'A little cloud of fog rolls in.', CAMP:'A tent for the night!', RAMP:'A ramp can get you higher.',
                    VAN:'The van honks.', CAN:'The can rattles.', WELL:'You hear a splash.', CELL:'The battery has a charge.',
                    HAT:'A good fit!', BAT:'The bat squeaks.', CAP:'The cap shades your eyes.', TAP:'A drop falls.',
                    HEN:'The hen clucks.', TEN:'You count to ten.',
                    КОТ:'Кот замурлыкал.', ЛУК:'Луковица пахнет луком.', ЖУК:'Жук расправил крылья.',
                    ЦВЕТ:'На палитре смешались краски.', ЛИСА:'Лиса махнула хвостом.', ЛИПА:'У липы зашуршали листья.',
                    МЕХ:'Мех тёплый и пушистый.', МЕЧ:'Меч блестит на солнце.', МИШКА:'Мишка поднял лапу.',
                    МОШКА:'Мошка зажужжала.', ПАРТА:'За партой удобно писать.', КОРА:'Кора шершавая.', КОСА:'Косичка расплелась.'
                };
                return {changed:false, effect:'try', text:reaction[word]+(ru?' Попробуй другую букву.':' Try another letter.')};
            }
            s.open=true;
            return {text:ru?'Путь открыт! Иди к флагу.':'The way is open! Walk to the flag.',effect:'open'};
        },
        blocked:ru?'Сначала открой путь через остров.':'The way is blocked. Try using the word you made.'
    };
}
