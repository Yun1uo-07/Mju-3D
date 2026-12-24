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

 const tx=9.3/Math.hypot(9.3,10.3),tz=10.3/Math.hypot(9.3,10.3)
 function site(x,z,nx,nz){const m=Math.hypot(nx,nz)
  return (u,v,y=.19)=>[x+(u*nz+v*nx)/m,y,z+(-u*nx+v*nz)/m]
 }
 const stair=site(281.5+tx*4.31,106.7+tz*4.31,tz,-tx)
 const hall=site(164,70.27,-.122,.993), c3=site(242.46,84.42,-.448,.894), c2=site(318.13,175.29,-.939,.343)
 const paths=[
  ...[c2,c3].flatMap((make,i)=>[-1,1].flatMap(side=>[-1,1].map(dir=>{
    const a=make(side*4.65,-1.48,.444), b=make(side*10.51,-1.48,.286)
    return ['through'+(i+2)+(side<0?'L':'R')+(dir<0?'In':'Out'),...(dir<0?[b,a]:[a,b]),.42]
  }))),
  ['upper12',site(332+1.6*4.31/Math.hypot(1.6,12.1),204.3+12.1*4.31/Math.hypot(1.6,12.1),12.1,-1.6)(0,1.81,6.878),[335.78,6.878,220.36],6.82],
  ['stair',stair(-1.025,4.87,.45),stair(-1.025,10.14),1.99],
  ['upTurn',stair(0,1.81,6.878),stair(-11,1.81,6.878),6.82],
  ['toShore',[355,.17,425.8],[355,.17,429.51],.21],
  ['offShore',[355,.22,429.51],[355,.17,425.8],.21],
  ['hall',hall(-7.89,-.8,.693),hall(7.89,-.8),.65],
  ['hallFront',hall(0,6),hall(0,-2.5),.65],
  ['c3',c3(-7.61,-1,.442),c3(7.61,-1),.42],
  ['c2',c2(-7.61,-1,.442),c2(7.61,-1),.42],
  ['clock', [356,.14,324.6],[386,.14,324.6],.115],
  ['upperClock',[376.7,6.9,319.6],[376.7,6.9,328.51],6.82],
  ['slope12',[332.32,.262,205.72],[334.51,.263,247.33],.64],
  ['slope23',[282.47,.26,107.91],[308.22,.26,141.32],.71],
  ['cross12',[325,.15,225],[345,.15,225],.64],
  ['cross23',[282.6,.15,131.56],[303.2,.15,114.7],.69],
 ]
 for(const key of ['pic214','pic301']){
 await p.evaluate(k=>{qa.life.travel(k);document.body.classList.add('clean')},key)
 for(const back of [false,true]){
   const result=await p.evaluate(([back,key])=>{
     const w=qa.walker,p=w.position,guide=document.getElementById('guide')
     const t=qa.views[key],goal=back?t.spawn:t.stairPath.at(-1)
     let step=0,n=0,max=p.y,min=p.y
     const samples=[]
     guide.click()
     while(guide.classList.contains('active')&&n++<640){
       const y=p.y;w.step(.04)
       min=Math.min(min,p.y);max=Math.max(max,p.y);step=Math.max(step,Math.abs(p.y-y))
       if(n%10===0||n===1)samples.push(p.toArray().map(v=>+v.toFixed(3)))
     }
     const dist=Math.hypot(goal[0]-p.x,goal[2]-p.z)
     return {id:key==='pic301'?(back?'down12':'spawn301'):(back?'down':'spawn214'),n,dist,step,min,max,end:p.toArray(),samples,ok:dist<.14&&max>6.83&&min<.49&&step<=.21&&(back?p.y<.49:p.y>6.83)}
   },[back,key])
   log.routes.push(result);console.log(result.id,result.ok,result.n,result.step,result.end)
   await p.waitForTimeout(280)
   await p.screenshot({path:'preview-pages/walk-'+result.id+'.jpg',quality:94})
   if(!result.ok)await p.evaluate(k=>qa.life.travel(k),key)
 }
 }
 for(const [id,spawn,pin,minPeak] of paths){
  const result=await p.evaluate(({id,spawn,pin,minPeak})=>{
    {
     qa.views[id]={name:id,spawn,pin,eye:spawn,look:pin,path:spawn};qa.life.travel(id)
    }
    const w=qa.walker,p=w.position
    const length=Math.hypot(pin[0]-spawn[0],pin[2]-spawn[2])
    const heights=[p.y]
    const event=t=>window.dispatchEvent(new KeyboardEvent(t,{code:'KeyW'}))
    event('keydown')
    let step=0
    for(let i=0;i<Math.ceil(length/.0935);i++){
      const y=p.y;w.step(.05);heights.push(p.y);step=Math.max(step,Math.abs(y-p.y))
    }
    event('keyup')
    const dist=Math.hypot(pin[0]-p.x,pin[2]-p.z),top=Math.max(...heights),low=Math.min(...heights)
    return {id,dist,top,low,end:p.toArray(),step,ok:dist<.13&&top>=minPeak&&low>=(id.endsWith('Shore')?.034:.08)&&step<(id.endsWith('Shore')?.04:.31)&&(!id.startsWith('slope')||top-low>.33)&&(id!=='stair'||p.y>1.99)&&(id!=='down'||p.y<.3)}
  },{id,spawn,pin,minPeak})
  log.routes.push(result);console.log(id,result.ok,result.top.toFixed(3),result.low.toFixed(3),result.step.toFixed(3),result.end.map(x=>+x.toFixed(3)))
 }
 assert.ok(log.routes.every(r=>r.ok)&&!log.errors.length&&!log.requests.length)
}finally{writeFileSync('check/levels.json',JSON.stringify(log,null,2));await b.close()}
