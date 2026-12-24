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
 for(const key of process.argv.slice(3)){
   const k=key.split('-')[0]
   await p.evaluate(([k,night])=>{qa.life.travel(k); document.querySelector('[data-time="'+(night?'night':'day')+'"]').click()},[k,key.endsWith('n')])
   if(!await p.evaluate(()=>qa.walker.first))await p.keyboard.press('v')
   const data=await p.evaluate(async id=>{
     await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(ok))))
     const {camera:c,scene,views,renderer:r}=qa
     const {pin:[x,y,z]}=views[id]
     const origin=c.position.clone()
     c.lookAt(x,y,z)
     r.render(scene,c)
     return r.domElement.toDataURL('image/jpeg',.95).split(',')[1]
   },k)
   writeFileSync('preview-pages/'+ver+'-'+key+'.jpg',Buffer.from(data,'base64'))
   console.log(key)
 }
}finally{await b.close()}
