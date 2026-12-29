import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {once} from 'node:events'
import {pathToFileURL} from 'node:url'
import {mkdirSync,writeFileSync} from 'node:fs'
const mobile=process.argv.includes('--lan'),label=mobile?'outing-phone':'outing-desk'
const room=mobile?createRequire(import.meta.url)('../room.cjs').createRoom():null
if(room)await once(room.server,'listening')
mkdirSync('check',{recursive:true})
const browser=await chromium.launch({channel:'msedge',args:['--enable-gpu','--ignore-gpu-blocklist']})
const p=await browser.newPage({isMobile:mobile,hasTouch:mobile,offline:!mobile,viewport:mobile?{width:390,height:844}:{width:1280,height:760}})
const report={errors:[],ui:{}}
p.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,320))})
p.on('pageerror',e=>{report.errors.push(e.message);console.log('error',e.stack.slice(0,350))})
const pause=ms=>p.waitForTimeout(ms)
async function snap(name){
 await pause(420)
 await p.screenshot({path:'check/'+label+'-'+name+'.jpg',scale:'css',quality:90})
 const state=await p.evaluate(()=>{
  const el=document.querySelector('#diary[open] article')
  if(!el)return null
  const btns=Array.from(el.querySelectorAll('#out-page button,.out-tools button,.out-call button,#wx-weather')).filter(b=>b.offsetHeight)
  return {extra:el.scrollWidth-el.clientWidth,small:btns.filter(b=>b.offsetHeight<43||b.scrollWidth>b.clientWidth+1).map(b=>b.id)}
 })
 if(state)report.ui[name]=state
}
const click=s=>p.locator(s)[mobile?'tap':'click']({timeout:6500})
const ready=async()=>{
 await p.waitForFunction(()=>window.qa?.life?.world&&document.querySelector('#loading').hidden,null,{timeout:90000})
 await p.evaluate(()=>{window.w=qa.life.world;window.r=qa.walker;window.d=w.profile.daily})
}
const interaction=txt=>p.waitForFunction(t=>document.querySelector('#interact').textContent.includes(t),txt,{timeout:10500})
try{
 await p.addInitScript(net=>{
  if(net)history.replaceState(null,'',location.pathname+'?qa=1')
  if(!localStorage.getItem('mju.world.1'))localStorage.setItem('mju.world.1',JSON.stringify({salt:91457,balance:66,past:{gallery:3,east:1},catSpots:37,courtBest:10,owned:[0,1],delivered:7}))
 },mobile)
 await p.goto(mobile?room.urls()[0]:pathToFileURL('dist/MJU-Life-World.html').href+'?qa')
 await ready()
 if(mobile)await p.waitForFunction(()=>qa.life.game?.world)
 const phone=()=>click('#world-phone')
 await snap('start')
 assert(!await p.locator('#book').isVisible())
 assert(!await p.locator('#hud-quest').isVisible())
 await phone();await snap('home')
 await click('#wx-footprint')
 assert(await p.locator('#album').isVisible())
 if(mobile)assert(await p.locator('#team-open').isVisible())
 await click('#close-life')
 await interaction('小禾');await click('#interact');await click('#out-join')
 assert(await p.evaluate(()=>w.outing.peer.who==='小禾'))
 await p.keyboard.down('s')
 await p.waitForFunction(()=>r.position.distanceTo(w.people.gate.at)>8,null,{timeout:10000})
 await p.keyboard.up('s')
 await p.waitForFunction(()=>w.outing.actors.follows(w.outing.peer),null,{timeout:2500})
 await pause(250)
 await snap('walk')
 report.peer=await p.evaluate(()=>[w.outing.peer.model.root.visible,w.outing.peer.model.root.position.distanceTo(r.position)])
 assert(report.peer[0])
 await phone();await click('#wx-pal');await snap('pal');await click('#out-lunch');await snap('venues')
 await click('#out-mark0')
 assert(await p.evaluate(()=>w.target.title==='松园餐厅'))
 const viewport=async(w,h)=>p.setViewportSize({width:w,height:h})
 for(let i=0;i<4;i++){
   await phone();await click('#wx-eats');await click('#out-visit'+i)
   await interaction('帮厨')
   const spot=await p.evaluate(()=>r.inspectPath(...r.position.toArray(),0,1))
   assert(!spot[2]&&!spot[1].includes('asphalt'),JSON.stringify(spot))
   await snap('sign'+i)
   await click('#interact');await snap('menu'+i)
   if(!i&&mobile){
     await viewport(320,640);await snap('small')
     await viewport(844,390);await snap('wide')
     await viewport(390,844)
   }
   await click('#out-give'+(i%3));await snap('eat'+i);await click('#out-go')
 }
 report.after=await p.evaluate(()=>[w.profile.outings,w.profile.balance])
 assert.equal(report.after[0].tastes,15)
 assert.equal(report.after[0].shared,4)
 assert.equal(report.after[1],69)
 await click('#interact');await click('#out-work')
 for(let k=0;k<3;k++){
   const order=await p.locator('.out-tray li').allTextContents()
   const ids=order.map(name=>['炒粉','肉燕','茉莉茶'].indexOf(name))
   if(k===2){await snap('ticket');if(mobile){await viewport(320,640);await snap('order320');await viewport(390,844)}}
   await click('#out-start')
   if(k===2)await snap('cook')
   for(const id of ids)await click('#out-pick'+id)
 }
 await snap('finish')
 assert(await p.evaluate(()=>w.profile.outings.best===3&&w.profile.balance===87))
 await click('#out-order');assert(await p.locator('#out-work').isDisabled())
 await click('#close-life')
 await phone();await click('#wx-weather');await click('#wx-weather');await click('#wx-weather')
 assert(await p.evaluate(()=>w.outing.weather.label==='小雨'))
 await click('#close-life')
 await p.evaluate(()=>w.jump('gate'))
 await pause(1700);await snap('rain')
 assert(await p.evaluate(()=>w.outing.weather.active))
 await p.evaluate(()=>w.jump('liuyi'))
 await pause(500)
 assert(await p.evaluate(()=>!w.outing.weather.active))
 if(mobile)await p.goto(room.urls()[0]);else await p.reload()
 await ready()
 assert(await p.evaluate(()=>w.profile.balance===87&&w.profile.outings.shared===4&&w.profile.catSpots===37&&w.outing.peer?.who==='小禾'))
 await phone();await click('#wx-pal');await click('#out-leave')
 assert(await p.evaluate(()=>!w.outing.peer))
 if(mobile){
   await viewport(320,640);await phone();await snap('home320')
 }
 for(const state of Object.values(report.ui)){assert(state.extra<=1);assert.deepEqual(state.small,[])}
 assert.deepEqual(report.errors,[])
 report.passed=true
 console.log(JSON.stringify(report))
}catch(e){
 console.log(await p.evaluate(()=>[window.r?.position.toArray(),document.querySelector('#interact')?.textContent,window.w?.profile.balance,document.querySelector('#diary')?.innerText.slice(0,160)]).catch(()=>null))
 await snap('fail').catch(()=>{})
 throw e
}finally{
 writeFileSync('check/'+label+'.json',JSON.stringify(report,null,2))
 await browser.close()
 room?.server.close()
}
