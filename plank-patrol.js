'use strict';

const plankPatrol = {
    title: 'Plank Patrol',
    intro: 'Count the stripes on a plank to see how many squares it covers. Pick up a plank, then select a bridge to lay it. Use the exact number of planks shown for each gap and fill its full length. Cross the finished bridges to reach the flag.',
    levels: [
        ['First Crossing', [2,3], [2], [1]], ['One More Stripe', [1,2,4], [3], [2]],
        ['The Long Board', [2,4,1], [4], [1]], ['Pebble Brook', [1,3,2], [5], [2]],
        ['There and Back', [1,2,3], [2,3], [1,1]], ['Three Little Planks', [1,2,1,4], [4], [3]],
        ['Twin Creeks', [1,3,2,4], [4,6], [2,2]], ['The Spare Plank', [1,2,3,4,5], [5,7], [2,2]],
        ['Willow Bend', [1,1,2,3,4], [4,7], [3,2]], ['Island Hopping', [3,2,1,4,2], [6,5], [2,2]],
        ['Long Way Home', [1,2,3,1,4], [6,5], [3,2]], ['North Fork', [1,4,2,3,2,1], [7,6], [3,3]]
    ].map(([title,stock,gaps,counts]) => ({title,stock,gaps,counts})),
    create(level) {
        const far = 3+Math.max(...level.gaps);
        const bridges = level.gaps.map((gap,i) => ({
            gap, count:level.counts[i], x:i ? far : far-gap-1, y:i ? 4 : 1, dir:i ? -1 : 1, pieces:[]
        }));
        return {width:far+2, height:6, stock:level.stock, bridges, far, held:null, start:[1,1]};
    },
    total(s, bridge) { return bridge.pieces.reduce((sum,id) => sum+s.stock[id],0); },
    tile(s,x,y) {
        if (x>=s.far || (y<=2 && x<=s.bridges[0].x) ||
            (y>=4 && s.bridges[1] && x<s.far-s.bridges[1].gap)) return 'grass';
        for (const b of s.bridges) {
            const distance = (x-b.x)*b.dir;
            if (y===b.y && distance>0 && distance<=this.total(s,b)) return 'wood';
        }
        return 'water';
    },
    mission(s) {
        return s.bridges.map((b,i) => (i ? 'Return' : 'Outward') + ' bridge · ' + b.gap +
            ' squares with ' + b.count + (b.count===1 ? ' plank' : ' planks')).join('  /  ');
    },
    tip() { return 'Pick up a striped plank, then select the bridge to lay it.'; },
    objects(s) {
        const items=[];
        s.stock.forEach((value,i) => {
            if (s.bridges.some(b => b.pieces.includes(i))) return;
            const carried=s.held===i;
            items.push({id:'rack'+i, x:i%3, y:i<3 ? 0 : 2, art:carried?'rack':'plank', value,
                badge:carried?'↩':String(value), label:(carried?'Return ':'Plank ')+value, selected:carried});
        });
        s.bridges.forEach((b,i) => items.push({id:'span'+i,x:b.x,y:b.y,art:'post',stand:true,
            badge:this.total(s,b)+'/'+b.gap, label:(i?'Return bridge ':'Outward bridge ')+this.total(s,b)+'/'+b.gap}));
        items.push({id:'flag', x:s.bridges.length===1 ? s.far+1 : 0, y:s.bridges.length===1 ? 2 : 5,
            art:'flag',label:'Reach the flag',stand:true});
        return items;
    },
    carried(s) { return s.held===null ? '' : '▥ '+s.stock[s.held]; },
    act(s,id) {
        if (id.startsWith('rack')) {
            const i=Number(id.slice(4));
            if (s.held===i) { s.held=null; return {text:'Plank returned to its rack.'}; }
            s.held=i;
            return {text:'Carrying '+s.stock[i]+'. Select a bridge to lay it.'};
        }
        if (id==='flag') { s.won=true; return {text:'Across safely! You built the whole route.'}; }
        const b=s.bridges[Number(id.slice(4))], total=this.total(s,b);
        if (s.held===null) {
            if (!b.pieces.length) return {changed:false,text:'Pick up a plank at the timber rack first.'};
            s.held=b.pieces.pop();
            return {text:'Lifted the last plank. Lay it again or take it back to its rack.'};
        }
        const length=s.stock[s.held], next=total+length, slots=b.count-b.pieces.length-1;
        if (next>b.gap || slots<0 || (slots===0 && next!==b.gap) || (next===b.gap && slots!==0)) {
            const used=b.pieces.length+1;
            return {changed:false,text:'That would use '+used+(used===1?' plank':' planks')+' and cover '+next+
                (next===1?' square.':' squares.')+' The bridge needs '+b.gap+' squares and '+b.count+(b.count===1?' plank.':' planks.')};
        }
        b.pieces.push(s.held); s.held=null;
        return {text:next===b.gap ? 'Bridge complete! Walk across or choose your next destination.' :
            next+' of '+b.gap+' squares built. '+(b.gap-next)+' more to reach the bank.'};
    }
};
