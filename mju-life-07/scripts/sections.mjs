import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling']})
const ver=process.argv[2]||'check'
try{
 const p=await b.newPage({offline:true,viewport:{width:1024,height:600}})
 p.on('pageerror',console.error)
 await p.goto(pathToFileURL('dist/MJU-Life.html').href+'?qa=1',{timeout:110000,waitUntil:'domcontentloaded'})
 await p.waitForFunction(()=>window.qa||document.getElementById('loading-text').textContent.includes('失败'),null,{timeout:120000})
 await p.evaluate(()=>{let r=qa.renderer;r.setPixelRatio(1);r.setPixelRatio=()=>{};r.setSize(1024,600);document.body.classList.add('clean')})
 const dx=9.3/Math.hypot(9.3,10.3),dz=10.3/Math.hypot(9.3,10.3)
 const step=(a,y,z)=>[281.5+dx*(4.31-a)+dz*z,y,106.7+dz*(4.31-a)-dx*z]
 const pts=[
  ['shore','riverEast',[367,42,464],[361,.16,432]],
  ['along','riverEast',[371,1.82,433.14],[387,1.44,434.52]],
  ['clock','pic204',[354.1,3,324.22],[376.6,8.33,323.96]],
  ['clockHigh','pic204',[351.3,10.26,325.05],[377,9.72,323.98]],
  ['entry','pic214',step(-.28,1.982,-1.665),step(-.42,3.605,7.55)],
  ['landing','pic214',step(.46,3.614,10.646),step(.61,4.564,5.176)],
  ['middle','pic214',step(-.881,5.09,4.638),step(.242,5.74,9.342)],
  ['top','pic214',step(1.04,6.927,10.482),step(.92,7.628,3.16)],
  ['desk','pic221',[155.79,2.37,70.62],[173.25,2.46,71.12]],
  ['porch','pic221',[152.23,2.19,75.93],[167.02,3.63,69.16]],
  ['threeC','pic201',[234.81,1.88,81.95],[244.77,1.91,84.19]],
  ['twoC','pic216',[318.32,1.93,181.82],[321.02,1.83,170.28]],
  ['incline','pic115_1',[285.47,1.23,111.1],[301.87,1.47,131.66]],
  ['incline12','pic115_0',[332.67,1.04,209.87],[334.72,1.58,232]],
  ['arcade','pic115_1',[276.53,2.13,139.15],[292.9,3.98,120.44]],
  ['library','pic225',[-5.01,2.33,14.49],[-17.72,7.36,-11.08],'night'],
 ]
 for(const [key,id,eye,target,time] of pts){
   await p.evaluate(([id,t])=>{qa.life.travel(id);document.querySelector('[data-time="'+t+'"]').click()},[id,time||'day'])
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
}finally{await b.close()}
