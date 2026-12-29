import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
const report={errors:[]}
const browser=await chromium.launch({channel:'msedge',args:['--enable-gpu','--ignore-gpu-blocklist']})
let p
async function page(mobile){
 const p=await browser.newPage({offline:true,viewport:mobile?{width:390,height:844}:{width:1360,height:768},isMobile:mobile,hasTouch:mobile})
 p.on('pageerror',e=>{console.log(e.stack.slice(0,400));report.errors.push(e.message)})
 await p.goto(pathToFileURL('dist/MJU-Life-World.html').href+'?qa')
 await p.waitForFunction(()=>window.qa?.life?.world&&document.getElementById('loading').hidden,null,{timeout:65000})
 await p.waitForTimeout(550)
 return p
}
const wait=ms=>p.waitForTimeout(ms)
const yaw=()=>p.evaluate(()=>qa.camera.rotation.y)
const snap=async name=>{await wait(290);await p.screenshot({path:'check/look-'+name+'.jpg',quality:89,scale:'css'})}
const click=id=>p.locator(id).click({timeout:4500})
const key=k=>p.keyboard.press(k)
const lock=()=>p.evaluate(()=>!!document.pointerLockElement)
async function camera(){
 await click('#world-phone')
 await click('[data-wxtab=camera]')
}
try{
 p=await page(false)
 const a=await yaw()
 await p.mouse.click(646,366);await wait(390)
 report.lock=await lock()
 console.log('lock',report.lock)
 await p.mouse.move(790,402,{steps:7});await wait(330)
 report.dx=Math.abs(await yaw()-a)
 console.log('move',report.dx)
 await snap('desktop')
 assert(report.lock&&report.dx>.07)
 await key('m');await wait(360)
 assert(!await lock())
 await click('[data-wxtab=camera]')
 await snap('panel')
 await p.locator('[data-sensitivity=mouse]').press('Home')
 await click('#look-click');await click('#close-life')
 await p.mouse.click(688,392);await wait(300)
 assert(!await lock())
 const b=await yaw()
 await p.mouse.move(600,438);await p.mouse.down();await p.mouse.move(733,436,{steps:5});await p.mouse.up();await wait(300)
 assert(Math.abs(await yaw()-b)>.09)
 await key('l');await wait(380);assert(await lock())
 await key('Escape');await wait(480)
 report.esc=await p.evaluate(()=>qa.walker.active&&!document.pointerLockElement)
 console.log('escape',report.esc)
 assert(report.esc)
 await p.reload()
 await p.waitForFunction(()=>window.qa?.life?.world&&!document.querySelector('#loading:not([hidden])'),null,{timeout:65000})
 const settings=await p.evaluate(()=>qa.walker.viewInput.settings)
 assert.equal(settings.mouse,35);assert.equal(settings.click,false)
 await camera();await click('#wx-defaults');await click('#close-life')
 await p.evaluate(()=>qa.life.travel('xb2'))
 await key('f');await wait(260)
 assert(await p.evaluate(()=>qa.walker.riding))
 const initial=await p.evaluate(()=>qa.walker.heading)
 await p.mouse.move(650,380);await p.mouse.down();await p.mouse.move(500,386);await p.mouse.up();await wait(250)
 assert(Math.abs(await yaw()-initial)>.2)
 assert(Math.abs(await p.evaluate(()=>qa.walker.heading)-initial)<.01)
 await key('x');await wait(180);assert(Math.abs(await yaw()-initial)<.01)
 await p.close()
 p=await page(true)
 await camera();await snap('touch-panel')
 await click('#close-life')
 const c=await p.context().newCDPSession(p)
 const finger=(id,x,y)=>({id,x,y})
 const touch=(type,...touchPoints)=>c.send('Input.dispatchTouchEvent',{type,touchPoints})
 const rect=await p.locator('#stick-base').boundingBox()
 const x=rect.x+rect.width*.5,y=rect.y+rect.height*.5
 const start=await p.evaluate(()=>({yaw:qa.camera.rotation.y,pos:qa.walker.position.toArray()}))
 await touch('touchStart',finger(1,x,y));await touch('touchMove',finger(1,x,y-39))
 await touch('touchStart',finger(1,x,y-39),finger(2,300,380))
 for(let i=1;i<=6;i++)await touch('touchMove',finger(1,x,y-39),finger(2,300-i*19,380+i))
 await wait(440);await snap('touch')
 await touch('touchEnd');await wait(230)
 const end=await p.evaluate(()=>({yaw:qa.camera.rotation.y,pos:qa.walker.position.toArray()}))
 report.touch=[end.yaw-start.yaw,Math.hypot(...start.pos.map((x,i)=>x-end.pos[i]))]
 console.log('touch',report.touch)
 assert(report.touch[0]>.5&&report.touch[1]>.1)
 assert(!await lock());assert.deepEqual(report.errors,[])
 report.passed=true
} catch(e){if(p&&!p.isClosed())await snap('fail');throw e}
finally{writeFileSync('check/look.json',JSON.stringify(report,null,2));await browser.close()}
