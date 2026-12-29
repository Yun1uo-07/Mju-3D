import {platforms,path} from '../preview/shuttle-line.js'
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
const browser=await chromium.launch({channel:'msedge',args:['--enable-gpu','--ignore-gpu-blocklist']})
try{
 const p=await browser.newPage({viewport:{width:1280,height:720}})
 p.on('pageerror',e=>console.log(e.message))
 await p.goto(pathToFileURL(process.argv[2]||'dist/MJU-Life-World.html').href+'?qa')
 await p.waitForFunction(()=>window.qa,null,{timeout:75000})
 const result=await p.evaluate(({line,pads})=>{
  const route=[],stops=[]
  for(let i=0;i<line.length-1;i++){
    const [x,y,z]=line[i]
    const [u,,v]=line[i+1]
    const hit=qa.walker.inspectPath(x,y,z,u-x,v-z)
    if(hit[2]||hit[0]===null||Math.abs(hit[0]-y)>.07||!['road_asphalt','yellow_line','white_line','Ivory','Slab'].includes(hit[1]))route.push([i,x.toFixed(2),z.toFixed(2),...hit])
  }
  for(const [id,x,y,z] of pads)stops.push([id,x,z,...qa.walker.inspectPath(x,y,z,1,0)])
  return {samples:line.length-1,stops,route}
 },{line:path.map(p=>p.toArray()),pads:platforms.map(p=>[p.id,...p.pad.toArray()])})
 writeFileSync('check/route.json',JSON.stringify(result))
 assert.deepEqual(result.route,[]);assert(result.stops.length===8&&result.stops.every(e=>!e[5]&&e[3]!=null))
 console.log(result.samples,'centreline samples, 8 walkable stops')
}finally{await browser.close()}
