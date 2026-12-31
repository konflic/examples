import assert from 'node:assert/strict';
import {Box3,Vector3} from '../vendor/three-0.187.0/three.core.js';
import {wallShadow,hidden} from '../drive/visibility.js';
import {network,key} from '../drive/roads.js';
import {predict,aheadTiles} from '../drive/routes.js';

const eye=new Vector3(0,2,0);
const wall=wallShadow(eye,-5,-10,5,-10,0,10,1);
const behind=(x,y,z)=>hidden(new Box3(new Vector3(x,y,z),new Vector3(x+1,y+1,z+1)),eye,[wall]);
assert(behind(0,1,-20));
assert(!behind(0,1,-6)); // in front
assert(!behind(9,1,-20)); // visible around the corner
assert(!behind(0,17,-20)); // roof visible above the wall
assert(!behind(0,-4,-20)); // a downhill view under the wall
assert(!wallShadow(eye,-5,-.4,5,-.4,0,10,1)); // intersects near plane
assert(!hidden(new Box3(new Vector3(-1,1,-21),new Vector3(1,2,-20)),eye,[]));

const roads=network([
    ['A',4,10,0,0,1,100,800,100,-200],
    ['A',4,10,0,1,0,100,-200,100,-3000],
    ['B',4,10,0,1,0,100,-200,3000,-200]
]);
const car={x:10,z:10,angle:0,v:42,steer:0};
assert(aheadTiles(roads,car).has(key(0,-2)));
assert(!aheadTiles(roads,{...car,v:1}).has(key(0,-2)));
assert(predict(roads,car).some(([x,z])=>x>50 && z===-20));
assert(aheadTiles(roads,{...car,steer:1}).has(key(1,-1)));
assert(predict(roads,{...car,v:-10}).every(([,z])=>z>=10));
const sideways=predict(roads,{...car,x:500,v:0,slip:18});
assert(sideways.at(-1)[0]>580 && Math.abs(sideways.at(-1)[1]-10)<.01);
console.log('Occlusion boundaries and predictive road loading passed');
