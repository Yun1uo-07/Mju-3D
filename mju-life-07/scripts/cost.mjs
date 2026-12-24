import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
const id=process.argv[2]||'old'
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling']})
try{
const p=await browser.newPage({offline:true,viewport:{width:1320,height:760}})
p.on('pageerror',e=>console.log('error',e.message))
await p.goto(pathToFileURL((id==='old'?'../mju-life-06/':'')+'dist/MJU-Life.html').href+'?qa=1',{waitUntil:'domcontentloaded',timeout:100000})
await p.waitForFunction(()=>window.qa,null,{timeout:120000})
const result={}
for(const name of ['gate','04014','pic115_1','pic122']){
 await p.evaluate(n=>{qa.life.travel(n);document.body.classList.add('clean')},name)
 await p.waitForTimeout(1600)
 result[name]=await p.evaluate(()=>{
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
 console.log(name,result[name].count,result[name].faces,result[name].rows.slice(0,10))
}
writeFileSync('check/'+id+'-cost.json',JSON.stringify(result,null,1))
}finally{await browser.close()}
