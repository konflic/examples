const ink='#294b51', wood='#dba669', cream='#fff2ce';
function box(c,x,y,w,h,fill,r=.09) {
    c.beginPath(); c.roundRect(x-w/2,y-h/2,w,h,Math.min(r,w/2,h/2));
    c.fillStyle=fill; c.fill(); c.lineWidth=.045; c.strokeStyle=ink; c.stroke();
}
function disk(c,x,y,r,fill) {
    c.beginPath(); c.arc(x,y,r,0,2*Math.PI); c.fillStyle=fill;c.fill();
    c.strokeStyle=ink; c.lineWidth=.045; c.stroke();
}
function line(c,x,y,xx,yy,color=ink,width=.05) {
    c.beginPath(); c.moveTo(x,y); c.lineTo(xx,yy); c.strokeStyle=color; c.lineWidth=width; c.stroke();
}
function text(c,s,x,y,size,color=ink) {
    c.fillStyle=color;c.font='bold '+size+'px system-ui, sans-serif';
    c.textAlign='center';c.textBaseline='middle';c.fillText(s,x,y);
}
function mark(c,m,scene) {
    c.save(); c.translate(m.x||0,m.y||0);
    switch(m.kind) {
    case 'chute':
        box(c,0,-.4,1.52,.15,'#42636b');
        for(const x of [-.61,.61])disk(c,x,-.4,.045,cream);
        box(c,0,-.13,1.04,.47,'#5e7d84');box(c,0,.09,.83,.16,cream);
        for(const x of [-.22,0,.22])line(c,x,-.25,x,-.06,'#bdd6cd',.045);break;
    case 'dock':
    case 'pivot':
        box(c,0,1.24,.43,2.52,'#729998');
        box(c,0,2.53,2.05,.27,'#557573');break;
    case 'pin': disk(c,0,0,.13,cream);break;
    case 'robot':
        box(c,0,.12,.87,.7,'#a394db');box(c,0,-.48,.99,.67,'#b7a9e3');
        box(c,0,-.47,.74,.34,ink);for(const n of [-1,1]) {
            disk(c,n*.19,-.46,.065,'#9bffe5');box(c,n*.25,.55,.3,.22,ink);
        }
        line(c,.19,-.84,.25,-1.02);disk(c,.25,-1.05,.08,'#f9b755');break;
    case 'socket':
        c.setLineDash([.09,.09]);c.strokeStyle=ink;c.lineWidth=.04;
        c.strokeRect(-.2,-1.91,.4,1.87);c.setLineDash([]);
        disk(c,0,.77,.32,m.filled?'#77cfb5':cream);text(c,m.label,0,.78,.4);break;
    case 'rail':
        box(c,0,0,13.4,.22,'#70888e');
        for(let x=-6.1;x<6.4;x+=1)disk(c,x,0,.045,cream);break;
    case 'cable': {
        if(scene.running) break;
        const cart=m.cart.body.GetPosition(),tile=m.letter.body.GetPosition();
        line(c,cart.x,cart.y,tile.x,tile.y,ink,.07);break;
    }
    case 'launcher':
        c.rotate(m.angle);box(c,-.38,0,1.05,.66,'#568c83');
        text(c,'➜',-.85,0,.49,ink);break;
    }
    c.restore();
}
function piece(c,p) {
    const pos=p.body.GetPosition(), w=p.w, h=p.h;
    c.save();c.translate(pos.x,pos.y);c.rotate(p.body.GetAngle());
    if(p.local)c.translate(...p.local);
    switch(p.kind) {
    case 'marble': {
        const r=w/2,g=c.createRadialGradient(-r*.34,-r*.45,0,0,0,r);
        g.addColorStop(0,'#fff2b3');g.addColorStop(.26,'#ffb25d');g.addColorStop(.64,'#ef7851');g.addColorStop(1,'#9b4950');
        disk(c,0,0,r,g);
        c.beginPath();c.arc(0,0,r*.65,.38,1.95);c.strokeStyle='#ffcb85';c.lineWidth=.045;c.stroke();break;
    }
    case 'ramp':
    case 'beam':
        box(c,0,0,w,h,wood);line(c,-w*.46,0,w*.46,0,'#a57449',.035);
        if(p.kind==='beam'){
            for(let i=1;i<=4;i++) for(const sign of [-1,1]) {
                const x=sign*i*1.17;line(c,x,.14,x,.32);
                text(c,String(i),x,.65,.49);
            }
        }
        disk(c,0,0,.12,cream);break;
    case 'bin':
    case 'tray':
        box(c,0,.13,w,.82,p.color,.13);
        box(c,0,-.36,w+.03,.17,cream,.07);
        if(p.kind==='bin'){
            const x=-w*.32;
            box(c,x,.13,.62,.4,cream,.04);
            line(c,x-.3,-.05,x,.17);line(c,x,.17,x+.3,-.05);
            for(const sign of [-1,1])disk(c,sign*(w/2-.16),.35,.032,cream);
        }
        text(c,p.label,0,.12,.65);break;
    case 'post':box(c,0,0,w,h,'#4e7478');break;
    case 'crate':
    case 'letter':
        box(c,0,0,w,h,p.color,.11);
        box(c,0,0,w*.78,h*.78,cream,.07);text(c,p.label,0,.015,h*.62);break;
    case 'ground':
        box(c,0,0,w,h,wood);line(c,-w*.47,.055,w*.47,.055,'#976e48');break;
    case 'domino':
        box(c,0,0,w,h,p.color,.06);line(c,-w*.45,0,w*.45,0);
        if(p.starter){for(const y of [-.53,-.35,.35,.53])line(c,-.09,y,.09,y+.09,cream,.055);}
        else for(const y of [-.45,.42]) disk(c,0,y,.045,cream);
        break;
    case 'bell':
        // The circular bell is a contact sensor struck by a falling domino.
        disk(c,0,0,w/2,p.lit?'#79e5a5':'#f6c15f');
        disk(c,0,0,.055,ink);line(c,0,-.24,0,-.55);
        disk(c,0,-.84,.32,p.lit?'#79e5a5':cream);text(c,p.label,0,-.83,.41);break;
    case 'trolley':
        box(c,0,0,w,h,'#699f9a');for(const x of [-.43,.43])disk(c,x,-.16,.13,ink);
        box(c,0,.12,.39,.39,cream);disk(c,0,.12,.09,ink);break;
    case 'bumper':{
        box(c,0,0,w,h,p.color);box(c,0,0,w*.8,.08,'#e1ba7d');
        c.rotate(-p.body.GetAngle());disk(c,0,0,.26,cream);text(c,p.label,0,.008,.36);break;
    }
    case 'target':
        if(p.lit){c.shadowColor='#45ae63';c.shadowBlur=c.getTransform().a*.18;}
        disk(c,0,0,w/2,p.lit?'#5ad497':p.color);disk(c,0,0,w*.37,p.lit?'#d2ffce':cream);
        text(c,p.label,0,.015,.51);break;
    }
    c.restore();
}

