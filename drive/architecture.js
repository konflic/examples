import {primePhotos,cells} from './fronts.js';
import {sanFrancisco,region,cityId} from './cities.js';
import {shopAt} from './layout.js';
import {titles} from './course-art.js';
import {ShapeUtils,Vector2,Color,IcosahedronGeometry} from '../vendor/three-0.187.0/three.core.js';
import {paintLabels} from './streetscape.js';
import {clamp,key,cell,SIZE,random} from './roads.js';
import {groundDivisions} from './road-contact.js';
import {facade,panel,paintFacades} from './facades.js';

const signs=region.signs||['PACIFIC','MARKET','LA LUNA','COFFEE','BURGER','BAY CITY','HOTEL','BAKERY'];
const accents=['#226565','#c2462c','#174875','#914232','#e08c32','#255149','#273849','#b65e44'];
// Tiled facades share an atlas with storefronts and a white sample for solid geometry.
export function atlas(){
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=2048;
    const c=canvas.getContext('2d');
    function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h);}
    rect(0,0,2048,2048,'white');
    paintFacades(c);
    primePhotos(c);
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
// The terrain is linear within each triangle. Check every grid edge
// and diagonal that the wall crosses, including peaks between corners.
export function wallGrade(x,z,X,Z,height){
    const step=SIZE/groundDivisions;
    const a=height(x,z),b=height(X,Z);
    let low=Math.min(a,b),high=Math.max(a,b);
    function cuts(u,v){
        const end=Math.max(u,v);
        for(let k=(Math.floor(Math.min(u,v)/step)+1)*step;k<end;k+=step){
            const t=(k-u)/(v-u),y=height(x+(X-x)*t,z+(Z-z)*t);
            low=Math.min(low,y);high=Math.max(high,y);
        }
    }
    cuts(x,X);cuts(z,Z);cuts(x+z,X+Z);
    return {low,high};
}

