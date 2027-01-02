export const bindings={KeyW:'gas',ArrowUp:'gas',KeyS:'reverse',ArrowDown:'reverse',
    KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',
    ShiftLeft:'stop',ShiftRight:'stop',Space:'handbrake',KeyH:'handbrake'};

// Retain sub-frame taps for one physics step. During an overlapping
// countersteer, the last steering key wins until that key is released.
export function keyboard(){
    const held=new Map(),taps=new Set();
    const steering=k=>k==='left' || k==='right';
    function down(code){
        const action=bindings[code];
        if(!action || held.has(code))return;
        held.set(code,action);
        if(steering(action)){
            taps.delete('left');
            taps.delete('right');
        }
        taps.add(action);
    }
    function pressed(action){
        if(taps.has(action))return true;
        let direction;
        for(const k of held.values()){
            if(steering(k))direction=k;
            else if(k===action)return true;
        }
        return action===direction && !taps.has('left') && !taps.has('right');
    }
    return {down,up:code=>held.delete(code),pressed,step:()=>taps.clear(),
        clear(){held.clear();taps.clear();}};
}
