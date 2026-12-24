import {createScooter} from './scooter.js'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
const stage=document.querySelector('main'),canvas=document.querySelector('canvas')
const viewer=new T.WebGLRenderer({antialias:true,alpha:true,canvas})
viewer.toneMapping=T.ACESFilmicToneMapping
const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,30)
const bike=createScooter(scene)
bike.update(0,0,false,0);bike.beam.visible=false
const controls=new OrbitControls(camera,canvas)
controls.enablePan=false;controls.enableDamping=true;controls.minZoom=.72;controls.maxZoom=3.6
import {studio} from './studio.js'
studio(scene)
function resize(){
 const w=stage.clientWidth,h=stage.clientHeight,a=w/h,sy=bike.base.visible?Math.max(1.16,1.10/a):Math.max(1.075,.833/a)
 viewer.setPixelRatio(Math.min(2,devicePixelRatio));viewer.setSize(w,h,false)
 Object.assign(camera,{left:-sy*a,right:sy*a,top:sy,bottom:-sy});camera.updateProjectionMatrix()
}
resize();window.addEventListener('resize',resize)
function angle(yaw){
 controls.target.set(0,bike.base.visible?.943:.88,0)
 camera.position.set(4*Math.sin(yaw),.94,-4*Math.cos(yaw));camera.zoom=1
 camera.updateProjectionMatrix();controls.update()
}
angle(0)
for(const btn of document.querySelectorAll('[data-view]'))btn.onclick=()=>angle(+btn.dataset.view*Math.PI/2)
const shade=document.createElement('canvas');shade.width=shade.height=128
const g=shade.getContext('2d'),grad=g.createRadialGradient(64,64,0,64,64,64)
grad.addColorStop(0,'#46362475');grad.addColorStop(.67,'#46362420');grad.addColorStop(1,'#46362400')
g.fillStyle=grad;g.fillRect(0,0,128,128)
const shadow=new T.Mesh(new T.PlaneGeometry(1.58,.753).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:new T.CanvasTexture(shade),transparent:true,depthWrite:false}));scene.add(shadow)
const data=Uint8Array.from(atob(document.getElementById('model').textContent),c=>c.charCodeAt())
new GLTFLoader().parse(data.buffer,'',file=>{
 const hero=file.scene;scene.add(hero)
 const mixer=new T.AnimationMixer(hero)
 let last=performance.now(),current
 function show(btn){
  const name=btn.dataset.pose
  const next=mixer.clipAction(file.animations.find(a=>a.name===name))
  if(current!==next){current?.fadeOut(.18);current=next.reset().fadeIn(.18).play()}
  bike.base.visible=name==='Ride';resize();shadow.scale.z=bike.base.visible?2.62:1
  if(name==='Ride')angle(1.17)
  else if(name==='Wave')angle(0)
  else controls.target.y=.88
  for(const el of document.querySelectorAll('[data-pose]'))el.setAttribute('aria-pressed',String(el===btn))
  stage.dataset.pose=name
 }
 for(const btn of document.querySelectorAll('[data-pose]'))btn.onclick=()=>show(btn)
 show(document.querySelector('[data-pose]'))
 const play=document.querySelector('#pause')
 play.onclick=()=>{mixer.timeScale=1-mixer.timeScale;play.textContent=mixer.timeScale?'暂停':'播放'}
 function loop(now){
  controls.update();mixer.update(Math.min((now-last)/1000,.06));last=now
  viewer.render(scene,camera)
  requestAnimationFrame(loop)
 }
 loop(last)
},()=>document.querySelector('footer').textContent='模型加载失败，请使用支持 WebGL 2 的浏览器。')
