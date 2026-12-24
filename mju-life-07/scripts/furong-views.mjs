import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
import {world} from '../preview/axis.js'
import assert from 'node:assert/strict'
const ver=process.argv[2]||'furong075',old=ver==='before075'
const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist']})
const report={errors:[],requests:[],views:[],routes:[]}
try{
 const p=await b.newPage({offline:true,viewport:{width:1320,height:760}})
 p.on('pageerror',e=>{console.log(e.message);report.errors.push(e.message)})
 p.on('console',e=>{if(e.type()==='error'){report.errors.push(e.text().slice(0,230));console.log(report.errors.at(-1))}})
 p.on('request',e=>{if(/^https?:|^wss?:/.test(e.url()))report.requests.push(e.url())})
 const t=Date.now()
 await p.goto(pathToFileURL((old?'../mju-life-074-backup/':'')+'dist/MJU-Life.html').href+'?qa=1',{timeout:110000,waitUntil:'domcontentloaded'})
 await p.waitForFunction(()=>window.qa,null,{timeout:110000})
 report.load=Date.now()-t
 await p.evaluate(()=>{let r=qa.renderer;r.setPixelRatio(1);r.setPixelRatio=()=>{};r.setSize(1320,760);document.body.classList.add('clean')})
 for(const [id,eye,target] of [
  ['axis',[-.24,1.82,96.4],[.21,2.55,129.25]],['sign',[-19,1.78,104.4],[-30.8,2.42,105.17]],
  ['front',[7.8,2.13,119.3],[-.2,1.4,129]],['side',[-24,1.78,106.5],[-29,1.48,102.72]],
  ['canal',[4.8,2.34,138],[.08,1.85,129.2]],['cross',[-54,1.94,98.6],[-24,1.7,107.8]],
  ['high',[-21,53,91],[-2,0,124]],['stone',[.28,1.84,100],[0,2.25,89.4]],
  ['night',[-2.8,1.84,111],[.04,2,129]],['dark-sign',[-22,1.81,105],[-29,1.65,103]]
 ]){
  if(id==='night')await p.evaluate(()=>document.querySelector('[data-time="night"]').click())
  const v={name:id,spawn:world(...eye),pin:world(...target),eye:world(...eye),look:world(...target)}
  await p.evaluate(v=>{qa.views.temp=v;qa.life.travel('temp')},v)
  if(!await p.evaluate(()=>qa.walker.first))await p.keyboard.press('v')
  await p.waitForTimeout(440)
  const data=await p.evaluate(v=>{
   const {renderer:r,camera:c,scene}=qa
   c.position.set(...v.eye);c.lookAt(...v.look);c.updateMatrixWorld()
   qa.cull?.(c,true,false,true)
   qa.garden.detail(c.position,c);qa.south?.detail(c.position,c)
   r.render(scene,c)
   return {image:r.domElement.toDataURL('image/jpeg',.96).split(',')[1],draws:r.info.render.calls,faces:r.info.render.triangles}
  },v)
  writeFileSync('preview-pages/'+ver+'-'+id+'.jpg',Buffer.from(data.image,'base64'))
  report.views.push({id,faces:data.faces,draws:data.draws})
  console.log(id,data.draws,data.faces)
 }
 if(!old){
  await p.evaluate(()=>document.querySelector('[data-time="day"]').click())
  for(const k of ['furongWater','furongSign']){
   await p.evaluate(()=>document.body.classList.remove('clean'))
   await p.keyboard.press('j')
   await p.locator('#quarters').selectOption(k)
   await p.waitForTimeout(650)
   await p.screenshot({path:'preview-pages/'+ver+'-jump-'+k+'.jpg',quality:95})
   assert.ok(await p.evaluate(k=>qa.walker.position.distanceTo({x:qa.views[k].spawn[0],y:.15,z:qa.views[k].spawn[2]})<.25,k))
  }
  const routes=[
   ['east-up',5.65,117,5.65,147],['east-down',5.65,147,5.65,117],
   ['west-up',-5.72,117,-5.72,147],['west-down',-5.72,147,-5.72,117],
   ['pool-front',-15,124.88,15,124.88],['fork',-17,108.5,-34,105.6],
   ['behind-sign',-28.5,94.8,-28.5,103.84],['water-stop',.12,118,.12,131]
  ]
  for(const [id,x,z,u,v]of routes){
   const r=await p.evaluate(({id,spawn,pin})=>{
    qa.views.temp={name:id,spawn,pin,eye:spawn,look:pin};qa.life.travel('temp')
    const w=qa.walker,f=w.position
    const length=Math.hypot(pin[0]-spawn[0],pin[2]-spawn[2])
    const event=t=>window.dispatchEvent(new KeyboardEvent(t,{code:'KeyW'}))
    let peak=0,delta=0;const height=[]
    event('keydown')
    for(let i=0;i<Math.ceil(length/.0935);i++){
     const y=f.y;w.step(.05);if(i%3===0)height.push(+f.y.toFixed(3));peak=Math.max(peak,f.y);delta=Math.max(delta,Math.abs(f.y-y))
    }
    event('keyup')
    const err=Math.hypot(pin[0]-f.x,pin[2]-f.z)
    return {id,err,peak,delta,height,ok:id==='water-stop'?peak>.60&&err>4.8&&err<5.3:err<.17&&delta<.26&&(id==='fork'||id==='behind-sign'||peak>.6)}
   },{id,spawn:world(x,.156,z),pin:world(u,.156,v)})
   report.routes.push(r);console.log(id,r.ok,r.err.toFixed(3),r.peak.toFixed(3))
  }
  assert.ok(report.routes.every(q=>q.ok))
 }
 assert.equal(report.errors.length+report.requests.length,0)
}finally{writeFileSync('check/'+ver+'.json',JSON.stringify(report,null,2));await b.close()}
