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
 const first=(x,y,z)=>[332+(1.6*(4.31-x)+12.1*z)/Math.hypot(1.6,12.1),y,204.3+(12.1*(4.31-x)-1.6*z)/Math.hypot(1.6,12.1)]
 const pts=[
  ['entryNight','04015',[389.3,2.189,-54.575],[399.79,2.605,-52.64],'night'],
  ['entryWest','04015',[388.772,2.17,-52.72],[400.16,2.735,-52.716]],
  ['corner','04015',[393.724,3.28,-37],[397.072,3.82,-55.15]],
  ['market','pic302',[394.58,2.42,-47.24],[385.61,3.09,-52.98],'night'],
  ['shopDay','pic302',[394.4,2.57,-53],[385.48,2.86,-52.18]],
  ['entry12','pic301',first(-.68,2.034,-1.825),first(-.06,3.462,8.61)],
  ['landing12','pic301',first(.46,3.654,10.643),first(.61,4.65,5.18)],
  ['court','pic303',[451.26,2.48,337.84],[466.62,2.13,327.63]],
  ['courtIn','pic303',[468.83,2.266,320.15],[465.23,2.268,333.16]],
  ['courtN','pic304',[445.82,2.096,121.4],[473.74,2.347,107.4]],
  ['courtA','pic304',[531,90,177],[534,0,88]],
  ['deck','zhishan',[-138.46,1.976,44.782],[-133.46,3.983,-8.31]],
  ['bridge','zhishan',[-102.5,9.21,21.88],[-136.975,2.69,-25.14]],
  ['rise','zhishan',[-97,15,-61],[-143,1.976,-52]],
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
