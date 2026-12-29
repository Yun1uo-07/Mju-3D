import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {readLeague,record,weekId,events,dailyStar} from '../preview/league-rules.js'
const monday=Date.parse('2026-12-28T00:00:00+08:00')
assert.equal(weekId(monday-1)+1,weekId(monday))
const sample=readLeague(null,monday-1)
assert.equal(record(sample,'one',0,monday-1),null)
assert.equal(record(sample,'bar',0,monday-1),null)
assert.equal(record(sample,'hoop',0,monday-1),null)
assert.deepEqual(events.map(({id},i)=>record(sample,id,[9600,8600,7700,820,12,18155][i],monday-1).coins),[4,4,12,4,4,24])
assert.equal(record(sample,'one',10000,monday-1).best,9600)
assert.equal(record(sample,'one',8700,monday-1).coins,0)
assert.equal(record(sample,'hoop',14,monday-1).best,14)
assert.equal(readLeague(sample,monday).medals,1)
assert.deepEqual(readLeague(sample,monday).marks,{})
assert.equal(record(sample,'hoop',6,monday).coins,4)
const prize=dailyStar(monday)
assert.equal(record(sample,prize.id,9350,monday,prize.date).coins,7)
assert.equal(record(sample,prize.id,9150,monday,prize.date).coins,0)
assert.equal(record(sample,prize.id,9000,monday+86400000,prize.date).coins,0)
const phone=process.argv.includes('--phone')
const mode=phone?'phone':'desk'
const errors=[]
const b=await chromium.launch({channel:'msedge',args:['--enable-gpu','--ignore-gpu-blocklist']})
try{
 const page=await b.newPage({offline:true,hasTouch:phone,isMobile:phone,viewport:phone?{width:390,height:844}:{width:1280,height:760}})
 page.on('pageerror',e=>{errors.push(e.message); console.log(e.message.slice(0,200))})
 page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
 page.setDefaultTimeout(11000)
 await page.goto(pathToFileURL('dist/MJU-Life-World.html').href+'?qa=1',{waitUntil:'domcontentloaded',timeout:90000})
 const ready=async()=>{
   await page.waitForFunction(()=>window.qa?.life?.world&&document.querySelector('#loading').hidden,null,{timeout:95000})
   await page.evaluate(()=>{window.w=qa.life.world;window.r=qa.walker;window.p=w.profile})
 }
 await ready()
 const click=id=>page.locator('#'+id)[phone?'tap':'click']()
 const open=async()=>{await click('world-phone');await click('wx-schedule')}
 const photo=async name=>page.screenshot({path:'check/cup-'+mode+'-'+name+'.jpg',quality:91})
 const initial=await page.evaluate(()=>p.balance)
 for(const id of ['one','two','three','one']){
   await open()
   if(id==='one'){
     await photo('schedule')
     assert(await page.evaluate(()=>document.querySelector('.cup-card').scrollWidth<=document.querySelector('.cup-card').clientWidth+1))
   }
   await click('wx-cup-'+id)
   if(id==='two'){await page.waitForTimeout(550);await photo('gate')}
   const out=await page.evaluate(()=>{
     const key=(code,on)=>window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code}))
     const start=performance.now(),before=r.position.toArray(),gates=[]
     key('ShiftLeft',true);key('KeyW',true)
     for(let i=0;i<240&&w.league.active;i++){
       if(gates.at(-1)!==w.target?.title)gates.push(w.target?.title)
       if(w.target?.title.includes('摘星')&&Math.abs(r.position.z-w.target.at.z)<1.9&&!r.jumpHeight){
          key('Space',true);key('Space',false)
       }
       r.step(.05);w.league.tick(start+i*50,.05)
     }
     key('KeyW',false);key('ShiftLeft',false)
     return {before,gates,after:r.position.toArray(),active:w.league.active,marks:p.league.marks,cash:p.balance}
   })
   console.log(mode,id,JSON.stringify(out))
   assert(!out.active&&out.marks[id]>0&&out.gates.length===4)
 }
 assert.equal(await page.evaluate(()=>p.balance),initial+23)
 await open()
 await click('wx-cup-three')
 await click('world-phone')
 await click('wx-cup-stop')
 assert(await page.evaluate(()=>!w.league.active))
 await open()
 await click('wx-cup-one')
 await page.evaluate(()=>w.jump('gate'))
 assert(await page.evaluate(()=>!w.league.active))
 await page.reload({waitUntil:'domcontentloaded',timeout:90000})
 await ready()
 assert.equal(await page.evaluate(()=>w.league.count()),3)
 await open()
 await click('wx-cup-bar')
 await click('hurdle-start')
 assert(await page.evaluate(()=>r.inRace))
 const heat=await page.evaluate(()=>{
   const h=qa.life.hurdles
   let j=0
   for(let i=0;i<400&&h.active;i++){
     if(h.gates[j]-h.distance<2){
       window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space'}))
       window.dispatchEvent(new KeyboardEvent('keyup',{code:'Space'}));j++
     }
     r.step(.04);h.tick(.04,false)
   }
   return [p.league.marks.bar,h.distance,h.active]
 })
 console.log('hurdles',heat)
 assert(heat[0]>0&&!heat[2])
 await click('hurdle-leave')
 await open()
 await click('wx-cup-ride')
 const ride=await page.evaluate(()=>{
   for(const code of ['KeyW','ShiftLeft'])window.dispatchEvent(new KeyboardEvent('keydown',{code}))
   for(let i=0;i<530&&!p.league.marks.ride;i++)r.step(.04)
   for(const code of ['KeyW','ShiftLeft'])window.dispatchEvent(new KeyboardEvent('keyup',{code}))
   return [p.league.marks.ride,r.position.toArray()]
 })
 console.log('ride',ride)
 assert(ride[0]>0)
 await page.keyboard.press('f')
 await open()
 await click('wx-cup-hoop')
 await page.waitForFunction(()=>!!w.court.active)
 for(let i=0;i<5;i++){
   await page.waitForFunction(()=>!w.court.flying)
   await page.evaluate(async ()=>{
     window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space'}))
     await new Promise(resolve=>setTimeout(resolve,w.court.active.target*1090))
     window.dispatchEvent(new KeyboardEvent('keyup',{code:'Space'}))
     w.court.tick(performance.now()+3500)
   })
 }
 const results=await page.evaluate(()=>({score:p.league,cash:p.balance,coinsFromHoop:p.courtBest+(p.baskets>=3?6:0)}))
 console.log('final',results)
 assert.equal(results.score.medals,1)
 assert.equal(Object.keys(results.score.marks).length,6)
 assert.equal(results.cash,initial+55+results.coinsFromHoop)
 await photo('complete')
 assert.deepEqual(errors,[])
 console.log('ok',mode)
}finally{await b.close()}
