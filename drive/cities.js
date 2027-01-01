// Only keys from this catalog can select an asset directory. Each page
// and its tile worker use the same immutable city for their entire lifetime.
export const cities={
    sf:{name:'San Francisco',label:'SAN FRANCISCO, CA',start:[2587,-3537,1.414],palms:true},
    hongkong:{name:'Hong Kong',folder:'HongKong',left:true,palms:true,banner:'#ce2943',
        signs:['海港','廣場','茶餐廳','點心','麵家','九龍','酒店','餅家'],
        facades:[2,6,6,8,9,9,10,12,14,14,1,7,11,15],
        starts:['Nathan Road','Hennessy Road','Gloucester Road','Canton Road','Waterloo Road','Des Voeux Road West','Prince Edward Road East',"King's Road"]},
    moscow:{name:'Moscow',folder:'Moscow',banner:'#ab2842',
        signs:['КНИГИ','РЫНОК','КОФЕ','КАФЕ','БИСТРО','МОСКВА','ОТЕЛЬ','ПЕКАРНЯ'],
        facades:[1,3,4,4,7,7,9,11,15,15,6,5],
        starts:['Тверская улица','Кутузовский проспект','улица Новый Арбат','Ленинский проспект','проспект Мира','Садовая-Кудринская улица','Моховая улица']},
    paris:{name:'Paris',folder:'Paris',banner:'#234687',
        signs:['LIBRAIRIE','MARCHÉ','CAFÉ','BISTROT','BRASSERIE','PARIS','HÔTEL','BOULANGERIE'],
        facades:[1,1,4,7,7,7,11,15,15,15,5,13],
        starts:['Avenue des Champs-Élysées','Rue de Rivoli','Boulevard Saint-Germain','Avenue de la République','Boulevard Haussmann','Avenue Foch','Quai de la Rapée']},
    dublin:{name:'Dublin',folder:'Dublin',left:true,banner:'#127463',
        signs:['BOOKS','MARKET','COFFEE','PUB','GRILL','LIFFEY','HOTEL','BAKERY'],
        facades:[0,1,3,3,3,5,5,7,11,13,13,15],
        starts:["O'Connell Street Upper","O'Connell Street Lower",'Dame Street','North Wall Quay','Merrion Square South','Baggot Street Lower','Clontarf Road','Phoenix Park','Chesterfield Avenue']}
};
export const venues={
    monaco:{name:'Monaco',country:'Monaco',tint:'#d53945'},
    monza:{name:'Monza',country:'Italy',tint:'#00875b'},
    silverstone:{name:'Silverstone',country:'United Kingdom',tint:'#1764b2'},
    montreal:{name:'Montreal',country:'Canada',tint:'#d73242'},
    spielberg:{name:'Spielberg',country:'Austria',tint:'#2951aa'},
    spa:{name:'Spa Francorchamps',country:'Belgium',tint:'#d88518'},
    hockenheim:{name:'Hockenheim',country:'Germany',tint:'#087b92'},
    interlagos:{name:'São Paulo',country:'Brazil',tint:'#218541'},
    melbourne:{name:'Melbourne',country:'Australia',tint:'#1669a2'},
    baku:{name:'Baku',country:'Azerbaijan',tint:'#00899a'}
};
export const stationNames=['Brake strip','Slalom','Lane change','Skidpads','Figure eight'];
const query=new URLSearchParams(globalThis.location?.search),requested=query.get('city');
export const practice=requested==='proving';
const station=Number(query.get('station'));
export const initialStation=practice && Number.isInteger(station) && station>=1 && station<=stationNames.length?station-1:0;
export const circuit=Object.hasOwn(venues,requested);
export const selected=practice || circuit || Object.hasOwn(cities,requested)?requested:null;
// The SF tile worker and offline tools can run without a query string.
export const cityId=selected??'sf';
export const region=practice?{name:'Proving ground'}:circuit?venues[cityId]:cities[cityId],sanFrancisco=cityId==='sf';
export const hand=region.left?-1:1;
export const mapFolder=sanFrancisco||circuit||practice?'':'maps/'+region.folder+'/';

let catalog;
export async function rings(){
    if(!catalog){
        const res=await fetch('drive/rings.json');
        if(!res.ok)throw Error('Missing racing circuits');
        catalog=await res.json();
    }
    return catalog;
}

// Pick a straight approach with room for the starting car. Recompute from
// the active extract so updated street geometry cannot strand a preset.
export function destinations(roads){
    if(sanFrancisco)return [];
    const ranked=new Map();
    for(const s of roads.all){
        if(!s.name || s.layer || s.len<39 || s.type<4 || s.type>=8)continue;
        const x=s.x+s.dx*s.len*.32,z=s.z+s.dz*s.len*.32;
        if(Math.max(Math.abs(x),Math.abs(z))>6900)continue;
        const score=Math.min(s.len,210)+s.w*4-Math.hypot(x,z)*.018;
        if(ranked.has(s.name) && ranked.get(s.name).score>=score)continue;
        ranked.set(s.name,{name:s.name,score,spawn:[x,z,Math.atan2(s.dx,-s.dz)]});
    }
    const names=new Set([...region.starts,...[...ranked.values()].sort((a,b)=>b.score-a.score).map(p=>p.name)]);
    return [...names].map(name=>ranked.get(name)).filter(Boolean).slice(0,9);
}
