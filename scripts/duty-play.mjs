import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {calls,readDuty,windowMs} from '../preview/duty-rules.js'
const phone=process.argv.includes('--phone'),mode=phone?'phone':'desk'
const b=await chromium.launch({channel:'msedge',args:['--enable-gpu','--ignore-gpu-blocklist']})
const p=await b.newPage({offline:true,isMobile:phone,hasTouch:phone,viewport:phone?{width:390,height:844}:{width:1190,height:730}})
const report={errors:[],jobs:[]}
const time=7493860*windowMs+3200
const salt=phone?8372:51223
const user={salt,balance:50,duty:readDuty()}
const req=calls(user,time)
const click=id=>p.locator('#'+id)[phone?'tap':'click']()
const snap=tag=>p.screenshot({path:'check/duty-'+mode+'-'+tag+'.jpg',quality:90})
const ready=async()=>{
 await p.waitForFunction(()=>window.qa?.life?.world&&document.querySelector('#loading').hidden,null,{timeout:95000})
 await p.evaluate(()=>{window.w=qa.life.world;window.r=qa.walker;window.money=()=>w.profile.balance})
}
const open=async()=>{await click('world-phone');await click('wx-duty')}
const walk=async (d,auto=false)=>{
 const result=await p.evaluate(([d,auto])=>{
   const code=d>0?'KeyW':'KeyS'
   const key=(on)=>window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code}))
   key(true)
   const start=r.position.clone()
   for(let n=0;n<200&&start.distanceTo(r.position)<Math.abs(d)-.06;n++){
     r.step(.052)
     if(auto)w.duty.tick(performance.now(),.052)
   }
   key(false)
   return {at:r.position.toArray(),d:start.distanceTo(r.position),status:w.duty.status}
 },[d,auto])
 console.log('walk',d,result)
 assert(Math.abs(result.d-Math.abs(d))<.3)
 await p.waitForTimeout(180)
}
p.setDefaultTimeout(13500)
p.on('pageerror',e=>{report.errors.push(e.message);console.log(e.message.slice(0,140))})
p.on('request',r=>{if(/^https?:/.test(r.url()))report.errors.push('external')})
try{
 await p.addInitScript(({time,user})=>{
   const start=Date.now(),now=Date.now
   window.next=0
   Date.now=()=>time+window.next+now()-start
   if(!localStorage.getItem('mju.world.1'))localStorage.setItem('mju.world.1',JSON.stringify(user))
 },{time,user})
 await p.goto(pathToFileURL('dist/MJU-Life-World.html').href+'?qa=1',{waitUntil:'domcontentloaded',timeout:90000})
 await ready()
 let balance=user.balance
 for(const j of req){
   console.log(j.site,j.i,j.clue,j.colors,j.wires)
   await open()
   if(j.i===0)await snap('offers')
   assert(await p.evaluate(()=>{const d=document.querySelector('#duty-panel');return d.scrollWidth<=d.clientWidth+2}))
   await click('duty-take'+j.i)
   await p.waitForTimeout(530)
   assert(await p.evaluate(()=>w.duty.active))
   await snap('scene'+j.i)
   if(j.i===0){
     const k=j.colors.indexOf(j.clue)
     if(k){await walk(6);await click('interact');assert(await p.evaluate(()=>w.duty.active))}
     await walk((k||1)*6)
     await click('interact')
     await walk(-(k+1)*6)
     await click('interact')
   }else if(j.i===1){
     for(const i of [0,1]){
       await walk(i?10:7)
       await click('interact')
       if(!i){await click('duty-wire'+((j.wires[i][0]+1)%3));await snap('lamp')}
       for(const n of j.wires[i])await click('duty-wire'+n)
     }
   }else await walk(18,true)
   balance+=j.reward
   assert.equal(await p.evaluate(()=>money()),balance)
   assert(!await p.evaluate(()=>w.duty.active))
   report.jobs.push({role:j.i,site:j.site,balance})
 }
 await open()
 for(const i of [0,1,2])assert(await p.locator('#duty-take'+i).isDisabled())
 await click('duty-tools');await click('duty-buy0');await click('duty-buy1');await click('duty-buy2')
 balance-=62
 await snap('tools')
 assert.equal(await p.evaluate(()=>money()),balance)
 await click('duty-ledger');await snap('money')
 await p.reload({waitUntil:'domcontentloaded',timeout:90000});await ready()
 const saved=await p.evaluate(()=>({balance:money(),profile:w.profile.duty,log:w.profile.term.ledger}))
 assert.equal(saved.balance,balance);assert.equal(saved.profile.tools,7)
 assert(saved.profile.jobs.every(j=>j.n===1));assert.equal(saved.log.length,6)
 await open();assert(await p.locator('#duty-take0').isDisabled())
 await p.evaluate(ms=>window.next+=ms,windowMs)
 await p.waitForFunction(()=>!document.querySelector('#duty-take0').disabled)
 await click('duty-take0');await click('world-phone');await click('wx-duty');await click('duty-stop')
 assert(await p.evaluate(()=>!w.duty.active))
 assert.equal(await p.evaluate(()=>money()),balance)
 const race=calls(user,time+windowMs)[2]
 await p.evaluate(id=>w.jump(id),race.site)
 await p.waitForFunction(id=>{
   const button=document.querySelector('#interact')
   return !button.hidden&&button.textContent.includes(w.people[id].who+'有事找你')
 },race.site)
 await snap('request')
 await click('interact');await click('duty-request')
 await p.keyboard.down('Shift')
 await walk(18,true)
 await p.keyboard.up('Shift')
 assert.equal(await p.evaluate(()=>money()),balance+race.reward+3)
 assert.equal(await p.evaluate(()=>w.profile.duty.jobs[2].n),2)
 assert.deepEqual(report.errors,[])
 console.log('duty OK',mode)
}catch(e){
 await snap('fail')
 console.log(await p.evaluate(()=>[window.r?.position.toArray(),window.w?.duty.status,document.querySelector('#interact')?.textContent,document.querySelector('#diary[open]')?.innerText.slice(0,180)]).catch(()=>null));throw e
}finally{writeFileSync('check/duty-'+mode+'.json',JSON.stringify(report,null,2));await b.close()}
