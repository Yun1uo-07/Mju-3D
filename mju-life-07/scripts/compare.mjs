import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
const version=process.argv[2]||'after',old=version==='before'
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling']})
const stats={version,errors:[],connections:[],spots:[]}
try{
const p=await browser.newPage({offline:true,viewport:{width:1320,height:760}})
p.on('pageerror',e=>{stats.errors.push(e.message);console.log(e.stack.slice(0,350))})
p.on('console',m=>{if(m.type()==='error'){stats.errors.push(m.text().slice(0,200));console.log(stats.errors.at(-1))}})
p.on('request',r=>{if(/^https?:/.test(r.url()))stats.connections.push(r.url())})
const t=Date.now()
await p.goto(pathToFileURL((old?'../mju-life-hd/':'')+'dist/MJU-Life.html').href+'?qa=1',{waitUntil:'domcontentloaded',timeout:100000})
await p.waitForFunction(()=>window.qa||document.getElementById('loading-text').textContent.includes('失败'),null,{timeout:120000})
stats.load=Date.now()-t
stats.gpu=await p.evaluate(()=>{const gl=qa.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'undisclosed'})
stats.arch=await p.evaluate(()=>qa.architecture?.stats)
console.log(stats.arch)
console.log('load',stats.load)
await p.evaluate(()=>{let r=qa.renderer; r.setPixelRatio(1);r.setPixelRatio=()=>{};r.setSize(1320,760);document.body.classList.add('clean')})
await p.evaluate(()=>{for(const [key,x,z,u,v,k] of [['song',354.4,-28.5,0,1,22],['huang',245,-200.8,0,1,18],['mei',-103.3,-247.8,.542,.84,25],['lide',425,-10,0,1,15],['river',366,436,0,-1,39]]){
 qa.views[key]={name:key,eye:[x+u*k,4.7,z+v*k],look:[x,4,z],spawn:[x+u*k,.16,z+v*k],pin:[x,3.1,z]}
}})
for(const id of ['mingda','dormCourt','04047','diningWalk','song','huang','mei','lide','river','gallery','gate']){
 const bench=!['diningWalk','lide'].includes(id)
 await p.evaluate(id=>{qa.life.travel(id);document.body.classList.add('clean')},id)
 await p.waitForTimeout(bench?1800:440)
 const data=await p.evaluate(async([id,bench])=>{
   let r=qa.renderer,start=performance.now(),last=start,ms=[]
   do{await new Promise(ok=>requestAnimationFrame(ok));let t=performance.now();ms.push(t-last);last=t}while(last-start<(bench?4200:120))
   ms.sort((a,b)=>a-b)
   return {id,w:r.domElement.width,faces:r.info.render.triangles,draws:r.info.render.calls,fps:bench?+(1000*ms.length/(last-start)).toFixed(1):null,p95:bench?Math.round(ms[Math.floor(ms.length*.95)]):null}
 },[id,bench])
 stats.spots.push(data);console.log(JSON.stringify(data))
 await p.screenshot({path:'preview-pages/'+version+'-'+id+'.jpg',quality:94})
}
}finally{writeFileSync('check/'+version+'.json',JSON.stringify(stats,null,2));await browser.close()}
if(stats.errors.length||stats.connections.length)process.exitCode=1
