import {selected,region} from './cities.js';
import {startPicker} from './selector.js';

// Check direct drive links as well as the menu, before loading any world assets.
const desktop=matchMedia('(min-width: 1024px) and (min-height: 600px) and (any-pointer: fine)');
const required=document.getElementById('desktopRequired');
required.oncancel=e=>e.preventDefault();
let started=false;
function checkDesktop(){
    if(!desktop.matches){
        required.showModal();
        return;
    }
    if(required.open)required.close();
    if(started)return;
    started=true;
    if(!selected)return startPicker();
    const status=document.getElementById('loadStatus');
    status.textContent='Loading '+region.name+'…';
    const retry=document.getElementById('retry');
    retry.onclick=()=>location.reload();
    import('./game.js').catch(error=>{
        console.error(error);
        status.textContent='Could not load Bay Drive. Check your connection and try again.';
        retry.hidden=false;
    });
}
desktop.onchange=checkDesktop;
checkDesktop();
