import * as T from '../vendor/three-0.187.0/three.webgpu.js';
import {Batch} from './architecture.js';
import {random} from './roads.js';

function texture(size,paint){
    const bitmap=document.createElement('canvas');
    bitmap.width=bitmap.height=size;
    paint(bitmap.getContext('2d'));
    const map=new T.CanvasTexture(bitmap);
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    return map;
}

function platform(c){
    const rand=random(328);
    c.translate(768,768);
    const g=c.createRadialGradient(0,0,45,0,0,945);
    g.addColorStop(0,'#a2adbc');g.addColorStop(.4,'#596778');g.addColorStop(.63,'#273342');g.addColorStop(1,'#0e1520');
    c.fillStyle=g;c.fillRect(-768,-768,1536,1536);
    for(let i=0;i<64000;i++){
        c.fillStyle=rand()<.4?'#00000023':'#ffffff1a';
        c.fillRect(rand()*1536-768,rand()*1536-768,1.5,1.5);
    }
    for(let i=-6;i<=6;i++){
        c.fillStyle='#06132233';
        c.fillRect(i*128,-768,1.5,1536);c.fillRect(-768,i*128,1536,1.5);
    }
    for(const [r,w,col] of [[349,23,'#0d1623'],[333,3,'#c1d9e8'],[352,5,'#ff7024'],[289,1,'#314055']]){
        c.lineWidth=w;c.strokeStyle=col;c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.stroke();
    }
    for(let i=0;i<120;i++){
        c.rotate(Math.PI/60);
        c.fillStyle=i%5?'#a1aabe':'white';c.fillRect(-1,339,i%5?2:5,i%5?4:8);
    }
    for(let i=0;i<12;i++){
        c.rotate(Math.PI/6);c.fillStyle='#d3eaf9';c.fillRect(-5,323,10,3);
    }
    c.scale(.55,1);
    const shade=c.createRadialGradient(0,0,90,0,0,320);
    shade.addColorStop(0,'#0c1421ba');shade.addColorStop(1,'#161c2e00');
    c.fillStyle=shade;c.fillRect(-320,-320,640,640);
}

function workshop(c){
    c.fillStyle='#18202a';c.fillRect(0,0,1024,1024);
    for(let i=0;i<8;i++){
        const x=i*128;
        const g=c.createLinearGradient(x,0,x+128,0);
        g.addColorStop(0,'#475361');g.addColorStop(1,'#293746');
        c.fillStyle=g;c.fillRect(x,0,125,1024);
        for(let j=0;j<20;j++){
            c.fillStyle='#10162480';c.fillRect(x,j*52,128,3);
        }
    }
    c.fillStyle='#141e2e';c.fillRect(0,637,1024,309);
    c.fillStyle='#ff7527';c.fillRect(0,632,1024,9);
    c.save();c.translate(80,425);c.transform(1,0,-.17,1,0,0);
    c.fillStyle='#e8f4ff';c.font='bold 131px sans-serif';c.fillText('BAY',0,0);
    c.fillStyle='#ff7527';c.fillText('DRIVE',267,0);c.restore();
    c.font='bold 37px Arial';c.fillStyle='#c3d2e3';c.fillText('M O T O R   W O R K S',126,502);
    for(let j=0;j<5;j++){
        c.fillStyle='#71859c';c.fillRect(48,731+j*14,264,6);
    }
}

export function studio(){
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(33,1,.04,65);
    scene.background=new T.Color(0x131d29);
    const deck=new T.Mesh(new T.PlaneGeometry(14,14),new T.MeshBasicMaterial({map:texture(1536,platform)}));
    deck.rotation.x=-Math.PI/2;scene.add(deck);
    const room=new T.Group();
    room.scale.set(1.7,1.35,1.7);scene.add(room);
    const floor=new T.Mesh(new T.PlaneGeometry(25,25),new T.MeshBasicMaterial({color:0x101722}));
    floor.rotation.x=-Math.PI/2;floor.position.y=-.01;scene.add(floor);
    const logo=new T.MeshBasicMaterial({map:texture(1024,workshop)});
    const m=new Batch(),box=(...a)=>m.box(...a);
    const beams='#1d2938',silver='#6b8499',light='#e0f9ff',orange='#f16921';
    for(let i=0;i<4;i++){
        const a=i*Math.PI/2,dx=Math.cos(a),dz=Math.sin(a);
        const block=(x,y,z,w,h,d,c)=>box(x*dx+z*dz,y,x*dz-z*dx,w,h,d,c,dx,dz);
        block(0,0,7,14,7,.14,beams);
        const wall=new T.Mesh(new T.PlaneGeometry(6.7,5.5),logo);
        wall.position.set(6.9*dz,2.75,-6.9*dx);wall.rotation.y=-a;room.add(wall);
        for(const s of [-1,1]){
            block(s*3.67,0,6.74,.56,6,.45,'#0e1926');
            block(s*3.67,.6,6.48,.085,4.52,.04,light);
            for(let j=0;j<11;j++)block(s*(4.08+j*.28),.04,6.82,.12,5,.31,'#334550');
            block(s*5.5,3.8,6.47,2.9,.12,.17,orange);
            block(s*5.02,0,6.24,2.36,1.18,1.05,i%2?beams:'#ac3b1b');
            block(s*5.02,1.14,6.2,2.58,.086,1.18,silver);
            for(let j=0;j<5;j++){
                block(s*5.02,.09+j*.202,5.69,2.23,.172,.037,beams);
                block(s*5.02,.17+j*.202,5.65,2.1,.024,.046,silver);
            }
            block(s*4.41,0,4,.34,4.92,.34,beams);
            block(s*4.41,.27,4,.35,.72,.35,orange);
            block(s*4.41,1.3,4,.36,2.95,.36,light);
        }
        block(0,6.2,0,8,.089,.2,light);
    }
    for(const h of [7.48,7.88]){
        const tube=new T.Mesh(new T.TorusGeometry(3.88,.045,8,72),new T.MeshBasicMaterial({color:0xe1f8ff}));
        tube.rotation.x=Math.PI/2;tube.position.y=h;scene.add(tube);
    }
    const data=m.pack(),geo=new T.BufferGeometry();
    geo.setIndex(new T.BufferAttribute(data.index,1));
    geo.setAttribute('position',new T.BufferAttribute(data.position,3));
    geo.setAttribute('color',new T.BufferAttribute(data.color,3));
    room.add(new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})));
    scene.add(new T.HemisphereLight(0xebf6ff,0xa2afc6,1.48));
    for(const [x,y,z,col,intensity] of [[-4,7,-4,0xffefd7,2.04],[4,2,2,0xbcdeff,1.78],[0,2,5,0xffc28a,.89]]){
        const lamp=new T.DirectionalLight(col,intensity);lamp.position.set(x,y,z);scene.add(lamp);
    }
    return {scene,camera};
}
