import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
const version=process.argv[2]||'detail',old=version==='before'
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling']})
const stats={version,errors:[],connections:[],spots:[]}
try{
const p=await browser.newPage({offline:true,viewport:{width:1320,height:760}})
p.on('pageerror',e=>{stats.errors.push(e.message);console.log(e.stack.slice(0,350))})
p.on('console',m=>{if(m.type()==='error'){stats.errors.push(m.text().slice(0,200));console.log(stats.errors.at(-1))}})
p.on('request',r=>{if(/^https?:/.test(r.url()))stats.connections.push(r.url())})
const t=Date.now()
await p.goto(pathToFileURL((old?'../mju-life-04/':'')+'dist/MJU-Life.html').href+'?qa=1',{waitUntil:'domcontentloaded',timeout:100000})
await p.waitForFunction(()=>window.qa||document.getElementById('loading-text').textContent.includes('失败'),null,{timeout:120000})
stats.load=Date.now()-t
stats.gpu=await p.evaluate(()=>{const gl=qa.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'undisclosed'})
stats.arch=await p.evaluate(()=>qa.architecture?.stats)
console.log(stats.arch)
console.log('load',stats.load)
await p.evaluate(()=>{let r=qa.renderer; r.setPixelRatio(1);r.setPixelRatio=()=>{};r.setSize(1320,760);document.body.classList.add('clean')})
for(const id of ['pic301','pic214','pic115_0','pic115_1','pic201','pic204','pic216','pic122','zhishan']){
 const bench=true
 await p.evaluate(id=>{qa.life.travel(id);document.body.classList.add('clean')},id)
 await p.waitForTimeout(bench?1250:440)
 const data=await p.evaluate(async([id,bench])=>{
   let r=qa.renderer,start=performance.now(),last=start,ms=[]
   do{await new Promise(ok=>requestAnimationFrame(ok));let t=performance.now();ms.push(t-last);last=t}while(last-start<(bench?3100:120))
   ms.sort((a,b)=>a-b)
   return {id,w:r.domElement.width,faces:r.info.render.triangles,draws:r.info.render.calls,fps:bench?+(1000*ms.length/(last-start)).toFixed(1):null,p95:bench?Math.round(ms[Math.floor(ms.length*.95)]):null}
 },[id,bench])
 const costs=await p.evaluate(()=>{

 const rows={},r=qa.renderer
 let count=0,faces=0
 const fn=r.renderBufferDirect
 r.renderBufferDirect=function(camera,scene,g,m,obj,...args){
   let node=obj.parent;const path=[]
   while(node){if(node.name)path.push(node.name); node=node.parent}
   const key=path.join('.')+' / '+(obj.name||m.name||m.type).slice(0,60)
   const row=rows[key]||=[0,0,0]
   const f=r.info.render.triangles,c=r.info.render.calls
   fn.call(r,camera,scene,g,m,obj,...args)
   row[0]+=r.info.render.triangles-f;row[1]+=r.info.render.calls-c;row[2]+=(obj.count||0)
   faces+=r.info.render.triangles-f;count+=r.info.render.calls-c
 }
 r.render(qa.scene,qa.camera)
 r.renderBufferDirect=fn
 return {count,faces,rows:Object.entries(rows).sort((a,b)=>b[1][0]-a[1][0])}
 })
 if(!stats.cost) stats.cost={}; stats.cost[id]=costs; stats.spots.push(data);console.log(JSON.stringify(data))
 await p.screenshot({path:'preview-pages/'+version+'-'+id+'.jpg',quality:94})
}
}finally{writeFileSync('check/'+version+'.json',JSON.stringify(stats,null,2));await browser.close()}
if(stats.errors.length||stats.connections.length)process.exitCode=1
