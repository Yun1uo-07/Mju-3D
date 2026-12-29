import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {createRequire} from 'node:module'
import {writeFileSync} from 'node:fs'
import {once} from 'node:events'
import assert from 'node:assert/strict'
const lan=process.argv.includes('--lan')
const mode=lan?'lan':'solo'
const room=lan?createRequire(import.meta.url)('../room.cjs').createRoom():null
if(room)await once(room.server,'listening')
const report={mode,errors:[]}
const browser=await chromium.launch({channel:'msedge',args:['--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']})
const pages=[]
const snap=async (p,name)=>{await p.waitForTimeout(330);await p.screenshot({path:'check/cab-'+mode+'-'+name+'.jpg',quality:88})}
async function page(phone=false){
 const p=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1360,height:768},isMobile:phone,hasTouch:phone,offline:!lan})
 pages.push(p)
 p.on('pageerror',e=>{console.error(e.stack.slice(0,400));report.errors.push(e.message)})
 if(!lan)p.on('request',r=>{if(r.url().startsWith('http'))report.errors.push('external')})
 if(lan)await p.addInitScript(()=>history.replaceState(null,'',location.pathname+'?qa=1'))
 await p.goto(lan?room.urls()[0]:pathToFileURL('dist/MJU-Life-World.html').href+'?qa')
 await p.waitForFunction(()=>window.qa?.life?.world&&document.getElementById('loading').hidden,null,{timeout:90000})
 if(lan)await p.waitForFunction(()=>qa.life.game?.world)
 await p.evaluate(()=>{window.w=qa.life.world;window.d=w.driver})
 return p
}
const press=async (p,s)=>p.locator(s).click({timeout:5000})
async function shift(p){
 await press(p,'#world-phone')
 await press(p,'[data-wxtab="bus"]')
 await p.selectOption('#cab-station','2')
 await snap(p,'shift')
 await press(p,'#wx-drive')
 await p.waitForFunction(()=>d.driving,null,{timeout:6000})
}
async function touch(p,dy){
 const c=await p.context().newCDPSession(p)
 const {x,y,width,height}=await p.locator('#stick-base').boundingBox()
 const go=(type,n)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:x+width/2,y:y+height/2+n}]})
 await go('touchStart',0);await go('touchMove',dy)
 return ()=>go('touchEnd')
}
try{
 const a=await page(),b=lan?await page(true):null
 await shift(a)
 console.log('on duty')
 await snap(a,'ready')
 if(b){
   await press(b,'#world-phone');await press(b,'[data-wxtab="bus"]')
   await snap(b,'join');await press(b,'#wx-cab-board')
   await b.waitForFunction(()=>d.aboard)
   await a.waitForFunction(()=>d.state.seats.length===1)
   await snap(b,'seat')
 }
 await a.keyboard.press('e')
 await a.waitForFunction(()=>!d.open)
 await a.keyboard.down('w')
 await a.waitForFunction(()=>d.car.speed>3,null,{timeout:8000})
 await snap(a,'road')
 if(b){
   await b.waitForFunction(()=>!d.open&&d.car.speed>2)
   await press(b,'#interact')
   await b.waitForFunction(()=>d.seat.off)
   await snap(b,'booked')
 }
 await a.keyboard.press('v');await snap(a,'cab');await a.keyboard.press('v')
 if(!lan){
   await a.keyboard.press('l')
   await a.waitForFunction(()=>!!document.pointerLockElement,null,{timeout:3500})
   await a.mouse.move(680,383);await a.mouse.move(500,390,{steps:5});await a.waitForTimeout(210)
   const offset=()=>a.evaluate(()=>Math.abs(qa.camera.rotation.y-d.car.yaw))
   report.glance=await offset()
   assert(report.glance>.2)
   await a.keyboard.press('Escape')
   await a.waitForTimeout(2450)
   report.recenter=await offset()
   assert(report.recenter<.14)
   assert(await a.evaluate(()=>d.driving))
 }
 await a.waitForFunction(()=>d.prompt()==='开门接送',null,{timeout:42000})
 await a.keyboard.up('w')
 await a.waitForTimeout(270)
 await snap(a,'docked')
 await a.keyboard.press('e')
 await a.waitForFunction(()=>w.profile.delivered>0,null,{timeout:5000})
 report.receipt=await a.evaluate(()=>({pay:d.state.earned,cash:w.profile.balance,served:w.profile.delivered,trip:d.state.trip}))
 assert.equal(report.receipt.pay,report.receipt.cash)
 console.log(report.receipt)
 await snap(a,'paid')
 if(b){
   await b.waitForFunction(()=>!d.aboard&&qa.walker.bus==null)
   assert.equal(await b.evaluate(()=>qa.walker.origin),'xb3')
   await press(b,'#world-phone');await press(b,'[data-wxtab=bus]');await press(b,'#wx-cab-board')
   await b.waitForFunction(()=>d.aboard)
 }
 await press(a,'#world-phone');await snap(a,'bill');await press(a,'#wx-cab-exit')
 await a.waitForFunction(()=>!d.aboard&&!d.state)
 if(b){
   await b.waitForFunction(()=>!d.aboard&&!d.state)
   await shift(b)
   await snap(b,'driver')
   await b.setViewportSize({width:320,height:640});await snap(b,'narrow')
   await b.setViewportSize({width:844,height:390});await snap(b,'landscape')
   const end=await touch(b,-53)
   await b.waitForFunction(()=>d.car.speed>2,null,{timeout:8000})
   await end()
   await snap(b,'mobile')
   await b.close()
   await a.waitForFunction(()=>!d.state,null,{timeout:15500})
 }else{
   await shift(a);await a.keyboard.press('q');await a.keyboard.down('w')
   await a.waitForFunction(()=>!d.assisted&&d.car.speed>4,null,{timeout:6000})
   await a.keyboard.down('d');await a.waitForTimeout(380);await a.keyboard.up('d')
   await a.keyboard.up('w');await a.keyboard.down('Space');await a.waitForTimeout(600);await a.keyboard.up('Space')
   report.free=await a.evaluate(()=>({yaw:d.car.yaw,speed:d.car.speed}))
   console.log(report.free)
   await press(a,'#world-phone');await press(a,'#wx-cab-recover')
   await a.waitForFunction(()=>d.open)
   assert.equal(await a.evaluate(()=>w.profile.balance),report.receipt.pay)
   await press(a,'#world-phone');await press(a,'#wx-cab-exit')
   await a.waitForFunction(()=>!d.state&&qa.walker.bus==null)
   await press(a,'#world-phone');await press(a,'#wx-relay')
   await a.waitForFunction(()=>w.job?.route.length===3)
   await press(a,'#world-phone');await snap(a,'relay')
   await a.locator('[data-via]').last().click()
   for(let i=3;i>0;i--){
    await a.evaluate(()=>{const dest=w.people[w.job.to];qa.walker.position.copy(dest.at);qa.walker.position.z+=1.55})
    await a.waitForFunction(()=>document.querySelector('#interact').textContent.includes('送给'+w.people[w.job.to].who))
    await press(a,'#interact')
    await a.waitForFunction(n=>(w.job?.route.length||0)===n,i-1)
   }
   report.relay=await a.evaluate(()=>({coins:w.profile.balance,n:w.profile.relays}))
   assert.equal(report.relay.coins,report.receipt.pay+48)
   assert.equal(report.relay.n,1)
   await a.reload()
   await a.waitForFunction(()=>window.qa?.life?.world?.profile?.delivered>0,null,{timeout:60000})
 }
 assert.deepEqual(report.errors,[])
 report.passed=true
} catch(e){
 for(const p of pages)if(!p.isClosed()){
 console.log(await p.evaluate(()=>({on:window.d?.aboard,open:window.d?.open,r:window.d?.state,buttons:document.getElementById('interact')?.textContent})))
 await snap(p,'fail'+pages.indexOf(p))}
 throw e
}finally{
 writeFileSync('check/cab-'+mode+'.json',JSON.stringify(report,null,2))
 await browser.close();room?.server.close()
}
