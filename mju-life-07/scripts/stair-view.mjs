import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {readFileSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const bundle=async text=>(await build({stdin:{contents:text,resolveDir:process.cwd()},bundle:true,write:false,minify:true,legalComments:'inline'})).outputFiles[0].text
const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist']})
const logs={errors:[],requests:[]}
try{
 const p=await b.newPage({offline:true,viewport:{width:1110,height:824}})
 p.on('pageerror',e=>logs.errors.push(e.message))
 p.on('request',r=>{if(/^https?:/.test(r.url()))logs.requests.push(r.url())})
 const common=`import * as T from 'three';import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
 const decode=async str=>(await new GLTFLoader().parseAsync(Uint8Array.from(atob(str),c=>c.charCodeAt(0)).buffer,'')).scene;`
 await p.addScriptTag({content:await bundle(common+`
 import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
 window.extract=async str=>{
  const group=(await decode(str)).getObjectByName('pic214')
  group.updateWorldMatrix(true,true)
  const dx=9.3/Math.hypot(9.3,10.3),dz=10.3/Math.hypot(9.3,10.3)
  const matrix=new T.Matrix4().makeRotationY(-Math.atan2(dz,-dx))
   .multiply(new T.Matrix4().makeTranslation(-281.5-dx*4.31,0,-106.7-dz*4.31)).multiply(group.matrixWorld)
  const root=new T.Group();root.name='3B • 风雨廊折返梯'
  for(const obj of group.children){
   const g=(obj.geometry.index?obj.geometry.toNonIndexed():obj.geometry.clone()).applyMatrix4(matrix)
   const a=g.attributes.position,parts=[[],[]]
   // Box batches keep 12 consecutive triangles per component. Classify whole pieces.
   // Every rail in this group belongs to the flight or its landings.
   const bars=obj.material.name==='GalleryRail',stride=bars?3:36
   if(a.count%stride)throw Error('Unexpected shape '+obj.material.name)
   for(let i=0;i<a.count;i+=stride){
    const avg=fn=>{let v=0;for(let t=0;t<stride;t++)v+=a[fn](i+t);return v/stride}
    const x=avg('getX'),y=avg('getY'),z=avg('getZ')
    if(Math.abs(x)>2.49||z<-.05||z>11.5||y>9.83)continue
    const shell=!bars&&(Math.abs(x)>2.086||y>8.73||z>11.13||obj.material.name==='OchreTile'||obj.material.name==='Stripe')
    for(let j=0;j<stride;j++)parts[+shell].push(i+j)
   }
   for(let k=0;k<2;k++)if(parts[k].length){
    const sub=new T.BufferGeometry()
    for(const [name,attr] of Object.entries(g.attributes)){
     const arr=new Float32Array(parts[k].length*attr.itemSize)
     parts[k].forEach((n,t)=>arr.set(attr.array.subarray(n*attr.itemSize,(n+1)*attr.itemSize),t*attr.itemSize))
     sub.setAttribute(name,new T.BufferAttribute(arr,attr.itemSize))
    }
    const mesh=new T.Mesh(sub,obj.material)
    mesh.name=(k?'Cover_':'Stair_')+obj.material.name
    root.add(mesh)
   }
  }
  const content=await new GLTFExporter().parseAsync(root,{binary:true})
  return new Promise(resolve=>{const f=new FileReader();f.onload=()=>resolve(f.result.split(',')[1]);f.readAsDataURL(new Blob([content]))})
 }`)})
 const asset=await p.evaluate(data=>extract(data),readFileSync('output/field.glb').toString('base64'))
 writeFileSync('UE/MJU-Gallery-Stair.glb',Buffer.from(asset,'base64'))
 const run=await bundle(common+`
 import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
 const canvas=document.querySelector('canvas'),scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,100)
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true})
 renderer.setPixelRatio(Math.min(2,devicePixelRatio));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
 const controls=new OrbitControls(camera,canvas)
 controls.enablePan=false;controls.minZoom=.59;controls.maxZoom=3.5
 const draw=()=>renderer.render(scene,camera)
 const reset=()=>{controls.target.set(0,4.54,6.35);camera.position.set(-15,11,-5.1);camera.zoom=1;camera.updateProjectionMatrix();controls.update();draw()}
 function resize(){
   const w=canvas.clientWidth,h=canvas.clientHeight,a=w/h,y=Math.max(6.87,5.87/a)
   renderer.setSize(w,h,false)
   Object.assign(camera,{left:-y*a,right:y*a,top:y,bottom:-y});camera.updateProjectionMatrix();draw()
 }
 const light=new T.DirectionalLight(0xfff1db,2.22);light.position.set(-6,16,-1);light.target.position.set(0,4,6)
 light.castShadow=true;light.shadow.mapSize.set(2048,2048);light.shadow.normalBias=.016
 Object.assign(light.shadow.camera,{left:-10,right:10,top:10,bottom:-10});light.shadow.camera.updateProjectionMatrix()
 scene.add(light,light.target,new T.HemisphereLight(0xfffafa,0xd5cbb7,1.94))
 controls.addEventListener('change',draw)
 window.addEventListener('resize',resize)
 document.getElementById('reset').onclick=reset
 decode(document.getElementById('model').textContent).then(g=>{
   scene.add(g)
   const cover=[]
   g.traverse(o=>{if(o.isMesh){o.receiveShadow=o.castShadow=true;if(o.name.startsWith('Cover_'))cover.push(o)}})
   const button=document.getElementById('cover')
   function show(on){cover.forEach(o=>o.visible=on);button.textContent=on?'看内部':'看完整楼梯';draw()}
   button.onclick=()=>show(!cover[0].visible)
   resize();reset();show(false)
   document.body.dataset.parts=cover.length
 })
 `)
 const target='dist/折返楼梯.html'
 writeFileSync(target,`<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>3B 旁 · 折返楼梯</title>
 <style>*{box-sizing:border-box}body{margin:0;overflow:hidden;background:radial-gradient(ellipse at 60% 40%,#faf9f6,#e1e5df);font-family:"Microsoft YaHei",sans-serif;color:#173e37}canvas{width:100vw;height:100dvh;display:block;touch-action:none}header,nav{position:fixed;left:4vw}header{top:4vh;pointer-events:none}h1{margin:0 0 6px;font-size:clamp(19px,3.5vw,33px)}small{font-size:13px;letter-spacing:1px}nav{bottom:4vh;display:flex;align-items:center;gap:8px;flex-wrap:wrap}button,a{font:inherit;font-size:14px;padding:11px 16px;border:0;border-radius:25px;cursor:pointer;background:#fffffff2;color:#123f39;text-decoration:none}button:first-child{background:#136659;color:white}</style>
 <canvas></canvas><header><h1>3B 旁 · 折返楼梯</h1><small>四跑三次转向　·　拖动旋转　滚轮缩放</small></header>
 <nav><button id="cover">看完整楼梯</button><button id="reset">复位</button><a href="MJU-Life.html">进入校园</a></nav>
 <script type="application/octet-stream" id="model">${asset}</script><script>${run.replaceAll('</script','<\\/script')}</script></html>`)
 await p.goto(pathToFileURL(target).href)
 await p.waitForFunction(()=>+document.body.dataset.parts>0)
 await p.waitForTimeout(310)
 await p.screenshot({path:'preview-pages/turn-cut.jpg',quality:96})
 await p.locator('#cover').click()
 assert.equal(await p.locator('#cover').innerText(),'看内部')
 await p.mouse.move(618,490);await p.mouse.down();await p.mouse.move(481,469,{steps:5});await p.mouse.up()
 await p.screenshot({path:'preview-pages/turn-full.jpg',quality:95})
 await p.locator('#reset').click()
 logs.bytes=Buffer.from(asset,'base64').length
 assert(!logs.errors.length&&!logs.requests.length)
}finally{console.log(logs);writeFileSync('check/stair-view.json',JSON.stringify(logs));await b.close()}
