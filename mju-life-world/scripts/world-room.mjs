import assert from 'node:assert/strict'
import {once} from 'node:events'
import {writeFileSync,mkdirSync} from 'node:fs'
import {chromium} from 'playwright-core'
import {createRequire} from 'node:module'
import {arrivals,platforms} from '../preview/shuttle-line.js'
const require=createRequire(import.meta.url)
const room=require('../room.cjs').createRoom()
await once(room.server,'listening')
mkdirSync('check',{recursive:true})
const report={errors:[]}
const browser=await chromium.launch({channel:'msedge',args:['--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
const pages=[]
async function load(phone){
 const p=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1100,height:660},isMobile:phone,hasTouch:phone})
 p.on('pageerror',e=>report.errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error'||/mergeGeometries|shader error/i.test(m.text()))report.errors.push(m.text().slice(0,160))})
 await p.addInitScript(()=>history.replaceState(null,'',location.pathname+'?qa=1'))
 await p.goto(room.urls()[0],{waitUntil:'domcontentloaded',timeout:100000})
 await p.waitForFunction(()=>window.qa?.life.game?.world&&document.getElementById('loading').hidden,null,{timeout:105000})
 await p.evaluate(()=>{window.w=qa.life.world})
 await p.waitForFunction(()=>w.clock.seed===qa.life.game.world.seed)
 await p.waitForTimeout(1000)
 pages.push(p)
 return p
}
const all=(fn,arg)=>Promise.all(pages.map(p=>p.evaluate(fn,arg)))
async function photo(p,name){await p.waitForTimeout(420);await p.screenshot({path:'check/world-'+name+'.jpg',quality:90,scale:'css'})}
try{
 const a=await load(false),b=await load(true)
 const sync=await all(()=>({event:w.event.title,seed:w.clock.seed,sec:w.clock.seconds,stop:w.buses[0].next.id,salt:w.profile.salt}))
 assert.equal(sync[0].seed,sync[1].seed)
 assert.notEqual(sync[0].salt,sync[1].salt)
 assert.equal(sync[0].event,sync[1].event)
 report.timeSkew=Math.abs(sync[0].sec-sync[1].sec)
 report.event=sync[0].event
 assert(report.timeSkew<2)
 await b.locator('#world-phone').tap()
 await photo(b,'phone')
 await b.locator('[data-wxtab=bus]').tap()
 await photo(b,'phone-bus')
 await b.locator('[data-wxtab=map]').tap()
 await photo(b,'phone-map')
 await b.locator('#close-life').tap()
 const paths=await all(()=>{
   const items=[]
   for(const person of w.people?qa.life.places:[]){
    w.ask(person)
    items.push(document.querySelector('#wx-page').innerText)
    document.getElementById('close-life').click()
   }
   return items
 })
 report.different=paths[0].filter((text,i)=>text!==paths[1][i]).length
 assert(report.different>=6)
 const sec=await b.evaluate(()=>w.clock.seconds)
 const s=platforms.map(st=>({...arrivals(sec,st),station:st.id})).filter(f=>f.eta>1).sort((a,b)=>a.eta-b.eta)[0]
 console.log('shared departure',s)
 await all(id=>{qa.life.travel(id);w.standBy(w.local)},s.station)
 await Promise.all(pages.map(p=>p.waitForFunction(id=>qa.walker.bus===id,s.id,{timeout:48000})))
 const both=async()=>Promise.all(pages.map(p=>p.waitForFunction(id=>w.busModels.get(id)?.userData.guests.size===2,s.id,{timeout:11000})))
 await both()
 report.seats=await all(id=>Array.from(w.busModels.get(id).userData.guests.keys()),s.id)
 await photo(b,'phone-riding')
 await a.waitForFunction(()=>!w.currentBus().stop,null,{timeout:16000})
 await both()
 await a.waitForTimeout(1500)
 report.poses=await all(()=>({at:qa.walker.position.toArray(),next:w.currentBus().next.id}))
 const [f,t]=report.poses
 assert.equal(f.next,t.next)
 assert(Math.hypot(...f.at.map((v,i)=>v-t.at[i]))<9)
 await b.locator('#interact').tap()
 await b.waitForFunction(()=>w.autoOff)
 assert(await a.evaluate(()=>!w.autoOff))
 await photo(b,'phone-booked')
 await b.waitForFunction(()=>qa.walker.bus==null,null,{timeout:63000})
 assert.equal(await b.evaluate(()=>qa.walker.origin),t.next)
 await a.waitForFunction(()=>w.busModels.get(qa.walker.bus)?.userData.guests.size===1)
 report.alighted=true
 assert.deepEqual(report.errors,[])
 report.passed=true
 console.log(report)
} catch(e){
 for(let i=0;i<pages.length;i++)await photo(pages[i],'room-failure-'+i)
 throw e
}finally{
 writeFileSync('check/world-room.json',JSON.stringify(report,null,2))
 await browser.close();room.server.close()
}