export function paint(canvas,scene) {
    const c=canvas.getContext('2d'),rect=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2);
    const w=Math.round(rect.width*dpr),h=Math.round(rect.height*dpr);
    if(!w||!h)return;
    if(canvas.width!==w || canvas.height!==h){canvas.width=w;canvas.height=h;}
    const scale=Math.min(w/16,h/10);
    c.setTransform(1,0,0,1,0,0);
    const paper=c.createLinearGradient(0,0,0,h);
    paper.addColorStop(0,'#e8f4e3');paper.addColorStop(.68,'#d7e9d8');paper.addColorStop(1,'#bdd6cd');
    c.fillStyle=paper;c.fillRect(0,0,w,h);
    c.setTransform(scale,0,0,scale,(w-scale*16)/2,(h-scale*10)/2);
    for(let i=0;i<=16;i++)line(c,i,0,i,10,'#7d9d902e',.016);
    for(let i=0;i<=10;i++)line(c,0,i,16,i,'#7d9d902e',.016);
    for(const m of scene.marks) if(m.kind!=='pin')mark(c,m,scene);
    for(const p of scene.pieces) piece(c,p);
    for(const m of scene.marks) if(m.kind==='pin')mark(c,m,scene);
}
export function boardPoint(canvas,event) {
    const rect=canvas.getBoundingClientRect(),scale=Math.min(rect.width/16,rect.height/10);
    return [(event.clientX-rect.left-rect.width/2)/scale+8,(event.clientY-rect.top-rect.height/2)/scale+5];
}
