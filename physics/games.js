import {Workshop, Vec} from './world.js';

const colors = ['#52bda5','#f6bc62','#9d91de','#f48372'];
const named = (title, data) => ({title,...data});
const range = (name, labels, start=0) => ({name,labels,start,type:'range'});
const choice = (name, labels, start=0) => ({name,labels,start,type:'choice'});
const toggle = (name, labels, start=0) => ({name,labels,start,type:'toggle'});
const angles = [-48,-15,0,15,48];
const angleLabels = ['48° left','15° left','Level','15° right','48° right'];

export const marbleMail = {
    title:'Marble Mail', action:'Release marble',
    rules:'Tilt the ramp, then release the marble. Deliver it to the mailbox showing the answer. Change the tilt after a miss and try again.',
    levels:[
        ['First delivery','2 + 3',[3,5],5], ['Across town','7 − 3',[4,6],4],
        ['Double delivery','4 + 4',[6,8,9,10],8], ['Afternoon post','12 − 5',[5,8,6,7],7],
        ['Return address','6 + 7',[13,12,11,14],13], ['Last collection','18 − 9',[7,8,9,10],9]
    ].map(([title,sum,bins,answer])=>named(title,{prompt:sum+' = ?',bins,answer})),
    controls:()=>[range('Ramp tilt',angleLabels,2)],
    build(level,[tilt]) {
        const s=new Workshop();
        s.marks.push({kind:'pivot',x:8,y:4.7});
        s.piece('ramp',8,4.7,6.6,.24,{angle:angles[tilt]*Math.PI/180});
        const edges=level.bins.length===2 ? [.2,8,15.8] : [.2,4.05,8,11.95,15.8];
        level.bins.forEach((value,i)=>{
            const x=(edges[i]+edges[i+1])/2, w=edges[i+1]-edges[i];
            s.piece('bin',x,8.35,w-.1,1.1,{label:String(value),color:colors[i],sensor:true});
        });
        for (const x of edges) s.piece('post',x,8.22,.13,1.15);
        const marble=s.piece('marble',8,2.25,.58,.58,{dynamic:true,circle:true,bullet:true});
        s.marks.push({kind:'chute',x:8,y:1.55});
        s.check=()=>{
            const entry=s.hits.find(([p,b])=>p.kind==='bin' && b===marble);
            if (entry) {
                const value=Number(entry[0].label);
                s.finish(value===level.answer, value===level.answer ? 'Delivered to mailbox '+value+'!' : 'It landed in mailbox '+value+'. Try a different tilt.');
            } else if (!marble.body.IsAwake()) s.finish(false,'The marble stopped on the ramp. Give it a tilt.');
            else if (s.time>5 || marble.body.GetPosition().y>10) s.finish(false,'The marble missed the mailboxes. Try another tilt.');
        };
        s.tap=(x,y)=>y<6.4 ? [0,Math.max(0,Math.min(4,Math.round((x-8)/1.4)+2))] : null;
        return s;
    }
};

