import {games} from './games.js';
import {STEP} from './world.js';
import {paint,boardPoint} from './draw.js';

const key=new URLSearchParams(location.search).get('game');
const game=Object.hasOwn(games,key) ? games[key] : games.mail;
const byId=id=>document.getElementById(id);
const canvas=byId('workbench'), launch=byId('launch'), panel=byId('adjustments'), feedback=byId('feedback');
document.title=byId('game-title').textContent=game.title;
byId('rules').textContent=game.rules;
canvas.setAttribute('aria-label',game.title+' playfield. Use the setup controls, then press Space to test.');
const crumb=document.querySelector('.collection-location');
if(crumb) crumb.textContent=game.title;

let level,settings,values,history,scene,frame=0,lastTime=null,remaining=0;
function focusBoard() {
    const menu=byId('game-menu');
    if(menu?.matches(':popover-open')) menu.hidePopover();
    canvas.focus({preventScroll:true});
}
const campaign=createPuzzleCampaign({
    levels:game.levels,storageKey:'workshop-'+game.title,focusBoard,showNextButton:false,
    loadLevel(next) {
        level=next; settings=game.controls(level); values=settings.map(s=>s.start); history=[];
        byId('mission').textContent=level.prompt;
        buildControls(); resetScene();
    },
    undo() {
        if(!history.length || scene.running)return;
        values=history.pop();resetScene();
    }
});
function buildControls() {
    panel.replaceChildren();
    settings.forEach((s,i)=>{
        if(s.type==='toggle') {
            const b=document.createElement('button');
            b.type='button'; b.onclick=()=>change(i,1-values[i]); panel.append(b);
        } else {
            const group=document.createElement(s.type==='range'?'label':'div');
            group.className='setting';
            const name=document.createElement('span');name.textContent=s.name;group.append(name);
            if(s.type==='range') {
                const input=document.createElement('input'),out=document.createElement('output');
                input.type='range';input.min=0;input.max=s.labels.length-1;input.step=1;
                input.setAttribute('aria-label',s.name);input.oninput=()=>change(i,Number(input.value));
                group.append(input,out);
            } else {
                const choices=document.createElement('div');choices.className='choices';
                choices.setAttribute('role','group'); choices.setAttribute('aria-label',s.name);
                s.labels.forEach((label,j)=>{
                    const b=document.createElement('button');b.type='button';b.textContent=label;
                    b.onclick=()=>change(i,j);choices.append(b);
                });
                group.append(choices);
            }
            panel.append(group);
        }
    });
}
function sync() {
    const locked=scene.running && !scene.outcome || scene.outcome?.win;
    settings.forEach((s,i)=>{
        const node=panel.children[i], v=values[i];
        if(s.type==='toggle') {
            node.textContent=s.name+' · '+s.labels[v];node.setAttribute('aria-pressed',String(!!v));node.disabled=!!locked;
        } else if(s.type==='range') {
            const input=node.querySelector('input');input.value=v;input.disabled=!!locked;
            input.setAttribute('aria-valuetext',s.labels[v]);node.querySelector('output').value=s.labels[v];
        } else node.querySelectorAll('button').forEach((btn,j)=>{
            btn.setAttribute('aria-pressed',String(j===v));btn.disabled=!!locked;
        });
    });
    launch.disabled=scene.running && !scene.outcome;
    launch.textContent=scene.outcome ? (scene.outcome.win?'View result':'Try again') : game.action;
    campaign.update(history.length>0 && !scene.running,!!scene.outcome?.win);
}
function readyMessage() {
    if(game===games.domino) return (level.gaps.length-values.reduce((a,b)=>a+b,0))+' spare · Tap a marked space to place or remove a domino.';
    if(game===games.crane) return 'Choose a letter and move the trolley over the gap.';
    if(game===games.mail) return 'Set the tilt toward the answer, then release.';
    if(game===games.balance && level.second) return 'Slide A and B. Multiply each weight by its notch and add each side.';
    if(game===games.balance) return 'Choose a notch on the right, then test the beam.';
    return 'Tap a bumper to turn it before launch.';
}
function resetScene() {
    scene=game.build(level,values);
    lastTime=null;remaining=0;feedback.textContent=readyMessage();
    sync();requestDraw();
}
function change(i,v) {
    if(scene.outcome?.win || scene.running && !scene.outcome || values[i]===v)return;
    if(game===games.domino && v && values.reduce((a,b)=>a+b,0)>=level.gaps.length) {
        feedback.textContent='All spares are placed. Remove a domino first.';return;
    }
    history.push([...values]);values=[...values];values[i]=v;
    if(scene.adjust && !scene.outcome) {
        scene.adjust(values);feedback.textContent=readyMessage();sync();requestDraw();
    } else resetScene();
}
function showWin() {
    showReplayDialog(level.title,scene.outcome.message,()=>{campaign.next();focusBoard();},campaign.nextLabel);
}
function act() {
    if(scene.outcome?.win) {showWin();return;}
    if(scene.outcome) {resetScene();focusBoard();return;}
    if(scene.running)return;
    uiAudio.resume();scene.launch();lastTime=null;remaining=0;
    feedback.textContent='';sync();focusBoard();requestDraw();
}
function draw(now) {
    frame=0;
    remaining+=lastTime===null?0:Math.min((now-lastTime)/1000,.08);lastTime=now;
    while(remaining>=STEP && !scene.outcome) {scene.step();remaining-=STEP;}
    paint(canvas,scene);
    for(const note of scene.notes.splice(0)) uiAudio.beep(note,.11,.14);
    if(scene.progress && !scene.outcome && feedback.textContent!==scene.progress) feedback.textContent=scene.progress;
    if(scene.outcome && !scene.announced) {
        scene.announced=true;feedback.textContent=scene.outcome.message;sync();
        if(scene.outcome.win) {uiAudio.win();celebrateWin();showWin();}
        else uiAudio.error();
    }
    if(!scene.outcome && (scene.running || scene.preview))requestDraw();
}
function requestDraw() {if(!frame)frame=requestAnimationFrame(draw);}
canvas.addEventListener('click',e=>{
    if(scene.running && !scene.outcome || scene.outcome?.win)return;
    const selection=scene.tap?.(...boardPoint(canvas,e));if(selection) change(...selection);
});
canvas.addEventListener('keydown',e=>{
    if(e.code==='Space'){e.preventDefault();if(!e.repeat)act();}
});
launch.onclick=act;
document.addEventListener('visibilitychange',()=>{lastTime=null;remaining=0;});
new ResizeObserver(requestDraw).observe(canvas);
campaign.restart();
