import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling']})
const mode=process.argv[2]||'before'
const r={mode,requests:[],errors:[],images:[],spots:[]}
try{
 const p=await b.newPage({offline:true,viewport:{width:1440,height:864}})
 p.on('pageerror',e=>{console.error(e);r.errors.push(String(e))})
 p.on('request',e=>{if(/^http/.test(e.url()))r.requests.push(e.url())})
 p.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,700));r.errors.push(m.text().slice(0,400))}})
 const t=Date.now()
 await p.goto(pathToFileURL('dist/MJU-Life.html').href+'?qa=1',{timeout:100000,waitUntil:'domcontentloaded'})
 await p.waitForFunction(()=>window.qa||document.getElementById('loading-text').textContent.includes('失败'),null,{timeout:110000})
 r.load=Date.now()-t;console.log('loaded',r.load)
 await p.evaluate(()=>{let r=qa.renderer;r.setPixelRatio(1);r.setPixelRatio=()=>{};r.setSize(1440,864);document.body.classList.add('clean')})
 async function shot(name){
   await p.waitForTimeout(name==='hello'?490:320);await p.screenshot({path:'preview-pages/'+mode+'-'+name+'.jpg',quality:96})
   r.images.push(name);console.log(name)
 }
 assert.equal(await p.evaluate(()=>qa.walker.skin),'mascot')
 await shot('start');await p.keyboard.press('g');await shot('hello')
 assert.ok(await p.evaluate(()=>qa.walker.greeting&&qa.scene.getObjectByName('Mango').isSkinnedMesh))
 await p.keyboard.press('b');await shot('student');assert.equal(await p.evaluate(()=>qa.walker.skin),'student');await p.keyboard.press('b')
 await p.keyboard.press('f');await shot('bike')
 assert.ok(await p.evaluate(()=>qa.walker.riding&&qa.walker.skin==='mascot'))
 await p.keyboard.press('b')
 assert.ok(await p.evaluate(()=>qa.walker.riding&&qa.walker.skin==='student'))
 await p.keyboard.press('b')
 await p.keyboard.press('f')
 await p.evaluate(()=>{document.body.classList.remove('clean');qa.life.journal()})
 await p.click('#skin');assert.equal(await p.evaluate(()=>qa.walker.skin),'student')
 await p.keyboard.press('j');await p.click('#skin')
 await p.keyboard.press('j');await p.locator('#quarters').selectOption('pic121')
 assert.equal(await p.evaluate(()=>qa.walker.origin),'pic121')
 await p.keyboard.press('j');assert.ok((await p.locator('#hallVisit').textContent()).includes('立德4'))
 await p.click('#hallVisit')
 assert.ok(await p.evaluate(()=>qa.walker.first&&qa.walker.origin==='lobby04017'))
 await p.evaluate(()=>document.body.classList.add('clean'))
 r.controls=['skin','ride-switch','wave','menu-swap','photo-jump','lobby-link']
 const lib=(u,v)=>[.829038*u-.559193*v,-.559193*u-.829038*v]
 const locs={
  hall:[lib(-31,-56),lib(-51.86,-56)],chem:[[-50.4,503],[-38,482]],chem2:[[-11,435],[-22,455]],
  biz:[[-256,326],[-256,305]],lib:[lib(-10.5,15),lib(-10.5,31)],ld:[[548.5,-60],[548.6,-47]],meal:[[-91,-228],[-103.48,-247.64]]
 }
 const spots=mode==='before'?Object.keys(locs):await p.evaluate(()=>Object.keys(qa.views).filter(k=>k.startsWith('pic')))
 for(const key of spots){
   const info=await p.evaluate(([k,pt])=>{
     if(pt){const [[x,z],[u,v]]=pt;qa.views[k]={name:k,eye:[x,4,z],look:[u,2,v],spawn:[x,.16,z],pin:[u,3,v],path:[x,.16,z]}}
     qa.life.travel(k);return [k,qa.walker.position.toArray(),qa.walker.skin]
   },[key,mode==='before'?locs[key]:null])
   r.spots.push(info)
   assert.ok(info[1].every(Number.isFinite)&&info[2]==='mascot')
   if(mode!=='before')await shot(key+'-player')
   if(!await p.evaluate(()=>qa.walker.first))await p.keyboard.press('v')
   await p.mouse.move(800,450);await p.mouse.down();await p.mouse.move(800,403);await p.mouse.up()
   await shot(key)
   if(["pic302","pic122","pic120","pic214","pic216","pic201","pic226","pic227","pic229","pic235","pic233","pic239","pic225","pic115_1","pic234","pic221","pic222"].includes(key)){
     await p.evaluate(()=>document.querySelector('[data-time="night"]').click());await shot(key+'-night')
     await p.evaluate(()=>document.querySelector('[data-time="day"]').click())
   }
 }
 if(mode!=='before')assert.equal(r.spots.length,36)
 if(r.errors.length||r.requests.length)throw Error('page errors')
}finally{
 writeFileSync('check/'+mode+'-photos.json',JSON.stringify(r,null,2))
 await b.close()
}
