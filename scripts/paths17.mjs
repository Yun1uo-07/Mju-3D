import {chromium} from 'playwright-core'
import {readFileSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'msedge',args:['--enable-gpu','--ignore-gpu-blocklist']})
const mobile=process.argv.includes('--phone')
const p=await b.newPage({offline:true,isMobile:mobile,hasTouch:mobile,viewport:mobile?{width:390,height:844}:{width:1280,height:760}})
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.on('request',r=>{if(/^https?:|^wss?:/.test(r.url()))errors.push(r.url())})
const report=JSON.parse(readFileSync(new URL('./teaching-routes.json',import.meta.url),'utf8'))
try{
 await p.goto(pathToFileURL('dist/MJU-Life-World.html').href+'?qa=1',{waitUntil:'domcontentloaded',timeout:90000})
 await p.waitForFunction(()=>window.qa?.walker&&document.querySelector('#loading').hidden,null,{timeout:105000})
 const result=await p.evaluate(report=>{
  const {walker:w,meta}=qa,checks=[]
  const scan=(id,lv,points,stair=false)=>{
    let misses=[],samples=0,err=0,h=.24+3.3*(lv-1)
    for(let i=1;i<points.length;i++){
      const [x,z]=points[i-1],[a,c]=points[i]
      const n=Math.ceil(Math.hypot(a-x,c-z)/(stair?.055:.16))
      for(let j=0;j<n;j++){
       const X=x+(a-x)*j/n,Z=z+(c-z)*j/n
       const [height,material,blocked]=w.inspectPath(X,h,Z,a-x,c-z,Math.hypot(a-x,c-z)/n)
       if(height==null||Math.abs(height-h)>(stair?.38:.12)||blocked){
         if(misses.length<3)misses.push([+X.toFixed(2),+Z.toFixed(2),height,material,!!blocked]);err++
       }
       if((stair||id.includes('↔')&&lv===1)&&height!=null)h=height
       samples++
      }
    }
    if(stair&&Math.abs(h-(.24+3.3*lv))>.14)err++
    checks.push({id,lv,samples,err,misses,h})
  }
  for(const lv of [2,3,4,5,6])scan('2AB',lv,[[372.1,144],[372.1,191.55]])
  for(const lv of [1,2,3,4,5,6])scan('1AB',lv,[[376.5,260.5],[376.5,308.1]])
  for(const [lv,x] of [[1,362.77],[1,370.1],[1,380.96],[2,362.43],[2,373.09],[2,379.94],[2,391.08]])scan('1B-'+x,lv,[[x,308.15],[x,300.6]])
  for(const [x,z,Z] of [[357.21,143.5,151.2],[375.4,191.32,183.85],[383.05,191.32,183.85]])scan('2-'+x,2,[[x,z],[x,Z]])
  // Follow both usable links through the end walls. The gallery has two
  // storeys of headroom and the second-floor overlook ends at a parapet.
  const links=[
    [1,[[331.6,201],[332.5,207.25],[333.6,216.4],[334.6,229.4],[334.5,241],[334.3,247.4],[334,264]]],
    [3,[[332.09,193.1],[333.18,198.6],[333.94,202.86],[334.44,207.25],[335.58,216.4],[336.48,229.4],[336.32,241],[336.17,247.4],[336.08,251],[335.27,258.4],[335.16,260.6]]]
  ]
  for(const [lv,path] of links){
    scan('1↔2',lv,path)
    scan('2↔1',lv,[...path].reverse())
  }
  scan('1C 二楼窗前',2,[[336.2,257.4],[336.2,249.35]])
  for(const [pin,x,z] of [[25,277.56,45.59],[26,278.22,73.65]]){
    for(let lv=1;lv<=6;lv++)scan('#'+pin+' 中廊门',lv,[[x,z-1.1],[x,z+1.1]])
  }
  for(const lv of [1,2,3])scan('2↔3',lv,lv===3?[[286.65,109.03],[293.64,117],[301.72,127.6],[307.63,136.95],[309.65,140.37]]:[[283.6,109.03],[290.8,117],[299,127.6],[307.6,140.37]])
  scan('3B306',3,[[253.11,78.3],[254.02,73.82],[256.68,75.49],[253.11,78.3]])
  scan('3B308-1',3,[[258.36,81.55],[259.41,77.2],[261.97,78.9],[258.36,81.55]])
  scan('3B308-2',3,[[263.45,85.05],[264.65,80.74],[267.15,82.53],[263.45,85.05]])
  for(let lv=2;lv<=6;lv++){
    scan('3AB',lv,[[277.93,38.55],[277.93,83.24]])
    scan('3W',lv,[[335,75.64],[335,84.75]])
  }
  for(const [mid,b] of Object.entries(report)){
   const info=meta.indoor_buildings[mid]
   for(const [idx,no,x,z] of b.field){
    const e=no==='entry'?info.entrances.find(a=>Math.hypot(a.pos[0]-x,a.pos[2]-z)<.1):null
    const d=no==='entry'?null:info.door_axes.find(a=>a[1]===no&&Math.hypot(a[2]-x,a[3]-z)<.1)
    const [u,v]=e?e.outward:d.slice(-2)
    scan('#'+idx+' '+no,d?.[0]||1,[[x+u*.91,z+v*.91],[x-u*.58,z-v*.58]])
   }
   for(const [lv,kind,idx,no,x,z] of b.repeated){
     if(kind!=='door'&&kind!=='portal')continue
     const d=info.door_axes.find(a=>a[0]===lv&&a[1]===no&&Math.hypot(a[2]-x,a[3]-z)<.1)
     const [u,v]=d.slice(-2)
     if(info.closed_doors.some(([floor,id,a,b])=>floor===lv&&id===no&&a===d[2]&&b===d[3])){
       // #60/61 describe the classroom upstairs. At ground level
       // the same positions serve the locked transformer room.
       const [h,,hit]=w.inspectPath(x+u*.54,info.level_elevations[lv],z+v*.54,-u,-v,.33)
       checks.push({id:no,lv,samples:1,err:hit&&h!=null?0:1,misses:[],h})
       continue
     }
     scan((idx?'repeat#'+idx:'饮水点')+' '+no,lv,[[x+u*.91,z+v*.91],[x-u*.58,z-v*.58]])
   }
   for(const c of b.stairs){
    const at=(u,s)=>[c.x-c.dz*u+c.dx*s,c.z+c.dx*u+c.dz*s],a=c.width/4
    for(let lv=c.first;lv<c.last;lv++)scan(c.label,lv,[at(-a,-.55),at(-a,3.52),at(a,3.52),at(a,-.56)],true)
   }
  }
  return {checks,rooms:meta.indoor_rooms.filter(r=>r.no==='2A209'||r.no==='2B207')}
 },report)
 const bad=result.checks.filter(c=>c.err)
 console.log('Routes',result.checks.length,'samples',result.checks.reduce((s,c)=>s+c.samples,0),'failed',bad.length,JSON.stringify(bad.map(c=>c.id+'/'+c.lv)))
 if(!mobile)for(const [tag,eye,to] of [
   ['third-stair',[319.62,1.75,38.95],[319.48,1.30,32.85]],['turn',[320.24,3.47,31.06],[319.31,2.13,35.42]],['two',[400,40,167],[364,0,168]],['one',[407,37,270],[369,1,291]],
   ['walk',[372.09,5.15,170],[372.12,5.05,148]],['doors',[362.53,5.15,308.5],[362.41,5.1,301.2]],['stairs',[379,5.14,142.58],[379.29,6.53,149.7]],['above',[376.55,8.45,270.2],[376.5,8.18,302.4]],['third',[306,42,74],[270,4,60]]
 ]){
   const data=await p.evaluate(({eye,to})=>{
     const {camera,orbit,cull,render,renderer,scene}=qa
     camera.position.set(...eye);camera.near=.09;camera.updateProjectionMatrix()
     orbit.target.set(...to);camera.lookAt(...to);camera.updateMatrixWorld()
     qa.filterModels()
     cull(camera,true,true,true)
     render()
     return renderer.domElement.toDataURL('image/jpeg',.94).split(',')[1]
   },{eye,to})
   writeFileSync('check/17-'+tag+'.jpg',Buffer.from(data,'base64'))
 }
 writeFileSync('check/17-routes'+(mobile?'-phone':'')+'.json',JSON.stringify({...result,errors},null,1))
 assert.deepEqual(errors,[]);assert.equal(result.rooms.length,2)
 if(!process.argv.includes('--diagnose'))assert.equal(bad.length,0)
}finally{await b.close()}
