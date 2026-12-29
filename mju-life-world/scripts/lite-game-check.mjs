import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
const log={errors:[],requests:[]}
const p=await browser.newPage({offline:true,isMobile:true,hasTouch:true,viewport:{width:844,height:390},deviceScaleFactor:2})
const tap=id=>p.locator('#'+id).tap({timeout:3800})
const shot=async name=>{
 const img=await p.screenshot({path:'check/'+name+'.jpg',scale:'css',quality:93})
 if(name!=='game-failure'){
   assert(await p.evaluate(()=>!qa.renderer.getContext().isContextLost()),'WebGL lost')
   assert(img.byteLength>31000,'Check missing scene in '+name)
 }
}
const wait=t=>p.waitForTimeout(t)
const pos=()=>p.evaluate(()=>qa.walker.position.toArray())
const test=(fn,arg)=>p.waitForFunction(fn,arg,{timeout:4500})
await p.addInitScript(()=>document.addEventListener('webglcontextlost',()=>window.lostGL=true,true))
p.on('pageerror',e=>{log.errors.push(String(e.stack).slice(0,250));console.error(log.errors.at(-1))})
p.on('request',r=>{if(/^https?:/i.test(r.url()))log.requests.push(r.url())})
try{
 await p.goto(pathToFileURL('dist/MJU-Life-World.html').href+'?qa=1',{waitUntil:'domcontentloaded',timeout:90000})
 await p.waitForFunction(()=>window.qa&&document.querySelector('#loading').hidden,null,{timeout:90000})
 await wait(530)
 const start=await pos()
 await tap('jump-pad')
 await test(()=>qa.walker.jumpHeight>.54)
 await p.keyboard.press('Space')
 await shot('jump')
 await test(()=>qa.walker.jumpHeight===0)
 assert.deepEqual(start,await pos())
 await p.keyboard.press('b')
 await wait(200);await p.keyboard.press('Space')
 await test(()=>qa.walker.jumpHeight>.51)
 await test(()=>qa.walker.jumpHeight===0)
 await p.keyboard.press('b')
 console.log('jump: both avatars landed')
 const client=await p.context().newCDPSession(p)
 const touch=(type,...touchPoints)=>client.send('Input.dispatchTouchEvent',{type,touchPoints})
 const {x,y,width,height}=await p.locator('#stick-base').boundingBox()
 const finger={x:x+width/2,y:y+height*.16,id:1},look={x:480,y:147,id:2}
 const view=()=>p.evaluate(()=>qa.camera.quaternion.toArray())
 const before=await view()
 await touch('touchStart',finger);await wait(220)
 await touch('touchStart',finger,look)
 await touch('touchMove',finger,{...look,x:575})
 await wait(220)
 await touch('touchCancel');await wait(130)
 const stop=await pos()
 assert(Math.hypot(...stop.map((n,i)=>n-start[i]))>.36)
 assert(Math.hypot(...(await view()).map((n,i)=>n-before[i]))>.05)
 await wait(190)
 assert.deepEqual(stop,await pos())
 const jump=await p.locator('#jump-pad').boundingBox()
 await touch('touchStart',finger)
 await touch('touchStart',finger,{x:jump.x+30,y:jump.y+30,id:2})
 await test(()=>qa.walker.jumpHeight>.5)
 await touch('touchCancel');await test(()=>qa.walker.jumpHeight===0)
 assert.notDeepEqual(stop,await pos())
 log.dualTouch=true
 console.log('multi-touch: move/look, cancel, move/jump')
 await p.evaluate(()=>qa.life.travel('gate'));await wait(210)
 await tap('ride-mode')
 assert.equal(await p.locator('#jump-pad span').innerText(),'刹车')
 await touch('touchStart',finger)
 await test(()=>+document.querySelector('#speed').textContent>=6)
 await touch('touchStart',finger,{x:jump.x+30,y:jump.y+30,id:2})
 await test(()=>+document.querySelector('#speed').textContent===0)
 await wait(100)
 assert(await p.evaluate(()=>qa.walker.riding&&qa.walker.jumpHeight===0&&+document.querySelector('#speed').textContent===0))
 await touch('touchCancel');await tap('ride-mode')
 assert.equal(await p.locator('#jump-pad span').innerText(),'跳跃')
 log.brake=true
 console.log('mobile throttle, brake and dismount')
 const n=await p.evaluate(()=>{
   const people=qa.life.passers.people
   if(people.some(p=>!qa.views[p.to]))throw new Error('missing destination')
   const npc=people.find(v=>v.key==='gallery')
   npc.hall=-1;npc.pos=npc.total*.4;npc.pause=1.8
   const v=qa.views.gallery,old={spawn:v.spawn,pin:v.pin}
   v.spawn=[314.45,.15,229.47];v.pin=[314.45,.16,223]
   qa.life.travel('gallery')
   Object.assign(v,old)
   return people.length
 })
 assert.equal(n,14)
 await test(()=>document.querySelector('#interact').innerText.includes('阿岑'))
 await wait(560)
 await shot('npc')
 await tap('interact');await shot('npc-chat')
 await tap('pass-wave')
 await test(()=>qa.life.passers.people.some(p=>p.greeting>.35))
 await tap('interact');await tap('pass-visit')
 await wait(400)
 assert(Math.hypot(...(await pos()).map((n,i)=>n-[314.45,.15,229.47][i]))>2)
 log.npcs=n
 console.log('NPC chat, greet, travel')
 await tap('world-phone');await tap('wx-footprint');await tap('hurdle-intro');await tap('hurdle-start')
 await test(()=>qa.life.hurdles.active)
 await wait(310);await shot('hurdles')
 for(let i=0;i<5;i++){
   await test(i=>{const h=qa.life.hurdles;return h.active&&h.distance>=h.gates[i]-2.35},i)
   if(i%2===0)await tap('jump-pad')
   else await p.keyboard.press('Space')
   await test(()=>qa.walker.jumpHeight>.45)
   if(i===1)await shot('over-bar')
 }
 await test(()=>!!document.querySelector('#hurdle-again'))
 await shot('scored')
 log.result=await p.locator('dialog[open]').innerText()
 console.log(log.result)
 assert.match(log.result,/跨过 [45] 栏/)
 assert(await p.evaluate(()=>Number(localStorage.getItem('mju.hurdles.best'))>=400))
 await tap('hurdle-again');await test(()=>qa.life.hurdles.distance>1);await tap('end-hurdles')
 assert(await p.evaluate(()=>!qa.life.hurdles.active&&!qa.walker.inRace))
 await p.evaluate(()=>qa.life.travel('field'));await wait(430)
 await tap('interact');await tap('hurdle-npc');await tap('hurdle-start')
 await test(()=>qa.life.hurdles.active);await tap('end-hurdles')
 console.log('retry, exit, NPC challenge')
 assert(await p.evaluate(()=>!window.lostGL))
 if(process.argv.includes('--restore')){
   await p.evaluate(()=>{window.ext=qa.renderer.getContext().getExtension('WEBGL_lose_context');ext.loseContext()})
   await test(()=>document.querySelector('#display-retry')?.open)
   await wait(460)
   await p.evaluate(()=>ext.restoreContext())
   await p.waitForFunction(()=>!document.querySelector('#display-retry').open,null,{timeout:18000})
   await wait(650);await shot('display-restored')
   console.log('WebGL restored');log.restored=true
 }
 assert.deepEqual(log.errors,[]);assert.deepEqual(log.requests,[])
}catch(e){
 await shot('game-failure')
 console.error(await p.evaluate(()=>[document.body.innerText.slice(-320),window.qa?.walker.position,window.qa?.life.hurdles.distance,window.qa?.walker.jumpHeight]))
 throw e
}finally{
 writeFileSync('check/gameplay.json',JSON.stringify(log,null,2))
 await browser.close()
}
