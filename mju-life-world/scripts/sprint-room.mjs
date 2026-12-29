import {chromium} from 'playwright-core'
import {once} from 'node:events'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
const room=createRequire(import.meta.url)(process.argv.includes('--kit')?'../check/kit022/room.cjs':'../room.cjs').createRoom()
await once(room.server,'listening')
const b=await chromium.launch({channel:'msedge',args:['--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
const report={errors:[]},pages=[]
const until=(p,fn,t=24000)=>p.waitForFunction(fn,null,{timeout:t})
async function join(mobile){
 const p=await b.newPage({viewport:mobile?{width:390,height:844}:{width:960,height:680},hasTouch:mobile,isMobile:mobile})
 pages.push(p)
 p.setDefaultTimeout(16000)
 p.on('pageerror',e=>{report.errors.push(e.message);console.log(e.message.slice(0,140))})
 await p.addInitScript(()=>history.replaceState(null,'',location.pathname+'?qa=1'))
 await p.goto(room.urls()[0],{waitUntil:'domcontentloaded',timeout:95000})
 await until(p,()=>window.qa?.life?.game?.me&&document.querySelector('#loading').hidden,120000)
 await p.evaluate(()=>{window.w=qa.life.world;window.r=qa.walker})
 p.hit=id=>p.locator('#'+id)[mobile?'tap':'click']()
 return p
}
const snap=(p,tag)=>p.screenshot({path:'check/sprint-'+tag+'.jpg',quality:87})
try{
 const a=await join(false),m=await join(true)
 await until(a,()=>qa.life.peers===1)
 await a.hit('world-phone');await a.hit('wx-versus')
 await a.hit('team-sprint-2');await a.hit('team-track-two')
 await m.hit('team-hint');await snap(m,'invite');await m.hit('team-accept')
 await Promise.all(pages.map(p=>until(p,()=>w.league.active&&qa.life.game.activity?.start)))
 console.log('ready')
 await a.keyboard.down('Shift');await a.keyboard.down('w')
 const input=await m.context().newCDPSession(m)
 const stick=await m.locator('#stick-base').boundingBox()
 const touch=(type,v=.5)=>input.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:stick.x+stick.width/2,y:stick.y+stick.height*v,id:1}]})
 await touch('touchStart');await touch('touchMove',.05)
 await a.waitForTimeout(4900);await snap(a,'running')
 await Promise.all(pages.map(p=>until(p,()=>qa.life.game.activity?.result,115000)))
 await a.keyboard.up('w');await a.keyboard.up('Shift');await touch('touchEnd')
 report.results=await Promise.all(pages.map(p=>p.evaluate(()=>({a:qa.life.game.activity,marks:w.profile.league.marks,cash:w.profile.balance}))))
 console.log(JSON.stringify(report.results))
 const [x,y]=report.results
 assert.deepEqual(x.a,y.a)
 for(const [i,t] of report.results.entries()){
   assert(t.a.runners[i].ms>0&&t.a.runners[i].ms===t.marks.two&&t.cash===4)
 }
 await snap(m,'result')
 await a.hit('team-cancel')
 await until(m,()=>!qa.life.game.activity)
 await a.hit('team-sprint');await a.hit('team-track-three')
 await m.hit('team-decline')
 await until(a,()=>!qa.life.game.invite&&!qa.life.game.activity)
 assert.deepEqual(report.errors,[])
 console.log('sprint OK')
}catch(e){
 for(const [i,p] of pages.entries()){
   await snap(p,'error'+i).catch(()=>{})
   console.log(await p.evaluate(()=>[window.r?.position.toArray(),window.qa?.life?.game?.activity,window.qa?.life?.game?.error]).catch(()=>null))
 }
 throw e
}finally{
 writeFileSync('check/sprint-room.json',JSON.stringify(report,null,1))
 await b.close();room.server.close()
}
