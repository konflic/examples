import {sanFrancisco} from './cities.js';
import {clamp} from './roads.js';

export const garages=!sanFrancisco?[]:[
    {name:'Mission Garage',x:2304,z:-128,side:1,depth:63},
    {name:'Mission Bay Garage',x:4016,z:-1000,side:-1,depth:47}
];
export const rise=4.8;
// The painted Motor Works rectangle spans x=20.5..35 and z=-4..4.
export function atWorkshop(car){
    const g=car.garage;
    return !!g && car.level===0 && car.x>=g.x+20.5 && car.x<=g.x+35 && Math.abs(car.z-g.z)<=4;
}
export function entrance(g){
    return [g.x-28,g.z+g.side*(g.depth-8),g.side>0?0:Math.PI];
}
export function reserved(x,z,pad=0){
    return garages.some(g=>Math.abs(x-g.x)<41+pad && Math.abs(z-g.z)<25+pad ||
        Math.abs(x-g.x+28)<10+pad && (z-g.z)*g.side>=22 && (z-g.z)*g.side<g.depth+pad);
}
export function apron(ground){
    for(const g of garages)g.y=ground(g.x-28,g.z+g.side*g.depth);
    return (x,z)=>{
        const y=ground(x,z);
        for(const g of garages){
            const d=Math.max(Math.abs(x-g.x)-40,Math.abs(z-g.z)-24);
            if(d<18)return g.y+(y-g.y)*clamp((d-6)/12,0,1);
        }
        return y;
    };
}

// Pick the continuous ramp surface closest to the last tire contact.
// At the outermost floors a striped end barrier closes the unused approach.
export function garageLevel(g,x,z,previous){
    x-=g.x;z-=g.z;
    if(Math.abs(x)<16 && Math.abs(z)>9 && Math.abs(z)<21){
        const fraction=.5-x*Math.sign(z)/32;
        return clamp(Math.round(previous-fraction),-2,1)+fraction;
    }
    return Math.round(previous);
}
export function locateGarage(car){
    const g=car.garage || garages.find(g=>Math.abs(car.x-g.x+28)<10 &&
        (car.z-g.z)*g.side<24 && (car.z-g.z)*g.side>21);
    if(!g)return false;
    const level=garageLevel(g,car.x,car.z,car.level||0);
    if(level===0 && (car.z-g.z)*g.side>24 && Math.abs(car.x-g.x+28)<10){
        car.garage=null;car.level=0;
        return false;
    }
    car.garage=g;car.level=level;car.road=g;car.offroad=false;
    car.y=g.y+level*rise;
    return true;
}
export function garageHeight(g,x,z,level){
    return g.y+rise*garageLevel(g,x,z,level);
}
export function floorName(n){
    return n<0?'B'+(-n):n===0?'STREET':'L'+n;
}
export function paintGarage(c){
    for(const g of garages){
        c.fillStyle='#626774';
        const start=g.z+g.side*23;
        c.fillRect(g.x-38,start,20,g.side*(g.depth-27));
        c.fillStyle='#f9c657';
        c.fillRect(g.x-28,start,.18,g.side*(g.depth-29));
        for(const offset of [-9,9]){
            c.fillStyle='#eee8db';
            c.fillRect(g.x-28+offset,start,.22,g.side*(g.depth-28));
        }
        c.save();c.translate(g.x-28,g.z+24*g.side);
        c.scale(g.side,g.side);
        c.fillStyle='#19263d50';c.fillRect(-9.8,0,19.6,4.1);
        for(const s of [-1,1]){
            c.save();c.translate(s*4,7.3);c.scale(s,s);
            c.fillStyle='#fcf1da';
            c.fillRect(-.29,-.48,.58,2.77);
            c.beginPath();c.moveTo(-1.32,-.21);c.lineTo(0,-2.14);c.lineTo(1.32,-.21);c.fill();
            c.restore();
            for(let j=0;j<6;j++){
                c.fillStyle='#ffd353';c.fillRect(7.5*s,1.3+j*1.6,s*1.28,.27);
            }
        }
        c.restore();
        c.clearRect(g.x-39.95,g.z-23.95,79.9,47.9);
    }
}
