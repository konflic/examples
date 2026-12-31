import {shopAt} from './layout.js';
import {titles} from './course-art.js';
import {ShapeUtils,Vector2,Color,IcosahedronGeometry} from '../vendor/three-0.187.0/three.core.js';
import {paintLabels} from './streetscape.js';
import {random,clamp,key,cell} from './roads.js';

const signs=['PACIFIC','MARKET','LA LUNA','COFFEE','BURGER','BAY CITY','HOTEL','BAKERY'];
const accents=['#226565','#c2462c','#174875','#914232','#e08c32','#255149','#273849','#b65e44'];
// Four blocks of tiled facades share an atlas with storefronts and a white sample for solid geometry.
export function atlas(){
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=2048;
    const c=canvas.getContext('2d'), rand=random(83);
    function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h);}
    rect(0,0,2048,2048,'white');
    for(let k=0;k<4;k++) for(let i=0;i<8;i++) for(let j=0;j<8;j++){
        c.save();
        c.translate((k%2)*1024+i*128,Math.floor(k/2)*896+j*112);
        const modern=k===2, victorian=k===0, brick=k===3;
        rect(0,0,128,112,brick?'#e1d7cf':'#f6f5f0');
        for(let l=0;l<112;l+=brick?5:12) {
            rect(0,l,128,1,'#0000001f');
            if(brick) for(let m=-8+(l%2)*8;m<128;m+=16) rect(m,l,15,4,'rgba(76,34,8,'+rand()*.28+')');
        }
        const w=[69,86,121,58][k],x=(128-w)/2,y=modern?3:14,h=modern?100:75;
        rect(x-6,y-5,w+12,h+16,'#00000044');
        rect(x-4,y-4,w+8,h+8,victorian?'white':'#bbbcb9');
        rect(x,y,w,h,'#252c37');
        const sky=c.createLinearGradient(0,y,0,y+h);
        sky.addColorStop(0,modern?'#95bdd6':'#597894');
        sky.addColorStop(.52,modern?'#547997':'#354459');
        sky.addColorStop(1,'#1b2435');
        rect(x+3,y+4,w-6,h-7,sky);
        if(modern){
            const skyline=rand()*39+31;
            for(let j=0;j<7;j++){
                const rise=skyline+rand()*19;
                rect(x+3+j*16.5,y+rise,17,h-rise,'#24304555');
                for(let k=rise+4;k<h-2;k+=5)rect(x+5+j*16.5,y+k,11,2,'#90adb072');
            }
        }
        if(rand()<.38) rect(x+3,y+4,w-6,h-7,rand()<.2?'#ffd18a99':'#0e162866');
        if(!modern && rand()<.6){
            const l=rand()*50;
            rect(x+3,y+4,w-6,l,'#bbc1bd');
            for(let u=0;u<l;u+=3) rect(x+3,y+4+u,w-6,1,'#666870');
        }
        for(let a=1;a<(modern?3:2);a++) rect(x+w*a/(modern?3:2)-1.5,y,3,h,victorian?'#fffff8':'#272c33');
        rect(x,y+h*.47,w,4,victorian?'white':'#282e33');
        rect(x-8,y+h,w+16,6,modern?'#718598':'#fffdf9');
        rect(0,107,128,5,modern?'#333e50':'#b8b8b5');
        c.restore();
    }
    for(let k=0;k<8;k++){
        rect(k*240,1800,240,64,accents[k]);
        c.font='bold 34px sans-serif';c.textAlign='center';c.fillStyle='white';
        c.fillText(signs[k],k*240+120,1845,215);
    }
    paintLabels(c);titles(c);
    ['P   PARKING','↑   UP','↓   DOWN','EXIT','TUNNEL'].forEach((title,i)=>{
        const y=1897+i*17;
        rect(1922,y,124,16,['#1555a4','#087654','#af5328','#1555a4','#176553'][i]);
        c.font='bold 14px sans-serif';c.fillStyle='white';c.textAlign='center';
        c.fillText(title,1984,y+13,115);
    });
    for(const side of [-1,1]){
        const v=side<0?1979:2019;
        rect(1922,v,124,23,'#0c6551');
        c.fillStyle='white';c.font='bold 19px sans-serif';c.textAlign='center';
        c.fillText('EXIT',1984-side*12,v+18);
        c.save();c.translate(1984+side*32,v+12);c.scale(side,1);
        c.beginPath();c.moveTo(-8,5);c.lineTo(5,-6);c.lineTo(-5,-6);
        c.moveTo(5,4);c.lineTo(5,-6);
        c.strokeStyle='white';c.lineWidth=3;c.stroke();c.restore();
    }
    return canvas;
}

