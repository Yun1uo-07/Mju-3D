import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
const browser=await chromium.launch({channel:'msedge',args:['--enable-gpu','--ignore-gpu-blocklist']})
const report={errors:[]}
const p=await browser.newPage({viewport:{width:390,height:844},offline:true,hasTouch:true,isMobile:true})
const snap=n=>p.screenshot({path:'check/cat-'+n+'.jpg',scale:'css',quality:90})
const tap=s=>p.locator(s).tap({timeout:6000})
async function ready(){
 await p.waitForFunction(()=>window.qa?.life?.world&&document.getElementById('loading').hidden,null,{timeout:100000})
 await p.evaluate(()=>{window.w=qa.life.world;window.c=w.cats})
}
async function menu(){
 await tap('#world-phone');await tap('[data-wxtab=play]')
}
try{
 p.on('pageerror',e=>{report.errors.push(e.message);console.log(e.stack.slice(0,250))})
 await p.goto(pathToFileURL('dist/MJU-Life-World.html').href+'?qa')
 await ready()
 report.ground=await p.evaluate(()=>c.spots.map(([key,x,y,z,u,v])=>[key,qa.walker.inspectPath(x,y,z,u,v),qa.walker.inspectPath(x+u,y,z+v,-u,-v)]))
 console.log(report.ground)
 for(let i=0;i<3;i++){
   await menu()
   if(!i){
     await snap('page')
     const pos=await p.evaluate(()=>qa.walker.position.toArray())
     await tap('[data-trace="0"]')
     assert(await p.evaluate(()=>w.target===c.cats[0]))
     assert.deepEqual(await p.evaluate(()=>qa.walker.position.toArray()),pos)
     await menu()
   }
   await tap('[data-cat="'+i+'"]')
   await p.waitForFunction(()=>document.querySelector('#interact').textContent.includes('摸摸'),null,{timeout:4000})
   await p.waitForTimeout(620)
   await snap('encounter'+i)
   await tap('#interact')
   await tap('#interact')
   assert.equal(await p.evaluate(()=>w.profile.balance),6*(i+1))
 }
 await menu()
 await snap('met')
 await tap('[data-pal="0"]')
 await p.keyboard.press('v')
 await p.keyboard.down('w');await p.waitForTimeout(1150);await p.keyboard.up('w')
 await p.waitForTimeout(250);await snap('walk')
 report.pal=await p.evaluate(()=>({id:w.profile.buddy,show:c.cats[0].model.root.visible,d:c.cats[0].model.root.position.distanceTo(qa.walker.position)}))
 console.log(report.pal)
 assert(report.pal.show&&report.pal.id===1&&report.pal.d>.4&&report.pal.d<4)
 await p.keyboard.press('f');await p.waitForTimeout(350)
 assert(await p.evaluate(()=>qa.walker.riding&&!c.cats[0].model.root.visible))
 await p.reload();await ready()
 assert(await p.evaluate(()=>w.profile.buddy===1&&w.profile.balance===18))
 await menu();await tap('[data-pal="0"]')
 assert.equal(await p.evaluate(()=>w.profile.buddy),0)
 report.all=await p.evaluate(()=>{
   const found=[]
   for(let n=0;n<3;n++){
     w.clock.seconds=n*480
     c.tick(performance.now())
     for(const q of c.cats){
       w.jump('cat'+q.id)
       const at=qa.walker.position.distanceTo(q.at)
       c.prompt((key,text,action)=>{action();found.push([q.title,at])})
     }
   }
   return {found,coins:w.profile.balance,mask:w.profile.catSpots}
 })
 console.log(report.all)
 assert.equal(report.all.coins,72)
 assert.equal(report.all.mask,511)
 assert.equal(report.all.found.length,9)
 for(const [,a,b] of report.ground)assert(!a[2]&&!b[2])
 assert.deepEqual(report.errors,[])
 report.passed=true
}catch(e){await snap('fail');throw e}
finally{writeFileSync('check/cats.json',JSON.stringify(report,null,2));await browser.close()}
