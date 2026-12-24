import {chromium} from 'playwright-core'
import {writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const log={routes:[],errors:[],requests:[]}
const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist']})
try{
 const p=await b.newPage({offline:true,viewport:{width:1090,height:674}})
 p.on('pageerror',e=>log.errors.push(e.message))
 p.on('request',r=>{if(/^https?:|^wss?:/.test(r.url()))log.requests.push(r.url())})
 await p.goto(pathToFileURL('dist/MJU-Life.html').href+'?qa=1',{timeout:100000,waitUntil:'domcontentloaded'})
 await p.waitForFunction(()=>window.qa,null,{timeout:125000})


 await p.evaluate(()=>{qa.life.journal()})
 await p.selectOption('#quarters','pic302')
 await p.waitForTimeout(530)
 const route=await p.evaluate(()=>{
  const w=qa.walker,g=document.getElementById('guide')
  const [x,y,u,v]=qa.meta.quarters['04015'].door
  const path=[],start=w.position.toArray()
  g.click();let n=0,maxStep=0
  while(!g.hidden&&g.classList.contains('active')&&n++<240){
    const h=w.position.y;w.step(.05)
    maxStep=Math.max(maxStep,Math.abs(w.position.y-h))
    if(n%10===0)path.push(w.position.toArray())
  }
  const end=w.position.toArray()
  return {id:'shopToHall',start,end,n,maxStep,path,ok:g.hidden&&n<240&&Math.abs(end[2]+y)<.13&&Math.abs(end[0]-x-1.17)<.13&&maxStep<.22}
 })
 log.routes.push(route);console.log(route.id,route.ok,route.end,route.maxStep)
 await p.waitForTimeout(330)
 await p.screenshot({path:'preview-pages/update-return.jpg',quality:94})
 const tests=[
   ['southGate',[502.08,.18,335],[502.08,.18,328],false],
   ['southNet',[498.33,.18,335],[498.33,.18,328],true],
   ['northGate',[455,.18,85.85],[462,.18,85.85],false],
   ['northNet',[454,.18,79.51],[461,.18,79.51],true],
   ['shop',[390,.19,-52.73],[385.27,.19,-52.73],false]
 ]
 for(const [id,spawn,pin,block]of tests){
  const result=await p.evaluate(({id,spawn,pin,block})=>{
   qa.views[id]={name:id,spawn,pin,path:spawn,look:pin,eye:spawn}
   qa.life.travel(id)
   const w=qa.walker
   window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW'}))
   const d=Math.hypot(spawn[0]-pin[0],spawn[2]-pin[2])
   for(let i=0;i<Math.round(d/.0935);i++)w.step(.05)
   window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW'}))
   const end=w.position.toArray()
   const err=Math.hypot(end[0]-pin[0],end[2]-pin[2])
   return {id,end,err,ok:block?(err>d*.4&&err<d-.4):err<.115}
  },{id,spawn,pin,block})
  log.routes.push(result);console.log(result.id,result.ok,result.end)
 }
 assert.ok(log.routes.every(r=>r.ok)&&!log.errors.length&&!log.requests.length)
}finally{writeFileSync('check/return.json',JSON.stringify(log,null,2));await b.close()}
