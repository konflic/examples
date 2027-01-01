import {cityId} from './cities.js';

// Art districts use nearest neighborhood centers in projected meters.
// Palettes overlap where local building types recur. The first four
// photographs are the most characteristic, and appear more frequently.
const centers={
    sf:[
        ['Financial District',3440,-3040,'scat37 s5 scat30 scat10 scat11 scat0 scat31 s4 scat34 scat19 scat35 scat38'],
        ['Nob Hill',2210,-3000,'scat25 scat32 scat36 scat11 s2 scat10 scat22 s4 scat27 scat31 scat38 scat5'],
        ['Marina',440,-4620,'s2 scat27 scat5 scat22 scat25 scat32 scat36 scat4 scat11 scat19 scat38 s4'],
        ['Richmond',-2470,-2120,'scat38 scat27 scat25 scat32 s2 scat22 scat36 scat5 scat4 scat19 scat0 scat11'],
        ['Sunset',-4370,850,'scat5 s2 scat38 scat27 scat22 scat25 scat4 scat32 scat0 scat31 scat19 scat34'],
        ['Mission',1790,180,'scat4 scat35 scat34 scat19 scat25 s2 scat27 scat5 scat32 scat22 scat11 s4'],
        ['SoMa',3440,-700,'scat19 s4 scat0 s5 scat34 scat35 scat37 scat10 scat30 scat11 scat31 scat4'],
        ['Bayview',4300,3570,'scat34 scat19 scat4 scat0 scat35 scat38 scat5 scat27 scat25 s4 s5 scat30']
    ],
    hongkong:[
        ['Central',-1270,2380,'hcat37 hcat22 hcat7 hcat31 hcat14 hcat9 hcat2 hcat10 hcat29 hcat13 hcat21 h2'],
        ['Sheung Wan',-2190,1850,'h3 h2 hcat2 hcat14 hcat29 hcat5 hcat9 hcat31 hcat3 hcat13 hcat7 hcat32'],
        ['Wan Chai',430,2860,'hcat14 hcat5 h2 hcat31 h3 hcat2 hcat13 hcat9 hcat22 hcat7 hcat3 hcat32'],
        ['North Point',3240,1310,'h6 hcat32 h2 hcat21 h3 hcat9 hcat5 hcat10 hcat3 hcat7 hcat13 hcat14'],
        ['Tsim Sha Tsui',330,560,'hcat10 hcat29 hcat9 hcat7 hcat22 hcat37 hcat31 hcat21 hcat2 hcat14 h2 h3'],
        ['Mong Kok',-120,-1830,'h2 h3 hcat32 hcat2 hcat10 hcat14 hcat13 hcat5 hcat29 hcat9 hcat3 h6'],
        ['Sham Shui Po',-990,-3130,'hcat2 h2 hcat13 h3 hcat5 hcat32 h6 hcat31 hcat3 hcat9 hcat14 hcat21'],
        ['Kai Tak',3680,-2520,'hcat21 hcat13 hcat22 h6 hcat32 hcat14 hcat7 hcat31 hcat9 hcat37 hcat3 hcat10']
    ],
    moscow:[
        ['Tverskoy',-660,-1680,'m2 m3 m1 md16 md12 md13 md26 mcat10 md36 md22 md34 md49'],
        ['Arbat',-1910,360,'md12 m1 m3 md22 md13 m2 md16 md26 md36 mcat10 md43 md34'],
        ['Basmanny',3350,-1190,'md16 md13 m2 md36 md12 md7 md21 md22 md43 m1 m3 md26'],
        ['Tagansky',3160,2130,'md22 md21 md7 md43 md0 md16 m2 md12 md36 md45 md5 md26'],
        ['Zamoskvorechye',880,2200,'m1 md26 md13 md12 md34 md16 md22 m2 m3 md7 md49 md43'],
        ['Khamovniki',-3320,2750,'md36 md26 md49 m3 md34 md22 md16 md43 md0 md45 md13 m2'],
        ['Presnensky',-4220,-700,'md34 md37 md49 md45 md26 md0 md16 md21 md43 md36 mcat10 m2'],
        ['Maryina Roshcha',110,-5090,'md0 md43 md45 md5 md7 md21 md49 md37 md22 md36 md16 m3']
    ],
    paris:[
        ['Opéra',-830,-1670,'pcat14 pcat36 pcat29 p1 pcat2 pcat19 pcat20 pcat6 pcat0 p3 pcat25 pcat34'],
        ['Le Marais',1330,-380,'pcat43 pcat10 pcat1 pcat5 pcat19 pcat17 pcat8 pcat20 pcat16 p2 p3 pcat29'],
        ['Latin Quarter',20,1050,'pcat0 pcat8 pcat10 pcat16 pcat43 pcat17 pcat5 pcat1 pcat4 pcat19 p1 p2'],
        ['Champs-Élysées',-2880,-1720,'p2 p3 pcat2 pcat29 pcat14 pcat1 pcat4 pcat20 pcat25 pcat36 p1 pcat34'],
        ['Montmartre',-380,-3500,'pcat17 pcat19 pcat1 pcat43 pcat10 pcat30 pcat5 pcat0 pcat8 p2 pcat4 pcat16'],
        ['Passy',-4770,-270,'pcat30 pcat25 pcat4 pcat8 p3 pcat29 pcat0 pcat34 pcat43 p2 pcat14 pcat5'],
        ['Montparnasse',-1700,2130,'pcat34 pcat16 pcat30 pcat6 pcat10 pcat25 pcat19 pcat1 pcat0 pcat17 pcat29 p3'],
        ['Bastille',1840,430,'pcat6 pcat17 pcat5 pcat20 pcat19 pcat30 pcat34 pcat10 pcat43 pcat8 p1 pcat36']
    ],
    dublin:[
        ['O’Connell Street',10,-380,'do22 dd30 dd43 dd28 dd25 dd10 dd17 dd37 dd35 dd47 dd6 d4'],
        ['Merrion Square',1110,814,'d4 d5 d6 dt1 dd47 dd6 dd16 dd29 dd10 dd40 dd37 dd25'],
        ['Temple Bar',-420,230,'dd28 dd37 dd25 dd10 dd47 do22 dd43 dd30 dd29 d6 dd6 dt1'],
        ['Docklands',2210,60,'dd35 dd48 dd17 dd38 dd30 dd43 dd16 dd40 dd28 dd29 dd25 do22'],
        ['Phibsborough',-1010,-1530,'dd25 dd37 dd28 dd29 dd10 dd16 dd40 dd6 dd47 d4 dd38 dd35'],
        ['The Liberties',-1460,640,'dd10 dd40 dd16 dd37 dd25 dd28 dd6 d6 dd29 dd43 dd35 dd47'],
        ['Ranelagh',480,2480,'dd6 dd47 d5 dd29 d4 d6 dd10 dd40 dt1 dd37 dd17 dd25'],
        ['Ballsbridge',2520,2130,'dd17 dd38 dd16 dd48 d4 d5 dd6 dd29 dd47 dt1 dd40 dd35']
    ]
};

export const districts=(centers[cityId]||[]).map(([name,x,z,photos])=>({name,x,z,photos:photos.split(' ')}));

export function districtAt(x,z){
    let best=Infinity,result;
    for(const district of districts){
        const d=(district.x-x)**2+(district.z-z)**2;
        if(d<best){best=d;result=district;}
    }
    return result;
}
