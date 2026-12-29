import {wardrobe} from './wear.js'
import * as T from 'three'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {createScooter} from './scooter.js'
import {readAsset} from './assets.js'

let original
export async function loadMascot(loader) {
 original=(await loader.parseAsync(await readAsset('mascot.glb'),'')).scene
 original.traverse(o=>{
  if(!o.isMesh)return
  o.receiveShadow=true
  o.frustumCulled=false
  const m=o.material
  m.side=T.FrontSide
  m.envMapIntensity=.51
  if(o.name==='Mango'){
   m.roughness=.83;m.color.setRGB(.99,.93,.82)
   // Preserve a soft rim along the silhouette without another drawing pass.
   m.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
      outgoingLight*=mix(vec3(.94,.92,.96),vec3(.98,.92,.70),smoothstep(.22,.61,diffuseColor.r-diffuseColor.b));
      outgoingLight+=.21*rim*diffuseColor.rgb*min(1.,length(outgoingLight));
      #include <opaque_fragment>`)
   }
  }
 })
}
const V=T.Vector3,pi=Math.PI
// Smooth two-segment reach with a bend pole, in the parent's unscaled local frame.
function reach(top,mid,end,target,pole) {
 const A=mid.position.length(),B=end.position.length()
 const v=target.clone().sub(top.position)
 const d=T.MathUtils.clamp(v.length(),Math.abs(A-B)+.001,A+B-.00002)
 v.normalize()
 const p=pole.addScaledVector(v,-v.dot(pole)).normalize()
 const a=(A*A+d*d-B*B)/(2*d)
 const up=v.clone().multiplyScalar(a).addScaledVector(p,Math.sqrt(Math.max(0,A*A-a*a)))
 top.quaternion.setFromUnitVectors(mid.position.clone().normalize(),up.clone().normalize())
 const inv=top.quaternion.clone().invert()
 mid.quaternion.setFromUnitVectors(end.position.clone().normalize(),v.multiplyScalar(d).sub(up).applyQuaternion(inv).normalize())
 end.quaternion.copy(mid.quaternion).invert().multiply(inv)
}
export function createMascot(scene) {
 const root=new T.Group(),body=clone(original)
 root.name='奶娃 · 主角';root.add(body);scene.add(root)
 const bike=createScooter(root)
 const get=k=>body.getObjectByName(k)
 const hip=get('Pelvis'),spine=get('Spine'),head=get('Head')
 const limbs=['L','R'].map((end,i)=>{
  const [thigh,shin,foot,upper,fore,palm,eye]=['Hip','Shin','Ankle','Upper','Fore','Palm','Eye'].map(k=>get(k+end))
  const rest=thigh.position.clone().add(shin.position).add(foot.position)
  return {thigh,shin,foot,upper,fore,palm,eye,rest,s:i?1:-1}
 })
 const soft=document.createElement('canvas')
 soft.width=soft.height=128
 const g=soft.getContext('2d'),grad=g.createRadialGradient(64,64,2,64,64,64)
 grad.addColorStop(0,'#14111ad9');grad.addColorStop(.41,'#16151a88');grad.addColorStop(1,'#10141800')
 g.fillStyle=grad;g.fillRect(0,0,128,128)
 const pad=new T.Mesh(new T.PlaneGeometry(1.49,.88).rotateX(-pi/2),new T.MeshBasicMaterial({map:new T.CanvasTexture(soft),opacity:.47,transparent:true,depthWrite:false}))
 pad.position.y=.029;root.add(pad)
 root.traverse(o=>o.layers.enable(4))
 let phase=0,motion=0,elapsed=0,waving=0
 const shadowCanvas=document.createElement('canvas')
 shadowCanvas.width=shadowCanvas.height=192
 const ctx=shadowCanvas.getContext('2d'),tex=new T.CanvasTexture(shadowCanvas)
 const shadow=new T.Mesh(new T.PlaneGeometry(6,6).rotateX(-pi/2),new T.MeshBasicMaterial({map:tex,transparent:true,opacity:.41,depthWrite:false}))
 shadow.visible=false;scene.add(shadow)
 const lightPoint=new V()
 function shadePose(dir,on){
  shadow.visible=on&&root.visible
  if(!shadow.visible)return
  root.updateMatrixWorld(true)
  shadow.position.copy(root.position);shadow.position.y+=.043
  ctx.clearRect(0,0,192,192)
  ctx.lineCap='round';ctx.strokeStyle='#182025'
  function bar(from,to,radius){
   ctx.beginPath();ctx.lineWidth=radius*64
   for(const t of [from,to]){
    lightPoint.setFromMatrixPosition(t.matrixWorld).sub(root.position)
    lightPoint.addScaledVector(dir,-lightPoint.y/Math.max(.24,dir.y))
    ctx.lineTo(96+lightPoint.x*32,96+lightPoint.z*32)
   }
   ctx.stroke()
  }
  bar(hip,spine,.31);bar(spine,head,.236);bar(head,limbs[0].eye,.156)
  for(const a of limbs){
   bar(a.upper,a.fore,.084);bar(a.fore,a.palm,.066);bar(a.thigh,a.foot,.084)
  }
  if(bike.base.visible)bar(root,hip,.24)
  tex.needsUpdate=true
 }
 function blink(t){
  const k=t%4.85
  const h=Math.max(.065,1-Math.exp(-((k-3.26)**2)/.0031)-.8*Math.exp(-((k-3.54)**2)/.0022))
  for(const a of limbs)a.eye.scale.y=h
 }
 function wave(dt,t,active){
  waving=T.MathUtils.damp(waving,active?1:0,10,dt)
  if(waving<.001)waving=0
 }
 function animate(dist,dt,running,heading,air=0){
  const moving=dist>.00001
  motion=T.MathUtils.damp(motion,moving?1:0,moving?13:10,dt)
  if(motion<.0002)motion=0
  if(moving){
   const h=heading-root.rotation.y
   root.rotation.y+=Math.atan2(Math.sin(h),Math.cos(h))*(1-Math.exp(-dt*16))
  }
  phase=(phase+dist/(running?2.03:1.035))%1
  elapsed+=dt
  const t=elapsed,breathe=Math.sin(t*2.44),swing=Math.cos(2*pi*phase)*motion
  const w=waving
  const bob=motion*(running?.041:.016)*Math.sin(4*pi*phase-.5)
  const y=.544+bob-motion*(running?.06:.032)
  hip.position.set(.026*swing,y,-.0272)
  hip.rotation.set(0,.083*swing,0)
  spine.rotation.set(motion*(running?-.162:-.052)+.012*breathe,-.19*swing,.052*swing)
  spine.scale.y=1+.009*breathe
  head.rotation.set(-spine.rotation.x*.84+.018*Math.sin(t*1.8),.087*swing+.062*Math.sin(t*1.27),-.054*swing+.105*w)
  for(const {s,thigh,shin,foot,upper,fore,palm,rest} of limbs){
   const a=(phase+(s>0?.5:0))%1,stance=running?.27:.5,u=Math.max(0,(a-stance)/(1-stance))
   const z=(running?.271:.257)*motion*(a<stance?a/stance-.5:.5-u*u*(3-2*u))
   const lift=Math.sin(pi*u)*motion*(running?.185:.081)*(1+.46*Math.cos(pi*u))
   const target=rest.clone()
   target.y+=.544-y+lift;target.z+=z
   target.x-=hip.position.x;target.applyQuaternion(hip.quaternion.clone().invert())
   reach(thigh,shin,foot,target,new V(0,0,-1))
   // Cap the downward toe angle by the remaining clearance of a 28 cm foot.
   foot.rotateX(Math.max(-lift/.31,(running?.57:.27)*motion*Math.sin(2*pi*u)))
   const greeting=s===-1?w:0
   upper.rotation.set((s*swing*(running?.86:.52)-motion*.17)*(1-greeting),0,s*(.011*breathe+.07*motion+greeting*1.86))
   fore.rotation.set(motion*(running?.57:.23)*(1-greeting),0,s*greeting*(.72+.47*Math.sin(t*10.5)))
   palm.rotation.set(0,0,s*greeting*.31*Math.sin(t*10.5))
  }
  if(air>0){
   const lift=T.MathUtils.smoothstep(air,0,.65)
   hip.position.y+=air
   spine.rotation.x-=.09*lift
   for(const {s,thigh,shin,foot,upper,fore} of limbs){
     thigh.rotateX((s>0?.65:.32)*lift)
     shin.rotateX(-.78*lift);foot.rotateX(.31*lift)
     upper.rotation.z+=s*.95*lift
     fore.rotation.x+=.28*lift
   }
  }
  pad.material.opacity=.73-air*.47
  blink(t)
  return true
 }
 function mount(on){
  bike.base.visible=on;pad.rotation.z=0;pad.scale.set(on?.8:1,1,on?2.4:1);root.rotation.z=0;motion=waving=0
  body.scale.setScalar(on?.93:1)
  if(!on)animate(0,0,false,0)
 }
 function ride(d,heading,turn,lean,braking,kph=0){
  bike.update(d,turn,braking,kph)
  root.rotation.set(0,heading,lean,'YXZ');pad.rotation.z=-lean
  const t=performance.now()/1000,a=turn*.27
  hip.position.set(0,.882,.17);hip.rotation.set(0,0,0)
  spine.rotation.set(-.19-(braking?.065:0),turn*.08,0);spine.scale.y=1
  head.rotation.set(.173,turn*.15,-lean*.5)
  for(const {s,thigh,shin,foot,upper,fore,palm} of limbs){
   reach(thigh,shin,foot,new V(s*.161,.404,-.02).divideScalar(.93).sub(hip.position),new V(.14*s,0,-1))
   foot.rotateY(s*.49)
   const grip=new V(.29*s,1.1,.166).applyAxisAngle(new V(0,1,0),a)
   grip.z-=.59
   grip.divideScalar(.93).sub(hip.position).sub(spine.position).applyQuaternion(spine.quaternion.clone().invert())
   grip.y+=.048;grip.z+=.026
   reach(upper,fore,palm,grip,new V(s*.93,-.8,.14))
   palm.rotateX(.67)
  }
  blink(t)
 }
 mount(false)
 const dress=wardrobe(head,spine)
 return {dress,root,body,animate,shadePose,mount,ride,wave,headlight:bike.beam,showRider(on){body.visible=on}}
}
