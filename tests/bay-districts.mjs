import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';

if(!process.argv[2]){
    const {cities}=await import('../drive/cities.js');
    for(const id of Object.keys(cities)){
        const res=spawnSync(process.execPath,[process.argv[1],id],{stdio:'inherit'});
        assert.equal(res.status,0,id);
    }
}else{
    globalThis.location={search:'?city='+process.argv[2]};
    const {mapFolder,cityId}=await import('../drive/cities.js');
    const {districts,districtAt}=await import('../drive/districts.js');
    const {materials,span,slotX,slotY}=await import('../drive/fronts.js');
    const {facade}=await import('../drive/facades.js');
    const read=file=>readFileSync(new URL('../drive/'+file,import.meta.url));
    const local=materials[cityId],credits=read('fronts/README.md').toString();
    const images=new Map();
    for(const [index,[file,id,quads]] of local.entries()){
        assert(slotX(index+16)+span<=2048 && slotY(index+16)+span<=1792);
        assert(id>=0 && id<16 && credits.includes(']('+file+'.jpg)'));
        const bytes=read('fronts/'+file+'.jpg');
        // Baseline and progressive JPEG frame dimensions.
        const marker=[0xc0,0xc2].map(n=>bytes.indexOf(Buffer.from([255,n]))).find(i=>i>0);
        assert(marker,file);
        const h=bytes.readUInt16BE(marker+5),w=bytes.readUInt16BE(marker+7);
        for(const q of quads){
            assert.equal(q.length,8);
            assert(q.every((v,i)=>v>=0 && v<=(i%2?h:w)),file+' UV bounds');
        }
        images.set(file,bytes.toString('base64'));
    }
    const used=new Map();
    for(const d of districts){
        assert(d.photos.every(file=>images.has(file)),d.name);
        assert(new Set(d.photos.map(f=>images.get(f))).size>=12,d.name);
        used.set(d,new Set());
    }
    const [,buildings]=JSON.parse(gunzipSync(read(mapFolder+'city.bin')));
    for(const [h,X,Z] of buildings){
        const x=X/4,z=Z/4;
        const {slot}=facade(h,x,z);
        if(slot<16)continue;
        const d=districtAt(x,z),file=local[slot-16][0];
        assert(d.photos.includes(file));
        used.get(d).add(file);
    }
    for(const [d,photos] of used)assert.equal(photos.size,d.photos.length,d.name);
    assert.equal(new Set([...used.values()].flatMap(s=>[...s])).size,images.size);
    console.log(cityId,images.size,'distinct photos,',districts.length,'districts,',Math.min(...[...used.values()].map(s=>s.size)),'minimum used');
}
