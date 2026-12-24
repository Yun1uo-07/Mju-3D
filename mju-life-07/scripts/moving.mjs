import { chromium } from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const log={runs:[],requests:[],errors:[]}
const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling']})
try{
 for(const [version,file] of [['072',process.argv[2]||'../mju-life-072-backup/dist/MJU-Life.html'],['073','dist/MJU-Life.html']]){
  const p=await b.newPage({offline:true,viewport:{width:1320,height:760}})
  p.on('pageerror',e=>log.errors.push(e.message))
  p.on('request',r=>{if(/^https?:|^wss?:/.test(r.url()))log.requests.push(r.url())})
  await p.goto(pathToFileURL(file).href+'?qa=1',{timeout:105000,waitUntil:'domcontentloaded'})
  await p.waitForFunction(()=>window.qa,null,{timeout:115000})
  await p.evaluate(()=>{const r=qa.renderer;r.setPixelRatio(1);r.setPixelRatio=()=>{};r.setSize(1320,760);document.body.classList.add('clean')})
  for(const id of ['pic301','pic214']){
   await p.evaluate(id=>qa.life.travel(id),id)
   await p.waitForTimeout(1250)
   const item=await p.evaluate(async id=>{
    const guide=document.getElementById('guide'),w=qa.walker,frames=[]
    const a=w.position.toArray()
    guide.click()
    let f=performance.now(),t=f,l=f
    while(guide.classList.contains('active')&&t-f<52000){
     await new Promise(resolve=>requestAnimationFrame(resolve))
     t=performance.now();frames.push(t-l);l=t
    }
    const end=w.position.toArray(),goal=qa.views[id].stairPath.at(-1),err=Math.hypot(goal[0]-end[0],goal[2]-end[2])
    frames.sort((a,b)=>a-b)
    return {id,a,end,err,frames:frames.length,ms:Math.round(t-f),fps:+(1000*frames.length/(t-f)).toFixed(1),p95:Math.round(frames[Math.floor(frames.length*.95)])}
   },id)
   log.runs.push({version,...item})
   console.log(version,item.id,item.fps,item.p95,item.ms,item.err)
   assert.ok(item.end[1]>6.83&&item.err<.14&&item.frames>40)
  }
  await p.close()
 }
 assert.equal(log.errors.length+log.requests.length,0)
}finally{writeFileSync('check/moving073.json',JSON.stringify(log,null,2));await b.close()}
