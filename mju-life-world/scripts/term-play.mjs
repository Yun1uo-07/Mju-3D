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
 async function snap(k){
   await wait(415)
   const key=(kit?'kit-':'')+(mobile?'phone-':lan?'host-':'desk-')+k
   await page.screenshot({path:'check/term-'+key+'.jpg',quality:90,scale:'css'})
   const data=await page.evaluate(()=>{
     const panel=document.querySelector('#diary[open] article')
     if(!panel)return null
     const canvas=panel.querySelector('#cc-scene,#dw-scene')
     const colors=canvas?new Set(new Uint32Array(canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data.buffer)).size:null
     const problems=[...panel.querySelectorAll('[id^=cc-] button,button[id^=cc-],#dw-view button,#team-page button')].filter(el=>el.offsetWidth&&(el.clientWidth+1<el.scrollWidth||el.offsetHeight<44||el.id.startsWith("cc-color")&&el.querySelector("i").offsetWidth<22)).map(b=>b.id)
     return {colors,overflow:panel.scrollWidth-panel.clientWidth,problems}
   })
   report.states[key]=data
   if(data)console.log(key,data)
 }
 const close=async()=>{if(await page.locator('#diary[open]').count())await click('close-life')}
 const phone=async id=>{await close();await click('world-phone');if(id)await click('cc-'+id)}
 return {page,click,snap,phone,close,ready}
}
try{
 const a=await go(false)
 const {page,click,snap,phone,close,ready}=a
 await phone('home');await click('cc-store')
 await click('cc-item0');await click('cc-item1');await snap('store')
 await click('cc-return');await snap('overview')
 assert(await page.evaluate(()=>p.balance===30&&p.commons.extra===3&&p.term.cost===50))
 if(!lan){
   await click('cc-enter');await snap('bedroom')
   await page.keyboard.down('a')
   await page.waitForFunction(()=>w.commons.dorm.pose.x<-.44)
   await page.keyboard.up('a')
   await page.keyboard.press('e')
   await page.waitForFunction(()=>p.commons.rest>Date.now())
   await page.keyboard.down('d')
   await page.waitForFunction(()=>w.commons.dorm.pose.x>-.12)
   await page.keyboard.up('d')
   await page.keyboard.down('w')
   await page.waitForFunction(()=>w.commons.dorm.pose.z<.37)
   await page.keyboard.up('w')
   await click('dw-more');await snap('desk')
   assert.equal(await page.evaluate(()=>p.commons.lamp),false)
   await click('dw-use');await snap('ledger')
   await click('cc-back')
   await page.keyboard.down('d')
   await page.waitForFunction(()=>w.commons.dorm.pose.x>1.24)
   await page.keyboard.up('d')
   await page.mouse.move(640,380);await page.mouse.down();await page.mouse.move(1110,380,{steps:5});await page.mouse.up()
   await page.waitForFunction(()=>w.commons.dorm.pose.yaw<-.8)
   await snap('closet')
   await click('dw-use');await click('cc-color1');await click('cc-apply');await click('cc-home')
   await page.waitForFunction(()=>w.commons.inside&&p.commons.outfit===1)
   await click('dw-leave');await close()
   await page.waitForFunction(()=>!!p.term.date)
   await phone('date');await snap('letter')
   await click('cc-meet')
   if(!await page.evaluate(()=>p.term.date.mode===2)){
     await wait(600);await phone('date');await click('cc-meet')
   }
   await page.waitForFunction(()=>p.term.date.mode===2)
   await page.keyboard.down('w')
   await page.waitForFunction(()=>p.term.date.distance>.25)
   await page.keyboard.up('w')
   await page.evaluate(async()=>{
     const initial=r.position.clone()
     for(let i=0;i<128&&p.term.date;i++){
       r.position.x=initial.x+(i%2?.36:-.36)
       await new Promise(requestAnimationFrame)
     }
   })
   await page.waitForFunction(()=>p.term.visits===1)
   assert(await page.evaluate(()=>p.balance===38))
   for(const i of [0,2,1]){
     await phone('jobs');if(!i)await snap('jobs')
     await click('cc-post'+i)
     if(!await page.locator('#tm-shift').count()){
       await wait(600);await phone('jobs');await click('cc-post'+i)
     }
     await snap('shift'+i)
     for(let j=0;j<3;j++){
       const seq=await page.evaluate(()=>{const g=w.commons.term.shift;return g.list[g.round]})
       if(i===1){
         await click('cc-watch')
         await page.waitForFunction(n=>{
           const el=document.getElementById('cc-watch')
           if(performance.now()-w.commons.term.shift.started>=n*1000-50){el.click();return true}
         },seq)
       }else{
         const order=i===0?[...seq].sort((a,b)=>a-b).map(x=>seq.indexOf(x)):seq
         for(const k of order)await click('cc-piece'+k)
       }
     }
     await snap('paid'+i)
     assert.equal(await page.evaluate(i=>p.term.jobs[i].count,i),1)
   }
   await phone('money');await snap('income')
   const state=await page.evaluate(()=>({balance:p.balance,cost:p.term.cost,income:p.term.income,rows:p.term.ledger.length}))
   assert.equal(state.balance,state.income+30)
   assert.equal(state.cost,50);assert.equal(state.rows,6)
   assert(state.income>=56)
   await page.reload({waitUntil:'domcontentloaded'});await ready()
   assert(await page.evaluate(()=>p.commons.extra===3&&!p.commons.lamp&&p.balance>=86&&p.term.ledger.length===6&&p.term.visits===1))
 }else{
   await click('cc-share')
   const guest=await go(true),other=guest.page
   await guest.phone();await guest.snap('phone')
   await guest.click('cc-pals')
   await other.waitForFunction(()=>document.querySelector('#cc-visit1:enabled'))
   await guest.click('cc-visit1');await guest.click('cc-enter');await guest.snap('guest')
   assert(!await other.locator('#dw-edit').count())
   const cdp=await other.context().newCDPSession(other)
   const box=await other.locator('#dw-stick').boundingBox()
   const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
   const center={id:1,x:box.x+box.width/2,y:box.y+box.height/2}
   await touch('touchStart',center)
   await touch('touchMove',{...center,y:center.y-41})
   await other.waitForFunction(()=>w.commons.dorm.pose.z<.63)
   await touch('touchEnd')
   await other.setViewportSize({width:844,height:390})
   await guest.snap('landscape')
   await click('cc-lamp')
   await other.waitForFunction(()=>w.commons.inside&&qa.life.state().peers[0]?.home===768)
   await click('cc-share');await other.waitForFunction(()=>document.querySelector('#cc-visit1:disabled'))
   await other.setViewportSize({width:320,height:640})
   await guest.phone('jobs');await guest.snap('small')
   await guest.close()
   await phone('pals');await click('cc-team')
   await page.locator('[data-invite="2"]').click()
   await guest.click('team-hint');await guest.snap('invitation');await guest.click('team-accept')
   await page.waitForSelector('#team-lights');await snap('menu');await click('team-lights')
   await guest.click('team-accept')
   await other.waitForFunction(()=>qa.life.game?.activity?.mode==='lights')
   await guest.snap('lights')
   for(let i=0;i<3;i++){
     const move=async client=>{
       await client.page.waitForFunction(n=>qa.life.game.activity?.round===n,i)
       if(await client.page.locator('#team-go').isVisible()){
         await client.click('team-go');await client.click('team-hint')
       }
       await client.page.waitForSelector('#team-light:enabled')
     }
     await Promise.all([move(a),move(guest)])
     if(!i){
       await close()
       await page.waitForFunction(()=>document.querySelector('#interact').textContent.includes('点亮纸灯'))
       await snap('beacon')
       await page.keyboard.press('e')
     }else await click('team-light')
     await other.waitForFunction(()=>qa.life.game.activity?.lit?.length===1)
     if(!i)await guest.snap('sync')
     if(i===1){
       await guest.close()
       await other.waitForFunction(()=>document.querySelector('#interact').textContent.includes('点亮纸灯'))
       await guest.snap('beacon');await guest.click('interact')
     }else await guest.click('team-light')
     if(i<2){
       const restore=async client=>{
         await client.page.waitForFunction(n=>qa.life.game?.activity?.round===n,i+1)
         if(!await client.page.locator('#diary[open]').count())await client.click('team-hint')
       }
       await Promise.all([restore(a),restore(guest)])
     }
   }
   for(const client of [a,guest]){
     await client.page.waitForFunction(()=>p.term.together===1&&document.querySelector('#team-result'))
     await client.snap('win')
   }
   await click('team-cancel')
   await other.waitForFunction(()=>qa.life.game.receipt?.result?.success)
   await wait(500)
   assert.equal(await other.evaluate(()=>p.balance),104)
   assert.equal(await page.evaluate(()=>p.balance),54)
   await guest.phone('money');await guest.snap('income')
 }
 for(const state of Object.values(report.states).filter(Boolean)){
   assert(state.overflow<=1)
   assert(!state.problems.length,JSON.stringify(state.problems))
   assert(state.colors===null||state.colors>80)
 }
 assert.deepEqual(report.errors,[])
 report.passed=true
 console.log('PASS',Object.keys(report.states).length,'views')
}catch(e){
 for(const [i,page] of pages.entries()){
   await page.screenshot({path:'check/term-fail'+i+'.jpg',scale:'css'}).catch(()=>{})
   console.log(await page.locator('#diary').innerText({timeout:800}).catch(()=>''))
 }
 throw e
}finally{
 writeFileSync('check/term-'+(kit?'kit':lan?'lan':'offline')+'.json',JSON.stringify(report,null,2))
 await b.close()
 room?.server.close()
}
