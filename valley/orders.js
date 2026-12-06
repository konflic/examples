import {actionsAt,depots,fleet,isParked,longPart,names,operators,parkingSpot,routeTo,taskList} from './site.js';

// Advice uses the same legal tool actions as manual driving and the clickable work sites.
function nextOrder(job,s) {
    const tasks=taskList(job,s);
    if(!tasks.length)return null;
    const task=tasks.find(t=>operators[t.op]===s.active)||tasks[0];
    const v=s.vehicles[operators[task.op]],m=task.material;
    const make=(vehicle,points,kind,hint)=>{
        const choices=points.flatMap(({x,y})=>actionsAt(job,s,vehicle,x,y).filter(a=>a.kind===kind));
        return {vehicle:vehicle.id,choices,hint};
    };
    const station=material=>depots.filter(d=>d.material===material);
    const returning=machine=>make(machine,station(machine.load),'return','Empty the '+machine.load+' into its storage bay.');
    const atSite=make(v,tasks.filter(t=>t.op===task.op),'work',{
        dig:'Face a marked square and lower the bucket.',break:'Use the breaker on a marked boulder.',tip:'Reverse the tipper up to a marked square.',
        grade:'Face the loose pile and lower the blade.',roll:'Drive the roller onto a marked strip.',
        pour:'Point the mixer chute into a marked form.',lift:'Park within three squares and swing the part into place.',
        plant:'Carry topsoil to one of the marked beds.',open:'Dig through the plug to let the stream flow.'
    }[task.op]);
    const truck=s.vehicles.tipper,loader=s.vehicles.loader;
    const loading=task.op==='tip' && s.active==='loader' && isParked(truck) && truck.load===m &&
        truck.amount<Math.min(3,atSite.choices.length) && (s.stock[m]>0 || loader.load===m);
    if(atSite.choices.length&&!loading)return atSite;
    if(task.op==='dig')return returning(v);
    if(task.op==='lift' && v.load===m && longPart(m))return {vehicle:v.id,choices:[{kind:'rotate',x:v.x,y:v.y,label:'Rotate load'}],hint:'Turn the hanging part a quarter turn to line it up with the survey marks.'};
    if(task.op==='lift')return make(v,station('parts'),'pickup','Hoist a '+names[m]+' at the lifting yard.');
    if(task.op==='pour')return make(v,station('concrete'),'batch','Fill the mixer at the batch plant.');
    if(task.op==='tip'||task.op==='plant'){
        if(task.op==='tip' && truck.amount && truck.load!==m)return returning(truck);
        const donor=[loader,s.vehicles.excavator].find(a=>a?.amount && a.load===m);
        if(task.op==='tip'&&donor)return make(donor,[truck],'transfer','Face the tipper and empty the bucket into its bed.');
        if(loader.amount && loader.load!==m)return returning(loader);
        if(task.op==='plant' && !s.stock[m]){
            const carrier=[s.vehicles.excavator,truck].find(p=>p?.load===m);
            if(carrier)return returning(carrier);
        }
        if(!s.stock[m]){
            const piles=Object.entries(s.edits).filter(([,t])=>t.pile===m && t.units && !t.reserved);
            const choices=piles.flatMap(([k])=>{const [x,y]=k.split(',').map(Number);return actionsAt(job,s,loader,x,y,true).filter(a=>a.kind==='reclaim');});
            if(choices.length)return {vehicle:loader.id,choices,hint:'Reclaim the material you stockpiled on site.'};
            return make(loader,station(m),'resupply','Order a replacement scoop at the empty supply bay.');
        }
        return make(loader,station(m),'scoop','Take one scoop of '+names[m]+' from the marked pile.');
    }
    return atSite;
}
export function describeVehicle(v) {
    return fleet[v.id]+(v.amount?' · '+v.amount+' × '+names[v.load]+(longPart(v.load)?(v.axis?' N–S':' E–W'):''):'');
}

export function orders(job,s){
    const order=nextOrder(job,s);
    const v=s.vehicles[s.active];
    if(order && order.vehicle!==s.active && !isParked(v)){
        const spot=parkingSpot(job,s,v);
        if(!routeTo(job,s,v,spot))return {vehicle:v.id,choices:[{...spot,kind:'recover',label:'Tow to parking'}],hint:'The return lane is blocked. Tow this vehicle back to its bay.'};
        return {vehicle:v.id,choices:[spot],hint:'Return to your marked bay (P), then switch to the '+fleet[order.vehicle].toLowerCase()+'.'};
    }
    return order;
}
