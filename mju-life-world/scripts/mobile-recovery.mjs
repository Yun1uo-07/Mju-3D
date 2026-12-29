// Run the production host on loopback. Stop partway through one response,
// keep the socket open and require the real client to time out and resume it.
import {chromium} from 'playwright-core'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {once} from 'node:events'
mkdirSync('check',{recursive:true})
const require=createRequire(import.meta.url),{createRoom}=require('../room.cjs')
const room=createRoom()
await once(room.server,'listening')
const {server}=room,[original]=server.listeners('request')
const file=require('../dist/manifest.json')['campus_exterior.glb']
const data=readFileSync('dist/web/'+file)
const report={size:data.length,requests:[],zones:[],errors:[],external:[]}
const cut=768*1024
server.off('request',original)
server.on('request',(req,res)=>{
 if(req.url.endsWith(file)&&report.unavailable===undefined){
   report.requests.push(req.headers.range||'full')
   if(report.requests.length===1){
     res.writeHead(200,{'Content-Length':data.length,'Content-Type':'application/octet-stream'})
     res.write(data.subarray(0,cut))
     return
   }
   res.on('finish',()=>report.status=res.statusCode)
 }
 original(req,res)
})
let browser
try{
 browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist']})
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2})
 const url=room.urls()[0]
 p.on('pageerror',e=>report.errors.push(e.message))
 p.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(url))report.external.push('unexpected')})
 await p.addInitScript(()=>{
   history.replaceState(null,'',location.pathname+'?qa=1')
   window.bootMessages=[]
   new MutationObserver(()=>{
     const message=document.querySelector('#loading-detail')?.textContent
     if(message&&message!==bootMessages.at(-1))bootMessages.push(message)
   }).observe(document,{subtree:true,childList:true})
   // Old embedded WebViews can lack the browser gzip decoder.
   Object.defineProperty(AbortSignal,'timeout',{value:undefined})
   Object.defineProperty(window,'DecompressionStream',{value:undefined})
 })
 await p.goto(url,{waitUntil:'domcontentloaded',timeout:90000})
 await p.waitForFunction(()=>document.getElementById('loading-progress').value>500000)
 await p.waitForTimeout(3500)
 const shot=id=>p.screenshot({path:'check/mobile-'+id+'.jpg',quality:88,scale:'css'})
 await shot('loading')
 await p.waitForFunction(()=>window.qa?.life?.game?.me&&document.getElementById('loading').hidden,null,{timeout:70000})
 report.messages=await p.evaluate(()=>bootMessages)
 assert(report.messages.some(m=>m.includes('续传')))
 assert.deepEqual(report.requests,['full','bytes='+cut+'-'])
 assert.equal(report.status,206)
 const routes=['pic239','pic102','trackGate','pic301','pic221','pic122','pic121','pic233','pic238']
 for(const id of routes){
   await p.evaluate(k=>qa.life.travel(k),id)
   await p.waitForFunction(k=>qa.field.areas.find(z=>z.keys.includes(k)).loaded&&!qa.field.waiting(qa.walker.position),id,{timeout:30000})
   await p.waitForTimeout(400)
   const entry=await p.evaluate(k=>{
     const target=qa.scene.getObjectByName(k)
     let count=0
     target?.traverse(m=>{if(m.isMesh)count++})
     const {x,z}=qa.walker.position
     return {id:k,visible:!!target?.visible,meshes:count,ground:qa.walker.groundAt(qa.walker.position),x,z}
   },id)
   report.zones.push(entry)
   console.log(id,entry.meshes,entry.visible,entry.ground)
   assert(entry.meshes>0&&entry.visible&&Number.isFinite(entry.ground))
   if(['pic301','pic122','trackGate'].includes(id))await shot(id)
 }
 assert(await p.evaluate(()=>!qa.renderer.getContext().isContextLost()&&qa.field.areas.length===9&&qa.field.areas.every(z=>z.loaded)))
 assert.deepEqual(report.errors,[])
 assert.deepEqual(report.external,[])
 // Fail the small index three times. The user must be able to retry in
 // place without requesting a new invitation or clearing browser storage.
 await p.close()
 const retry=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
 const meta=JSON.parse(readFileSync('dist/manifest.json'))['campus_meta.json']
 report.unavailable=0
 await retry.route('**/'+meta,route=>{
   if(report.unavailable<3){
     report.unavailable++
     return route.fulfill({status:503,body:''})
   }
   return route.continue()
 })
 await retry.goto(url,{waitUntil:'domcontentloaded'})
 await retry.locator('#loading-retry').waitFor({state:'visible',timeout:13000})
 assert.equal(report.unavailable,3)
 assert.match(await retry.locator('#loading-text').textContent(),/连接中断/)
 await retry.screenshot({path:'check/mobile-interrupted.jpg',quality:86,scale:'css'})
 await retry.locator('#loading-retry').tap()
 await retry.waitForFunction(()=>document.querySelector('#loading')?.hidden,null,{timeout:75000})
 assert.equal(retry.url(),url)
 report.manualRetry=true
 report.passed=true
 console.log('PASS',report.requests,report.status)
}finally{
 writeFileSync('check/mobile-recovery.json',JSON.stringify(report,null,2))
 await browser?.close()
 server.close()
}
