import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling']})
const report={trips:[],homes:[],errors:[],requests:[]}
try{
 const page=await browser.newPage({offline:true,viewport:{width:1472,height:884}})
 page.on('pageerror',e=>{report.errors.push(e.message);console.error(e.message)})
 page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,300))})
 page.on('request',r=>{if(/^https?:/.test(r.url()))report.requests.push(r.url())})
 await page.goto(pathToFileURL('dist/MJU-Life.html').href+'?qa=1',{timeout:100000,waitUntil:'domcontentloaded'})
 await page.waitForFunction(()=>window.qa||document.getElementById('loading-text').textContent.includes('失败'),null,{timeout:120000})
 const shot=async name=>{await page.waitForTimeout(660);await page.screenshot({path:'preview-pages/'+name+'.jpg',quality:96})}
 const pick=async id=>{
   await page.evaluate(()=>{document.body.classList.remove('clean');qa.life.journal()})
   await page.selectOption('#quarters',id)
   await page.evaluate(()=>document.body.classList.add('clean'))
 }
 for(const [id,line] of [['boardwalk','boardwalk'],['riverEast','boardwalk'],['riverBank','promenade'],['zhishan','axis']]){
   await pick(id);await shot('walk-'+id)
   const res=await page.evaluate(([id,line])=>{
     const w=qa.walker,guide=document.getElementById('guide')
     const path=line==='axis'?qa.meta.crossings.find(b=>b.id===id).axisXZ:qa.meta.plan[line],end=path.at(-1)
     guide.click();let iter=0,maxStep=0,minY=10,maxY=-5,dist=0
     while(!guide.hidden&&guide.classList.contains('active')&&iter++<2200){
       const old=w.position.clone();w.step(.05);const p=w.position
       maxStep=Math.max(maxStep,Math.abs(old.y-p.y));dist+=old.distanceTo(p)
       minY=Math.min(minY,p.y);maxY=Math.max(maxY,p.y)
     }
     const f=w.position,err=Math.hypot(f.x-end[0],f.z-end[1])
     return {id,iter,minY,maxY,dist,maxStep,err,finish:f.toArray(),ok:guide.hidden&&err<.56&&minY>.1&&(line!=='axis'||maxY>3&&minY<.47&&maxStep<.06&&f.y<.47)}
   },[id,line])
   console.log(JSON.stringify(res));report.trips.push(res)
 }
 const ids=await page.evaluate(()=>Object.keys(qa.meta.quarters))
 for(const id of ids){
   await pick(id)
   const result=await page.evaluate(id=>{
     const w=qa.walker, q=qa.meta.quarters[id],p=w.position.clone()
     const dev=Math.hypot(p.x-q.spawn[0],p.z-q.spawn[2])
     window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW'}))
     for(let i=0;i<37;i++)w.step(.05)
     window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW'}))
     return {id,name:q.name,dist:w.position.distanceTo(p),y:p.y,dev,ok:dev<.32&&w.position.distanceTo(p)>2.9&&p.y>=-.01&&p.y<.6}
   },id)
   report.homes.push(result)
   if(!result.ok)console.log('check',result)
   if(['04014','04015','04019','04020','04028','04034','04036','04038','04039','04044','04045','04046','04047','04056','04057'].includes(id)){
      await pick(id);await shot('home-'+id)
   }
 }
 await pick('04046')
 await page.evaluate(()=>document.querySelector('[data-time=night]').click())
 await shot('night-mei')
 await pick('riverEast');await shot('night-east')
 await page.evaluate(()=>document.querySelector('[data-time=day]').click())
 await page.evaluate(()=>{document.body.classList.remove('clean');qa.life.journal()})
 await shot('travel')
 console.log('homes',report.homes.filter(h=>h.ok).length,report.errors.length,report.requests.length)
 assert.ok(report.trips.every(t=>t.ok)&&report.homes.length===33&&report.homes.every(h=>h.ok)&&!report.errors.length&&!report.requests.length)
}finally{
 writeFileSync('check/routes.json',JSON.stringify(report,null,2));await browser.close()
}
