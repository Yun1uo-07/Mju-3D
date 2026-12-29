import assert from 'node:assert/strict'
import {once} from 'node:events'
import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
import {chromium} from 'playwright-core'
import {createRequire} from 'node:module'
import {round,waste} from '../preview/commons-rules.js'

const lan=process.argv.includes('--lan')
const kit=process.argv.includes('--kit')
const room=lan?createRequire(import.meta.url)(kit?'../check/kit-campus15/room.cjs':'../room.cjs').createRoom():null
if(room)await once(room.server,'listening')
const b=await chromium.launch({channel:'msedge',args:['--enable-gpu','--ignore-gpu-blocklist']})
const report={errors:[],states:{},lan,kit},pages=[]
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const go=async mobile=>{
 const page=await b.newPage({offline:!lan,isMobile:mobile,hasTouch:mobile,viewport:mobile?{width:390,height:844}:{width:1280,height:760}})
 pages.push(page)
 page.on('pageerror',e=>{report.errors.push(e.stack?.slice(0,350)||e.message);console.log(report.errors.at(-1))})
 page.on('console',e=>{if(e.type()==='error')report.errors.push(e.text().slice(0,300))})
 page.setDefaultTimeout(10500)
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
   await page.screenshot({path:'check/commons-'+key+'.jpg',quality:90,scale:'css'})
   const data=await page.evaluate(()=>{
     const panel=document.querySelector('#diary[open] article')
     if(!panel)return null
     const canvas=panel.querySelector('#cc-scene')
     const colors=canvas?new Set(new Uint32Array(canvas.getContext('2d').getImageData(0,0,768,480).data.buffer)).size:null
     const problems=[...panel.querySelectorAll('[id^=cc-] button,button[id^=cc-]')].filter(el=>el.offsetWidth&&(el.clientWidth+1<el.scrollWidth||el.offsetHeight<43||el.id.startsWith("cc-color")&&el.querySelector("i").offsetWidth<22)).map(b=>b.id)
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
 await page.waitForFunction(()=>document.querySelector('#interact').textContent.includes('小禾'))
 await click('interact');await snap('bond')
 assert.match(await page.locator('#cc-relationship').innerText(),/好友/)
 await click('cc-relationship');await click('cc-unlock');await snap('limited')
 await click('cc-apply');await click('cc-color2');await click('cc-apply');await click('cc-right');await snap('mascot')
 await click('cc-model');await snap('egg')
 await click('cc-apply')
 await phone('home');await click('cc-color1');await click('cc-apply')
 await click('cc-ornament');await click('cc-rest');await snap('room')
 assert(await page.evaluate(()=>p.balance===54&&p.commons.outfit===2&&r.suit===2&&p.daily.boost>Date.now()&&r.skin==='egg'))
 if(lan){
   const guest=await go(true)
   const other=guest.page
   await guest.phone();await guest.snap('home')
   await guest.click('cc-pals')
   await other.waitForFunction(()=>document.querySelector('#cc-visit1')?.disabled)
   await click('cc-share')
   await guest.click('cc-visit1');await guest.snap('visit')
   await guest.click('cc-like')
   await page.waitForFunction(()=>qa.life.game.note?.text===4)
   await click('cc-lamp')
   await other.waitForFunction(()=>document.querySelector('#cc-guest')?.dataset.home==='5')
   await click('cc-share');await other.waitForFunction(()=>document.querySelector('#cc-visit1')?.disabled)
   await guest.click('cc-call1');await guest.click('cc-msg0')
   await page.waitForFunction(()=>qa.life.game.note?.text===0)
   await guest.click('cc-hand0');await page.waitForFunction(()=>qa.life.game.duel)
   await phone('pals');await snap('invite')
   await click('cc-reply1');await other.waitForFunction(()=>qa.life.game.duel?.result)
   assert(await other.evaluate(()=>qa.life.game.duel.winner===1))
   await guest.snap('result')
   await guest.click('cc-fold')
   await guest.phone('shop');await guest.click('cc-color4');await guest.snap('shop')
   await other.setViewportSize({width:320,height:640});await guest.snap('narrow')
   await guest.click('cc-home');await guest.snap('narrowhome')
   await other.setViewportSize({width:844,height:390});await guest.snap('wide')
   await other.setViewportSize({width:390,height:844})
   await guest.phone('contacts');await guest.snap('contacts')
   await guest.phone('club');await guest.snap('club')
   await guest.phone('pals');await guest.click('cc-call1');await guest.snap('actions');await guest.click('cc-find')
   await close()
   await other.waitForFunction(()=>w.target?.member===1)
   await page.keyboard.down('s');await wait(1300);await page.keyboard.up('s')
   await other.waitForFunction(()=>w.target?.at.distanceTo(r.position)>0.55)
   await guest.snap('outdoor')
   await other.waitForFunction(()=>qa.scene.children.some(o=>o.visible&&o.name==='学生'&&o.children.length>0))
   await Promise.all(pages.map(p=>p.evaluate(()=>r.wave())))
   await Promise.all(pages.map(p=>p.waitForFunction(()=>qa.scene.getObjectByName('同游 · 彩纸')?.visible)))
   await guest.snap('confetti')
   await guest.phone('pals');await guest.click('cc-call1');await guest.click('cc-find')
   assert(await other.evaluate(()=>!w.target))
   await guest.phone('shop');await guest.click('cc-color1');await guest.click('cc-apply')
   assert(await other.evaluate(()=>r.suit===1&&p.balance===80))
   await page.waitForFunction(()=>qa.scene.children.some(o=>o.visible&&o.name==='奶娃 · 主角'&&o.getObjectByName('Head')?.children.some(a=>a.isGroup&&a.visible)))
   report.social=true
 }else{
   await close();await page.reload();await ready()
   assert(await page.evaluate(()=>r.suit===2&&p.commons.theme===1&&p.commons.ornament===1&&p.commons.wear.includes(5)&&p.balance===54))
   for(let j=0;j<3;j++){
     if(j)await page.evaluate(()=>window.skip+=180000)
     await wait(350)
     await phone('club')
     const event=await page.evaluate(()=>w.commons.fair.current())
     if(await page.locator('#cc-go').count()){await click('cc-go');await wait(650);await phone('club')}
     await click('cc-start');await snap('event'+event.kind)
     const g=round({salt:8372},event)
     if(event.kind===0){
       for(let i=0;i<4;i++){
         await click('cc-pick'+g.items.indexOf(i));await click('cc-pick'+g.items.lastIndexOf(i))
       }
     }else if(event.kind===1){
       for(let n=0;n<3;n++){
         await page.waitForFunction(()=>{
           const b=document.querySelector('#cc-dot')
           if(b&&Math.abs(parseFloat(b.style.left)-50)<16){document.querySelector('#cc-snap').click();return true}
         })
       }
     }else for(const i of g.items)await click('cc-bin'+waste[i][1])
     await snap('won'+event.kind)
     assert(await page.evaluate(n=>p.commons.win===n&&p.balance===54+n*12,j+1))
     await phone('club')
     assert.equal(await page.locator('#cc-start').count(),0)
   }
   await click('cc-room');await snap('shelf')
   assert.equal(await page.evaluate(()=>p.commons.stickers),7)
   await phone('shop');await click('cc-model');await click('cc-color3');await click('cc-apply');await close();await snap('street')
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
   await page.screenshot({path:'check/commons-fail'+i+'.jpg',scale:'css'}).catch(()=>{})
   console.log(await page.locator('#diary').innerText({timeout:800}).catch(()=>''))
 }
 throw e
}finally{
 writeFileSync('check/commons-'+(kit?'kit':lan?'lan':'offline')+'.json',JSON.stringify(report,null,2))
 await b.close()
 room?.server.close()
}
