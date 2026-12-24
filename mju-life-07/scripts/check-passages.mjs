import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist']})
const stats={checks:[],errors:[],requests:[]}
try{
 const p=await browser.newPage({offline:true,viewport:{width:1320,height:760}})
 p.on('pageerror',e=>stats.errors.push(e.message))
 p.on('request',r=>{if(/^https?:/.test(r.url()))stats.requests.push(r.url())})
 p.on('console',m=>{if(m.type()==='error')stats.errors.push(m.text().slice(0,190))})
 await p.goto(pathToFileURL('dist/MJU-Life.html').href+'?qa=1',{timeout:100000,waitUntil:'domcontentloaded'})
 await p.waitForFunction(()=>window.qa,null,{timeout:120000})
 for(const [id,meters] of [['road1b',0],['boxue',0],['gallery',32],['gallery23',29],['libraryLobby',62],['libRoad',44]]){
    await p.evaluate(id=>{qa.life.travel(id);document.body.classList.add('clean')},id)
    await p.waitForTimeout(900)
    if(!meters)await p.screenshot({path:'preview-pages/final-'+id+'.jpg',quality:94})
    if(!meters)continue
    const report=await p.evaluate(([id,meters])=>{
      const w=qa.walker,a=w.position.clone()
      window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW'}))
      let maxStep=0,last=a.y,low=a.y,high=a.y
      for(let i=0;i<Math.ceil(meters/.0935);i++){
        w.step(.05);let h=w.position.y;maxStep=Math.max(maxStep,Math.abs(h-last));low=Math.min(low,h);high=Math.max(high,h);last=h
      }
      window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW'}))
      return {id,meters,distance:+w.position.distanceTo(a).toFixed(2),low:+low.toFixed(2),high:+high.toFixed(2),maxStep:+maxStep.toFixed(2)}
    },[id,meters])
    stats.checks.push(report)
    console.log(JSON.stringify(report))
    await p.waitForTimeout(420)
    await p.screenshot({path:'preview-pages/cross-'+id+'.jpg',quality:91})
 }
}finally{
 writeFileSync('check/passages.json',JSON.stringify(stats,null,2))
 await browser.close()
}
if(stats.errors.length||stats.requests.length||stats.checks.some(s=>s.distance<s.meters-.15))process.exitCode=1