export const balanceDock = {
    title:'Balance Dock', action:'Test balance',
    rules:'Help the dock robot balance the beam. The numbered crates are fastened to the beam. Slide the movable crate to a numbered notch, then test. A crate farther from the pivot pulls harder.',
    levels:[
        ['Matching crates',[[2,2]],2], ['Long arm',[[4,1]],2], ['Heavy cargo',[[3,4]],4],
        ['Two on deck',[[1,2],[2,3]],2], ['The far notch',[[3,2],[2,3]],3], ['Last shipment',[[2,1],[4,4]],6]
    ].map(([title,loads,weight])=>named(title,{loads,weight,prompt:'Balance the beam with the '+weight+'-unit crate.'})),
    controls:()=>[range('Crate notch',['1','2','3','4'])],
    build(level,[notch]) {
        const s=new Workshop(), y=6.6;
        s.marks.push({kind:'dock',x:8,y:5.7},{kind:'robot',x:1.55,y:7.95});
        const beam=s.piece('beam',8,y,11.5,.32,{dynamic:true,damping:1.2,mass:2});
        s.hinge(beam.body,null,8,5.7,.3);
        // Bolt each crate to the beam as a fixture. Its mass and lever arm determine the torque.
        for (const [weight,offset] of [...level.loads.map(([v,n])=>[v,-n]),[level.weight,notch+1]]) {
            const size=.9+Math.sqrt(weight)*.11;
            s.piece('crate',0,0,size,size,{parent:beam,local:[offset*1.17,-.16-size/2],
                mass:weight,label:String(weight),color:offset>0?colors[0]:colors[1]});
        }
        s.marks.push({kind:'pin',x:8,y:5.7});
        s.check=()=>{
            const a=beam.body.GetAngle();
            if (s.time>1.3 && Math.abs(a)<.012 && Math.abs(beam.body.GetAngularVelocity())<.015) s.finish(true,'The beam stayed level!');
            else if (s.time>2.2) s.finish(false,(a<0?'The left side':'The right side')+' tipped down. Move the crate and test again.');
        };
        s.tap=(x,y)=>x>8 && y>4 && y<8 ? [0,Math.max(0,Math.min(3,Math.round((x-8)/1.17)-1))] : null;
        return s;
    }
};

export const dominoDelivery = {
    title:'Domino Delivery', action:'Tip first domino',
    rules:'Fill breaks in the chain with the spare dominoes. Tap a marked space to place or remove one. Tip the striped starter and ring bells 1, 2 and 3 in order.',
    levels:[
        ['One missing link',[4],[2.5,4],false], ['Back across',[7],[7,4.5],true],
        ['Double gap',[2,7],[2,4.5,7],false], ['Return route',[3,8],[6.5,8,3],true],
        ['Long delivery',[2,5,8],[3.5,8,2,5],false], ['Closing bells',[1,4,7],[4,2.5,7,1],true]
    ].map(([title,gaps,sites,reverse])=>named(title,{gaps,sites,reverse,prompt:'Ring all three bells with '+gaps.length+' spare '+(gaps.length===1?'domino.':'dominoes.')})),
    controls:l=>l.sites.map((_,i)=>toggle('Space '+String.fromCharCode(65+i),['Empty','Placed'])),
    build(level,placed) {
        const s=new Workshop(), dir=level.reverse?-1:1, ground=8;
        const x=i=>level.reverse?14.1-i*1.18:1.9+i*1.18;
        s.piece('ground',8,ground+.22,15.5,.44);
        const tile=(i,starter=false)=>s.piece('domino',x(i),ground-.91,.24,1.82,{dynamic:true,friction:.65,color:starter?colors[3]:colors[0],index:i,starter});
        const first=tile(0,true);
        for(let i=1;i<=10;i++) if(!level.gaps.includes(i)) tile(i);
        level.sites.forEach((site,i)=>{
            s.marks.push({kind:'socket',x:x(site),y:ground,index:i,label:String.fromCharCode(65+i),filled:!!placed[i]});
            if(placed[i]) tile(site);
        });
        const bells=[3,6,10].map((i,n)=>s.piece('bell',x(i)+dir*.65,ground-1.42,.45,.45,
            {circle:true,sensor:true,index:i,label:String(n+1),color:colors[1]}));
        let rung=0;
        s.release=()=>{
            first.body.SetLinearVelocity(new Vec(dir*1.6,0));
            first.body.SetAngularVelocity(dir*4.5);
        };
        s.check=()=>{
            for(const [bell,other] of s.hits) {
                if(bell!==bells[rung] || other?.index!==bell.index) continue;
                bell.lit=true; s.notes.push(470+rung*140); rung++;
                s.progress='Bell '+rung+' of 3 rang.';
                if(rung===3) { s.finish(true,'All three bells rang in order!');return; }
            }
            if(s.time>8 || !s.pieces.some(p=>p.kind==='domino' && p.body.IsAwake()))
                s.finish(false,'The chain rang '+rung+' of 3 bells. Adjust the gaps and try again.');
        };
        s.tap=(px,py)=>{
            if(py<5.5) return;
            const i=level.sites.findIndex(site=>Math.abs(x(site)-px)<.6);
            return i<0?null:[i,1-placed[i]];
        };
        return s;
    }
};

