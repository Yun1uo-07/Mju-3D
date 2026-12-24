const {chromium}=require('E:/Mju/ue-campus-pipeline/node_modules/playwright-core');
const {pathToFileURL}=require('url'),fs=require('fs');
(async()=>{const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist']});
try{const page=await browser.newPage({offline:true,viewport:{width:1280,height:720}});
const errors=[],requests=[];page.on("console",m=>{if(m.type()==="error"){errors.push(m.text().slice(0,300));console.log("console",m.text().slice(0,300))}});page.on('pageerror',e=>{errors.push(e.message);console.log('PAGEERROR',e.message)});page.on('request',r=>{if(/^https?:|^wss?:/.test(r.url()))requests.push(r.url())});let t=Date.now();
await page.goto(pathToFileURL(process.env.MJU_RECOVER_PAGE).href+'?qa=1',{timeout:85000,waitUntil:'domcontentloaded'});
try{await page.waitForFunction(()=>window.qa,{},{timeout:45000});}catch(e){console.log("loading",await page.locator("#loading-text").textContent().catch(()=>null),errors);throw e;}
const v=await page.evaluate(()=>({title:document.title,rooms:qa.meta.indoor_rooms.length,buildings:qa.meta.buildings.length,views:qa.views,renderer:{calls:qa.renderer.info.render.calls,triangles:qa.renderer.info.render.triangles}}));
fs.writeFileSync('E:/Mju-3D/mju-life-07/recovered-runtime/rebuilt-views.json',JSON.stringify(v.views,null,2));delete v.views;
await page.screenshot({path:'E:/Mju-3D/mju-life-07/recovered-runtime/rebuilt-verified.jpg',type:'jpeg',quality:88});
console.log(JSON.stringify({ms:Date.now()-t,...v,errors,requests},null,2));}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1})