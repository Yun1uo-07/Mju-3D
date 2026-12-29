// Exercise the same held-key path and collision integrator used by the game.
// No teleport between the hall, first flight, landing and second flight.
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const before=process.argv.includes('--before')
const phone=process.argv.includes('--phone')
const browser=await chromium.launch({channel:'msedge',args:['--enable-gpu','--ignore-gpu-blocklist']})
const errors=[],key=before?'old':phone?'mobile':'desk'
try{
 const page=await browser.newPage({offline:true,hasTouch:phone,isMobile:phone,viewport:phone?{width:390,height:844}:{width:1230,height:750}})
 page.on('pageerror',e=>errors.push(e.message))
 page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
 await page.goto(pathToFileURL((before?'../mju-life-world-0.17/':'')+'dist/MJU-Life-World.html').href+'?qa=1',{timeout:90000,waitUntil:'domcontentloaded'})
 await page.waitForFunction(()=>window.qa?.walker&&document.querySelector('#loading').hidden,null,{timeout:110000})
 const output=await page.evaluate(({before,phone})=>{
  const {walker:w,meta,views}=qa
  const key=(code,on)=>window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code}))
  const results=[]
  function start(mid,x,y,z,dx,dz){
    views.motion={name:'test',building:mid,spawn:[x,y,z],pin:[x+dx,y+1.5,z+dz],pitch:-.1}
    w.enter('motion')
  }
  for(const mid of ['04003','04002','04001']){
   const info=meta.indoor_buildings[mid]
   for(const c of info.stair_cores){
    const {dx,dz,width}=c,a=width/4
    const hand=before?1:-1
    const at=(u,s)=>[c.x+hand*u*dz+s*dx,c.z-hand*u*dx+s*dz]
    function loc(){
      const p=w.position,x=p.x-c.x,z=p.z-c.z
      return [hand*(dz*x-dx*z),dx*x+dz*z,p.y].map(v=>+v.toFixed(3))
    }
    function trial(lv,down,dt,sprint,off=0,first=false){
      const sign=down?-1:1,h=info.level_elevations[lv],goal=h+sign*3.3
      const [x,z]=at(-sign*a+off,-.74)
      start(mid,x,h,z,dx,dz)
      if(first)w.toggle()
      if(sprint)key('ShiftLeft',true)
      let drop=0,under=0,ticks=0
      const leg=(code,idx,target,dir)=>{
        key(code,true)
        for(let i=0;i<Math.ceil(4/dt);i++){
          const [u,s,y]=loc()
          if((idx===1?s:u)*dir>=target*dir)break
          w.step(dt);ticks++
          const [U,S,Y]=loc()
          drop=Math.max(drop,Math.abs(Y-y))
          if(S>.02&&S<2.9){
           const expected=U<0?Math.min(h,goal)+1.65*S/2.9:Math.max(h,goal)-1.65*S/2.9
           under=Math.max(under,expected-Y)
          }
          if(Math.abs(u-U)+Math.abs(s-S)+Math.abs(y-Y)<.0001&&i>1)break
        }
        key(code,false)
        return loc()
      }
      const turn=leg('KeyW',1,3.48,1)
      const across=leg(down===before?'KeyD':'KeyA',0,sign*(a-.14),sign)
      leg('KeyS',1,-.62,-1)
      key('ShiftLeft',false)
      for(let i=0;i<9;i++)w.step(dt)
      const end=loc()
      const ok=Math.abs(end[2]-goal)<.08&&end[1]<-.3&&under<.26&&drop<.4&&turn[1]>3.15&&across[0]*sign>.26
      results.push({ok,c:c.label,lv,down,dt,sprint,off,first,turn,across,end,drop:+drop.toFixed(3),under:+under.toFixed(3),ticks})
    }
    if(c.label==='3A东'||c.label==='3B西'){
     const h=info.level_elevations[1]
     function check(name,u,s,fx,fz,meters,unsafe){
       const [x,z]=at(u,s)
       start(mid,x,h,z,fx,fz)
       key('KeyW',true)
       for(let i=0;i<Math.ceil(meters/(.032*1.87));i++)w.step(.032)
       key('KeyW',false)
       const end=loc()
       results.push({c:c.label,name,ok:!unsafe(...end),end})
     }
     check('ground return',a,-.7,dx,dz,3.5,(u,s,y)=>s>.04&&u>0&&y<1.1)
     check('side of flight',c.width/2+.55,2.1,-hand*dz,hand*dx,1.14,(u,s,y)=>u<c.width/2&&y<1.1)
    }
    if(!before&&c.label==='3A东'){
      const [x,z]=at(a,2.45),h=info.level_elevations[1]
      start(mid,x,h,z,dx,dz)
      key('KeyS',true);w.step(.03);key('KeyS',false)
      const end=loc()
      results.push({c:c.label,name:'restore embedded player',ok:end[1]<0&&Math.abs(end[2]-h)<.03,end})
    }
    if(before&&mid!=='04003')continue
    for(let lv=c.first;lv<c.last;lv++){
      if(before&&lv!==1)break
      trial(lv,false,.064,true)
      trial(lv+1,true,1/30,true,0,true)
      if(lv===c.first){
       trial(lv,false,1/60,false,.18,true)
       trial(lv+1,true,.064,false,-.2)
      }
    }
   }
   for(const [lv,no,x,z,nx,nz] of info.door_axes){
    if(!['1B208','1B209','1W104','2A209','2B207','3A107','3A108','3B114'].includes(no))continue
    for(const off of [-.62,.62])for(const sign of [1,-1]){
      const h=info.level_elevations[lv]
      start(mid,x+sign*nx*.97+nz*off,h,z+sign*nz*.97-nx*off,-nx*sign,-nz*sign)
      key('KeyW',true)
      for(let i=0;i<39;i++)w.step(.032)
      key('KeyW',false)
      const end=w.position.toArray().map(n=>+n.toFixed(3)),travel=((x-end[0])*nx+(z-end[2])*nz)*sign
      results.push({c:no,off,sign,x,z,name:'door',ok:travel>.49&&Math.abs(end[1]-h)<.12,end,travel})
    }
   }
  }
  return results
 },{before,phone})
 if(phone&&!before){
   const control=await page.context().newCDPSession(page)
   const stair=await page.evaluate(()=>{
     const {views,walker:w,meta}=qa,c=meta.indoor_buildings['04003'].stair_cores.find(c=>c.label==='3A东')
     const x=c.x-c.width/4,z=c.z+.92
     views.motion={name:'3A东',building:'04003',spawn:[x,.24,z],pin:[x,1.64,z-2]}
     w.enter('motion')
     return c
   })
   const box=await page.locator('#stick-base').boundingBox()
   assert(box&&box.width>0)
   const touch=(type,u=0,v=0)=>control.send('Input.dispatchTouchEvent',{
     type,touchPoints:type==='touchEnd'?[]:[{id:1,x:box.x+box.width*(.5+u),y:box.y+box.height*(.5+v)}]
   })
   await touch('touchStart')
   try{
     await touch('touchMove',0,-.42)
     await page.waitForFunction(z=>qa.walker.position.z<z-3.45,stair.z,{timeout:30000})
     await touch('touchMove',.4,0)
     await page.waitForFunction(x=>qa.walker.position.x>x+.56,stair.x,{timeout:30000})
     await touch('touchMove',0,.4)
     await page.waitForFunction(z=>qa.walker.position.z>z+.34,stair.z,{timeout:30000})
   }finally{await touch('touchEnd')}
   const end=await page.evaluate(()=>qa.walker.position.toArray())
   console.log('joystick 3A东',end)
   output.push({c:stair.label,name:'touch joystick',end,ok:Math.abs(end[1]-3.54)<.07})
 }
 const bad=output.filter(r=>!r.ok)
 console.log(key,output.length,'failed',bad.length,JSON.stringify(bad.slice(0,3)))
 writeFileSync('check/motion-'+key+'.json',JSON.stringify({output,errors},null,1))
 assert.deepEqual(errors,[])
 if(!before)assert.equal(bad.length,0)
}finally{await browser.close()}