export const craneLetters = {
    title:'Crane Letters', action:'Drop letter',
    rules:'Read the clue and choose the missing letter. Move the trolley above the empty tray. The tile swings as the crane moves. Release it when it is over the gap.',
    levels:[
        ['At the vet','CAT',1,'A pet that meows.','OAE'], ['Morning sky','SUN',0,'It shines in the sky.','MTS'],
        ['In the pond','FISH',2,'It swims and has fins.','SRL'], ['On the farm','GOAT',3,'A farm animal with horns.','DPT'],
        ['Busy wings','ROBIN',1,'A garden bird with a red breast.','EAO'], ['Midnight visitor','MOUSE',3,'A tiny animal that squeaks.','SCT']
    ].map(([title,word,gap,clue,letters])=>named(title,{word,gap,letters:[...letters],prompt:word.slice(0,gap)+'＿'+word.slice(gap+1)+' · '+clue})),
    controls:l=>[choice('Letter',l.letters),range('Trolley',Array.from(l.word,(_,i)=>String(i+1)),l.gap===0?l.word.length-1:0)],
    build(level,values) {
        const s=new Workshop(), pitch=2.3, x=i=>8+(i-(level.word.length-1)/2)*pitch;
        let destination=x(values[1]);
        const cart=s.piece('trolley',destination,2.1,1.35,.48,{kinematic:true});
        const letter=s.piece('letter',destination,4.35,.89,.89,{dynamic:true,damping:1.55,label:level.letters[values[0]],color:colors[1]});
        const joint=s.hinge(letter.body,cart.body,destination,2.1);
        letter.body.SetLinearDamping(1.45);
        s.marks.push({kind:'rail',x:8,y:1.75},{kind:'cable',cart,letter});
        [...level.word].forEach((ch,i)=>{
            s.piece('tray',x(i),8.55,pitch-.15,1,{sensor:true,index:i,label:i===level.gap?'?':ch,color:i===level.gap?colors[0]:'#b9ccbd'});
        });
        s.preview=true;
        s.adjust=([choiceIndex,position])=>{
            destination=x(position);
            letter.label=level.letters[choiceIndex];
        };
        s.beforeStep=()=>{
            const distance=destination-cart.body.GetPosition().x;
            const speed=Math.max(-4.4,Math.min(4.4,distance*6));
            cart.body.SetLinearVelocity(new Vec(speed,0));
        };
        s.release=()=>{ s.world.DestroyJoint(joint); letter.body.SetLinearDamping(0); };
        s.check=()=>{
            const hit=s.hits.find(([tray,b])=>tray.kind==='tray' && b===letter);
            if(hit) {
                if(hit[0].index!==level.gap) s.finish(false,'The tile landed outside the gap. Let the swing settle or release earlier.');
                else if(letter.label!==level.word[level.gap]) s.finish(false,'That letter reached the gap. Try a different letter for this word.');
                else { hit[0].label=letter.label; s.finish(true,'You spelled '+level.word+'!'); }
            } else if(letter.body.GetPosition().y>10 || s.time>4) s.finish(false,'The tile missed the trays. Move the trolley and try again.');
        };
        s.tap=(px)=>[1,Math.max(0,Math.min(level.word.length-1,Math.round((px-x(0))/pitch)))];
        return s;
    }
};

