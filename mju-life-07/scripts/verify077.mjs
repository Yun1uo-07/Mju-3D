import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {writeFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'

const htmlPath=process.argv[2]||'dist/MJU-Life-rebuilt.html'
const ver=process.argv[3]||'verify077'
mkdirSync('preview-pages',{recursive:true})
mkdirSync('check',{recursive:true})

const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist']})
const report={html:htmlPath,errors:[],requests:[],views:[],routes:[]}
try{
 const p=await b.newPage({offline:true,viewport:{width:1320,height:760}})
 p.on('pageerror',e=>{console.log('PAGEERR:',e.message);report.errors.push(e.message)})
 p.on('console',e=>{
  if(e.text().endsWith('stairs done'))console.log(e.text())
  if(e.type()==='error'){report.errors.push(e.text().slice(0,230));console.log('CONSOLEERR:',report.errors.at(-1))}
 })
 p.on('request',e=>{if(/^https?:|^wss?:/.test(e.url()))report.requests.push(e.url())})
 const t=Date.now()
 await p.goto(pathToFileURL(htmlPath).href+'?qa=1',{timeout:120000,waitUntil:'domcontentloaded'})
 await p.waitForFunction(()=>window.qa,null,{timeout:120000})
 report.load=Date.now()-t
 await p.evaluate(()=>{let r=qa.renderer;r.setPixelRatio(1);r.setPixelRatio=()=>{};r.setSize(1320,760);document.body.classList.add('clean')})

 // Capture key 0.7.7 verification views + shots needed for plans076.py
 const shots=[
  ['court1',[366,38,236],[366,2,284]],
  ['court2',[360,38,120],[360,2,168]],
  ['arcade3',[265,6.5,62],[283,5.2,62]],
  ['trackOverview',[410,95,210],[518,1,210]],
  ['infoFront',[155,2.2,80],[166,3.2,68]],
  ['infoThrough',[169.5,1.85,73],[171.2,1.85,56]],
  ['infoLinkPlaza',[212,2.1,86],[215,2.4,69]],
  ['infoLinkWest',[216,2.2,80],[202,2.2,72]],
  ['infoLinkInside',[203,1.85,72.6],[226,1.85,66.2]],
 ]
 for(const [id,eye,target] of shots){
  const v={name:id,spawn:[eye[0],Math.max(0.2,eye[1]-1.59),eye[2]],pin:target,eye,look:target}
  await p.evaluate(v=>{qa.views.temp=v;qa.life.travel('temp')},v)
  if(!await p.evaluate(()=>qa.walker.first))await p.keyboard.press('v')
  await p.waitForTimeout(300)
  const data=await p.evaluate(v=>{
   const {renderer:r,camera:c,scene}=qa
   c.position.set(...v.eye);c.lookAt(...v.look);c.updateMatrixWorld()
   qa.cull?.(c,true,false,true)
   qa.garden.detail(c.position,c);qa.south?.detail(c.position,c)
   if(qa.render)qa.render();else r.render(scene,c)
   return {image:r.domElement.toDataURL('image/jpeg',.92).split(',')[1],draws:r.info.render.calls,faces:r.info.render.triangles}
  },v)
  writeFileSync('preview-pages/'+ver+'-'+id+'.jpg',Buffer.from(data.image,'base64'))
  report.views.push({id,faces:data.faces,draws:data.draws})
 }
 console.log('photos',report.views.length)

 report.metaSummary=await p.evaluate(()=>({
  buildings:qa.meta.buildings.length,
  rooms:qa.meta.indoor_rooms.length,
  unplaced1:(qa.meta.indoor_buildings['04001'].unplaced||[]).length,
  unplaced2:(qa.meta.indoor_buildings['04002'].unplaced||[]).length,
  unplaced3:(qa.meta.indoor_buildings['04003'].unplaced||[]).length,
 }))

 report.routes=await p.evaluate(()=>{
  const log=[], w=qa.walker, p=w.position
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
   log.push({id,a,b,end:p.toArray().map(x=>+x.toFixed(3)),delta:+delta.toFixed(3),peak:+peak.toFixed(3),
     ok:block?(delta>1.3&&delta<4.2):(delta<.15&&Math.abs(p.y-b[1])<.22&&peak<.25)})
  }

  // 1. Zhiqiang Track: two outer gates passable
  go('gateNorth',[444,.145,141.96],[469,.16,140.78])
  go('gateSouth',[444,.145,251.40],[469,.16,251.40])

  // 2. Zhiqiang Track: full 4-sided perimeter blocks crossing
  go('barrierWestNorth',[451.6,.15,147],[456,.15,147],true)
  go('barrierWestMid',[452.5,.15,200],[457.5,.15,200],true)
  go('barrierWestSouth',[452.5,.15,275],[457.5,.15,275],true)
  go('barrierSouth',[515,.15,303.8],[515,.15,298.8],true)
  go('barrierEast',[577.3,.15,210],[572.3,.15,210],true)
  go('barrierNorth',[515,.15,116.4],[515,.15,121.4],true)

  // 3. Teaching Bldg 1 & 2 cleared inner courtyards (walk across court walkways)
  go('court1Walk',[350,.18,281.0],[374,.18,281.0])
  go('court2Walk',[346,.18,167.8],[370,.18,167.8])

  // 4. Teaching Bldg 3 open connecting gallery (levels 1-6 north-south & level 1 east-west)
  for(let l=0;l<6;l++){
   const y=.24+l*3.3
   go('arcade3NS-'+(l+1),[278.0,y,50.5],[278.0,y,73.5])
  }
  go('arcade3EW-1',[272.5,.24,62.0],[283.5,.24,62.0])

  // 4b. Student Service Center (04060) ground breezeway (north-south & east-west) + Bldg 3 covered walkway
  const hm=Math.hypot(-.122,.993)
  const hall=(u,v,y=.15)=>[164+(u*.993-v*.122)/hm,y,70.27+(u*.122+v*.993)/hm]
  go('infoNS-East',hall(5.8,5.5,.15),hall(5.8,-12.5,.15))
  go('infoNS-West',hall(0.0,5.5,.15),hall(0.0,-28.5,.15))
  go('infoEW-Portico',hall(-12.5,-1.2,.15),hall(12.5,-1.2,.15))
  go('infoLinkWalk',[202.2,.22,72.85],[227.5,.24,67.75])
  go('infoLinkCross',[212.5,.10,75.2],[214.0,.10,64.8])

  // 5. Full teaching building regression (aisles, clock bridges, 7 stair cores, all doors)
  for(const [i,a,b] of [['1A',[348,.24,260.64],[387,.24,260.54]],['1B',[341,.24,308.13],[386,.24,307.91]],['2A',[328,.24,144.1],[378,.24,143.75]],['2B',[346,.24,191.38],[386,.24,191.1]],['3A',[235,.24,38.46],[320,.24,37.85]],['3B',[292,.24,85.42],[324,.24,85.19]]]){
   for(let l=0;l<6;l++){
    const raised=([x,y,z])=>[x,y+l*3.3,z]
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

 console.log('meta:',JSON.stringify(report.metaSummary))
 for(const t of ['gate','barrier','court','arcade','info','stairs','aisle','clock','door']){
  const a=report.routes.filter(r=>r.id.startsWith(t)),bad=a.filter(r=>!r.ok)
  console.log(t,a.length,'bad:',bad.length,bad.slice(0,5).map(r=>[r.id,r.delta,r.end]))
 }
 assert.ok(report.routes.every(r=>r.ok),'unreachable segment in check/'+ver+'.json')
 assert.ok(!report.errors.length&&!report.requests.length,'runtime errors or external requests')
}finally{
 writeFileSync('check/'+ver+'.json',JSON.stringify(report,null,1))
 await b.close()
}
