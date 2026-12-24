import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const ver=process.argv[2]||'walk076',old=false
const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist']})
const report={errors:[],requests:[],views:[],routes:[]}
try{
 const p=await b.newPage({offline:true,viewport:{width:1320,height:760}})
 p.on('pageerror',e=>{console.log(e.message);report.errors.push(e.message)})
 p.on('console',e=>{if(e.text().endsWith('stairs done'))console.log(e.text());if(e.type()==='error'){report.errors.push(e.text().slice(0,230));console.log(report.errors.at(-1))}})
 p.on('request',e=>{if(/^https?:|^wss?:/.test(e.url()))report.requests.push(e.url())})
 const t=Date.now()
 await p.goto(pathToFileURL((old?'../mju-life-074-backup/':'')+'dist/MJU-Life-rebuilt.html').href+'?qa=1',{timeout:110000,waitUntil:'domcontentloaded'})
 await p.waitForFunction(()=>window.qa,null,{timeout:110000})
 report.load=Date.now()-t
 await p.evaluate(()=>{let r=qa.renderer;r.setPixelRatio(1);r.setPixelRatio=()=>{};r.setSize(1320,760);document.body.classList.add('clean')})
 for(const [id,eye,target] of [
   ['gate',[441,1.94,138],[453,1.21,143.7]],['fence',[445.4,1.75,145],[454,1.15,151]],
   ['one',[349.2,1.848,260.84],[361,1.784,260.62]],['two',[346,1.86,191.42],[356,1.66,191.32]],
   ['three',[237.6,1.85,38.31],[248,1.77,38.25]],['stairs',[292.34,1.87,85.7],[293.07,1.76,78.16]],
   ['turn',[293.98,3.34,77.55],[292.92,4.12,81.25]],['clock',[380.31,1.85,306.42],[380.43,1.73,312.3]],
   ['upper',[254,8.44,38.14],[244,8.21,38.48]],
   ['night',[444.6,1.84,139.62],[453.4,1.32,147.98]]
 ]){
  if(id==='night')await p.evaluate(()=>document.querySelector('[data-time="night"]').click())
  const v={name:id,spawn:[eye[0],eye[1]-1.59,eye[2]],pin:target,eye,look:target}
  await p.evaluate(v=>{qa.views.temp=v;qa.life.travel('temp')},v)
  if(!await p.evaluate(()=>qa.walker.first))await p.keyboard.press('v')
  await p.waitForTimeout(380)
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
 }
 console.log('photos',report.views.length)
 report.routes=await p.evaluate(()=>{
  const log=[], w=qa.walker,p=w.position
  function go(id,a,b,block=false) {
   const v={name:'test',spawn:a,pin:b,eye:a,look:b}
   qa.views.qtest=v;qa.walker.enter('qtest')
   const n=Math.round(Math.hypot(a[0]-b[0],a[2]-b[2])/.0935)
   let peak=0
   function key(t){window.dispatchEvent(new KeyboardEvent(t,{code:'KeyW'}))}
   key('keydown')
   for(let j=0;j<n;j++){const h=p.y;w.step(.05);peak=Math.max(peak,Math.abs(h-p.y))}
   key('keyup')
   const delta=Math.hypot(b[0]-p.x,b[2]-p.z)
   log.push({id,a,b,end:p.toArray().map(x=>+x.toFixed(3)),peak,ok:block?(delta>1.3&&delta<3.8):(delta<.115&&Math.abs(p.y-b[1])<.16&&peak<.23)})
  }
  go('gate',[444,.145,141.96],[469,.16,140.78])
  go('barrier',[451.6,.15,147],[456,.15,147],true)
  for(const [i,a,b] of [['1A',[348,.24,260.64],[387,.24,260.54]],['1B',[341,.24,308.13],[386,.24,307.91]],['2A',[328,.24,144.1],[378,.24,143.75]],['2B',[346,.24,191.38],[386,.24,191.1]],['3A',[235,.24,38.46],[320,.24,37.85]],['3B',[292,.24,85.42],[324,.24,85.19]]]){
   for(let l=0;l<6;l++){
    const raised=([x,y,z])=>[x,y+l*3.3,z]
    // The clock-side 1B facade sets back to X=382.10 on levels 5–6.
    const end=i==='1B'&&l>=4?[380.43,.24,307.94]:b
    go('aisle'+i+'-'+(l+1),raised(a),raised(end))
   }
  }
  for(let level=3;level<=5;level++){
   const y=.24+(level-1)*3.3
   const from=[376.8,y,308.09], to=[376.8,y,331.02]
   go('clock'+level+'In',from,to)
   go('clock'+level+'Out',to,from)
  }
  for(const mid of ['04001','04002','04003']){
   const item=qa.meta.indoor_buildings[mid]
   for(const c of item.stair_cores){
    const {x,z,sign:d,width}=c
    for(let l=0;l<5;l++){
     const y=.24+l*3.3
     const path=[[-1,-.75,0],[-1,3.67,1.65],[1,3.67,1.65],[1,-.75,3.3],[-1,-.75,3.3]].map(([u,v,h])=>[x+u*width*.25*d,y+h,z+v*d])
     for(const dir of ['up','down']){
      if(dir==='down')path.reverse()
      for(let k=0;k<4;k++)go('stairs'+c.label+'-'+(l+1)+dir+k,path[k],path[k+1])
     }
    }
   }
   console.log(mid+' stairs done')
   const cell=a=>Math.floor(a[2]/18)*128+Math.floor(a[3]/18)
   for(const [level,no,x,z,u,v] of [...item.door_axes].sort((a,b)=>cell(a)-cell(b))){
    const at=t=>[x+u*t,.24+3.3*(level-1),z+v*t]
    go('door'+no+'-'+level,at(.76),at(-.5))
   }
  }
  return log
 })
 for(const t of ['gate','barrier','stairs','aisle','clock','door']){
  const a=report.routes.filter(r=>r.id.startsWith(t)),bad=a.filter(r=>!r.ok)
  console.log(t,a.length,bad.length,bad.slice(0,7).map(r=>[r.id,...r.end]))
 }
 assert.ok(report.routes.every(r=>r.ok),'unreachable segment in check/'+ver+'.json')
 assert.ok(!report.errors.length&&!report.requests.length)
}finally{writeFileSync('check/'+ver+'.json',JSON.stringify(report,null,1));await b.close()}
