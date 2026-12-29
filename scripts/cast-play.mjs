import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
const phone=process.argv.includes('--phone'),tag=phone?'phone':'desk',errors=[],report={errors}
const b=await chromium.launch({channel:'msedge',args:['--enable-gpu','--ignore-gpu-blocklist']})
const p=await b.newPage({offline:true,viewport:phone?{width:390,height:844}:{width:1220,height:728},hasTouch:phone,isMobile:phone})
p.on('pageerror',e=>{if(errors.length<4){console.log(e.stack);errors.push(e.message)}})
p.on('request',r=>{if(r.url().startsWith('http'))errors.push(r.url())})
p.setDefaultTimeout(8500)
const shot=name=>p.screenshot({path:'check/cast-'+tag+'-'+name+'.jpg',quality:93})
const hit=id=>p.locator('#'+id)[phone?'tap':'click']()
const until=fn=>p.waitForFunction(fn)
const ready=async()=>{
 await p.waitForFunction(()=>window.qa?.life?.world&&document.querySelector('#loading').hidden,null,{timeout:85000})
 await p.evaluate(()=>{window.w=qa.life.world;window.r=qa.walker;window.guests=w.commons.guests.guests})
}
async function pick(id,use){
 await hit('world-phone');await hit('wx-characters')
 await hit('cc-cast-'+id)
 await p.waitForTimeout(450)
 const layout=await p.evaluate(()=>[document.querySelector('#commons').scrollWidth,document.querySelector('#commons').clientWidth])
 assert(layout[0]<=layout[1]+1)
 if(use){
   await shot(id)
   await hit('cc-right');await hit('cc-use')
   assert.equal(await p.evaluate(()=>r.skin),id)
 }else{
   await hit('cc-meet')
   await p.waitForFunction(([id])=>guests.find(g=>g.id===id).actor?.root.visible&&document.querySelector('#interact').textContent.includes('聊聊'),[id])
   await p.waitForTimeout(540)
   await shot(id+'-npc')
   await hit('interact')
   await hit('cc-play')
 }
}
try{
 await p.goto(pathToFileURL('dist/MJU-Life-World.html').href+'?qa=1',{waitUntil:'domcontentloaded',timeout:90000})
 await ready()
 await hit('world-phone');await shot('entry');await hit('close-life')
 assert.equal(await p.evaluate(()=>r.skin),'mascot')
 for(const id of ['egg','mascot']){
   await pick(id,true)
   await hit('social')
   await p.waitForTimeout(440);await shot(id+'-wave')
   await p.waitForTimeout(1850)
   await hit('ride-mode');await until(()=>r.riding);await shot(id+'-bike')
   await hit('ride-mode');await until(()=>!r.riding)
   await pick(id,false)
   if(id==='egg'){
     await until(()=>document.querySelector('#interact').textContent.includes('一起挥手'))
     if(phone)await hit('interact');else await p.keyboard.press('g')
     await until(()=>w.profile.souvenirs===1)
     await p.waitForTimeout(2300)
     await hit('interact');await hit('cc-play')
     await until(()=>document.querySelector('#interact').textContent.includes('一起挥手'))
     await hit('interact');await p.waitForTimeout(460)
     assert.equal(await p.evaluate(()=>w.profile.balance),8)
   }else{
     await until(()=>document.querySelector('#interact').textContent.includes('现在跳'))
     if(phone)await hit('interact');else await p.keyboard.press('Space')
     await until(()=>w.profile.souvenirs===3)
     await p.waitForTimeout(1250)
   }
   console.log(id,await p.evaluate(()=>[r.skin,w.profile.souvenirs,w.profile.balance]))
 }
 {
     await hit('world-phone');await hit('wx-characters')
     await hit('cc-library')
     await until(()=>document.querySelector('#interact').textContent.includes('知秋'))
     await hit('interact');await hit('book-game')
     await shot('library')
     const books=(await p.locator('#cast-order').textContent()).split('　→　')
     await hit('cc-recall')
     for(const book of books)await p.getByText(book,{exact:true})[phone?'tap':'click']()
     await until(()=>w.profile.souvenirs===7)
 }
 await p.reload({waitUntil:'domcontentloaded',timeout:90000});await ready()
 report.saved=await p.evaluate(()=>[r.skin,w.profile.souvenirs,w.profile.balance])
 assert.deepEqual(report.saved,['mascot',7,24])
 await hit('world-phone');await hit('wx-characters');await hit('cc-postcard')
 await until(()=>document.getElementById('cc-card').dataset.ready)
 const [download]=await Promise.all([p.waitForEvent('download'),hit('cc-save')])
 await download.saveAs('check/cast-'+tag+'-card.png')
 await hit('close-life')
 await p.keyboard.press('b');assert.equal(await p.evaluate(()=>r.skin),'egg')
 await hit('world-phone');await hit('cc-shop');await hit('cc-color1')
 await shot('shop');await hit('cc-apply')
 assert.deepEqual(await p.evaluate(()=>[r.skin,r.suit]),['egg',1])
 await hit('close-life')
 await pick('mascot',true)
 assert.deepEqual(errors,[])
 console.log(tag,'PASS',report)
}catch(e){
 await shot('failure').catch(()=>{})
 console.log(await p.evaluate(()=>[document.querySelector('#loading-text')?.textContent,document.querySelector('#pages')?.innerText?.slice(0,170),window.r?.position.toArray(),document.querySelector('#interact')?.textContent,window.guests?.map(g=>[g.id,g.at.toArray(),!!g.actor?.root.visible])]).catch(()=>{}))
 throw e
}finally{
 writeFileSync('check/cast-'+tag+'.json',JSON.stringify(report))
 await b.close()
}
