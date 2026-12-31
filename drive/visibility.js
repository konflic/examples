import {Box3,Frustum,Matrix4} from '../vendor/three-0.187.0/three.core.js';

// A vertical wall casts a five-plane shadow from the camera. The two sides
// pass through its endpoints, and the top and bottom through the horizontal
// edges. Keep the whole box if even one corner could peek around the wall.
export function wallShadow(eye,x,z,X,Z,base,roof,nearRadius){
    let a=x-eye.x,b=z-eye.z,c=X-eye.x,d=Z-eye.z;
    if(a*d-b*c<0) [a,b,c,d]=[c,d,a,b];
    const nx=d-b,nz=a-c,D=a*nx+b*nz;
    const length=Math.hypot(nx,nz);
    if(D<=length*nearRadius || length<2)return null;
    const low=base-eye.y,high=roof-eye.y;
    return {
        score:D/((a*a+b*b)*(c*c+d*d))**.5,
        planes:[
            [nx,0,nz,D+.05*length],
            [-b,0,a,.05*Math.hypot(a,b)],
            [d,0,-c,.05*Math.hypot(c,d)],
            [-low*nx,D,-low*nz,.05*D],
            [high*nx,-D,high*nz,.05*D]
        ]
    };
}

export function hidden(box,eye,shadows){
    const x=box.min.x-eye.x,y=box.min.y-eye.y,z=box.min.z-eye.z;
    const X=box.max.x-eye.x,Y=box.max.y-eye.y,Z=box.max.z-eye.z;
    wall: for(let i=0;i<shadows.length;i++){
        const planes=shadows[i].planes;
        for(let j=0;j<5;j++){
            const p=planes[j];
            if(p[0]*(p[0]>0?x:X)+p[1]*(p[1]>0?y:Y)+p[2]*(p[2]>0?z:Z)<=p[3])continue wall;
        }
        return true;
    }
    return false;
}

// Keep one draw per tile. The worker emits disjoint index ranges with bounds
// over every vertex, including projecting bay windows, signs and roof details.
export class TileVisibility {
    constructor(mesh,{ranges,walls}){
        this.mesh=mesh;
        this.walls=walls;
        this.ranges=ranges;
        this.source=mesh.geometry.index.array.slice();
        this.visible=new Uint8Array(ranges.length/7).fill(1);
        mesh.geometry.computeBoundingBox();
    }
    update(view){
        const {frustum,eye,shadows,box}=view;
        const {mesh,ranges,visible,source}=this;
        if(!frustum.intersectsBox(mesh.geometry.boundingBox)){
            mesh.visible=false;
            return;
        }
        let dirty=false;
        for(let i=0,n=0;i<ranges.length;i+=7,n++){
            box.min.fromArray(ranges,i);
            box.max.fromArray(ranges,i+3);
            let show=frustum.intersectsBox(box);
            if(show && hidden(box,eye,shadows)){
                show=false;
                view.occluded++;
            }
            if(visible[n]!==Number(show)){
                visible[n]=Number(show);
                dirty=true;
            }
        }
        const g=mesh.geometry;
        if(dirty){
            let start=0,count=0;
            for(let n=0;n<visible.length;n++){
                const end=ranges[n*7+6];
                if(visible[n]){
                    g.index.array.set(source.subarray(start,end),count);
                    count+=end-start;
                }
                start=end;
            }
            g.setDrawRange(0,count);
            g.index.clearUpdateRanges();
            if(count){
                g.index.addUpdateRange(0,count);
                g.index.needsUpdate=true;
            }
        }
        mesh.visible=g.drawRange.count!==0;
    }
}

export class Visibility {
    frustum=new Frustum();
    matrix=new Matrix4();
    box=new Box3();
    shadows=[];
    update(camera,tiles){
        camera.updateMatrixWorld();
        this.eye=camera.position;
        this.matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
        this.frustum.setFromProjectionMatrix(this.matrix,camera.coordinateSystem);
        this.shadows.length=0;
        this.occluded=0;
        const p=camera.projectionMatrix.elements;
        const nearRadius=camera.near*Math.hypot(1,1/p[0],1/p[5])+.1;
        for(const group of tiles.values()){
            const tile=group.visibility;
            if(!group.visible || !tile?.walls.length || !this.frustum.intersectsBox(tile.mesh.geometry.boundingBox))continue;
            const walls=tile.walls;
            for(let k=0;k<walls.length;k+=6){
                const x=walls[k],z=walls[k+1],X=walls[k+2],Z=walls[k+3];
                this.box.min.set(Math.min(x,X),walls[k+4],Math.min(z,Z));
                this.box.max.set(Math.max(x,X),walls[k+5],Math.max(z,Z));
                if(!this.frustum.intersectsBox(this.box))continue;
                const shadow=wallShadow(this.eye,x,z,X,Z,walls[k+4],walls[k+5],nearRadius);
                if(shadow)this.shadows.push(shadow);
            }
        }
        // Bound CPU work in dense downtown blocks. Missing an occluder can
        // only render extra geometry. Recompute from the current camera each frame.
        this.shadows.sort((a,b)=>b.score-a.score);
        if(this.shadows.length>40)this.shadows.length=40;
        for(const group of tiles.values())if(group.visible)group.visibility?.update(this);
    }
}
