import * as T from '../vendor/three-0.187.0/three.webgpu.js';

const palette={
    carpet:0x22232c,graphite:0x343643,red:0xdb3c2b,rubber:0x161820,belt:0x2d2932,
    satin:0xadb4bd,leather:0xac562e,suede:0x6e3526,piping:0xf8af61,mirror:0x566879
};

// Combine upholstery and trim by motion, keeping the wheel on its own pivot.
function assembly(parts,group){
    const xyz=[],rgb=[],indices=[];
    for(const [name,[vertices,faces]] of Object.entries(parts)){
        if(!name.startsWith(group+'.'))continue;
        const color=new T.Color(palette[name.split('.')[1]]);
        for(const i of faces)indices.push(i+xyz.length/3);
        for(const v of vertices)xyz.push(v*.001);
        for(let i=0;i<vertices.length;i+=3)rgb.push(color.r,color.g,color.b);
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    geometry.setIndex(indices);geometry.computeVertexNormals();
    return new T.Mesh(geometry,new T.MeshPhongMaterial({vertexColors:true,shininess:24,specular:0x191b21}));
}

function display(body,w,h,x,y,z,width,height,tilt){
    const screen=document.createElement('canvas');
    screen.width=width;screen.height=height;
    const map=new T.CanvasTexture(screen);
    map.colorSpace=T.SRGBColorSpace;
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));
    mesh.position.set(x,y,z);mesh.rotation.x=tilt;body.add(mesh);
    return {map,c:screen.getContext('2d')};
}

function dial(c,x,label,value,max){
    c.save();c.translate(x,80);
    c.strokeStyle='#acb5bf';c.lineWidth=3;
    c.beginPath();c.arc(0,0,74,0,Math.PI*2);c.stroke();
    c.font='bold 13px Arial';c.textAlign='center';c.textBaseline='middle';
    for(let i=0;i<=40;i++){
        const a=Math.PI*(.75+i*.0375),u=Math.cos(a),v=Math.sin(a);
        c.strokeStyle=i>34?'#ff633a':'#e0e6ea';c.lineWidth=i%5?1.5:3;
        const r=i%5?64:58;
        c.beginPath();c.moveTo(u*r,v*r);c.lineTo(u*69,v*69);c.stroke();
        if(!(i%5)){c.fillStyle=c.strokeStyle;c.fillText(i*max/40,u*46,v*46);}
    }
    c.fillStyle='#ffae57';c.fillText(label,0,49);
    c.rotate(Math.PI*(.75+1.5*Math.min(value/max,1)));
    c.fillStyle='#ff5026';c.fillRect(-10,-2,75,4);
    c.fillStyle='#98a2ae';c.beginPath();c.arc(0,0,7,0,Math.PI*2);c.fill();
    c.restore();
}

export function cabin(car,parts){
    const body=car.body;
    body.add(assembly(parts,'cabin'));
    const column=new T.Group();
    column.position.set(-.394,.944,-.329);column.rotation.x=-.26;
    body.add(column);
    car.steering=assembly(parts,'steer');column.add(car.steering);

    const radio=display(body,.209,.09,0,.757,-.432,384,160,-.19);
    const r=radio.c;
    r.fillStyle='#101e29';r.fillRect(0,0,384,160);
    r.fillStyle='#f58c3c';r.font='bold 23px Arial';r.fillText('FM   1',19,35);
    r.fillStyle='#e6f3fb';r.font='bold 56px Arial';r.fillText('98.5',15,95);
    r.font='bold 26px Arial';r.fillText('BAY  RADIO',193,93);
    for(let i=0;i<42;i++)r.fillRect(21+8.2*i,119,2,i%5?10:21);
    r.fillStyle='#ff7525';r.fillRect(151,111,5,39);

    const {map,c}=display(body,.407,.132,-.394,.938,-.514,512,166,0);
    car.instruments=(speed,rpm,gear)=>{
        c.fillStyle='#090f18';c.fillRect(0,0,512,166);
        dial(c,91,'MPH',speed,160);dial(c,421,'×1000',rpm*8,8);
        c.textAlign='center';c.font='bold 20px Arial';
        c.fillStyle='#ff984b';c.fillText('V E L O',256,34);
        c.fillStyle='#f1f8ff';c.font='bold 64px Arial';c.fillText(Math.round(speed),256,92);
        c.font='bold 20px Arial';c.fillText('MPH     '+gear,256,117);
        map.needsUpdate=true;
    };
    car.instruments(0,0,'P');
}

// Only the driver view needs a second render. Keep the mirror small and
// refresh it at 10 Hz. The main pass rebuilds visibility for the windshield.
export function rearView(car,renderer,world,time){
    if(!car.mirror){
        const target=new T.RenderTarget(288,80);
        const camera=new T.PerspectiveCamera(22,3.6,.15,4500);
        const geo=new T.PlaneGeometry(.21,.057);
        const uv=geo.attributes.uv;
        for(let i=0;i<uv.count;i++){
            uv.setX(i,1-uv.getX(i));
            uv.setY(i,1-uv.getY(i));
        }
        const panel=new T.Mesh(geo,new T.MeshBasicMaterial({map:target.texture}));
        panel.position.set(0,1.259,-.457);
        car.body.add(panel);
        car.mirror={camera,panel,target,next:0};
    }
    const {camera,panel,target,next}=car.mirror;
    panel.visible=true;
    if(time<next)return;
    car.mirror.next=time+100;
    car.localToWorld(camera.position.set(0,1.28,1.85));
    car.getWorldQuaternion(camera.quaternion);
    camera.rotateY(Math.PI);camera.rotateX(-.06);
    world.visibility.update(camera,world.tiles);
    world.fleet?.update(world.traffic.cars,world.trafficHeight,world.visibility);
    car.visible=false;
    renderer.setRenderTarget(target);
    renderer.render(world.scene,camera);
    renderer.setRenderTarget(null);
    car.visible=true;
}