const colors=new Map();
const leaf=new IcosahedronGeometry(1,0).getAttribute('position');
function rgb(hex){
    if(!colors.has(hex)) colors.set(hex,new Color(hex));
    return colors.get(hex);
}
export class Batch {
    p=[]; c=[]; uv=[]; idx=[];
    vertex(a,hex,s=1,u=.97,v=.02){
        const color=rgb(hex);
        this.p.push(...a);
        this.c.push(Math.min(1,color.r*s),Math.min(1,color.g*s),Math.min(1,color.b*s));
        this.uv.push(u,v);
    }
    quad(a,b,c,d,hex,s=1,texture=null,base=1){
        const n=this.p.length/3, [u,v,U,V]=texture||[.97,.02,.97,.02];
        this.vertex(a,hex,s*base,u,v);this.vertex(b,hex,s*base,U,v);
        this.vertex(c,hex,s,U,V);this.vertex(d,hex,s,u,V);
        this.idx.push(n,n+1,n+2,n,n+2,n+3);
    }
    // Local X follows the curb and local Z points to its right.
    box(x,y,z,w,h,d,hex,dx=1,dz=0){
        const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>
            [x+(dx*w*i-dz*d*j)*.5,y,z+(dz*w*i+dx*d*j)*.5]);
        const top=corners.map(([a,b,c])=>[a,b+h,c]);
        for(let i=0;i<4;i++){
            const j=(i+1)%4;
            const light=[-dz*.55+dx*.84,-dx*.55-dz*.84,dz*.55-dx*.84,dx*.55+dz*.84][i];
            this.quad(corners[i],corners[j],top[j],top[i],hex,.55+.58*Math.max(0,light));
        }
        this.quad(...top,hex,1.18);
    }
    crown(x,y,z,w,h,color,seed){
        for(let i=0;i<leaf.count;i+=3){
            const n=this.p.length/3;
            const f=.28+Math.max(0,leaf.getY(i)*.56-leaf.getZ(i)*.45-leaf.getX(i)*.35)+seed()*.24;
            for(let j=i;j<i+3;j++) this.vertex([x+leaf.getX(j)*w,y+leaf.getY(j)*h,z+leaf.getZ(j)*w],color,f);
            this.idx.push(n,n+1,n+2);
        }
    }
    pack(){
        return {position:new Float32Array(this.p),color:new Float32Array(this.c),
            uv:new Float32Array(this.uv),index:this.p.length>196605?new Uint32Array(this.idx):new Uint16Array(this.idx)};
    }
}
const palette=['#ffd6ae','#d0dfdd','#ffedcf','#dea891','#e1dfd0','#bdd3df','#d3c3ba','#f3c477','#c2d4b8'];
export function building(mesh,poly,height,lod,roads) {
    const [h,x0,z0]=poly, rand=random(159*x0+z0);
    const kind=h>=51?2:Math.floor(rand()*5)%4;
    const color=kind===2?'#dcebf7':kind===3?'#da9a7d':palette[Math.floor(rand()*palette.length)];
    let bottom=Infinity,top=-Infinity,cx=0,cz=0;
    const points=[];
    for(let j=1;j<poly.length;j+=2){
        const x=poly[j],z=poly[j+1],y=height(x,z);
        bottom=Math.min(bottom,y);top=Math.max(top,y);
        points.push(new Vector2(x,z));cx+=x;cz+=z;
    }
    cx/=points.length;cz/=points.length;
    let base=bottom-.65;
    for(const s of roads.grid.get(key(cell(cx),cell(cz)))||[])if(s.tunnel){
        for(const {x,y:z} of points){
            const t=clamp((x-s.x)*s.dx+(z-s.z)*s.dz,0,s.len);
            if(Math.hypot(x-s.x-t*s.dx,z-s.z-t*s.dz)<s.w/2+3)
                base=Math.max(base,s.elevation(t)+6.15);
        }
    }
    const roof=Math.max(top+h,base+2);
    const clockwise=ShapeUtils.isClockWise(points);
    const taper=h===260 && Math.abs(x0-3248)<100 ? .02 : h===326?.66:1;
    const summit=([x,z])=>[cx+(x-cx)*taper,roof,cz+(z-cz)*taper];
    let storefront=false;
    for(let i=0;i<points.length;i++){
        const {x,y:z}=points[i],{x:X,y:Z}=points[(i+1)%points.length];
        const len=Math.hypot(X-x,Z-z);
        if(!len) continue;
        // The landmark towers taper, so their bases cannot occlude a full rectangle.
        if(lod===0 && taper===1 && len>=2)mesh.walls.push(x,z,X,Z,base,roof);
        const dx=(X-x)/len,dz=(Z-z)/len;
        const nx=clockwise?-dz:dz,nz=clockwise?dx:-dx;
        const light=.55+.65*Math.max(0,-nx*.55-nz*.84);
        const a=summit([x,z]),b=summit([X,Z]);
        const cols=Math.max(1,Math.round(len/3.15)), rows=Math.max(1,Math.round((roof-base)/3.45));
        const count=Math.ceil(cols/8), floors=Math.ceil(rows/8);
        for(let k=0;k<count;k++) for(let l=0;l<floors;l++){
            const u=kind%2*.5,v=1-(Math.floor(kind/2)+1)*.4375;
            const sample=[u+.001,v+.001,u+Math.round(cols/count)/16-.001,v+Math.round(rows/floors)*112/2048-.001];
            const pt=(i,j)=>{
                const f=i/count,t=j/floors;
                return [(x+f*(X-x))*(1-t)+(a[0]+f*(b[0]-a[0]))*t,base+(roof-base)*t,
                        (z+f*(Z-z))*(1-t)+(a[2]+f*(b[2]-a[2]))*t];
            };
            mesh.quad(pt(k,l),pt(k+1,l),pt(k+1,l+1),pt(k,l+1),color,light,
                sample,l===0?.68:1);
        }
        if(lod!==0 || len<2) continue;
        const mx=(x+X)/2,mz=(z+Z)/2;
        // Recesses and interior party walls need only the atlas. Reserve the
        // small extrusions for walls facing a street within sight of a driver.
        const near=roads.nearest(mx,mz);
        if(!near || near.d>near.s.w*.5+16 || nx*(near.px-mx)+nz*(near.pz-mz)<0)continue;
        if(taper===1)mesh.box(mx,roof-.32,mz,len,.46,.54,'#eee4d6',dx,dz);
        const ground=height(mx,mz);
        if(kind!==2)mesh.box(mx,ground+3.26,mz,len,.23,.42,'#e6d7c7',dx,dz);
        if(len<5) continue;
        const sign=shopAt(mx,mz,Math.min(19,len*.5+8));
        if(!storefront && sign!==undefined && near.s.type<8 && near.d>near.s.w/2+2){
            storefront=true;
            const w=Math.min(len-1,9);
            mesh.box(mx+nx*.08,ground-.3,mz+nz*.08,w,3.54,.22,'#345168',dx,dz);
            for(let j=-2;j<=2;j++)mesh.box(mx+nx*.22+dx*j*w/4,ground,mz+nz*.22+dz*j*w/4,.11,3.2,.12,'#dad8cd',dx,dz);
            if(len>8 && h>7){
                // Lit projecting blade sign, readable looking either way down the block.
                const t=w*.41,px=mx+dx*t,pz=mz+dz*t;
                const point=(side,d,y)=>[px+nx*d+dx*side*.108,ground+y,pz+nz*d+dz*side*.108];
                mesh.box(px+nx*.8,ground+5.33,pz+nz*.8,.14,.12,1.7,'#353f4a',dx,dz);
                mesh.box(px+nx*1.1,ground+4.08,pz+nz*1.1,.2,1.26,1.93,'#273241',dx,dz);
                for(const side of [-1,1]){
                    const a=clockwise=== (side>0)?1.99:.21,b=2.2-a;
                    mesh.quad(point(side,a,4.22),point(side,b,4.22),point(side,b,5.17),point(side,a,5.17),
                        'white',1,[(sign*240+1)/2048,185/2048,(sign*240+239)/2048,247/2048]);
                }
            }
            // Projecting striped awning and a lit display behind the storefront.
            const awning=(u,d,y)=>[mx+nx*d+dx*u,ground+y,mz+nz*d+dz*u];
            for(let k=0;k<16;k++){
                const t=w*(k/16-.5),u=t+w/16;
                const cloth=k%2?accents[sign]:'#ffebcd';
                mesh.quad(awning(t,.19,3.56),awning(u,.19,3.56),awning(u,1.07,2.88),awning(t,1.07,2.88),cloth);
                mesh.quad(awning(t,1.07,2.88),awning(u,1.07,2.88),awning(u,1.07,2.65),awning(t,1.07,2.65),cloth,.79);
                if(k%4===0){
                    mesh.quad(awning(t+.1,.205,2.1),awning(t+w/4-.1,.205,2.1),awning(t+w/4-.1,.205,2.21),awning(t+.1,.205,2.21),'#ffdf97');
                    mesh.quad(awning(t+.1,.205,.29),awning(t+w/4-.1,.205,.29),awning(t+w/4-.1,.205,.89),awning(t+.1,.205,.89),accents[sign]);
                }
            }
            const pt=(s,y)=>[mx+nx*1.08+dx*s,ground+y,mz+nz*1.08+dz*s];
            const d=Math.min(w/2,1.9)*(clockwise?1:-1);
            mesh.quad(pt(-d,2.77),pt(d,2.77),pt(d,3.57),pt(-d,3.57),'white',1,
                [(sign*240+1)/2048,185/2048,(sign*240+239)/2048,247/2048]);
        }else if(kind===2){
            if(!storefront && len>7 && h>5 && taper===1){
                storefront=true;
                const box=(t,d,y,w,b,l,color)=>mesh.box(mx+nx*d+dx*t,ground+y,mz+nz*d+dz*t,w,b,l,color,dx,dz);
                box(0,.14,-.27,5.3,3.63,.32,'#223947');
                box(0,.33,.06,2.76,2.68,.1,'#47677d');
                for(const t of [-2.7,2.7])box(t,.27,-.32,.37,3.72,.63,'#adb8b9');
                for(const t of [-1.4,0,1.4])box(t,.4,0,.075,2.83,.07,'#b7c8ce');
                box(0,.76,3.22,5.93,.23,1.57,'#53636f');
                box(0,1.49,3.13,5.72,.09,.1,'#fff0c8');
            }
        } else {
            // Angled bay windows on lower residential floors.
            if(kind===0 && len>6){
                const pt=(t,d,y)=>[mx+dx*t+nx*d,y,mz+dz*t+nz*d];
                const bay=[[-1.85,.04],[-1.15,.88],[1.15,.88],[1.85,.04]];
                for(let y=ground+3.5;y<Math.min(roof-2.95,ground+16);y+=3.45){
                    for(let k=0;k<3;k++){
                        const a=bay[k],b=bay[k+1];
                        mesh.quad(pt(...a,y),pt(...b,y),pt(...b,y+3.45),pt(...a,y+3.45),
                            color,k===1?1.12:.9,[.001,.563,.062,.616]);
                    }
                    mesh.box(mx+nx*.45,y,mz+nz*.45,3.1,.19,.95,'#fff2dc',dx,dz);
                }
            }
            mesh.box(mx+nx*.11,ground-.18,mz+nz*.11,1.9,2.99,.26,'#59443b',dx,dz);
            mesh.box(mx+nx*.25,ground+1,mz+nz*.25,1.55,1.56,.05,'#293948',dx,dz);
            if(kind!==0 && h<30)for(let y=ground+3.65;y<Math.min(roof-1,ground+24);y+=3.45){
                mesh.box(mx+nx*.35,y,mz+nz*.35,3.5,.18,.91,'#ded4c2',dx,dz);
                const rail=(s,h)=>[mx+nx*.78+dx*s,y+h,mz+nz*.78+dz*s];
                mesh.quad(rail(-1.77,.8),rail(1.77,.8),rail(1.77,.89),rail(-1.77,.89),'#353a42');
                for(let j=-2;j<=2;j++){
                    const s=j*.84;
                    mesh.quad(rail(s,0),rail(s+.055,0),rail(s+.055,.8),rail(s,.8),'#42454a');
                }
            }
        }
    }
    const n=mesh.p.length/3;
    const faces=ShapeUtils.triangulateShape(points,[]);
    for(const p of points)mesh.vertex(summit([p.x,p.y]),'#b4afa7');
    for(const [a,b,c] of faces)mesh.idx.push(n+a,n+b,n+c);
    if(lod===0 && h>6){
        mesh.box(cx,roof,cz,2,1.15,2,'#9b9b97');
        mesh.box(cx,roof+1.15,cz,2.08,.12,2.08,'#d1cebd');
        if(h>20){
            mesh.box(cx+1,roof,cz,.13,4.7,.13,'#5e626a');
            for(let j=0;j<3;j++)mesh.box(cx+1,roof+3.5+j*.4,cz,1.5,.065,.09,'#484854');
        }
    }
}
