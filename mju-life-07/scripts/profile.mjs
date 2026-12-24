import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist']})
try{
const p=await browser.newPage({offline:true,viewport:{width:1320,height:760}})
await p.goto(pathToFileURL('dist/MJU-Life.html').href+'?qa=1',{waitUntil:'domcontentloaded',timeout:90000})
await p.waitForFunction(()=>window.qa,null,{timeout:100000})
const summary={}
for(const id of ['dormCourt','04044','04047','gate','boardwalk']){
 await p.evaluate(id=>qa.life.travel(id),id);await p.waitForTimeout(900)
 const data=await p.evaluate(async()=>{
   const q=qa,res={}
   q.scene.traverseVisible(o=>{if(!o.isMesh)return
     o.onBeforeRender=(r,s,c,g,m)=>{
       if(c!==q.camera)return
       const key=[o.isInstancedMesh?'*':'',o.parent?.name||o.parent?.parent?.name,m.name||o.name||m.type].join('/')
       const it=res[key]??=[0,0,0]
       it[0]+=Math.floor((o.count??1)*(Math.min(g.drawRange.count,g.index?.count||g.attributes.position.count))/3)
       it[1]++;it[2]+=o.count||0
     }
   })
   await new Promise(ok=>requestAnimationFrame(ok))
   return Object.entries(res).sort((a,b)=>b[1][0]-a[1][0])
 })
 summary[id]=data;console.log(id,JSON.stringify(data.slice(0,9)))
}
writeFileSync('check/profile.json',JSON.stringify(summary))
}finally{await browser.close()}