export const pinballPost = {
    title:'Pinball Post', action:'Launch ball',
    rules:'Read the word in the prompt. Turn the numbered bumpers between their two diagonal positions. Launch the ball to light the letter targets in spelling order. The launcher arrow shows where the ball starts.',
    levels:[
        ['First stamp','CAT',[[1.5,2.4],[8,2.4],[8,7.5],[14.5,7.5]]],
        ['Return post','DOG',[[14.5,7.6],[6,7.6],[6,2.5],[13.5,2.5]]],
        ['Along the pier','SUN',[[3,8.5],[3,3],[12,3],[12,8.5]]],
        ['Night route','STAR',[[1.4,2],[12,2],[12,6],[4,6],[4,9]]],
        ['Express post','FROG',[[13,8.6],[13,3],[4,3],[4,7],[9.2,7]]],
        ['Last letter','BIRD',[[2,8.5],[8,8.5],[8,2],[13.5,2],[13.5,7]]]
    ].map(([title,word,path])=>named(title,{word,path,prompt:'Light the targets in order · '+[...word].join(' → ')})),
    controls:l=>l.path.slice(1,-1).map((_,i)=>toggle('Bumper '+(i+1),['╱','╲'])),
    build(level,values) {
        const s=new Workshop(0), path=level.path, targets=[], bumpers=[];
        const direction=(a,b)=>[Math.sign(b[0]-a[0]),Math.sign(b[1]-a[1])];
        const radius=.24, halfThickness=.12;
        path.slice(1).forEach((b,i)=>{
            const a=path[i], [dx,dy]=direction(a,b);
            targets.push(s.piece('target',(a[0]+b[0])/2,(a[1]+b[1])/2,1.02,1.02,
                {circle:true,sensor:true,index:i,label:level.word[i],color:colors[i%4]}));
            if(i===path.length-2) return;
            const [ox,oy]=direction(b,path[i+2]);
            // Offset the hinge so a ball of this radius reflects exactly at the path corner.
            const offset=(radius+halfThickness)/Math.SQRT2;
            const bumper=s.piece('bumper',b[0]+(dx-ox)*offset,b[1]+(dy-oy)*offset,2.25,2*halfThickness,
                {angle:values[i]?Math.PI/4:-Math.PI/4,bounce:1,friction:0,label:String(i+1),color:'#405e6d'});
            bumpers.push(bumper);
        });
        const [dx,dy]=direction(path[0],path[1]), [sx,sy]=path[0];
        s.marks.push({kind:'launcher',x:sx,y:sy,angle:Math.atan2(dy,dx)});
        const ball=s.piece('marble',sx,sy,2*radius,2*radius,{circle:true,dynamic:true,bullet:true,bounce:1,friction:0});
        s.release=()=>ball.body.SetLinearVelocity(new Vec(6.7*dx,6.7*dy));
        let next=0;
        s.check=()=>{
            for(const [target,other] of s.hits) {
                if (target.kind!=='target' || other!==ball || target.lit) continue;
                if(target!==targets[next]) {s.finish(false,'The next letter was '+level.word[next]+'. Turn a bumper and try again.');return;}
                target.lit=true; s.notes.push(470+next*120); next++;
                if(next===targets.length) {s.finish(true,'Delivered in order · '+level.word+'!');return;}
                s.progress='Lit '+level.word.slice(0,next)+' · Next letter '+level.word[next];
            }
            const p=ball.body.GetPosition();
            if(p.x<-.3 || p.x>16.3 || p.y<-.3 || p.y>10.3 || s.time>9)
                s.finish(false,'The ball missed '+level.word[next]+'. Change a bumper and launch again.');
        };
        s.tap=(px,py)=>{
            const i=bumpers.findIndex(p=>Math.hypot(p.x-px,p.y-py)<1.25);
            return i<0?null:[i,1-values[i]];
        };
        return s;
    }
};

export const games={mail:marbleMail,balance:balanceDock,domino:dominoDelivery,crane:craneLetters,pinball:pinballPost};
