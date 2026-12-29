import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {writeFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
mkdirSync('check',{recursive:true})
const browser=await chromium.launch({channel:'msedge',args:['--enable-gpu','--ignore-gpu-blocklist']})
const report={errors:[],requests:[]}
const p=await browser.newPage({offline:true,viewport:{width:1360,height:768}})
const wait=ms=>p.waitForTimeout(ms)
const snap=async name=>{await wait(300);await p.screenshot({path:'check/world-'+name+'.jpg',quality:91,scale:'css'})}
const click=id=>p.locator('#'+id).click({timeout:4000})
p.on('pageerror',e=>{console.error(e.message);report.errors.push(e.message)})
p.on('request',r=>{if(/^http/.test(r.url()))report.requests.push('external')})
try{
 await p.addInitScript(()=>{
   window.displays=[]
   const draw=CanvasRenderingContext2D.prototype.fillText
   CanvasRenderingContext2D.prototype.fillText=function(text,...args){
     if(this.canvas.width===512&&this.canvas.height===64&&String(text).includes('欢迎您'))window.displays.push(text)
     return draw.call(this,text,...args)
   }
 })
 await p.goto(pathToFileURL('dist/MJU-Life-World.html').href+'?qa')
 await p.waitForFunction(()=>window.qa&&document.querySelector('#loading').hidden,null,{timeout:60000})
 await p.evaluate(()=>{window.w=qa.life.world;qa.life.travel('xb0')})
 await snap('station')
 await p.evaluate(()=>{
   const car=w.buses[0],at=car.at
   qa.walker.leave()
   const eye=at.clone().set(2.88,1.68,-4.97).applyAxisAngle(at.clone().set(0,1,0),car.yaw).add(at)
   qa.camera.position.copy(eye)
   qa.orbit.target.copy(at).y+=1.01
   qa.orbit.update()
   document.body.classList.add('clean')
 })
 await snap('xiaobai')
 report.sign=await p.evaluate(()=>{
   const car=w.buses[0],at=car.at
   const eye=at.clone().set(0,1.54,-4.58).applyAxisAngle(at.clone().set(0,1,0),car.yaw).add(at)
   qa.camera.position.copy(eye)
   qa.orbit.target.copy(at).y+=1.24
   qa.orbit.update()
   return window.displays
 })
 assert(report.sign.includes('闽江大学欢迎您')&&!report.sign.includes('闽江学院欢迎您'))
 await snap('front')
 await p.evaluate(()=>{document.body.classList.remove('clean');qa.life.travel('xb0')})
 await click('interact')
 await p.waitForFunction(()=>qa.walker.bus===0,null,{timeout:5000})
 await snap('onboard')
 await p.keyboard.press('v')
 await snap('passenger')
 assert(await p.evaluate(()=>qa.walker.first))
 await click('wx-view')
 assert(await p.evaluate(()=>!qa.walker.first))
 await click('interact')
 await p.waitForFunction(()=>qa.walker.bus==null,null,{timeout:4000})
 await p.evaluate(()=>qa.life.travel('gate'))
 await snap('gate')
 await click('world-phone');await snap('today')
 await p.locator('[data-wxtab=bus]').click();await snap('bus')
 await p.locator('[data-wxtab=map]').click();await snap('map')
 await click('close-life')
 await click('interact');await click('world-ask');await snap('choices')
 await click('wx-take0')
 report.first=await p.evaluate(()=>w.job)
 await p.evaluate(()=>{const dest=w.people[w.job.to];qa.walker.position.copy(dest.at);qa.walker.position.z+=1.8})
 await p.waitForFunction(()=>document.querySelector('#interact').textContent.includes('送达'))
 await click('interact');await snap('receipt')
 assert.equal(await p.evaluate(()=>w.profile.past.gate),report.first.item)
 await click('wx-finish');await p.locator('[data-finish="1"]').click()
 await snap('garage')
 assert(await p.evaluate(()=>w.profile.paint===1&&w.profile.balance===0&&w.profile.done===1))
 await click('close-life')
 await p.evaluate(()=>qa.life.travel('gate'))
 await p.keyboard.press('m')
 await p.locator('[data-wxtab=today]').click()
 await click('wx-event')
 await p.evaluate(()=>{qa.walker.position.copy(w.people[w.event.to].at);qa.walker.position.z+=1.4})
 await p.waitForFunction(()=>document.querySelector('#interact').textContent.includes(w.event.action))
 await click('interact')
 assert(await p.evaluate(()=>{w.joinEvent();return w.claimed&&w.profile.balance===6}))
 await p.evaluate(()=>qa.life.travel('gate'))
 await click('world-phone');await click('wx-start');await click('wx-take1')
 assert.notEqual(Math.floor(report.first.item/2),Math.floor(await p.evaluate(()=>w.job.item)/2))
 await p.evaluate(()=>qa.life.travel(w.job.to));await wait(700)
 report.skipped=await p.evaluate(()=>w.job.reward)
 assert.equal(report.skipped,2)
 await click('world-phone');await click('wx-cancel')
 await p.evaluate(()=>qa.life.travel('gate'))
 await click('world-phone');await p.locator('[data-wxtab=bus]').click()
 await click('wx-fast')
 await p.waitForFunction(()=>qa.walker.bus!=null,null,{timeout:55000})
 report.vehicle=await p.evaluate(()=>qa.walker.bus)
 await p.waitForFunction(()=>!w.currentBus().stop,null,{timeout:16000})
 const old=await p.evaluate(()=>qa.walker.position.toArray())
 await wait(2500);await snap('drive')
 report.travel=await p.evaluate(x=>qa.walker.position.distanceTo(qa.walker.position.clone().fromArray(x)),old)
 assert(report.travel>3)
 await click('interact')
 await p.waitForFunction(()=>qa.walker.bus==null,null,{timeout:59000})
 report.exit=await p.evaluate(()=>qa.walker.origin)
 assert.match(report.exit,/^xb/)
 await snap('arrival')
 await p.reload()
 await p.waitForFunction(()=>window.qa&&document.querySelector('#loading').hidden,null,{timeout:60000})
 assert(await p.evaluate(()=>qa.life.world.profile.done===1&&qa.walker.paint===1))
 assert.deepEqual(report.errors,[]);assert.deepEqual(report.requests,[])
 report.passed=true
 console.log(report)
}catch(e){
 await snap('failure')
 console.log(await p.evaluate(()=>[document.body.innerText.slice(-230),window.qa?.walker.bus,window.qa?.life.world.status]))
 throw e
}finally{writeFileSync('check/world-play.json',JSON.stringify(report,null,2));await browser.close()}
