import {chromium} from 'playwright-core'
import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const script=(await build({stdin:{contents:`
 import {studio} from './preview/studio.js'
 import * as T from 'three'
 import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
 window.audit=async data=>{
  const {scene,animations}=await new GLTFLoader().parseAsync(Uint8Array.from(atob(data),c=>c.charCodeAt(0)).buffer,'')
  const body=scene.getObjectByName('Mango')
  const root=new T.Scene();root.add(scene)
  const mix=new T.AnimationMixer(scene),log=[]
  const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setPixelRatio(2);r.setSize(500,562)
  r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.02
  const camera=new T.OrthographicCamera(-.89,.89,1,-1,.01,30)
  studio(root)
  root.background=new T.Color(0xfafaf9)
  const sheet=document.createElement('canvas');sheet.width=1500;sheet.height=1124
  const ctx=sheet.getContext('2d');ctx.imageSmoothingQuality='high'
  const display=(i,a,h)=>{
    camera.position.set(5*Math.sin(a),h,-5*Math.cos(a));camera.lookAt(0,h,0)
    r.render(root,camera);ctx.drawImage(r.domElement,i%3*500,Math.floor(i/3)*562,500,562)
  }
  const expected=['Idle','Walk','Run','Wave','Ride']
  for(const [i,name]of expected.entries()){
   mix.stopAllAction()
   const clip=animations.find(k=>k.name===name)
   mix.clipAction(clip).play()
   let low=99,high=-99,maxWidth=0,poses=new Set()
   for(let j=0;j<12;j++){
    mix.setTime(clip.duration*j/12);scene.updateMatrixWorld(true)
    body.computeBoundingBox()
    const {min,max}=body.boundingBox
    low=Math.min(low,min.y);high=Math.max(high,max.y);maxWidth=Math.max(maxWidth,max.x-min.x)
    poses.add(JSON.stringify([min.x,max.y,max.z]))
   }
   log.push({name,duration:clip.duration,low,high,maxWidth,poses:poses.size})
   if(!i){
    mix.setTime(0)
    display(0,0,.83);display(1,Math.PI/2,.83);display(2,Math.PI,.83)
   }else if(i>1){
    mix.setTime(clip.duration*.38)
    display(i+1,i===3?0:1.38,i===4?1.08:.825)
   }
  }
  return {log,sheet:sheet.toDataURL('image/jpeg',.964).split(',')[1]}
 }`,resolveDir:process.cwd()},bundle:true,write:false})).outputFiles[0].text
const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist']})
try{
 const page=await b.newPage({offline:true})
 page.on('pageerror',console.error)
 await page.addScriptTag({content:script})
 const {sheet,log}=await page.evaluate(data=>audit(data),readFileSync('UE/MJU-Mascot.glb').toString('base64'))
 writeFileSync('check/clips.json',JSON.stringify(log,null,2));writeFileSync('preview-pages/model.jpg',Buffer.from(sheet,'base64'))
 console.log(log)
 assert(log.length===5&&log.every(v=>v.poses>1&&v.low>-.17&&v.high<2&&v.maxWidth<1.6))
}finally{await b.close()}
