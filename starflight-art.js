'use strict';

const starflightArt = (() => {
    function oval(c, x,y,rx,ry, color) {
        c.fillStyle=color;
        c.beginPath(); c.ellipse(x,y,rx,ry,0,0,Math.PI*2); c.fill();
    }
    function shape(c,color,trace) {
        c.fillStyle=color; c.beginPath(); trace(); c.closePath(); c.fill();
    }
    function star(c,x,y,r,color) {
        shape(c,color,()=>{
            c.moveTo(x,y-r); c.quadraticCurveTo(x+r*.16,y-r*.16,x+r*.8,y);
            c.quadraticCurveTo(x+r*.16,y+r*.16,x,y+r); c.quadraticCurveTo(x-r*.16,y+r*.16,x-r*.8,y);
            c.quadraticCurveTo(x-r*.16,y-r*.16,x,y-r);
        });
    }
    function gradient(c,x,y,x2,y2,stops) {
        const g=c.createLinearGradient(x,y,x2,y2);
        stops.forEach(([at,color])=>g.addColorStop(at,color)); return g;
    }
    const planets = [
        ['#ffcc9f','#e98477','#a75178','#683b69'],
        ['#b2ffef','#60d5cc','#378aa7','#234c77'],
        ['#dfc4ff','#ac8ae6','#7664b6','#464582'],
        ['#ffe2a1','#f0b660','#cf8468','#875676']
    ];
    function globe(kind,seed) {
        const img=document.createElement('canvas'); img.width=img.height=256;
        const c=img.getContext('2d'), colors=planets[kind],rand=makePRNG(seed);
        c.translate(128,128); c.scale(120,120);
        c.beginPath();c.arc(0,0,1,0,2*Math.PI);c.clip();c.rotate(-.27);
        c.fillStyle=gradient(c,-.7,-.85,.75,.9,[[0,colors[0]],[.44,colors[1]],[1,colors[3]]]);
        c.fillRect(-1,-1,2,2);
        if (kind===0 || kind===3) {
            for(let i=0;i<12;i++){
                const y=-1.05+i*.18+rand()*.05, bend=.14+rand()*.16, thick=.035+rand()*.095;
                c.globalAlpha=.35+rand()*.24;
                shape(c,colors[i%4],()=>{
                    c.moveTo(-1.1,y);c.bezierCurveTo(-.45,y+bend,.45,y+bend,1.1,y-.10);
                    c.lineTo(1.1,y+thick-.10);c.bezierCurveTo(.45,y+bend+thick,-.45,y+bend+thick,-1.1,y+thick);
                });
            }
        } else {
            for(let i=0;i<21;i++){
                const x=rand()*2-1,y=rand()*2-1,r=.025+rand()**2*.16;
                c.globalAlpha=.40;oval(c,x,y+.015,r,r*.79,colors[0]);oval(c,x,y,r,r*.76,colors[2]);
                c.globalAlpha=.26;oval(c,x+.012,y+.018,r*.68,r*.51,colors[1]);
            }
        }
        c.globalAlpha=1;
        const shade=c.createRadialGradient(-.36,-.45,.17,.04,0,1.05);
        shade.addColorStop(0,'#ffffff15');shade.addColorStop(.58,'#18164300');shade.addColorStop(1,'#15133e83');
        c.fillStyle=shade;c.fillRect(-1,-1,2,2);
        c.beginPath();c.arc(0,0,.993,0,Math.PI*2);c.strokeStyle=colors[0]+'8c';c.lineWidth=.014;c.stroke();
        return img;
    }

    // Local coordinates keep the pilot, glass canopy and hull together as the saucer banks.
    function pilot(c,x,y,size,tilt,scarf=0) {
        const [band,tip]=[['#e76962','#f98b77'],['#31bdac','#70fae4'],['#f5a244','#ffdf77']][scarf];
        c.save();c.translate(x,y);c.scale(size,size);c.rotate(tilt);
        const dome=gradient(c,-12,-29,14,1,[[0,'#d7fcfff2'],[.46,'#85dbebc9'],[1,'#519dbeb3']]);
        oval(c,0,-8,17,20,dome);
        oval(c,-1,-9,10.6,15,'#14283d');
        oval(c,-5.7,-11,4.7,6,'#fff6dc');oval(c,1,-11,5.2,6,'#fff6dc');
        oval(c,-1,0,7.6,7.5,'#fff2d6');
        oval(c,-5.7,-12,1.35,1.8,'#15273b');oval(c,1.9,-12,1.35,1.8,'#15273b');
        shape(c,'#f5a244',()=>{c.moveTo(-3.9,-9.6);c.quadraticCurveTo(-1.8,-11,.5,-9.4);c.lineTo(-2,-6.8);});
        oval(c,4.8,-8.7,1.8,.85,'#f2b1a3');
        shape(c,band,()=>{c.moveTo(-10,-5);c.quadraticCurveTo(-2,-2.5,8,-5.7);c.lineTo(7,-3);c.quadraticCurveTo(-2,0,-10,-2.6);});
        shape(c,tip,()=>{c.moveTo(6,-4);c.lineTo(14,-2);c.lineTo(11,1);c.lineTo(6,-1);});
        c.beginPath();c.ellipse(0,-8,16.9,19.5,0,Math.PI,2*Math.PI);
        c.lineWidth=1.5;c.strokeStyle='#d5fff7';c.stroke();
        c.beginPath();c.ellipse(-.8,-8,13.3,15.9,0,3.68,4.48);c.strokeStyle='#ffffffa3';c.lineWidth=2;c.stroke();
        oval(c,0,5,26,8.5,'#312a5a');
        oval(c,0,3.4,29,7.4,gradient(c,0,-3,0,11,[[0,'#eeeff6'],[.38,'#9ccbd4'],[.55,'#8a90bb'],[1,'#5b4b85']]));
        oval(c,0,1.8,28.5,4.2,gradient(c,-18,0,24,3,[[0,'#a4eaeb'],[.52,'#d4f7ed'],[1,'#839abf']]));
        oval(c,0,1,16,2.2,'#41647c');
        for(const lx of [-17,-6,6,17])oval(c,lx,6.6-Math.abs(lx)*.064,2,.95,'#fff3b7');
        oval(c,0,11.1,8.2,2.2,'#65ead7');
        c.restore();
    }

    function backdrop(c,w,h) {
        c.fillStyle=gradient(c,0,0,w*.7,h,[[0,'#0c112d'],[.4,'#1c2049'],[.73,'#193454'],[1,'#194960']]);
        c.fillRect(0,0,w,h);
        for(const [x,y,r,rgb] of [[.78,.31,.52,'107,69,157'],[.11,.60,.38,'45,133,145'],[.47,.10,.39,'74,71,143']]){
            const glow=c.createRadialGradient(w*x,h*y,0,w*x,h*y,Math.max(w,h)*r);
            glow.addColorStop(0,'rgba('+rgb+',.34)');glow.addColorStop(1,'rgba('+rgb+',0)');
            c.fillStyle=glow;c.fillRect(0,0,w,h);
        }
    }
    return {pilot, globe, backdrop, star, planets};
})();
