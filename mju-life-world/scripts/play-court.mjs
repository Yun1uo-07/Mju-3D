import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {createRequire} from 'node:module'
import {once} from 'node:events'
import {writeFileSync} from 'node:fs'
const lan=process.argv.includes('--lan'),tag=lan?'room':'solo'
const room=lan?createRequire(import.meta.url)('../room.cjs').createRoom():null
if(room)await once(room.server,'listening')
const browser=await chromium.launch({channel:'msedge',args:['--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding']})
const report={errors:[]}
async function load(mobile){
 const p=await browser.newPage({offline:!lan,isMobile:mobile,hasTouch:mobile,viewport:mobile?{width:390,height:844}:{width:1360,height:768}})
 p.on('pageerror',e=>{report.errors.push(e.message);console.log(e.stack.slice(0,250))})
 if(mobile&&lan){
   const track=createRequire(import.meta.url)('../dist/manifest.json')['field-track.glb']
   await p.route('**/'+track,async route=>{
     report.delayed=true
     await p.waitForTimeout(3000)
     await route.continue()
   })
 }
 if(lan)await p.addInitScript(()=>history.replaceState(null,'',location.pathname+'?qa=1'))
 await p.goto(lan?room.urls()[0]:pathToFileURL('dist/MJU-Life-World.html').href+'?qa')
 await p.waitForFunction(()=>window.qa?.life?.world&&document.getElementById('loading').hidden,null,{timeout:100000})
 if(lan)await p.waitForFunction(()=>qa.life.game?.world)
 await p.evaluate(()=>{window.w=qa.life.world;window.c=w.court})
 return p
}
const snap=async(p,n)=>p.screenshot({path:'check/court-'+tag+'-'+n+'.jpg',quality:89,scale:'css'})
const click=(p,id)=>p.locator(id).click({timeout:5400})
async function menu(p){
 await click(p,'#world-phone');await click(p,'[data-wxtab=play]')
}
let a,b
try{
 if(lan)b=await load(false)
 a=await load(lan)
 if(b)await b.evaluate(()=>{w.jump('court11');qa.walker.position.x-=1.9})
 await menu(a);await snap(a,'play')
 await click(a,lan?'#wx-court3':'#wx-court2')
 await a.waitForFunction(()=>c.active,null,{timeout:5000})
 await a.waitForTimeout(470)
 await snap(a,'ready')
 report.temporary=await a.evaluate(()=>c.loadingHoop)
 for(let i=0;i<5;i++){
  await a.waitForFunction(()=>!c.flying,null,{timeout:9000})
  const ms=await a.evaluate(()=>c.active.target*1090)
  // Time the native pointer and keyboard events through the normal input handlers.
  if(i===0){
   if(lan){
    const cdp=await a.context().newCDPSession(a),r=await a.locator('#court-shoot').boundingBox()
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:r.x+43,y:r.y+26}]})
    await a.waitForTimeout(ms)
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
   }else{
    await a.keyboard.down('Space');await a.waitForTimeout(ms);await a.keyboard.up('Space')
   }
   await a.waitForTimeout(360);await snap(a,'shot')
   if(b){
    await b.waitForFunction(()=>qa.life.state().peers.some(p=>p.shot),null,{timeout:3800})
    await snap(b,'spectator')
    report.seen=true
   }
  }else{
   await a.evaluate(async t=>{
    const key=type=>window.dispatchEvent(new KeyboardEvent(type,{code:'Space'}))
    key('keydown');await new Promise(r=>setTimeout(r,t));key('keyup')
   },ms)
  }
  await a.waitForFunction(()=>c.flying,null,{timeout:3500})
  await a.waitForTimeout(1330)
  if(i===1)await snap(a,'hit')
 }
 await a.waitForFunction(()=>w.profile.courtGames===1&&document.querySelector('#diary[open] #wx-again:not([hidden])'),null,{timeout:8000})
 report.score=await a.evaluate(()=>({stats:c.stats(),balance:w.profile.balance,board:c.scores}))
 console.log(report.score)
 assert(report.score.stats.hits>=1&&report.score.balance>0)
 await a.waitForTimeout(300);await snap(a,'result')
 report.receipt=await a.locator('#wx-play-score').innerText()
 assert(report.receipt.includes('+'+report.score.balance+' 校园币'))
 if(b){
   await b.waitForFunction(()=>c.scores.length)
   assert(report.delayed)
   assert.equal(await a.evaluate(()=>c.loadingHoop),false)
   report.handoff=true
   assert.deepEqual(await a.evaluate(()=>w.cats.schedule),await b.evaluate(()=>w.cats.schedule))
   assert.equal(await b.evaluate(()=>c.scores[0][1]),report.score.stats.score)
 }
 await click(a,'#wx-again');await a.waitForTimeout(210)
 await a.keyboard.press('Escape')
 assert(await a.evaluate(()=>qa.walker.active&&!qa.walker.atHoop))
 await a.keyboard.press('e');await a.waitForFunction(()=>c.active,null,{timeout:3500})
 await click(a,'#court-exit')
 assert.deepEqual(report.errors,[])
 report.passed=true
} catch(e){
 if(a)await snap(a,'fail')
 throw e
} finally{
 writeFileSync('check/court-'+tag+'.json',JSON.stringify(report,null,2))
 await browser.close();room?.server.close()
}
