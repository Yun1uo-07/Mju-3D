import {chromium} from 'playwright-core'
import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
const script=(await build({stdin:{contents:`
 import {prepareSouth} from './preview/axis.js'
 import {plantGarden} from './preview/garden.js'
 import * as T from 'three'
 import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
 window.compile=async meta=>{
   const scene=new T.Scene(),stations={}
   prepareSouth(meta,scene)
   const {groves,planting}=plantGarden(new T.Scene(),meta.planting,meta.outer_groves,meta.street_lamps,{color:0x76543b},meta.plan.boardwalk)
   const first=meta.outer_groves.length-meta.verge.north.length
   for(const [i,tree] of meta.verge.north.entries()){
    const node=new T.Group()
    node.name='岸边乔木 '+(i+1)
    node.userData={定位:'桥北估算植栽',X:tree[0],Z:tree[1]}
    scene.add(node)
    for(const src of groves.children){
      if(!src.isInstancedMesh||src.name!=='岸边乔木'||src.count<=first+i)continue
      const mat=src.material.clone(),mx=new T.Matrix4()
      if(src.instanceColor)src.getColorAt(first+i,mat.color)
      src.getMatrixAt(first+i,mx)
      const mesh=new T.Mesh(src.geometry,mat)
      mesh.name=src.instanceColor?mat.side===T.DoubleSide?'细叶':'树冠':'枝干'
      if(!node.children.length)mx.decompose(node.position,node.quaternion,node.scale)
      node.add(mesh)
    }
    if(node.children.length!==3)throw Error('missing tree parts')
    stations[node.name]=tree
   }
   const glb=await new GLTFExporter().parseAsync(scene,{binary:true})
   const data=await new Promise(resolve=>{
    const f=new FileReader();f.onload=()=>resolve(f.result.split(',')[1]);f.readAsDataURL(new Blob([glb]))
   })
   return {data,stations,planting}
 }`,resolveDir:process.cwd()},bundle:true,write:false})).outputFiles[0].text
const b=await chromium.launch({channel:'msedge',headless:true})
try{
 const p=await b.newPage({offline:true})
 p.on('pageerror',console.error);p.on('console',m=>console.log(m.text().slice(0,106)))
 await p.addScriptTag({content:script})
 const {data,stations,planting}=await p.evaluate(meta=>compile(meta),JSON.parse(readFileSync('output/campus_meta.json','utf8')))
 writeFileSync('check/planting074.json',JSON.stringify(planting))
 writeFileSync('output/verge.glb',Buffer.from(data,'base64'))

 console.log('sites',Object.keys(stations).length,'bytes',Buffer.from(data,'base64').length)
}finally{await b.close()}
