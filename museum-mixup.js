'use strict';

const museumMixup = {
    title:'Museum Mix-Up',
    intro:'Remember where each exhibit stands, then ring the bell to mix them up. Carry one exhibit at a time and use the empty pedestal to swap them back. In levels with arrows, use the turntable to restore each exhibit’s direction too.',
    levels:[
        ['Opening Night',3,[0,1]], ['The Ship Room',3,[1,2]], ['Gem Gallery',4,[0,3]],
        ['Two Swaps',4,[0,2,1,3]], ['The Clock Room',5,[0,3,2]], ['The Curator',5,[1,4,0,2]],
        ['A Quarter Turn',3,[0,1],1], ['After Hours',4,[1,3],2],
        ['The West Wing',5,[0,4,2],0], ['Closing Night',6,[0,3,5,1],3]
    ].map(([title,count,cycle,turned],i)=>({title,count,cycle,turned,seed:2311+i*713})),
    create(level) {
        const rand=makePRNG(level.seed);
        const kinds=shuffle(['rocket','boat','gem','flower','drum','cup','fish','lamp'],rand);
        const original=kinds.slice(0,level.count).map(kind=>({kind,turn:level.turned===undefined?0:Math.floor(rand()*4)}));
        const sites=level.count===3 ? [[2,1],[4,1],[2,3],[5,3]] :
            [[1,1],[3,1],[5,1],[1,3],[3,3],[5,3],[6,4]].slice(0,level.count+1);
        return {width:8,height:6,start:[3,4],level,sites,original,slots:[...original.map(o=>({...o})),null],held:null,study:true};
    },
    tile(s,x,y) { return (x+y)%2 ? 'marble' : 'marbleLight'; },
    orientations:['↘','↙','↖','↗'],
    mission(s) {
        if (s.study) return s.level.turned===undefined ? 'Remember which exhibit stands on each pedestal.' :
            'Remember the exhibits and the direction of their arrows.';
        return s.level.turned===undefined ? 'Restore the gallery. Use the spare pedestal while you swap.' :
            'Restore each exhibit and its original direction.';
    },
    tip() { return 'Take as long as you like. Ring the bell to start the mix-up.'; },
    objects(s) {
        const items=s.sites.map(([x,y],i)=>{
            const o=s.slots[i], name=String.fromCharCode(65+i);
            const facing=o && s.level.turned!==undefined ? ' '+this.orientations[o.turn] : '';
            return {id:'stand'+i,x,y,art:'pedestal',exhibit:o,badge:name+facing,
                label:name+' · '+(o ? o.kind+facing : 'empty')};
        });
        if (s.study) items.push({id:'bell',x:0,y:4,art:'bell',label:'Ring the bell'});
        if (!s.study && s.level.turned!==undefined) items.push({id:'rotate',x:7,y:2,art:'turntable',badge:'↻',label:'Turn exhibit ↻'});
        return items;
    },
    carried(s) { return s.held ? s.held.kind+(s.level.turned!==undefined?' '+this.orientations[s.held.turn]:'') : ''; },
    act(s,id) {
        if (id==='bell') {
            s.study=false;
            const cycle=s.level.cycle, previous=s.slots.slice();
            cycle.forEach((slot,i)=>{ s.slots[cycle[(i+1)%cycle.length]]=previous[slot]; });
            if (s.level.turned!==undefined) s.slots[s.level.turned].turn=(s.slots[s.level.turned].turn+1)%4;
            return {effect:'shuffle',text:'The museum lights are back. What changed?'};
        }
        if (id==='rotate') {
            if (!s.held) return {changed:false,text:'Pick up an exhibit to turn it.'};
            s.held.turn=(s.held.turn+1)%4;
            return {text:'Turned the '+s.held.kind+' to '+this.orientations[s.held.turn]+'.'};
        }
        const i=Number(id.slice(5)), slot=s.slots[i], name=String.fromCharCode(65+i);
        if (s.study) return {changed:false,text:slot ? name+' holds the '+slot.kind+'.' : 'Keep this spare pedestal in mind.'};
        if (s.held && slot) return {changed:false,text:'Your hands are full. Place the '+s.held.kind+' on an empty pedestal.'};
        if (!s.held && !slot) return {changed:false,text:'This pedestal is empty. Choose an exhibit to carry.'};
        if (slot) { s.held=slot; s.slots[i]=null; return {text:'Carrying the '+slot.kind+'. Choose an empty pedestal.'}; }
        s.slots[i]=s.held; s.held=null;
        s.won=s.original.every((o,j)=>s.slots[j]?.kind===o.kind && s.slots[j].turn===o.turn);
        return {text:s.won?'Every exhibit is back in place!':'Placed the '+s.slots[i].kind+' on '+name+'.'};
    }
};
