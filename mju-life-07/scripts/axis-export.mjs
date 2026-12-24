// Reuse game geometry and textures in the Blender file, before runtime
// culling and tree instancing. No customer photographs are embedded.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {readFileSync,writeFileSync} from 'node:fs'
const js=(await build({stdin:{contents:`
 import * as T from 'three'
 import {addSouth} from './preview/south.js'
 import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
 window.southExport=async files=>{
   const lib={}
   for(const [key,data] of Object.entries(files)){
     const map=await new T.TextureLoader().loadAsync(data)
     map.wrapS=map.wrapT=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace
     if(key==='bark')map.repeat.y=3
     lib[key]={map}
   }
   const scene=new T.Scene(),{root}=addSouth(scene,[],lib)
   root.traverse(o=>{
     if(!o.isMesh)return
     if(!o.name)o.name=o.parent.name+' · 构件'
     if(o.material.bumpMap)o.material.bumpMap=undefined
   })
   const raw=await new GLTFExporter().parseAsync(scene,{binary:true,maxTextureSize:2048})
   const data=await new Promise(resolve=>{const r=new FileReader()
    r.onload=()=>resolve(r.result.split(',')[1]);r.readAsDataURL(new Blob([raw]))})
   return data
 }`,resolveDir:process.cwd()},bundle:true,format:'iife',write:false})).outputFiles[0].text
const b=await chromium.launch({channel:'msedge',headless:true})
try{
 const p=await b.newPage({offline:true})
 p.on('pageerror',console.error)
 await p.addScriptTag({content:js})
 const img=k=>'data:image/jpeg;base64,'+readFileSync('output/scans/'+k+'_Diffuse.jpg').toString('base64')
 const buf=Buffer.from(await p.evaluate(f=>southExport(f),{grass:img('grass_ground'),bark:img('japanese_camphor_bark')}),'base64')
 const doc=JSON.parse(buf.toString('utf8',20,20+buf.readUInt32LE(12)))
 for(const label of ['芙蓉 · 叠水池与林荫步道','芙蓉 · 西侧岔口与导向牌'])if(!doc.nodes.some(n=>n.name===label))throw Error(label)
 writeFileSync('output/south.glb',buf)
 console.log('south',buf.length,doc.meshes.length,doc.images.length)
}finally{await b.close()}
