import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {writeFileSync,mkdirSync} from 'node:fs'
import {createRequire} from 'node:module'
const [name='lite',runs='1',...spots]=process.argv.slice(2),old=name.startsWith('old'),mobile=name.includes('mobile'),net=name.includes('room')
const results=[],errors=[]
mkdirSync('check',{recursive:true})
const service=net?createRequire(import.meta.url)('../room.cjs').createRoom():null
if(net)await new Promise(r=>service.server.once('listening',r))
const url=net?service.urls()[0]:pathToFileURL(old?'../mju-life-07/dist/MJU-Life.html':'dist/MJU-Life-World.html').href+'?qa=1'
try{
for(let i=0;i<+runs;i++){
const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
try{
const p=await b.newPage({offline:!net,viewport:mobile?{width:390,height:844}:{width:1280,height:720},hasTouch:mobile,isMobile:mobile,deviceScaleFactor:mobile?3:1})
p.on('pageerror',e=>{errors.push(e.stack.slice(0,500));console.log(errors.at(-1))})
p.on('console',m=>{if(m.type()==='error'||/shader|mergeGeometries/i.test(m.text())){errors.push(m.text().slice(0,300));console.log(errors.at(-1))}})
p.on('request',r=>{if(/^https?:/.test(r.url())&&(!net||!r.url().startsWith(service.urls()[0])))errors.push('unexpected request')})
// The LAN server only accepts its exact invitation path.
if(net)await p.addInitScript(()=>history.replaceState(null,'',location.pathname+'?qa=1'))
const start=Date.now()
await p.goto(url,{waitUntil:'domcontentloaded',timeout:100000})
await p.waitForFunction(()=>document.querySelector('#loading').hidden||/失败/.test(document.querySelector('#loading-text').textContent),null,{timeout:140000})
const r={load:Date.now()-start,spots:[]}
r.gpu=await p.evaluate(()=>{const gl=qa.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'unknown'})
r.marks=await p.evaluate(()=>performance.getEntriesByType('mark').filter(s=>s.name.startsWith('lite-')).map(e=>[e.name,Math.round(e.startTime)])); console.log(r)
results.push(r)
for(const id of spots.length?spots:['gate','pic301','pic121']){
 if(id!=='gate')await p.evaluate(id=>{if(!qa.views[id])throw Error('no '+id);qa.life.travel(id)},id)
 await p.waitForTimeout(1580)
 const perf=await p.evaluate(async id=>{
  const r=qa.renderer,gl=r.getContext(),ms=[]
  let start=performance.now(),last=start
  while(last-start<2600||ms.length<10){await new Promise(ok=>requestAnimationFrame(ok));let t=performance.now();ms.push(t-last);last=t}
  ms.sort((a,b)=>a-b)
  const rows={},fn=r.renderBufferDirect
  let calls=0,faces=0
  r.renderBufferDirect=function(cam,s,g,m,o,...args){
    const f=r.info.render.triangles,c=r.info.render.calls
    fn.call(r,cam,s,g,m,o,...args)
    const a=r.info.render.triangles-f,b=r.info.render.calls-c
    const key=[o.parent?.name,o.name,m.name||m.type].join('/').slice(0,105)
    const row=rows[key]||=[0,0]
    row[0]+=a;row[1]+=b;faces+=a;calls+=b
  }
  r.render(qa.scene,qa.camera)
  r.renderBufferDirect=fn
  const cost=Object.entries(rows).sort((a,b)=>b[1][0]-a[1][0])
  return {id,frames:ms.length,slow:ms.slice(-6).map(n=>Math.round(n)),w:gl.drawingBufferWidth,h:gl.drawingBufferHeight,fps:+(1000*ms.length/(last-start)).toFixed(1),avg:+((last-start)/ms.length).toFixed(2),p95:+ms[Math.floor(ms.length*.95)].toFixed(2),calls,faces,heap:Math.round(performance.memory.usedJSHeapSize/1048576),pos:qa.walker.position.toArray(),cost}
 },id)
 const {cost,...brief}=perf;r.spots.push(perf);console.log(brief)
 writeFileSync('check/'+name+'.json',JSON.stringify({results,errors},null,1))
 if(i===0)await p.screenshot({path:'check/'+name+'-'+id+'.jpg',quality:92})
}
}finally{await b.close()}
}
}finally{service?.server.close()}
if(errors.length)process.exitCode=1
