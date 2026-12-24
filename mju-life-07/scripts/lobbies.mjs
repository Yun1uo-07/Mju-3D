import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const report={homes:[],errors:[],requests:[],photos:[]}, phase=process.argv[2]||'lobbies'
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling']})
try{
const p=await browser.newPage({offline:true,viewport:{width:1520,height:900}})
p.on('pageerror',e=>{if(report.errors.length<5){console.log(e.stack.slice(0,380));report.errors.push(e.message)}})
p.on('console',m=>{if(m.type()==='error'&&report.errors.length<5){console.log(m.text().slice(0,480));report.errors.push(m.text().slice(0,520))}})
p.on('request',r=>{if(/^https?:/.test(r.url()))report.requests.push(r.url())})
const t=Date.now()
await p.goto(pathToFileURL('dist/MJU-Life.html').href+'?qa=1',{timeout:100000,waitUntil:'domcontentloaded'})
await p.waitForFunction(()=>window.qa||document.getElementById('loading-text').textContent.includes('失败'),null,{timeout:100000})
report.load=Date.now()-t
console.log('load',report.load)
const shot=async id=>{
 await p.waitForTimeout(760);await p.screenshot({path:'preview-pages/'+id+'.jpg',quality:96})
 report.photos.push(id)
}
const visit=async id=>p.evaluate(id=>{qa.life.travel(id);document.body.classList.add('clean')},id)
await p.evaluate(()=>{let r=qa.renderer;r.setPixelRatio(1);r.setPixelRatio=()=>{};r.setSize(1520,900);qa.life.journal()})
await p.click('#hallVisit',{timeout:5000})
await p.evaluate(()=>document.body.classList.add('clean'))
await shot('mingda-hall')
await p.evaluate(()=>{const e=qa.entrances;console.log(e.here)})
for(const id of ['04014','04015','04056']){
 await visit(id)
 if(id!=='04015')await shot('street-'+id)
 await visit('lobby'+id)
 if(id!=='04056')await shot('inside-'+id)
 if(id==='04056'){
   await p.mouse.move(600,400);await p.mouse.down();await p.mouse.move(402,415,{steps:5});await p.mouse.up()
   await shot('service')
   await visit('lobby04056')
   await p.evaluate(()=>document.querySelector('[data-time=night]').click())
   await shot('hall-night')
   await p.evaluate(()=>document.querySelector('[data-time=day]').click())
 }
}
const ids=await p.evaluate(()=>Object.keys(qa.meta.lobbies))
for(const mid of ids){
 const info=await p.evaluate(mid=>{
   const {life,walker:w,meta,entrances:e}=qa
   life.travel(mid)
   const q=meta.quarters[mid],cfg=meta.lobbies[mid]
   const key=(type,code)=>window.dispatchEvent(new KeyboardEvent(type,{code}))
   const [x,y,u,v]=q.door
   const inward=()=>-(w.position.x-x)*v-(w.position.z+y)*u
   const steps=n=>{for(let i=0;i<n;i++)w.step(.05)}
   const start=inward();let peak=start,opened=false,attempts=0
   key('keydown','KeyW')
   let maxJump=0
   while(inward()<cfg.gate+1.41&&attempts++<390){
     let h=w.position.y;steps(1);maxJump=Math.max(maxJump,Math.abs(w.position.y-h))
     opened||=e.open>0;peak=Math.max(peak,inward())
   }
   key('keyup','KeyW');steps(2)
   w.toggleRide();const cycling=w.riding;if(cycling)w.toggleRide()
   key('keydown','KeyS')
   let n=0
   while(inward()>-3.1&&n++<220)steps(1)
   key('keyup','KeyS');steps(42)
   const end=inward()
   return {mid,peak,end,opened,cycling,maxJump,attempts,closed:!e.open,ok:maxJump<.2&&opened&&!e.open&&!cycling&&peak>=cfg.gate+1.41&&end<=-3.1}
 },mid)
 report.homes.push(info);if(!info.ok)console.log('FAIL',JSON.stringify(info))
}
report.lanes=await p.evaluate(()=>{
 const {walker:w,life,entrances:e,meta,views}=qa
 const key=(type,code)=>window.dispatchEvent(new KeyboardEvent(type,{code}))
 const stats=[]
 for(const id of Object.keys(meta.lobbies)){
  const h=meta.lobbies[id],q=meta.quarters[id], [x,y,u,v]=q.door
  for(const t of h.centres){
   const a=h.gate-1.5
   const pos=(s)=>[x+t*u-v*s,h.threshold+.015,-y-t*v-u*s]
   views.lobbyTest={...views['lobby'+id],spawn:pos(a),pin:pos(a+3)}
   life.travel('lobbyTest')
   const progress=()=>-(w.position.x-x)*v-(w.position.z+y)*u
   const step=n=>{for(let i=0;i<n;i++)w.step(.05)}
   key('keydown','KeyW');key('keydown','ShiftLeft')
   step(6);const waiting=!e.open&&progress()<h.gate
   key('keyup','ShiftLeft');step(14)
   const pass=e.open===1
   key('keyup','KeyW');step(32)
   const occupied=e.open===1
   key('keydown','KeyW');step(26);key('keyup','KeyW');step(45)
   const clear=!e.open&&progress()>h.gate+.99
   stats.push({id,t,waiting,pass,occupied,clear,end:progress(),ok:waiting&&pass&&occupied&&clear})
  }
 }
 return stats
})
console.log('lanes',report.lanes.length,'verified',report.lanes.filter(r=>r.ok).length,'errors',report.lanes.filter(r=>!r.ok).slice(0,2))
await visit('lobby04056')
await p.evaluate(()=>{
 const w=qa.walker
 window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW'}))
 for(let i=0;i<36;i++)w.step(.05)
 window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW'}))
})
await shot('pass')
await visit('lobby04056')
await p.mouse.move(650,410);await p.mouse.down();await p.mouse.move(567,405,{steps:6});await p.mouse.up()
await shot('entry')
report.passed=report.homes.filter(o=>o.ok).length
console.log('passed',report.passed)
await p.setViewportSize({width:390,height:844})
await p.evaluate(()=>{qa.renderer.setSize(innerWidth,innerHeight);document.body.classList.remove('clean');qa.life.journal()})
await shot('menu')
await p.click('#hallVisit',{timeout:5000})
await shot('mobile')
assert.equal(report.passed,27);assert.equal(report.lanes.length,58);assert.ok(report.lanes.every(t=>t.ok))
assert.equal(report.errors.length+report.requests.length,0)
}finally{writeFileSync('check/'+phase+'.json',JSON.stringify(report,null,2));await browser.close()}
