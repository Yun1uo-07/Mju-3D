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
async function check(mobile){
 const key=mobile?'phone':'desk'
 const sheet=await b.newPage({offline:true,isMobile:mobile,hasTouch:mobile,viewport:mobile?{width:390,height:844}:{width:1280,height:760}})
 sheet.on('pageerror',err=>report.errors.push(err.message))
 sheet.on('request',r=>{if(/^https?:/.test(r.url()))report.errors.push(r.url())})
 await sheet.goto(pathToFileURL('dist/教学楼校对.html').href)
 await sheet.locator('#pb-search').fill('1B101')
 assert(await sheet.locator('#pb-sites button').evaluateAll(list=>list.every(b=>b.clientWidth+1>=b.scrollWidth)))
 await sheet.locator('#pb-form button').click()
 console.log('hit',await sheet.locator('#pb-title').innerText())
 const svg=sheet.locator('#pb-plan')
 const box=await svg.boundingBox()
 for(const [dx,dz] of [[0,0],[0,26],[42,26]]){
   const x=box.x+box.width/2+dx,y=box.y+box.height/2+dz
   if(mobile)await sheet.touchscreen.tap(x,y);else await sheet.mouse.click(x,y)
 }
 await sheet.locator('#pb-kind').selectOption('楼梯折返')
 await sheet.locator('#pb-msg').fill('测试用 · 非实测记录')
 await sheet.locator('#pb-keep').click({timeout:2500})
 const [d]=await Promise.all([sheet.waitForEvent('download'),sheet.locator('#pb-out').click()])
 const filename='check/survey-test-'+key+'.json'
 await d.saveAs(filename)
 await sheet.reload()
 await sheet.locator('#pb-import').setInputFiles(filename)
 await sheet.waitForFunction(()=>document.querySelector('#pb-status').textContent.includes('导入 0'),null,{timeout:3000})
 await sheet.locator('#pb-list button').first().click()
 await sheet.locator('#pb-root').evaluate(node=>node.scrollTop=0)
 await sheet.screenshot({path:'check/survey-'+key+'-standalone.jpg'})
 await sheet.locator('#pb-floor').selectOption('6')
 await sheet.locator('#pb-block button').last().click()
 const overflow=await sheet.evaluate(()=>document.querySelector('#pb-root').scrollWidth-document.querySelector('#pb-root').clientWidth)
 assert(overflow<=1)
 console.log('import ok',key)
 await sheet.close()
 const {page,click,ready}=await go(mobile)
 async function tab(s){
   await click('world-phone')
   await page.locator('[data-wxtab='+s+']')[mobile?'tap':'click']()
 }
 const snap=async id=>{await wait(220);await page.screenshot({path:'check/survey-'+key+'-'+id+'.jpg',quality:89})}
 const stats=report.states[key]=[]
 for(let i=0;i<3;i++){
   await tab('play')
   await click('wx-lesson'+i)
   await wait(700)
   const path=await page.evaluate(i=>{
     const pts=w.study.route(i).map(k=>k.at.toArray()),holes=[]
     for(let j=1;j<pts.length;j++){
       const [x,y,z]=pts[j-1],[u,h,v]=pts[j]
       const count=Math.ceil(Math.hypot(x-u,z-v)/.3)
       for(let k=0;k<=count;k++){
          const a=x+(u-x)*k/count,b=z+(v-z)*k/count,probe=r.inspectPath(a,y,b,u-x,v-z)
          if(probe[2]||Math.abs(probe[0]-y)>.35)holes.push([a,b,...probe])
       }
     }
     return {start:r.position.toArray(),pts,holes,active:w.study.target?.title,balance:p.balance}
   },i)
   console.log('route',i,path.start,path.active,'blocked',path.holes.length,path.holes[0])
   stats.push(path)
   await snap('lesson'+i)
   if(!i){
     await tab('map');await click('wx-audit')
     await page.locator('#pb-import').setInputFiles(filename)
     await page.waitForFunction(()=>document.querySelector('#pb-status').textContent.includes('导入'),null,{timeout:5000})
     await click('pb-here')
     await click('pb-keep')
     await page.locator('#pb-root').evaluate(node=>node.scrollTop=0)
     await snap('board')
     console.log('current',await page.locator('#pb-count').innerText(),await page.locator('#pb-status').innerText())
     await click('pb-show')
     await wait(350)
     assert(await page.evaluate(()=>qa.scene.getObjectByName('Survey / local note')?.geometry.attributes.position.count>0))
     if(!mobile){
       const x=await page.evaluate(()=>r.position.x)
       await page.keyboard.down('w')
       try{await page.waitForFunction(x=>r.position.x>x+2,x,{timeout:12000})}finally{await page.keyboard.up('w')}
       assert(await page.evaluate(()=>Math.abs(r.position.y-.24)<.18))
       console.log('walked',await page.evaluate(()=>r.position.toArray()))
     }
     await snap('sketch')
     await tab('map');await click('wx-audit');await click('pb-hide')
     assert(await page.evaluate(()=>!qa.scene.getObjectByName('Survey / local note')))
   }
   for(let j=1;j<4;j++){
     await page.evaluate(([i,j])=>{r.position.copy(w.study.route(i)[j].at)},[i,j])
     await wait(360)
     if(mobile)await click('interact');else await page.keyboard.press('e')
     await wait(220)
     console.log('signed',j,await page.evaluate(()=>[w.study.target?.title,p.balance]))
   }
   const val=await page.evaluate(i=>({saved:p.study[i],income:p.balance}),i)
   assert(val.saved.best>0&&val.income===path.balance+8)
 }
 await tab('play');await click('wx-lesson0')
 const balance=await page.evaluate(()=>p.balance)
 for(let j=1;j<4;j++){
   await page.evaluate(j=>r.position.copy(w.study.route(0)[j].at),j)
   await wait(320)
   if(mobile)await click('interact');else await page.keyboard.press('e')
   await wait(210)
 }
 assert(await page.evaluate(v=>!w.study.target&&p.balance===v,balance))
 await tab('play');await click('wx-lesson0')
 await tab('play');await click('wx-lesson-end')
 assert(await page.evaluate(()=>!w.study.target))
 for(const [n,lv,x,z,no] of [[2,2,372.1,170],[1,6,376.5,270],[3,4,277.93,66],[2,2,0,0,'2A209'],[2,2,0,0,'2B207']]){
   await tab('map');await click('wx-audit')
   if(no){
     await page.fill('#pb-search',no)
     await page.click('#pb-form button')
     await click('pb-door')
   }else{
     await page.locator('#pb-block button').nth(n-1).click()
     await page.selectOption('#pb-floor',String(lv))
     await click('pb-gallery')
   }
   await wait(650)
   const res=await page.evaluate(([no,x,z,lv])=>{
     const [a,h,c]=r.position.toArray()
     const expected=.24+3.3*(lv-1)
     const err=no?Math.min(...qa.meta.indoor_buildings['04002'].door_axes.filter(q=>q[0]===lv&&q[1]===no).map(q=>Math.hypot(a-q[2],c-q[3]))):Math.hypot(x-a,z-c)
     return {err,h,expected}
   },[no,x,z,lv])
   console.log('visit',no||n+' gallery',res)
   assert(res.err<(no?1.5:.25)&&Math.abs(res.h-res.expected)<.15)
 }
 if(lan)await page.goto(room.urls()[0],{waitUntil:'domcontentloaded',timeout:90000})
 else await page.reload({waitUntil:'domcontentloaded',timeout:90000})
 await ready()
 assert(await page.evaluate(()=>p.study.every(v=>v.best>0)))
 await page.close()
}
try{
 await check(process.argv.includes('--phone'))
 assert.deepEqual(report.errors,[])
 for(const values of Object.values(report.states))for(const row of values)assert(!row.holes.length)
 report.passed=true
}catch(err){
 for(const page of pages)if(!page.isClosed())await page.screenshot({path:'check/survey-fail.jpg'}).catch(()=>{})
 console.log(report.errors)
 throw err
}finally{
 writeFileSync('check/survey-'+(lan?'lan':'offline')+'.json',JSON.stringify(report,null,2))
 await b.close();room?.server.close()
}
