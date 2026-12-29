import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {once} from 'node:events'
import {pathToFileURL} from 'node:url'
import {mkdirSync,writeFileSync} from 'node:fs'
const mobile=process.argv.includes('--lan'),label=mobile?'daily-phone':'daily-desk'
const room=mobile?createRequire(import.meta.url)('../room.cjs').createRoom():null
if(room)await once(room.server,'listening')
mkdirSync('check',{recursive:true})
const browser=await chromium.launch({channel:'msedge',args:['--enable-gpu','--ignore-gpu-blocklist']})
const p=await browser.newPage({isMobile:mobile,hasTouch:mobile,offline:!mobile,viewport:mobile?{width:390,height:844}:{width:1280,height:760}})
const report={errors:[],ui:{}}
p.on('pageerror',e=>{report.errors.push(e.message);console.log('error',e.stack.slice(0,350))})
const pause=ms=>p.waitForTimeout(ms)
async function snap(name){
 await pause(420)
 await p.screenshot({path:'check/'+label+'-'+name+'.jpg',scale:'css',quality:90})
 const state=await p.evaluate(()=>{
  const el=document.querySelector('#diary[open] article')
  if(!el)return null
  const btns=Array.from(el.querySelectorAll('#daily-page button,.day-card button,.day-gift button')).filter(b=>b.offsetHeight)
  return {extra:el.scrollWidth-el.clientWidth,small:btns.filter(b=>b.offsetHeight<43||b.scrollWidth>b.clientWidth+1).map(b=>b.id)}
 })
 if(state)report.ui[name]=state
}
const click=s=>p.locator(s)[mobile?'tap':'click']({timeout:6500})
const ready=async()=>{
 await p.waitForFunction(()=>window.qa?.life?.world&&document.querySelector('#loading').hidden,null,{timeout:90000})
 await p.evaluate(()=>{window.w=qa.life.world;window.r=qa.walker;window.d=w.profile.daily})
}
const interaction=txt=>p.waitForFunction(t=>document.querySelector('#interact').textContent.includes(t),txt,{timeout:10500})
try{
 await p.addInitScript(net=>{
  if(net)history.replaceState(null,'',location.pathname+'?qa=1')
  if(!localStorage.getItem('mju.world.1'))localStorage.setItem('mju.world.1',JSON.stringify({salt:91457,balance:11,past:{gallery:3,east:1},catSpots:37,courtBest:10,owned:[0,1],delivered:7}))
 },mobile)
 await p.goto(mobile?room.urls()[0]:pathToFileURL('dist/MJU-Life-World.html').href+'?qa')
 await ready()
 if(mobile)await p.waitForFunction(()=>qa.life.game?.world)
 if(!mobile){
   report.ground=await p.evaluate(()=>Array.from({length:9},(_,i)=>w.daily.pointsFor(i).map(q=>{
     const [height,material]=r.inspectPath(q.x,q.y,q.z,0,-1)
     const blocked=[[0,-1],[0,1],[-1,0],[1,0]].some(([x,z])=>r.inspectPath(q.x,q.y,q.z,x,z)[2])
     return {height,material,blocked,error:Math.abs(q.y-height)}
   })))
   for(const spot of report.ground.flat())assert(!spot.blocked&&spot.error<.02,JSON.stringify(spot))
 }
 await click('#world-phone');await snap('home')
 await click('#wx-shop')
 await interaction('收银台')
 await snap('outside')
 if(!mobile){
   await p.keyboard.down('w')
   await p.waitForFunction(()=>r.position.x<382.1,null,{timeout:8500})
   await p.keyboard.up('w')
 }else await click('#interact')
 await interaction('购物')
 report.inside=await p.evaluate(()=>r.position.toArray())
 await snap('cashier')
 await p.keyboard.press('f')
 assert(await p.evaluate(()=>!r.riding))
 await snap('inside')
 await click('#interact');await snap('shop')
 if(mobile){
  await p.setViewportSize({width:320,height:640});await snap('narrow')
  await p.setViewportSize({width:844,height:390});await snap('landscape')
  await p.setViewportSize({width:390,height:844})
 }
 await click('#daily-sample')
 await click('#daily-buy0')
 await click('#daily-buy2')
 await click('#daily-bag')
 await click('#daily-use0');await click('#daily-use1')
 await snap('bag')
 assert(await p.evaluate(()=>d.bonus&&d.boost>Date.now()&&d.bag[2]===1&&d.bag[0]===0&&d.bag[1]===0&&w.profile.balance===4))
 await click('#daily-shop')
 await click('#daily-exit')
 assert(await p.evaluate(()=>r.position.x>386))
 await p.evaluate(()=>w.jump('gate'))
 await interaction('小禾')
 await click('#interact');await snap('gift')
 await click('#daily-give2');await click('#daily-done')
 await click('#interact')
 report.memory=await p.locator('.dialogue').innerText()
 assert(report.memory.includes('明信片'))
 await click('#world-ask');await click('#wx-take0')
 await p.evaluate(()=>r.position.copy(w.people[w.job.to].at))
 await interaction('送达')
 await click('#interact');await snap('order')
 assert(await p.evaluate(()=>!d.bonus&&w.profile.balance===25))
 await click('#wx-resume')
 await click('#world-phone');await click('#daily-start')
 await p.waitForFunction(()=>d.quest)
 await snap('find')
 report.hunt=await p.evaluate(()=>({who:d.quest.id,at:w.daily.spots.map(o=>o.at.toArray())}))
 const get=async i=>{
   await p.evaluate(i=>r.position.copy(w.daily.spots[i].at),i)
   await p.waitForFunction(i=>d.quest?.bits&1<<i,i,{timeout:5000})
 }
 await get(0)
 if(mobile)await p.goto(room.urls()[0]);else await p.reload()
 await ready()
 assert(await p.evaluate(()=>d.quest.bits===1&&w.profile.catSpots===37&&w.profile.courtBest===10&&w.profile.delivered===7&&d.friends.gate.level===1&&d.sample&&w.profile.balance===25))
 await get(1);await get(2)
 await p.evaluate(()=>r.position.copy(w.target.at))
 await interaction('交还')
 await click('#interact');await snap('finish')
 report.end=await p.evaluate(()=>({coins:w.profile.balance,helped:d.helped,quest:d.quest}))
 assert.deepEqual(report.end,{coins:37,helped:1,quest:null})
 // Keep the old landmark record and migrate unambiguous 0.11 passers.
 assert(await p.evaluate(()=>w.profile.past.gallery===3&&w.profile.past.walkeast===1&&w.profile.past.east===undefined))
 // Force a fresh gate offer without waiting for the next time slot.
 await click('#daily-done')
 await p.evaluate(()=>{
   d.last=0;d.prev=-1
   w.jump('gate')
   for(let i=0;i<500;i++){
     w.profile.salt=i
     if(w.daily.card().includes('data-story="0"'))return
   }
   throw Error('No gate offer')
 })
 await interaction('小禾')
 await click('#interact');await snap('local')
 await click('#daily-join')
 assert(await p.evaluate(()=>d.quest.id===0&&w.daily.focused))
 report.directOffer=true
 assert.deepEqual(report.errors,[])
 for(const state of Object.values(report.ui)){assert(state.extra<=1);assert.deepEqual(state.small,[])}
 report.passed=true
 console.log(report)
}catch(e){
 console.log(await p.evaluate(()=>[window.r?.position.toArray(),document.querySelector('#interact')?.textContent,window.w?.profile.balance,document.querySelector('#diary')?.innerText.slice(0,130)]).catch(()=>null))
 await snap('fail').catch(()=>{})
 throw e
}finally{
 writeFileSync('check/'+label+'.json',JSON.stringify(report,null,2))
 await browser.close()
 room?.server.close()
}
