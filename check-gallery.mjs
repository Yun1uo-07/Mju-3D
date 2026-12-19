import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge'});
try{
 const p=await b.newPage({offline:true,viewport:{width:1040,height:626}}),errors=[];
 p.on('pageerror',e=>errors.push(String(e)));
 await p.goto(pathToFileURL('dist/校园全景图库.html').href,{timeout:90000});
 const {entries}=JSON.parse(fs.readFileSync('dist/全景照片/全景目录.json'));
 const n=entries.length;
 for(const [i,entry] of entries.entries()){
   if(i>0)await p.click('#next');
   await p.waitForFunction(f=>document.getElementById('save').download===f,entry.file,{timeout:14000});
   assert.equal(await p.locator('b').innerText(),entry.title);
   if(i===5&&await p.locator('#compare').isVisible()){
     await p.click('#compare');
     await p.waitForFunction(()=>document.getElementById('model').naturalWidth>0);
     await p.screenshot({path:'_build/compare.jpg'});
     await p.setViewportSize({width:390,height:844});
     await p.waitForTimeout(300);
     assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390);
     await p.screenshot({path:'_build/compare-phone.jpg'});
     await p.click('#compare');await p.setViewportSize({width:1040,height:626});
   }
   if([0,2,3,5,14,37,48,54].includes(i))await p.screenshot({path:'_build/ref-'+i+'.jpg'});
 }
 await p.setViewportSize({width:390,height:844});
 await p.selectOption('#campus','校本部');await p.waitForFunction(()=>document.querySelector('b').textContent==='南大门');
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390);
 await p.mouse.move(130,310);await p.mouse.down();await p.mouse.move(335,309,{steps:6});await p.mouse.up();await p.mouse.wheel(0,-304);
 assert.deepEqual(errors,[]);
 console.log('Verified',n,'offline panoramas, campus selector, mobile width and controls');
}finally{await b.close()}
