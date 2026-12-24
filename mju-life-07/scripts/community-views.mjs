import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {writeFileSync,readFileSync} from 'node:fs'
const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling']})
const ver=process.argv[2]||'check'
try{
 const p=await b.newPage({offline:true,viewport:{width:1024,height:600}})
 const report={errors:[],requests:[],counts:{},views:[]}
 p.on('pageerror',e=>report.errors.push(e.message))
 p.on('console',e=>{if(e.type()==='error')report.errors.push(e.text().slice(0,350))})
 p.on('request',e=>{if(/^https?:|^wss?:/.test(e.url()))report.requests.push(e.url())})
 await p.goto(pathToFileURL('dist/MJU-Life.html').href+'?qa=1',{timeout:110000,waitUntil:'domcontentloaded'})
 await p.waitForFunction(()=>window.qa||document.getElementById('loading-text').textContent.includes('失败'),null,{timeout:120000})
 await p.evaluate(()=>{let r=qa.renderer;r.setPixelRatio(1);r.setPixelRatio=()=>{};r.setSize(1024,600);document.body.classList.add('clean')})
 const pts=[
 ['bridge',[-153.7,2.86,-125.7],[-144.22,1.85,-158]],
 ['grove',[-141.71,1.83,-159.76],[-162.42,3.1,-170]],
 ['avenue',[371,1.94,732],[378,4.2,671]]]
 for(const [id,x,z,nx,nz] of [['3C',242.46,84.42,-.448,.894],['2C',318.13,175.29,-.939,.343]]){
  const rel=(a,y,c)=>[x+a*nz+c*nx,y,z-a*nx+c*nz]
  for(const sign of [-1,1]){
   pts.push([id+(sign>0?'-right':'-left'),rel(-2.3*sign,1.91,1.5),rel(6.75*sign,1.83,-2.62)])
   pts.push([id+(sign>0?'-outR':'-outL'),rel(5.7*sign,1.99,-1.42),rel(10.9*sign,1.54,-1.42)])
  }
 }
 const data=await p.evaluate(()=>qa.meta.quarters)
 for(const [id,{door:[x,y,u,v],typ}] of Object.entries(data)){
   const pt=(a,b,h)=>[x+u*a+v*b,h,-y-v*a+u*b]
   const meal=typ==='meal',s=+id%2?1:-1
   if(typ==='staff')continue
   pts.push([id,pt(meal?-4:1.2*s,meal?12:8.3,1.78),pt(meal?1.5:7*s,0,meal?2.43:1.88)])
   if(meal||['04015','04028','04034','04056'].includes(id)){
     pts.push([id+'-wide',pt(meal?7:1,meal?20:typ==='new'?23:12,2.05),pt(0,0,meal?4.89:3.12)])
   }
 }
 for(const [key,eye,target] of pts){
   await p.evaluate(([eye,target])=>{
    qa.views.temp={name:'test',spawn:[eye[0],.42,eye[2]],pin:target,path:eye,eye,look:target}
    qa.life.travel('temp')
   },[eye,target])
   if(!await p.evaluate(()=>qa.walker.first))await p.keyboard.press('v')
   const data=await p.evaluate(async ([eye,target])=>{
     await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(ok))))
     const {camera:c,scene,renderer:r}=qa
     c.position.set(...eye);c.lookAt(...target)
     r.render(scene,c)
     return r.domElement.toDataURL('image/jpeg',.95).split(',')[1]
   },[eye,target])
   writeFileSync('preview-pages/'+ver+'-'+key+'.jpg',Buffer.from(data,'base64'))
   console.log(key)
 }
 report.counts=await p.evaluate(()=>Object.fromEntries(Object.entries(qa.garden.planting).map(([k,v])=>[k,v.length])))
 for(const id of ['gate','furong','gallery','clock','boxue','boardwalk','field','04047','mingda','pic302','pic303','pic301','pic201','pic216','pic204','pic231']){
  await p.evaluate(id=>qa.life.travel(id),id)
  if(!await p.evaluate(()=>qa.walker.first))await p.keyboard.press('v')
  await p.waitForTimeout(335)
  await p.screenshot({path:'preview-pages/'+ver+'-stop-'+id+'.jpg',quality:94})
  report.views.push(id)
 }
 await p.evaluate(()=>document.querySelector('[data-time="night"]').click())
 for(const id of ['04028','04034','04056','04044','04045','04046','04047','pic201','pic216']){
  await p.evaluate(id=>qa.life.travel(id),id)
  if(!await p.evaluate(()=>qa.walker.first))await p.keyboard.press('v')
  await p.waitForTimeout(485)
  await p.screenshot({path:'preview-pages/'+ver+'-night-'+id+'.jpg',quality:94})
 }
 report.community=pts.map(x=>x[0])
 writeFileSync('check/'+ver+'-community.json',JSON.stringify(report,null,2))
 if(report.errors.length||report.requests.length)throw Error(JSON.stringify(report.errors))
 console.log('done',pts.length,report.counts)
}finally{await b.close()}
