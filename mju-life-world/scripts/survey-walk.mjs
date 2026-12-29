import assert from 'node:assert/strict'
import {once} from 'node:events'
import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
import {chromium} from 'playwright-core'
import {createRequire} from 'node:module'


const lan=process.argv.includes('--lan')
const kit=process.argv.includes('--kit')
const room=lan?createRequire(import.meta.url)(kit?'../check/kit-campus16/room.cjs':'../room.cjs').createRoom():null
if(room)await once(room.server,'listening')
const b=await chromium.launch({channel:'msedge',args:['--enable-gpu','--ignore-gpu-blocklist']})
const report={errors:[],states:{},lan,kit},pages=[]
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const go=async mobile=>{
 const page=await b.newPage({offline:!lan,isMobile:mobile,hasTouch:mobile,viewport:mobile?{width:390,height:844}:{width:1280,height:760}})
 pages.push(page)
 page.on('request',r=>{if(/^https?:/.test(r.url())&&(!lan||new URL(r.url()).hostname!==new URL(room.urls()[0]).hostname))report.errors.push(r.url().slice(0,80))})
 page.on('pageerror',e=>{report.errors.push(e.stack?.slice(0,350)||e.message);console.log(report.errors.at(-1))})
 page.on('console',e=>{if(e.type()==='error')report.errors.push(e.text().slice(0,300))})
 page.setDefaultTimeout(16500)
 await page.addInitScript(net=>{
   if(net)history.replaceState(null,'',location.pathname+'?qa=1')
   else{
     const now=Date.now,first=Math.floor(now()/180000)*180000+1000-now()
     window.skip=0;Date.now=()=>now()+first+window.skip
   }
   if(!localStorage.getItem('mju.world.1'))localStorage.setItem('mju.world.1',JSON.stringify({salt:8372,balance:80,daily:{friends:{gate:{level:1,stamp:40,gift:1}}},outings:{meals:{gate:2}}}))
 },lan)
 await page.goto(lan?room.urls()[0]:pathToFileURL('dist/MJU-Life-World.html').href+'?qa',{waitUntil:'domcontentloaded',timeout:90000})
 const ready=async()=>{
   await page.waitForFunction(net=>window.qa?.life?.world&&document.querySelector('#loading').hidden&&(!net||qa.life.game?.me),lan,{timeout:95000})
   await page.evaluate(()=>{window.w=qa.life.world;window.r=qa.walker;window.p=w.profile})
 }
 await ready()
 const click=id=>page.locator('#'+id)[mobile?'tap':'click']()
 return {page,click,ready}
}
try{
 const {page,click}=await go(false)
 for(let i=0;i<3;i++){
   await click('world-phone');await page.locator('[data-wxtab=play]').click()
   await click('wx-lesson'+i)
   await wait(500)
   const stats=report.states[i]=[]
   for(let step=1;step<=3;step++){
     const dest=await page.evaluate(()=>w.study.target.at.x)
     await page.keyboard.down('w')
     try{await page.waitForFunction(x=>r.position.x>=x-.46,dest,{timeout:30000})}finally{await page.keyboard.up('w')}
     await wait(310)
     const data=await page.evaluate(()=>({no:w.study.target.no,where:r.position.toArray(),distance:r.position.distanceTo(w.study.target.at),button:document.querySelector('#interact').innerText}))
     console.log(i,step,data.no,data.distance,data.button)
     stats.push(data);assert(data.distance<2.1 && data.button.includes(data.no))
     await page.keyboard.press('e')
     await page.waitForFunction(no=>w.study.target?.no!==no,data.no,{timeout:4500})
   }
   assert(await page.evaluate(i=>!w.study.target&&p.study[i].best>0,i))
 }
 assert.deepEqual(report.errors,[])
 report.passed=true
}catch(err){
 const page=pages[0]
 if(page){console.log(await page.evaluate(()=>[r.position.toArray(),w.study.target?.no]));await page.screenshot({path:'check/16-walk-fail.jpg'})}
 throw err
}finally{
 writeFileSync('check/survey-walk.json',JSON.stringify(report,null,2))
 await b.close()
}
