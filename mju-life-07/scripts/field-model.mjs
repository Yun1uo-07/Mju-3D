import {chromium} from 'playwright-core'
import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
const script=(await build({stdin:{contents:`
 import * as T from 'three'
 import {model} from './preview/fieldwork.js'
 import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
 window.compile=async ({meta,signs})=>{
   const {scene,stations}=model(meta)
   // The original photograph contours were lost. Reuse the sign artwork
   // extracted from the verified 0.7.6 GLB, including its alpha channel.
   const loader=new T.TextureLoader(),maps={}
   for(const [name,src] of Object.entries(signs)){
     const map=await loader.loadAsync(src)
     map.colorSpace=T.SRGBColorSpace
     map.flipY=false
     maps[name]=map
   }
   scene.traverse(o=>{
     if(!o.isMesh)return
     for(const material of Array.isArray(o.material)?o.material:[o.material]){
       if(maps[material?.name]){material.map=maps[material.name];material.needsUpdate=true}
     }
   })
   const glb=await new GLTFExporter().parseAsync(scene,{binary:true})
   const data=await new Promise(resolve=>{
    const f=new FileReader();f.onload=()=>resolve(f.result.split(',')[1]);f.readAsDataURL(new Blob([glb]))
   })
   return {data,stations}
 }`,resolveDir:process.cwd()},bundle:true,write:false})).outputFiles[0].text
const b=await chromium.launch({channel:'msedge',headless:true})
try{
 const p=await b.newPage({offline:true})
 p.on('pageerror',console.error);p.on('console',m=>console.log(m.text().slice(0,106)))
 await p.addScriptTag({content:script})
 const manifest=JSON.parse(readFileSync('preview/recovered-signs/manifest.json','utf8'))
 const signs=Object.fromEntries(Object.entries(manifest).map(([name,v])=>[name,'data:'+v.mime+';base64,'+readFileSync('preview/recovered-signs/'+v.file).toString('base64')]))
 const {data,stations}=await p.evaluate(args=>compile(args),{meta:JSON.parse(readFileSync('output/campus_meta.json','utf8')),signs})
 const verify=process.argv.includes('--verify')
 writeFileSync(verify?'check/field-recovered.glb':'output/field.glb',Buffer.from(data,'base64'))
 writeFileSync(verify?'check/stations-recovered.json':'preview/stations.json',JSON.stringify(stations,null,2))
 console.log('sites',Object.keys(stations).length,'bytes',Buffer.from(data,'base64').length)
}finally{await b.close()}
