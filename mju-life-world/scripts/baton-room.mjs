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
const snap=(p,tag)=>p.screenshot({path:'check/baton-'+tag+'.jpg',quality:87})
try{
 const a=await join(false),m=await join(true)
 await until(a,()=>qa.life.peers===1)
 await a.hit('world-phone');await a.hit('wx-versus')

 await a.hit('team-sprint-2');await a.hit('team-baton')
 await m.hit('team-hint');await snap(m,'invite');await m.hit('team-accept')
 await Promise.all(pages.map(p=>until(p,()=>w.baton.active&&qa.life.game.activity?.start)))
 await a.keyboard.down('Shift');await a.keyboard.down('w')
 console.log('relay ready')
 await m.waitForTimeout(5550);await snap(m,'approach')
 await until(m,()=>qa.life.game.activity?.phase==='handoff'||qa.life.game.activity?.result,38000)
 await a.keyboard.up('w');await a.keyboard.up('Shift')
 await snap(m,'exchange')
 assert.equal(await m.evaluate(()=>qa.life.game.activity.phase),'handoff')
 await m.hit('interact')
 await until(m,()=>qa.life.game.activity?.phase==='second')
 const input=await m.context().newCDPSession(m)
 const stick=await m.locator('#stick-base').boundingBox()
 const touch=(type,v=.5)=>input.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:stick.x+stick.width/2,y:stick.y+stick.height*v,id:1}]})
 await touch('touchStart');await touch('touchMove',.05)
 await m.waitForTimeout(2050);await snap(m,'running')
 await Promise.all(pages.map(p=>until(p,()=>qa.life.game.activity?.result,115000)))
 await touch('touchEnd')
 report.results=await Promise.all(pages.map(p=>p.evaluate(()=>({a:qa.life.game.activity,best:w.profile.rhythm.best,cash:w.profile.balance}))))
 console.log(JSON.stringify(report.results))
 const [x,y]=report.results
 assert.deepEqual(x.a,y.a)
 for(const [i,t] of report.results.entries()){
   assert(t.a.result.success&&t.a.result.ms===t.best&&t.cash===18)
 }
 await snap(m,'result')
 await a.hit('team-cancel')
 await until(m,()=>!qa.life.game.activity)
 await a.hit('team-baton')
 await m.hit('team-decline')
 await until(a,()=>!qa.life.game.invite&&!qa.life.game.activity)
 assert.deepEqual(report.errors,[])
 assert.deepEqual(await Promise.all(pages.map(p=>p.evaluate(()=>w.profile.balance))),[18,18]);console.log('baton OK')
}catch(e){
 for(const [i,p] of pages.entries()){
   await snap(p,'error'+i).catch(()=>{})
   console.log(await p.evaluate(()=>[window.r?.position.toArray(),window.qa?.life?.game?.activity,window.qa?.life?.game?.error]).catch(()=>null))
 }
 throw e
}finally{
 writeFileSync('check/baton-room.json',JSON.stringify(report,null,1))
 await b.close();room.server.close()
}
