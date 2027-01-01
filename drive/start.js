import {selected,region} from './cities.js';
import {startPicker} from './selector.js';

// Keep Three, the WebGPU device and the map worker out of the location menu.
const status=document.getElementById('loadStatus');
if(matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches){
    status.textContent='Bay Drive requires a desktop with a keyboard and mouse or trackpad.';
    document.getElementById('library').hidden=false;
    document.body.replaceChildren(document.getElementById('loading'));
}else if(!selected){
    startPicker();
}else{
    status.textContent='Loading '+region.name+'…';
    const retry=document.getElementById('retry');
    retry.onclick=()=>location.reload();
    import('./game.js').catch(error=>{
        console.error(error);
        status.textContent='Could not load Bay Drive. Check your connection and try again.';
        retry.hidden=false;
    });
}
