import {chromium} from 'playwright-core'
import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
const script=(await build({stdin:{contents:`
 import {offices} from './services.js'
 import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
 window.compile=async meta=>{
   const {scene,stations}=offices(meta)
   const glb=await new GLTFExporter().parseAsync(scene,{binary:true})
   const data=await new Promise(resolve=>{
    const f=new FileReader();f.onload=()=>resolve(f.result.split(',')[1]);f.readAsDataURL(new Blob([glb]))
   })
   return {data,stations}
 }`,resolveDir:process.cwd()+'/scripts'},bundle:true,write:false})).outputFiles[0].text
const b=await chromium.launch({channel:'msedge',headless:true})
try{
 const p=await b.newPage({offline:true})
 p.on('pageerror',console.error);p.on('console',m=>console.log(m.text().slice(0,106)))
 await p.addScriptTag({content:script})
 const {data,stations}=await p.evaluate(meta=>compile(meta),{shells:JSON.parse(readFileSync('check/service.json','utf8')),kits:JSON.parse(readFileSync('check/blocks.json','utf8'))})
 writeFileSync('output/services.glb',Buffer.from(data,'base64'))
 writeFileSync('check/service-report.json',JSON.stringify(stations,null,2))
 console.log('sites',Object.keys(stations).length,'bytes',Buffer.from(data,'base64').length)
}finally{await b.close()}
