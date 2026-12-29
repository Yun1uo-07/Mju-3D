import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const phone=process.argv.includes('--phone'),mode=phone?'phone':'desk'
const b=await chromium.launch({channel:'msedge',args:['--enable-gpu','--ignore-gpu-blocklist']})
const p=await b.newPage({offline:true,viewport:phone?{width:390,height:844}:{width:1220,height:728},hasTouch:phone,isMobile:phone})
const errors=[]
p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
p.on('request',r=>{if(r.url().startsWith('http'))errors.push(r.url())})
const hit=id=>p.locator('#'+id)[phone?'tap':'click']()
const shot=tag=>p.screenshot({path:'check/rhythm-'+mode+'-'+tag+'.jpg',quality:91})
p.setDefaultTimeout(13000)
const ready=async()=>{
 await p.waitForFunction(()=>window.qa?.life?.world&&document.querySelector('#loading').hidden,null,{timeout:85000})
 await p.evaluate(()=>{window.w=qa.life.world;window.r=qa.walker;window.people=qa.life.passers.people;window.o=people.find(p=>p.key==='library')})
}
try{
 await p.addInitScript(()=>{
   const t=Date.now(),now=Date.now
   if(!localStorage.getItem('mju.world.1'))localStorage.setItem('mju.world.1', JSON.stringify({salt:107,duty:{tools:3,jobs:[{n:4}]},commons:{wear:[0,2]},balance:0}))
   Date.now=()=>7500000*240000+now()-t+5000
 })
 await p.goto(pathToFileURL('dist/MJU-Life-World.html').href+'?qa=1',{timeout:95000,waitUntil:'domcontentloaded'})
 await ready()
 await hit('world-phone');await hit('wx-now')
 for(let i=0;i<3;i++)await hit('now-weather')
 assert(await p.evaluate(()=>w.outing.weather.current==='rain'))
 assert(await p.evaluate(()=>{
   const el=document.querySelector('#school-now'),h=el.querySelector('.now-top').getBoundingClientRect()
   return h.top>=el.getBoundingClientRect().top-1&&el.scrollWidth<=el.clientWidth+1
 }))
 await shot('board')
 await hit('now-meet-library')
 await p.waitForFunction(()=>!document.querySelector('#interact').hidden&&document.querySelector('#interact').innerText.includes('书言'))
 await p.waitForTimeout(640);await shot('street')
 console.log(await p.evaluate(()=>[o.routine.title,o.at.toArray(),o.covered,w.outing.weather.active,o.model?.root.visible]))
 await hit('interact');await shot('chat');await hit('now-game')
 for(let i=1;i<=3;i++){
   await p.waitForFunction(n=>{
     const text=document.querySelector('#interact').textContent
     return text.includes(n+'/3')&&/跳一下|挥挥手/.test(text)
   },i)
   if(i===1)await shot('gesture')
   const jump=(await p.locator('#interact').textContent()).includes('跳一下')
   if(jump)assert(await p.evaluate(()=>r.jumpReady))
   if(phone)await hit(jump?'jump-pad':'social')
   else await p.keyboard.press(jump?'Space':'g')
 }
 await p.waitForFunction(()=>!w.rhythm.active)
 assert.deepEqual(await p.evaluate(()=>[w.profile.balance,w.profile.rhythm.completed]),[8,1])
 await p.reload({waitUntil:'domcontentloaded',timeout:90000});await ready()
 assert.deepEqual(await p.evaluate(()=>[w.profile.balance,w.profile.rhythm.completed]),[8,1])
 await hit('world-phone');await hit('wx-now');await hit('now-meet-library')
 await p.waitForFunction(()=>document.querySelector('#interact').textContent.includes('书言'))
 await hit('interact')
 assert.match(await p.locator('#now-game').textContent(),/已领奖/)
 await hit('pass-visit');await shot('choice')
 await hit(phone?'note-take':'note-talk')
 const outcome=await p.evaluate(()=>[w.profile.rhythm.memories.library.choice,w.profile.daily.bag.reduce((s,n)=>s+n,0)])
 assert.deepEqual(outcome,phone?[1,1]:[0,0])
 await hit('interact')
 assert.equal(await p.locator('#pass-visit').textContent(),'同学在哪')
 await hit('now-game')
 await p.evaluate(()=>w.jump('gate'))
 assert(await p.evaluate(()=>!w.rhythm.active&&w.profile.balance===8))
 const transitions=await p.evaluate(()=>{
   const actors=w.outing.actors
   const change=(hour)=>{
     const seconds=(hour+16)%24*60
     qa.life.passers.tick(.025,false,{...w.clock,hour,seconds,shift:Math.floor(seconds/240)},actors,performance.now(),false)
     return [o.routine.route,o.routine.asleep]
   }
   o.pause=0
   return [change(8),change(12),change(19),change(22),change(1),w.profile.duty.tools,w.profile.duty.jobs[0].n,w.profile.commons.wear]
 })
 assert.deepEqual(transitions,[['gallery',false],['dorm',false],['library',false],['dorm',false],['dorm',true],3,4,[0,2]])
 assert.deepEqual(errors,[])
 console.log('OK',mode)
} catch(e){
 await shot('error')
 console.log(await p.evaluate(()=>[window.o?.routine,window.o?.at.toArray(),window.r?.position.toArray(),document.querySelector('#interact')?.textContent]))
 throw e
}finally{await b.close()}
