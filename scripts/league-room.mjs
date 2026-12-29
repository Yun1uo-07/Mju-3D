// Real room server bound to loopback. Start from the 2F prompt, run using the
// touch stick, then confirm that missing gates or teleporting awards nothing.
import {chromium} from 'playwright-core'
import {once} from 'node:events'
import {createRequire} from 'node:module'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {tracks} from '../preview/league-rules.js'
const room=createRequire(import.meta.url)(process.argv.includes('--kit')?'../check/kit022/room.cjs':'../room.cjs').createRoom()
await once(room.server,'listening')
const browser=await chromium.launch({channel:'msedge',args:['--enable-gpu','--ignore-gpu-blocklist']})
const report={errors:[]}
try{
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
 const url=room.urls()[0]
 page.on('request',r=>{if(/^https?:/.test(r.url())&&new URL(r.url()).origin!==new URL(url).origin)report.errors.push('external')})
 page.on('pageerror',e=>report.errors.push(e.message))
 await page.addInitScript(()=>history.replaceState(null,'',location.pathname+'?qa=1'))
 await page.goto(url,{waitUntil:'domcontentloaded',timeout:95000})
 await page.waitForFunction(()=>window.qa?.life?.game?.me&&document.querySelector('#loading').hidden,null,{timeout:100000})
 await page.evaluate(({x,z,end})=>{
   window.r=qa.walker;window.w=qa.life.world
   const look=[x,5,end]
   qa.views.staging={building:'04002',name:'2B',spawn:[x,3.54,z],eye:[x,5,z],pin:look,look}
   w.jump('staging')
 },tracks[1])
 const tap=id=>page.locator('#'+id).tap({timeout:18000})
 await page.waitForFunction(()=>document.querySelector('#interact').textContent.includes('山水杯'))
 await tap('interact')
 await page.waitForFunction(()=>w.league.active)
 const input=await page.context().newCDPSession(page)
 const box=await page.locator('#stick-base').boundingBox()
 const touch=(type,v=.5)=>input.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:box.x+box.width/2,y:box.y+box.height*v,id:1}]})
 await touch('touchStart')
 try{
   await touch('touchMove',.04)
   await page.waitForFunction(()=>!w.league.active,null,{timeout:100000})
 }finally{await touch('touchEnd')}
 report.finish=await page.evaluate(()=>({time:w.profile.league.marks.two,balance:w.profile.balance,position:r.position.toArray()}))
 console.log(report.finish)
 assert(report.finish.time>0&&report.finish.balance===4)
 await tap('world-phone');await tap('wx-schedule');await tap('wx-cup-one')
 report.skip=await page.evaluate(()=>{
   const p=r.position,x=p.x,z=p.z
   const move=(dx,dz)=>{p.set(x+dx,p.y,z+dz);w.league.tick(performance.now(),.05)}
   // Walk outside the first timing gate. Further gates cannot advance it.
   for(let i=1;i<=5;i++)move(i*.31,0)
   for(let i=1;i<=88;i++)move(1.55,i/2)
   const target=w.target?.at.z
   w.jump('field')
   return {target,active:w.league.active,count:w.league.count(),balance:w.profile.balance}
 })
 assert.deepEqual(report.skip,{target:272.75,active:false,count:1,balance:4})
 assert.deepEqual(report.errors,[])
 console.log('LAN touch and missed-gate checks passed')
}finally{
 writeFileSync('check/league-room.json',JSON.stringify(report,null,2))
 await browser.close()
 room.server.close()
}
