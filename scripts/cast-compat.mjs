import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'msedge',args:['--enable-gpu','--ignore-gpu-blocklist']})
try{
 const p=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,120))})
 await p.addInitScript(()=>{
   localStorage.setItem('mju-skin','student')
   localStorage.setItem('mju.world.1',JSON.stringify({balance:33,commons:{wear:[0,1,2],outfit:2},salt:99}))
 })
 await p.goto(pathToFileURL('dist/MJU-Life-World.html').href+'?qa=1',{timeout:93000,waitUntil:'domcontentloaded'})
 await p.waitForFunction(()=>window.qa?.life?.world&&document.querySelector('#loading').hidden,null,{timeout:100000})
 const result=await p.evaluate(()=>{
   const r=qa.walker,profile=qa.life.world.profile
   const initial=[r.skin,r.suit,profile.balance,profile.souvenirs]
   const count=()=>qa.scene.children.length
   function run(){
     for(const key of ['egg','mascot'])r.switchSkin(key)
     return count()
   }
   const warm=run()
   for(let i=0;i<30;i++)run()
   r.switchSkin('not-valid')
   return {initial,skin:r.skin,warm,final:count(),scooter:!!qa.scene.getObjectByName('校园电动车')}
 })
 console.log(result)
 assert.deepEqual(result.initial,['mascot',2,33,0])
 assert.equal(result.skin,'mascot')
 assert.equal(result.warm,result.final)
 assert.equal(result.scooter,false)
 await p.click('#walk-skin')
 await p.click('#cc-cast-egg');await p.click('#cc-use')
 assert.equal(await p.evaluate(()=>qa.walker.skin),'egg')
 await p.keyboard.press('m')
 await p.click('#wx-characters');await p.click('#cc-cast-mascot');await p.click('#cc-use')
 assert.equal(await p.evaluate(()=>qa.walker.skin),'mascot')
 assert.deepEqual(errors,[])
 console.log('PASS old save, stable object count, lazy scooter, hotbar and M shortcut')
}finally{await browser.close()}
