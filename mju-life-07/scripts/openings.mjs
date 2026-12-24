import {chromium} from 'playwright-core'
import {writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const log={routes:[],errors:[],requests:[]}
const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist']})
try{
 const p=await b.newPage({offline:true,viewport:{width:1090,height:674}})
 p.on('pageerror',e=>log.errors.push(e.message))
 p.on('request',r=>{if(/^https?:|^wss?:/.test(r.url()))log.requests.push(r.url())})
 await p.goto(pathToFileURL('dist/MJU-Life.html').href+'?qa=1',{timeout:100000,waitUntil:'domcontentloaded'})
 await p.waitForFunction(()=>window.qa,null,{timeout:125000})
 for (const [key,length] of [['pic226',26],['pic227',26],['pic225',53],['pic210',44]]){
  await p.evaluate(key=>{qa.life.travel(key);document.body.classList.add('clean')},key)
  await p.waitForTimeout(400)
  const row=await p.evaluate(([key,length])=>{
   const w=qa.walker, start=w.position.clone(), h=[]
   window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW'}))
   let stuck=0
   for(let i=0;i<Math.ceil(length/.0935);i++){
    const before=w.position.clone()
    w.step(.05)
    h.push(w.position.y)
    if(before.distanceTo(w.position)<.004)stuck++
    else stuck=0
    if(stuck>=6)break
   }
   window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW'}))
   return {key,distance:w.position.distanceTo(start),finish:w.position.toArray(),min:Math.min(...h),max:Math.max(...h),stuck}
  },[key,length])
  log.routes.push(row);console.log(row)
  assert.ok(!row.stuck && row.distance>=length && row.min>-.01 && row.max<.6,key)
  await p.waitForTimeout(200)
  await p.screenshot({path:'preview-pages/passage-'+key+'.jpg',quality:91})
 }
 assert.ok(!log.errors.length&&!log.requests.length)
}finally{writeFileSync('check/openings.json',JSON.stringify(log,null,2));await b.close()}
