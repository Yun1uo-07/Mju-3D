import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {writeFileSync,readFileSync} from 'node:fs'
const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling']})
const ver=process.argv[2]||'check'
try{
 const p=await b.newPage({offline:true,viewport:{width:1024,height:600}})
 p.on('pageerror',console.error)
 await p.goto(pathToFileURL('dist/MJU-Life.html').href+'?qa=1',{timeout:110000,waitUntil:'domcontentloaded'})
 await p.waitForFunction(()=>window.qa||document.getElementById('loading-text').textContent.includes('失败'),null,{timeout:120000})
 await p.evaluate(()=>{let r=qa.renderer;r.setPixelRatio(1);r.setPixelRatio=()=>{};r.setSize(1024,600);document.body.classList.add('clean')})
 const pts=[
 ['down',[-153.7,2.86,-125.7],[-144.22,1.85,-158]],
 ['turn',[-141.71,1.83,-159.76],[-162.42,3.1,-170]],
 ['head',[-148.241,1.874,-147.77],[-134.45,1.64,-174.37]],
 ['cross',[-126.47,2.63,-185],[-147.64,1.77,-148.63]],
 ['above',[-139,77,-126],[-140,.2,-170]],
 ['other',[-138.07,2.61,42.11],[-148.977,1.545,74.31]],
 ['bank',[-115,5,-134],[-147,2,-166]]
 ]
 for(const [id,x,z,nx,nz] of [['3C',242.46,84.42,-.448,.894],['2C',318.13,175.29,-.939,.343]]){
  const rel=(a,y,c)=>[x+a*nz+c*nx,y,z-a*nx+c*nz]
  pts.push([id+'-side',rel(-2.3,1.91,1.5),rel(6.75,1.83,-2.62)])
 }
 const walls=JSON.parse(readFileSync('check/blank.json','utf8'))
 for(const i of [0,18,63,149,197,216,301,328,330,343,344,346,347,348,349,350,360,363,367,391,431,444,453,457,469]){
  const {a,b,N,y0,y1}=walls[i],x=(a[0]+b[0])*.5,z=(a[1]+b[1])*.5
  const back=Math.min(19,Math.max(10,(y1-y0)*.7)),h=Math.max(2.12,y0+.97)
  pts.push(['wall'+i,[x+N[0]*back+N[1]*3,h,z+N[1]*back-N[0]*3],[x,Math.min(y0+5,(y1+y0)/2),z]])
 }
 for(const [key,eye,target] of pts){
   await p.evaluate(([eye,target])=>{
    qa.views.temp={name:'test',spawn:[eye[0],.42,eye[2]],pin:target,path:eye,eye,look:target}
    qa.life.travel('temp')
   },[eye,target])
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
 for(const id of ['gate','furong','gallery','clock','boxue','boardwalk','field','04047','mingda','pic302','pic303','pic304','pic301','pic201','pic216','pic204','pic231']){
  await p.evaluate(id=>qa.life.travel(id),id)
  if(!await p.evaluate(()=>qa.walker.first))await p.keyboard.press('v')
  await p.waitForTimeout(320)
  await p.screenshot({path:'preview-pages/'+ver+'-'+id+'.jpg',quality:94})
 }
 const res=await p.evaluate(()=>{
  const w=qa.walker
  const route=[]
  for(const [a,b] of [[[-152.92,.53,-134.56],[-138,.125,-169]], [[-138,.125,-169],[-124,.125,-179]], [[-136.9,.53,40.4],[-147,.125,69]]]){
   for(const [spawn,pin] of [[a,b],[b,a]]){
    qa.views.testRide={name:'route',spawn,pin,eye:spawn,look:pin}
    qa.life.travel('testRide')
    if(!w.riding)w.toggleRide()
    const start=w.position.clone()
    let maxStep=0,limit=0,err=100
    window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW'}))
    while(limit++<180&&err>.5){
     const y=w.position.y;w.step(.04);maxStep=Math.max(maxStep,Math.abs(y-w.position.y))
     err=Math.hypot(w.position.x-pin[0],w.position.z-pin[2])
    }
    window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW'}))
    route.push({start:start.toArray(),end:w.position.toArray(),maxStep,err,ok:err<=.5&&maxStep<.09&&w.riding})
    if(w.riding)w.toggleRide()
   }
  }
  return route
 })
 writeFileSync('check/'+ver+'-ride.json',JSON.stringify(res,null,2));console.log(res)
 if(res.some(x=>!x.ok))process.exitCode=1
}finally{await b.close()}
