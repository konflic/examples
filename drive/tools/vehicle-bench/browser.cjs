const {chromium}=require('playwright');
const fs=require('node:fs'),zlib=require('node:zlib');
const libs={'cannon-es':'cannon-es/dist/cannon-es.js','@dimforge/rapier3d-compat':'@dimforge/rapier3d-compat/dist/rapier.mjs','jolt-physics':'jolt-physics/dist/jolt-physics.wasm-compat.js'};
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--disable-gpu']});
  try{
    console.log('Chrome',browser.version());
    const page=await browser.newPage();
    const files=['cannon.mjs','rapier.mjs','jolt.mjs','scenarios.mjs',...Object.values(libs).map(p=>'node_modules/'+p)];
    page.on('console',m=>console.log(m.text().slice(0,200)));
    await page.route('http://bench.local/**',async route=>{
      const path=new URL(route.request().url()).pathname;
      if(path==='/')return route.fulfill({contentType:'text/html',body:'<script type="importmap">'+JSON.stringify({imports:Object.fromEntries(Object.entries(libs).map(([id,path])=>[id,'/node_modules/'+path]))})+'</script>'});
      if(!files.includes(path.slice(1)))return route.abort();
      return route.fulfill({contentType:'text/javascript',path:'.'+path});
    });
    for(const [name,file] of Object.entries(libs))console.log(name,zlib.gzipSync(fs.readFileSync('node_modules/'+file)).length,'bytes gzip');
    for(const id of ['cannon','rapier','jolt','jolt-slip']){
      await page.goto('http://bench.local/');
      console.log(id,await page.evaluate(async id=>{
        const {test}=await import('./scenarios.mjs');
        const {make}=await import('./'+id.split('-')[0]+'.mjs');
        return test(()=>make(id==='jolt-slip'));
      },id));
    }
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
