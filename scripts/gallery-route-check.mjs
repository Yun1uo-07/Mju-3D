import {chromium} from 'playwright-core'
import {writeFileSync,mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

const phone=process.argv.includes('--phone')
const browser=await chromium.launch({channel:'msedge',args:['--enable-gpu','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']})
const errors=[]
const prefix='check/gallery-'+(phone?'phone':'desktop')
mkdirSync('check',{recursive:true})
try{
 const page=await browser.newPage({offline:true,hasTouch:phone,isMobile:phone,viewport:phone?{width:390,height:844}:{width:1280,height:720}})
 page.on('pageerror',e=>errors.push(e.message))
 page.on('request',r=>{if(/^https?:|^wss?:/.test(r.url()))errors.push(r.url())})
 // Exercise the same local shortcut as a double-click. Enable inspection
 // only for this test run, before main.js sees the document URL.
 await page.addInitScript(()=>{
   if(location.pathname.endsWith('MJU-Life-World.html'))history.replaceState(null,'','?qa=1'+location.hash)
 })
 await page.goto(pathToFileURL('dist/1B到二教.html').href,{waitUntil:'commit',timeout:90000})
 await page.waitForFunction(()=>window.qa?.walker&&document.querySelector('#loading').hidden,null,{timeout:110000})
 const first=await page.evaluate(()=>[location.hash,qa.walker.active,qa.walker.first,document.querySelector('#guide').hidden])
 assert.deepEqual(first,['#walk1B',true,true,false])
 // Mobile streams the field GLBs after the base model is ready.
 await page.waitForFunction(()=>['pic115_0','pic115_1','pic301','pic214'].every(qa.field.has),null,{timeout:60000})
 const capture=async id=>{
   const data=await page.evaluate(async()=>{
     await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))
     qa.render()
     return qa.renderer.domElement.toDataURL('image/jpeg',.95).split(',')[1]
   })
   writeFileSync(prefix+'-'+id+'.jpg',Buffer.from(data,'base64'))
 }
 await capture('walk1B')
 const results=await page.evaluate(()=>{
   const {walker:w,scene,life,filterModels}=qa,g=document.getElementById('guide')
   function guide(){
     g.click()
     let n=0,delta=0
     while(g.classList.contains('active')&&n<1720){
       const last=w.position.y
       w.step(.04);n++
       delta=Math.max(delta,Math.abs(w.position.y-last))
     }
     return {steps:n,end:w.position.toArray(),delta}
   }
   const walk=guide(),stairs=[],decks=[],cross=[]
   for(const id of ['pic301','pic214']){
     life.travel(id)
     stairs.push({id,up:guide(),down:guide()})
   }
   scene.traverse(o=>{if(o.userData.galleryDeck)decks.push(o)})
   function shown(y){
     w.position.set(334.6,y,229.4);filterModels()
     return decks.filter(o=>o.visible).length
   }
   const levels=[shown(.66),shown(3.54),shown(.66)]
   function sample(x,h,z,dx,dz,n){
     for(let i=0;i<n;i++){
       const [y,m,blocked]=w.inspectPath(x,h,z,dx,dz,.1)
       if(y==null||Math.abs(y-h)>.2||blocked)cross.push([x,z,y,h,m,!!blocked])
       h=y??h
       x+=dx;z+=dz
     }
   }
   for(const sign of [-1,1])sample(335-sign*10,.15,226.25,sign*.1,0,200)
   sample(334.3,.66,226.19,-.1,0,80)
   sample(338.4,.24,277.8,0,.1,86) // Behind the red exhibit
   sample(327.95,.24,298.1,.01875,-.0982,80) // Leave the 1B stair hall
   const bench=w.inspectPath(336.98,.66,232.4,1,0,.1)[2]
   const newStair=scene.getObjectByName('2C · 右侧首跑与采光口')
   const treadCount=newStair?.getObjectByName('GalleryStone-solid')?.geometry.index.count/36
   return {walk,stairs,levels,count:decks.length,cross,bench,treadCount}
 })
 for(const id of ['walk1W','walk3C','walk2C']){
   await page.evaluate(id=>{
     document.getElementById('book').click()
     const menu=document.getElementById('quarters')
     menu.value=id
     if(menu.value!==id)throw Error('实拍机位缺失 '+id)
     menu.dispatchEvent(new Event('change'))
   },id)
   await capture(id)
 }
 writeFileSync(prefix+'.json',JSON.stringify({results,errors},null,2))
 const {walk,stairs,levels,count,cross,bench,treadCount}=results
 console.log(prefix,JSON.stringify({...results,cross:cross.slice(0,3)}))
 assert.deepEqual(errors,[])
 assert.ok(walk.steps>0&&walk.steps<1720&&Math.hypot(walk.end[0]-328,walk.end[2]-185)<.13&&walk.delta<.2)
 for(const {up,down} of stairs){
   assert.ok(up.steps<1720&&up.end[1]>6.8&&up.delta<.39)
   assert.ok(down.steps<1720&&down.end[1]<.5&&down.delta<.39)
 }
 assert.ok(count>=2)
 assert.deepEqual(levels,[0,count,0])
 assert.equal(cross.length,0)
 assert.equal(bench,true)
 assert.equal(treadCount,13)
}finally{await browser.close()}
