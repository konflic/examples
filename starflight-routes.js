'use strict';

const starflightRoutes = [
    {
        title:'First flight', goal:500, brief:'Steer with ← → or touch and hold. Fly past the planets and scoop up golden fish.',
        planets:[[112,180,35,0],[386,345,41,1]],
        fish:[[250,100],[290,215],[210,365]]
    },
    {
        title:'Moon delivery', goal:800, brief:'Carry the mail through both blue rings on your way to the moon.',
        planets:[[352,185,40,1],[135,405,41,3],[370,620,48,2]],
        fish:[[182,120],[297,395],[212,675]], rings:[[160,225],[345,465]]
    },
    {
        title:'Asteroid alley', goal:1050, checkpoint:500, brief:'Weave past the moving rocks. Reach 500 m to save a checkpoint.',
        planets:[[125,285,38,2],[365,725,41,0]],
        rocks:[[320,175,65],[145,420,70],[350,615,75],[182,870,80]],
        fish:[[210,150],[285,390],[200,700],[332,915]]
    },
    {
        title:'Lost penguins', goal:1350, checkpoint:635, brief:'Fly into all three rescue bubbles to pick up your crew.',
        planets:[[342,190,42,3],[140,460,48,1],[359,845,45,2],[137,1120,47,0]],
        rescue:[[158,220],[330,510],[172,870]],
        fish:[[215,130],[300,425],[207,790],[321,1170]]
    },
    {
        title:'Twin planets', goal:1700, checkpoint:825, brief:'Slip through the overlapping gravity fields. Watch for moving rocks.',
        planets:[[130,210,47,2],[366,210,46,3],[52,510,48,0],[297,510,46,1],
            [190,1030,48,3],[437,1030,48,0],[122,1400,49,1],[368,1400,51,2]],
        rocks:[[335,675,60],[139,1210,50],[388,1580,58]],
        fish:[[250,210],[177,510],[310,1030],[247,1400]]
    },
    {
        title:'Homecoming', goal:2400, checkpoint:1130, brief:'Guide the crew all the way home on the original 2,400 m flight.',
        planets:[[132,180,35,0],[344,353,43,1],[51,560,39,2],[418,616,37,3],
            [245,762,50,2],[95,948,40,1],[369,1038,54,0],[230,1230,54,3],
            [26,1382,46,2],[470,1495,49,1],[176,1615,43,3],[347,1780,54,2],
            [92,1928,51,0],[243,2090,55,1],[429,2230,41,3]],
        fish:[[265,205],[192,440],[384,760],[225,1000],[359,1260],[309,1560],[194,1790],[385,2080]]
    }
];

function createFlight(route, checkpoint) {
    const ship = {x:250, y:checkpoint?.y || 0, vx:0, vy:82};
    const planets = route.planets.map(([x,y,r,kind]) => ({x,y,r,kind,field:r+103}));
    const rocks = (route.rocks || []).map(([base,y,drift]) => ({base,x:base,y,drift}));
    const items = [];
    for (const kind of ['fish','rings','rescue']) {
        for (const [x,y] of route[kind] || []) items.push({x,y,kind,taken:!!checkpoint?.taken.includes(items.length)});
    }
    const flight = {ship, planets, rocks, items, collected:items.filter(i=>i.taken).length, checkpoint, nearPlanet:null, time:0, step};
    function step(dt, steer) {
        flight.time+=dt;
        for (const rock of rocks) {
            rock.x=rock.base+rock.drift*Math.sin(flight.time*1.7+rock.y);
            if (Math.hypot(rock.x-ship.x,rock.y-ship.y)<34) return 'rock';
        }
        let gx=0, gy=0, strongest=0;
        flight.nearPlanet=null;
        for (const p of planets) {
            const dx=p.x-ship.x, dy=p.y-ship.y, d=Math.hypot(dx,dy);
            if (d>=p.field) continue;
            const capture=p.r+14;
            if (d<=capture) return 'planet';
            const strength=305*((p.field-d)/(p.field-capture))**1.4;
            gx+=strength*dx/d; gy+=strength*dy/d;
            if (strength>strongest) { strongest=strength; flight.nearPlanet=p; }
        }
        ship.vx+=((steer*217-ship.vx)*3.2+gx)*dt;
        ship.vy=Math.max(38,Math.min(148,ship.vy+((82-ship.vy)*1.8+gy)*dt));
        ship.x+=ship.vx*dt; ship.y+=ship.vy*dt;
        if (ship.x<23 || ship.x>477) { ship.x=Math.max(23,Math.min(477,ship.x));ship.vx=0; }
        for (const item of items) {
            if (item.taken) continue;
            if (Math.hypot(item.x-ship.x,item.y-ship.y)<=37) { item.taken=true; flight.collected++; }
            else if (item.kind!=='fish' && ship.y>item.y+37) return item.kind;
        }
        // Each checkpoint is in open space, with room to steer from the center.
        if (route.checkpoint && ship.y>=route.checkpoint && !flight.checkpoint) {
            flight.checkpoint={y:route.checkpoint,taken:items.flatMap((item,i)=>item.taken?[i]:[])};
        }
        if (ship.y>=route.goal) { ship.y=route.goal;return 'won'; }
    }
    return flight;
}
