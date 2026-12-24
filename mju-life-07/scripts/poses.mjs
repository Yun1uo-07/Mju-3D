import {chromium} from 'playwright-core'
import {build} from 'esbuild'
import {writeFileSync,readFileSync} from 'node:fs'
const js=(await build({stdin:{contents:`import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {loadMascot,createMascot} from './preview/mascot.js'
window.setup=async data=>{
 await loadMascot({parseAsync:bytes=>new GLTFLoader().parseAsync(bytes,'')})
 const scene=new T.Scene()
 const hero=createMascot(scene)
 window.bake=()=>{
  const bones=[]
  hero.body.traverse(o=>{if(o.isBone)bones.push(o)})
  const base=Object.fromEntries(bones.map(o=>[o.name,o.position.clone()]))
  const out={}
  for(const kind of ['Idle','Walk','Run','Wave','Ride']){
   const count=kind==='Idle'?120:kind==='Wave'?72:kind==='Ride'?48:kind==='Run'?12:18
   const scene2=new T.Scene(),act=createMascot(scene2)
   act.mount(kind==='Ride')
   const targets=bones.map(o=>act.body.getObjectByName(o.name))
   out[kind]=[]
   for(let i=-count;i<count;i++){
    const run=kind==='Run',u=i/count,dt=1/30
    if(kind==='Ride')act.ride(0,0,.24*Math.sin(u*Math.PI*2),0,false,12)
    else{
     act.wave(dt,u,kind==='Wave'&&u>.055&&u<.79)
     act.animate(run?2.03/count:kind==='Walk'?1.035/count:0,dt,run,0)
    }
    if(i<0)continue
    const q=Object.fromEntries(targets.map(o=>[o.name,o.quaternion.toArray()]))
    const pelvis=act.body.getObjectByName('Pelvis')
    const offset=pelvis.position.clone().multiplyScalar(act.body.scale.y).sub(base.Pelvis)
    out[kind].push({q,offset:offset.toArray(),size:act.body.scale.y,spine:act.body.getObjectByName('Spine').scale.y,blink:act.body.getObjectByName('EyeL').scale.y})
   }
  }
  return out
 }
 const camera=new T.OrthographicCamera(-.78,.78,1,-1,.01,30)
 const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
 renderer.toneMapping=T.ACESFilmicToneMapping
 renderer.setSize(576,738)
 scene.background=new T.Color(0xf6f5f2)
 const sun=new T.DirectionalLight(0xfff4e8,2.05);sun.position.set(-3,6,-4)
 const rim=new T.DirectionalLight(0xfffcf2,2.1);rim.position.set(4,5,3)
 scene.add(sun,rim,new T.HemisphereLight(0xfffdff,0xffddbc,1.96))
 const c=document.createElement('canvas');c.width=1728;c.height=738
 const ctx=c.getContext('2d')
 window.poses=(kind)=>{
  const emotes=kind==='emotes',ride=kind==='ride'
  hero.mount(ride)
  if(ride)hero.ride(.8,0,0,0,false,14)
  for(let i=0;i<3;i++){
    if(emotes){
     hero.wave(1,.75,i===0)
     hero.animate([0,.032,.164][i],.55,i===2,0)
    }
    const a=(emotes?[0,1.26,3.56]:[0,Math.PI/2,Math.PI])[i]
    camera.zoom=ride?.63:1;camera.updateProjectionMatrix()
    camera.position.set(4*Math.sin(a),ride?1.27:.827,-4*Math.cos(a))
    camera.lookAt(0,ride?1.01:.827,0)
    renderer.render(scene,camera);ctx.drawImage(renderer.domElement,i*576,0)
  }
  return c.toDataURL('image/jpeg',.95).split(',')[1]
 }
}`,resolveDir:process.cwd()},bundle:true,write:false})).outputFiles[0].text
const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist']})
try {
const page=await b.newPage({offline:true})
page.on('pageerror',console.error)
await page.setContent('<meta id="embedded"><script type="data" id="asset-mascot.glb">'+(await import('node:zlib')).gzipSync(readFileSync('output/mascot.glb')).toString('base64')+'</script>')
await page.addScriptTag({content:js})
await page.evaluate(()=>setup())
writeFileSync('data/motion.json',JSON.stringify(await page.evaluate(()=>bake())))
for(const k of ['mascot','emotes','ride'])writeFileSync('preview-pages/'+k+'.jpg',Buffer.from(await page.evaluate(k=>poses(k),k),'base64'))
}finally{await b.close()}