export function building(mesh,poly,height,lod,roads) {
    const [h,x0,z0]=poly;
    const {id,slot,kind,color,pitch,floor,rand,trim}=facade(h,x0,z0);
    let bottom=Infinity,top=-Infinity,cx=0,cz=0;
    const points=[],grades=[];
    for(let j=1;j<poly.length;j+=2){
        const x=poly[j],z=poly[j+1],k=j+2<poly.length?j+2:1;
        const grade=wallGrade(x,z,poly[k],poly[k+1],height);
        grades.push(grade);
        bottom=Math.min(bottom,grade.low);top=Math.max(top,grade.high);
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
    const datum=Math.max(top+.28,base+.1),roof=datum+Math.max(3,h);
    const stories=Math.max(1,Math.round((roof-datum)/floor)),rise=(roof-datum)/stories;
    const clockwise=ShapeUtils.isClockWise(points);
    const taper=!sanFrancisco?1:h===260 && Math.abs(x0-3248)<100 ? .02 : h===326?.66:1;
    const summit=([x,z])=>[cx+(x-cx)*taper,roof,cz+(z-cz)*taper];
    const bayPanel=panel(slot,1,1,random(Math.round(x0*1361+z0*331)));
    const plinth=kind===2?'#627182':id===3 || id===5 || id===13?'#967569':'#cabdaf';
    // Keep roof tiers inside their footprint, including at the skyline LOD.
    // Concave footprints cannot safely be scaled about the vertex mean.
    const shape=random(Math.imul(x0*4,93817)^Math.imul(z0*4,37783))();
    const regular=taper===1 && points.length<=12 && points.every((p,i)=>{
        const q=points[(i+1)%points.length],r=points[(i+2)%points.length];
        const cross=(q.x-p.x)*(r.y-q.y)-(q.y-p.y)*(r.x-q.x);
        return clockwise?cross<=0:cross>=0;
    });
    const attic=regular && cityId==='paris' && h>=9 && h<38 && [1,4,7,11,15].includes(id);
    const pitched=regular && !attic && h>=5 && h<22 && kind!==2 &&
        shape<(cityId==='dublin'?.78:cityId==='hongkong'?.12:.42);
    const stepped=regular && h>=32 && shape<.73;
    const inset=([x,z],k,y)=>[cx+(x-cx)*k,roof+y,cz+(z-cz)*k];
    const cap=p=>attic?inset(p,.9,2.25):pitched?inset(p,.22,1.3+shape*2):
        stepped?inset(p,.58+.21*shape,Math.min(8,h*.087)):summit(p);
    const slate=shape<.24?'#535c6c':cityId==='dublin'?'#734c42':'#82635b';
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
        if(attic || pitched)mesh.quad(a,b,cap([X,Z]),cap([x,z]),attic?'#566474':slate,.55+light*.45);
        if(stepped){
            const A=cap([x,z]),B=cap([X,Z]),u=[A[0],roof,A[2]],v=[B[0],roof,B[2]];
            mesh.quad(a,b,v,u,'#a1a7aa');
            mesh.quad(u,v,B,A,trim,light*.76);
            if(lod===0 && len>5)for(let k=0;k<3;k++){
                const y=A[1]-.38-k*.34;
                const edge=(p,t)=>[p[0]+nx*.04,y+t,p[2]+nz*.04];
                mesh.quad(edge(A,0),edge(B,0),edge(B,.17),edge(A,.17),'#435661',light);
            }
        }
        const mx=(x+X)/2,mz=(z+Z)/2;
        const near=lod===0 && len>=2?roads.nearest(mx,mz):null;
        const front=near && near.d<=near.s.w*.5+16 && nx*(near.px-mx)+nz*(near.pz-mz)>=0;
        const relief=front && taper===1 && kind!==0 && len>6 && near.d>near.s.w*.5+.7;
        const cols=Math.max(1,Math.round(len/pitch));
        const count=Math.max(Math.ceil(cols/cells),Math.min(cols,Math.ceil((grades[i].high-grades[i].low)/rise)));
        const pt=(f,y)=>{
            const t=(y-base)/(roof-base);
            return [(x+f*(X-x))*(1-t)+(a[0]+f*(b[0]-a[0]))*t,y,
                    (z+f*(Z-z))*(1-t)+(a[2]+f*(b[2]-a[2]))*t];
        };
        // Step downhill in complete stories. Only the solid plinth can
        // intersect the road mesh. Keep adjacent bays on one floor grid.
        for(let k=0;k<count;k++){
            const l=k/count,r=(k+1)/count;
            const grade=count===1?grades[i]:wallGrade(x+l*(X-x),z+l*(Z-z),x+r*(X-x),z+r*(Z-z),height);
            const extra=Math.max(0,Math.floor((datum-Math.max(base,grade.high+.22))/rise));
            const sill=datum-extra*rise;
            mesh.quad(pt(l,base),pt(r,base),pt(r,sill),pt(l,sill),plinth,light*.87,null,.67);
            if(!lod && taper===1 && sill-grade.low>.7){
                const edge=(u,y)=>[x+u*(X-x)+nx*.024,y,z+u*(Z-z)+nz*.024];
                for(let y=sill-.07;y>grade.low;y-=.62){
                    mesh.quad(edge(l,y-.048),edge(r,y-.048),edge(r,y),edge(l,y),plinth,light*.47);
                }
                // Follow the slope with small basement vents in the
                // exposed masonry. Keep the center free for the entry.
                for(let u=l+2/len;u<r-1/len;u+=3.8/len){
                    if(Math.abs(u-.5)*len<4)continue;
                    const U=u+.89/len;
                    const g=wallGrade(x+u*(X-x),z+u*(Z-z),x+U*(X-x),z+U*(Z-z),height);
                    if(sill-g.high<1.6)continue;
                    for(let n=0;n<3;n++){
                        const y=sill-.3-n*.135;
                        mesh.quad(edge(u,y-.085),edge(U,y-.085),edge(U,y),edge(u,y),'#38424b',light);
                    }
                }
            }
            const rows=stories+extra,blocks=Math.ceil(rows/cells);
            for(let j=0;j<blocks;j++){
                const m=Math.round(j*rows/blocks),n=Math.round((j+1)*rows/blocks);
                let y=sill+m*rise;
                const Y=sill+n*rise;
                const bays=Math.round(cols/count),sample=panel(slot,bays,n-m,rand);
                const first=Math.max(m,Math.ceil((grades[i].high+3.45-sill)/rise));
                if(!relief || bays<2 || first>=n){
                    mesh.quad(pt(l,y),pt(r,y),pt(r,Y),pt(l,Y),color,light,sample,j===0?.81:1);
                    continue;
                }
                // Fold window bays at atlas cell boundaries. Group panes in
                // pairs on wide elevations, with solid reveals between them.
                let [u,v,U,V]=sample;
                if(first>m){
                    const baseY=sill+first*rise,V1=v+(V-v)*(first-m)/(n-m);
                    mesh.quad(pt(l,y),pt(r,y),pt(r,baseY),pt(l,baseY),color,light,[u,v,U,V1],.81);
                    y=baseY;v=V1;
                }
                const edge=(t,h,d)=>[x+(X-x)*(l+(r-l)*t)+nx*d,h,z+(Z-z)*(l+(r-l)*t)+nz*d];
                const stride=bays>3?2:1,depth=kind===2?.32:.18+shape*.14;
                for(let col=0;col<bays;col+=stride){
                    const L=col/bays,R=Math.min(1,(col+stride)/bays);
                    const d=(col/stride+k+id)%2?depth:0;
                    const A=edge(L,y,d),B=edge(R,y,d),C=edge(R,Y,d),D=edge(L,Y,d);
                    mesh.quad(A,B,C,D,color,light*(d?1:.91),[u+(U-u)*L,v,u+(U-u)*R,V],j===0?.81:1);
                    if(!d)continue;
                    mesh.quad(edge(L,y,0),A,D,edge(L,Y,0),trim,.71);
                    mesh.quad(B,edge(R,y,0),edge(R,Y,0),C,trim,.56);
                    if(j===0 || first>m)mesh.quad(edge(L,y,0),edge(R,y,0),B,A,trim,.43);
                    if(j===blocks-1)mesh.quad(D,C,edge(R,Y,0),edge(L,Y,0),trim);
                    for(let floor=first+1;floor<=Math.min(n,4);floor++){
                        const level=sill+floor*rise;
                        mesh.quad(edge(L,level-.14,d+.047),edge(R,level-.14,d+.047),
                            edge(R,level,d+.047),edge(L,level,d+.047),trim,.87);
                        mesh.quad(edge(L,level,d),edge(R,level,d),edge(R,level,d+.047),edge(L,level,d+.047),trim);
                    }
                }
            }
        }
        if(lod<2 && taper===1 && h>=16 && len>6){
            // Recessed floor bands or projecting fins give broad facades
            // relief without adding an object per window.
            if(id===4 || id===14 || id===10){
                const bays=Math.max(1,Math.round(len/(pitch*2)));
                for(let j=0;j<=bays;j++){
                    const u=j/bays;
                    mesh.box(x+u*(X-x)+nx*.09,datum+3.1,z+u*(Z-z)+nz*.09,.34,h-3,.35,trim,dx,dz);
                }
            }else if(id===6 || id===9 || id===12 || id===5){
                for(let j=3;j<stories;j+=id===5?3:5){
                    mesh.box((x+X)/2,datum+j*rise-.18,(z+Z)/2,len,.36,.53,trim,dx,dz);
                }
            }
        }
        if(!front)continue;
        if(taper===1)mesh.box(mx,roof-.32,mz,len,.46,.54,'#eee4d6',dx,dz);
        const half=Math.min(1.05,len*.5);
        const ground=wallGrade(mx-dx*half,mz-dz*half,mx+dx*half,mz+dz*half,height).high;
        if(ground+3.25>roof || ground<base)continue;
        const belt=datum+rise*Math.ceil((ground+3.05-datum)/rise);
        if(kind!==2 && belt<roof-.5)mesh.box(mx,belt-.12,mz,len,.22,.42,'#e6d7c7',dx,dz);
        if(len<5) continue;
        const sign=shopAt(mx,mz,Math.min(19,len*.5+8));
        // Shop windows follow the street grade one display at a time.
        // Leave the central doorway and its awning unobstructed.
        if(taper===1 && near.s.type>=4 && near.s.type<8 && near.d>near.s.w/2+2 &&
            (sign!==undefined || kind===2 || near.s.type>=5 && h>=12)){
            const offset=sign!==undefined?7:4.7;
            for(let t=offset;t<len*.5-2;t+=4.5)for(const side of [-1,1]){
                const u=side*t,px=mx+dx*u,pz=mz+dz*u;
                const g=wallGrade(px-dx*1.88,pz-dz*1.88,px+dx*1.88,pz+dz*1.88,height);
                if(g.high-g.low>.8 || g.high+3.1>=roof || g.low<base)continue;
                const box=(a,y,d,w,b,l,c)=>mesh.box(px+nx*d+dx*a,g.high+y,pz+nz*d+dz*a,w,b,l,c,dx,dz);
                const display=random(Math.round(px*391+pz*183));
                const style=Math.floor(display()*4);
                if(style===3 && sign===undefined)continue;
                const frame=['#424d56','#80523b','#415e59','#675353'][style];
                box(0,g.low-g.high-.17,.073,3.98,3.23+g.high-g.low,.16,frame);
                box(0,.32,.16,3.78,2.52,.04,['#2c4a60','#594643','#32505b','#38394c'][style]);
                box(0,.26,.23,4,.13,.32,plinth);
                box(0,2.84,.22,4,.17,.24,accents[sign]||trim);
                box(0,2.68,.22,3.62,.055,.07,'#ffdea4');
                for(const a of [-.61,.61])box(a,.36,.19,.072,2.44,.05,'#b2b4ae');
                if(style===0){
                    for(let j=0;j<5;j++){
                        const a=-1.52+j*.75;
                        box(a,.36,.19,.44,.36+display()*.61,.045,accents[Math.floor(display()*8)]);
                    }
                }else if(style===1){
                    for(const a of [-1.23,0,1.23]){
                        box(a,1.38,.2,.77,.94,.045,'#f2d6ae');
                        box(a,1.54,.23,.56,.63,.03,accents[Math.floor(display()*8)]);
                    }
                }else if(style===2){
                    for(let k=0;k<6;k++)box(0,2.51-.16*k,.21,3.71,.075,.05,'#93b7b7');
                    box(0,.4,.21,3.72,.27,.15,frame);
                }else{
                    for(const a of [-1.23,1.23]){
                        box(a,.27,.29,.71,.63,.41,'#a7644d');
                        mesh.crown(px+dx*a+nx*.29,g.high+1.26,pz+dz*a+nz*.29,.44,.62,'#72914a',display);
                    }
                }
            }
        }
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
                for(let y=belt;y<=Math.min(roof-rise+.001,ground+16);y+=rise){
                    for(let k=0;k<3;k++){
                        const a=bay[k],b=bay[k+1];
                        mesh.quad(pt(...a,y),pt(...b,y),pt(...b,y+rise),pt(...a,y+rise),
                            color,k===1?1.12:.9,bayPanel);
                    }
                    mesh.box(mx+nx*.45,y,mz+nz*.45,3.1,.19,.95,'#fff2dc',dx,dz);
                }
            }
            const portal=(t,d,y,w,b,l,c)=>mesh.box(mx+dx*t+nx*d,ground+y,mz+dz*t+nz*d,w,b,l,c,dx,dz);
            const face=.05;
            portal(0,face,-.35,2.24,3.28,.13,'#433934');
            portal(0,face+.08,.09,1.83,2.53,.08,shape>.5?'#304958':'#714d40');
            for(const side of [-1,1]){
                portal(1.09*side,face+.14,-.38,.26,3.34,.32,plinth);
                portal(.45*side,face+.13,.83,.72,1.63,.036,'#243745');
                portal(.12*side,face+.18,1.01,.04,.48,.06,'#dbb27d');
            }
            portal(0,face+.17,2.84,2.72,.22,.46,trim);
            portal(0,face+.16,-.28,2.04,.36,.46,'#9b9487');
        }
    }
    const n=mesh.p.length/3;
    const faces=ShapeUtils.triangulateShape(points,[]);
    for(const p of points)mesh.vertex(cap([p.x,p.y]),pitched?slate:attic?'#6c7580':'#b4afa7');
    for(const [a,b,c] of faces)mesh.idx.push(n+a,n+b,n+c);
    if(lod===0 && h>6 && regular && !attic && !pitched && !stepped){
        mesh.box(cx,roof,cz,2,1.15,2,'#9b9b97');
        mesh.box(cx,roof+1.15,cz,2.08,.12,2.08,'#d1cebd');
        if(h>20){
            mesh.box(cx+1,roof,cz,.13,4.7,.13,'#5e626a');
            for(let j=0;j<3;j++)mesh.box(cx+1,roof+3.5+j*.4,cz,1.5,.065,.09,'#484854');
        }
    }
}
