import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {surface} from './stone.js'
import {platforms} from './shuttle-line.js'

const V=T.Vector3,pi=Math.PI
const shell=0xf5f4eb,trim=0x18242b,metal=0x9dacb2,slate=0x42546a,blue=0x284469
// Bake painted parts into one vertex-coloured draw per rigid assembly.
function batch(){
 const parts=[]
 function add(color,g,x=0,y=0,z=0,rx=0,rz=0){
  g.rotateX(rx);g.rotateZ(rz);g.translate(x,y,z)
  g.deleteAttribute('uv')
  const rgb=new T.Color(color),values=new Float32Array(g.attributes.position.count*3)
  for(let i=0;i<values.length;i+=3)rgb.toArray(values,i)
  g.setAttribute('color',new T.BufferAttribute(values,3))
  parts.push(g.index?g.toNonIndexed():g)
 }
 function box(color,x,y,z,w,h,d,r=0,rx=0){
  add(color,r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),x,y,z,rx)
 }
 function oval(color,x,y,z,w,h,d){
  add(color,new T.SphereGeometry(1,12,8).scale(w,h,d),x,y,z)
 }
 function bar(color,a,b,r){
  const v=new V(...a),d=new V(...b).sub(v),g=new T.CylinderGeometry(r,r,d.length(),8)
  const centre=v.addScaledVector(d,.5)
  add(color,g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new V(0,1,0),d.normalize())),...centre.toArray())
 }
 function mesh(parent){
  const m=new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({vertexColors:true,roughness:.46,metalness:.1}))
  m.castShadow=m.receiveShadow=true;parent.add(m)
  return m
 }
 return {add,box,oval,bar,mesh}
}

// Windshield and nose share curved horizontal sections, tapered towards the roof.
function skin(rows){
 const p=[],tri=[],steps=24
 for(const [y,z,w,bow] of rows){
  for(let j=0;j<=steps;j++){
   const t=j/steps*2-1
   p.push(t*w,y,z+bow*(.42*t*t+.58*t**6))
   if(j&&p.length/3>steps+1){
    const b=p.length/3-1,a=b-steps-1
    tri.push(a-1,b-1,b,a-1,b,a)
   }
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(tri)
 g.computeVertexNormals()
 return g
}
function label(parent,tex,w,h,x,y,z,yaw=pi,tilt=0){
 const o=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}))
 o.position.set(x,y,z);o.rotation.set(tilt,yaw,0,'YXZ');parent.add(o)
 return o
}
function coach(){
 const root=new T.Group()
 root.name='校园小白'
 const b=batch(),{box,oval,bar,add}=b
 box(trim,0,.344,.06,1.49,.24,3.84,.065)
 box(shell,0,.45,-.01,1.72,.16,4.02,.072)
 box(0x57656d,0,.545,.14,1.58,.041,3.72)
 box(shell,0,2.142,.155,1.797,.175,3.96,.085)
 box(trim,0,2.049,.19,1.758,.049,3.78)
 box(shell,0,.73,1.976,1.72,.86,.22,.09)
 box(trim,0,1.189,2.009,1.707,.083,.054)
 for(const side of [-1,1])bar(trim,[side*.83,1.064,2.015],[side*.83,2.1,2.015],.04)
 box(trim,0,.326,2.08,1.66,.089,.092,.03)
 const rearPanel=surface(384,80,c=>{
   c.fillStyle='#26585b';c.fillRect(0,0,384,80);c.fillStyle='#f6ecd5'
   c.textAlign='center';c.font='bold 52px sans-serif';c.fillText('校 园 小 白',192,59)
 })
 label(root,rearPanel,.62,.13,0,.651,2.094,0)
 bar(metal,[-.8,.942,2.09],[.8,.942,2.09],.017)
 box(shell,0,.57,-1.852,1.707,.751,.463,.137)
 box(trim,0,.971,-1.78,1.61,.136,.606,.047)
 add(shell,skin([[.204,-2.066,.756,.089],[.279,-2.148,.84,.139],[.464,-2.17,.864,.15],
  [.762,-2.149,.866,.18],[.938,-2.108,.85,.186]]))
 add(trim,skin([[.927,-2.116,.865,.19],[1.006,-2.108,.871,.175]]))
 add(trim,skin([[1.914,-1.84,.83,.153],[2.036,-1.766,.845,.157],[2.137,-1.666,.793,.136],[2.204,-1.55,.718,.11]]))
 const glass=new T.MeshStandardMaterial({color:0x48636a,transparent:true,opacity:.39,roughness:.13,metalness:.23,envMapIntensity:1.85,side:T.DoubleSide,depthWrite:false})
 const wind=new T.Mesh(skin([[.999,-2.113,.862,.162],[1.15,-2.09,.858,.157],[1.787,-1.89,.855,.147],[1.914,-1.84,.83,.153]]),glass)
 root.add(wind)
 const backWindow=new T.Mesh(new T.PlaneGeometry(1.67,.89),glass);backWindow.position.set(0,1.613,2.014);root.add(backWindow)
 for(const s of [-1,1]){
  const curtain=new T.Mesh(new T.PlaneGeometry(2.68,.9),glass)
  curtain.rotation.y=s*pi*.5;curtain.position.set(.839*s,1.59,.6);root.add(curtain)
 }
 for(const s of [-1,1]){
  bar(shell,[s*.856,.91,-1.94],[s*.858,1.926,-1.607],.058)
  bar(shell,[s*.858,1.926,-1.607],[s*.758,2.146,-1.496],.06)
  for(const z of [-.74,.16,1.06,1.94]){
   bar(trim,[s*.828,.49,z],[s*.828,2.083,z],.038)
   bar(metal,[s*.79,.55,z],[s*.79,2.06,z],.017)
  }
  // Open front step, powder-coated rails and slate passenger side screens.
  box(0x3e5064,s*.832,.81,.623,.062,.65,2.657,.018)
  box(trim,s*.832,1.144,.622,.063,.051,2.69)
  box(shell,s*.834,.379,.628,.078,.196,2.677,.03)
  box(shell,s*.83,.37,-1.195,.25,.133,.81,.034)
  box(0x757d7b,s*.864,.449,-1.2,.19,.032,.765)
  box(trim,s*.827,.779,-.751,.091,.673,.125)
  box(shell,s*.847,1.239,-1.759,.098,.64,.115,.03,.26)
  bar(trim,[s*.83,1.332,-1.746],[s*1.05,1.39,-1.738],.023)
  box(shell,s*1.024,1.398,-1.774,.178,.236,.124,.049)
  box(0x31494d,s*1.025,1.398,-1.707,.143,.193,.03,.014)
  for(const [px,y,r,z] of [[.569,.664,.13,-2.113],[.725,.818,.067,-2.067],[.68,.373,.107,-2.085]]){
   oval(y<.5?trim:metal,s*px,y,z,r*1.24,r*1.14,.064)
   oval(trim,s*px,y,z-.043,r*.871,r*.9,.034)
   oval(y>.76?0xf79927:0xe0edf0,s*px,y,z-.064,r*.623,r*.621,.027)
  }
  bar(trim,[s*.55,1.029,-2.081],[s*.23,1.237,-2.088],.014)
  bar(trim,[s*.21-.255,1.23,-2.095],[s*.21+.255,1.23,-2.095],.009)
  box(0xa8352a,s*.7,.675,2.101,.166,.321,.064,.028)
  for(const z of [-1.29,1.33])oval(trim,s*.815,.38,z,.094,.261,.351)
 }
 for(const z of [-1.18,-.28,.62,1.52]){
  box(slate,0,.839,z,1.479,.153,.477,.063)
  box(slate,0,1.08,z+.224,1.486,.526,.126,.06,-.109)
  bar(metal,[-.699,1.356,z+.224],[.699,1.356,z+.224],.023)
  for(const s of [-1,1])bar(metal,[s*.46,.51,z],[s*.46,.78,z],.029)
 }
 bar(trim,[-.34,.575,-1.62],[-.34,1.203,-1.59],.037)
 box(0x263237,-.34,1.093,-1.812,.769,.266,.241,.057)
 box(metal,-.34,1.163,-1.684,.547,.012,.013)
 const wheel=batch()
 wheel.add(trim,new T.TorusGeometry(.184,.019,7,30),0,0,0)
 for(const a of [0,pi,-pi*.5])wheel.bar(0x536571,[0,0,0],[.17*Math.cos(a),.17*Math.sin(a),0],.019)
 wheel.oval(trim,0,0,.006,.074,.067,.04)
 wheel.oval(metal,0,0,.042,.034,.034,.008)
 const steering=wheel.mesh(root)
 steering.name='steering';steering.position.set(-.34,1.202,-1.59);steering.rotation.x=.65
 const driver=batch()
 driver.box(0x456783,-.34,1.168,-1.142,.385,.49,.249,.088)
 driver.oval(0xdca67c,-.34,1.574,-1.17,.125,.159,.117)
 driver.oval(0x222026,-.34,1.655,-1.167,.137,.106,.129)
 for(const s of [-1,1])driver.bar(0x567991,[-.34+s*.181,1.328,-1.155],[-.34+s*.168,1.21,-1.58],.052)
 driver.mesh(root).name='driver'
 box(shell,0,.336,-2.163,.473,.115,.033,.012)
 b.mesh(root)
 // Each axle pair rotates around its shared X axis.
 const axle=batch()
 for(const s of [-1,1]){
  for(const [x,r,h,c] of [[.784,.276,.218,0x141a1e],[.891,.192,.033,metal],[.908,.148,.025,trim],[.925,.072,.02,metal]])
   axle.add(c,new T.CylinderGeometry(r,r,h,24),s*x,0,0,0,pi/2)
  for(let j=0;j<6;j++)axle.bar(metal,[s*.929,0,0],[s*.923,.158*Math.cos(j*pi/3),.158*Math.sin(j*pi/3)],.012)
 }
 const front=axle.mesh(root);front.position.set(0,.278,-1.29);front.name='axle'
 const rear=front.clone();rear.position.z=1.33;root.add(rear)
 const display=surface(512,64,c=>{
  c.fillStyle='#10171a';c.fillRect(0,0,512,64)
  c.font='bold 53px "Microsoft YaHei",sans-serif';c.textAlign='center';c.fillStyle='#ff5444'
  c.shadowColor='#d52015';c.shadowBlur=5;c.fillText('闽江大学欢迎您',256,51)
  c.fillStyle='#12131344'
  for(let i=0;i<512;i+=4)c.fillRect(i,0,1,64)
 })
 label(root,display,1.24,.154,0,2.009,-1.838,pi,-.404)
 const badge=surface(192,192,c=>{
  c.fillStyle='#f8f7ed';c.strokeStyle='#546c72';c.lineWidth=6
  for(const r of [88,64]){c.beginPath();c.arc(96,96,r,0,2*pi);c.fill();c.stroke()}
  c.fillStyle='#536973';c.font='bold 66px serif';c.fillText('闽',64,117)
 })
 label(root,badge,.25,.25,0,.667,-2.172)
 const shade=surface(64,64,c=>{
  const g=c.createRadialGradient(32,32,5,32,32,32)
  g.addColorStop(0,'#0b1919b5');g.addColorStop(.67,'#1016198a');g.addColorStop(1,'#10161900')
  c.fillStyle=g;c.fillRect(0,0,64,64)
 })
 const blob=new T.Mesh(new T.PlaneGeometry(3.26,6.39).rotateX(-pi/2),new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false}))
 blob.position.y=.037;root.add(blob)
 return root
}

export function shuttleModels(scene){
 const models=new Map(),signs=[]
 let master
 const guests=new Map(),poses=[]
 const colors=[0x7fb6ab,0xd8a053,0x7285ae,0xb35f50,0x5d9a86]
 // Pool just the nearby curb passengers. A stopped bus exchanges seats
 // in staggered order, with outgoing students using the far end of the bay.
 function curb(bus,eye){
   for(const actor of poses)actor.visible=false
   if(!bus)return
   const atStop=bus.door,station=atStop?bus.stop:bus.next
   if(eye.distanceToSquared(station.pad)>52**2)return
   const count=atStop?bus.npc:2
   for(let i=0;i<count+(atStop&&bus.trip?bus.arriving:0);i++){
     const out=i>=count,j=out?i-count:i
     const time=atStop?bus.age-j*.43:0
     if(time>=(out?2.9:1.25)||out&&time<0)continue
     let a=poses[i]
     if(!a){
       a=new T.Group();a.name='小白站台 · 同学'
       const top=batch()
       top.box(colors[1+i%4],0,1.105,0,.396,.55,.237,.076)
       top.box(0x304657,0,1.112,.148,.319,.407,.16,.058)
       top.oval(0xe6b58b,0,1.532,-.018,.134,.172,.132)
       top.oval(0x31292a,0,1.616,.001,.143,.115,.143)
       for(const s of [-1,1])top.bar(colors[1+i%4],[s*.21,1.307,0],[s*.256,.86,-.04],.062)
       top.mesh(a)
       for(const s of [-1,1]){
         const legs=batch()
         legs.bar(0x293747,[0,0,0],[0,-.72,0],.085)
         legs.box(0xe9dfcc,0,-.78,-.04,.15,.135,.251,.038)
         const limb=legs.mesh(a);limb.position.set(s*.103,.85,0)
       }
       poses[i]=a;scene.add(a)
     }
     a.visible=true
     const phase=T.MathUtils.clamp(time/(out?2.9:1.25),0,1)
     const walk=out?1-phase:phase
     a.position.copy(station.pad).addScaledVector(station.forward,out?4+j*.78:-.3-j*.82)
     if(atStop){
       const step=bus.at.clone().addScaledVector(station.side,1.05).addScaledVector(station.forward,1.16)
       a.position.lerp(step,walk)
       a.position.y+=.32*Math.max(0,walk*5-4)
     }
     const dir=out?1:-1
     a.rotation.y=Math.atan2(-dir*station.side.x,-dir*station.side.z)+(out?.68:-.22)
     a.children[1].rotation.x=walk?Math.sin(time*11)*.44:0
     a.children[2].rotation.x=-a.children[1].rotation.x
   }
 }
 function passenger(mascot,npc,skin){
   const guest=skin==='egg'
   const key=guest?skin:mascot?5:npc||0
   if(!guests.has(key)){
    const group=new T.Group(),b=batch()
    if(skin==='egg'){
     b.oval(0xffdb51,0,.29,0,.25,.282,.231)
     b.oval(0xffdb51,0,.442,0,.194,.189,.186)
     for(const s of [-1,1]){
       b.oval(0xaece66,s*.089,.501,-.154,.039,.041,.02)
       b.oval(0x151914,s*.089,.501,-.173,.021,.023,.012)
     }
    }else if(mascot){
     b.oval(0xf4c542,0,.27,.028,.224,.298,.218)
     b.oval(0xf7c942,0,.532,-.024,.151,.203,.162)
     for(const s of [-1,1]){
      b.oval(0x528c43,.085*s,.57,-.158,.033,.041,.029)
      b.oval(0x232622,.085*s,.57,-.18,.019,.026,.013)
     }
    }else{
     b.box(colors[key],0,.247,0,.399,.478,.245,.09)
     b.oval(0xe0a979,0,.629,-.02,.129,.157,.124)
     b.oval(0x342622,0,.69,.009,.137,.109,.134)
    }
    b.mesh(group);guests.set(key,group)
   }
   return guests.get(key).clone()
 }
 function show(bus,eye,night,riders){
  let root=models.get(bus.id)
  if(eye.distanceToSquared(bus.at)>175**2){if(root)root.visible=false;return}
  if(!root){
   master??=coach()
   root=master.clone()
   root.name='校园小白 · '+(bus.id+1)+'号车'
   const num=surface(96,96,c=>{
    c.lineWidth=6;c.strokeStyle=c.fillStyle='#fc574d';c.beginPath();c.arc(48,48,39,0,2*pi);c.stroke()
    c.font='bold 51px sans-serif';c.textAlign='center';c.fillText(String(bus.id+1),48,66)
   })
   label(root,num,.145,.145,-.583,1.812,-1.888,pi,-.305)
   const lights=batch()
   for(const s of [-1,1])lights.oval(0xffefbc,s*.569,.664,-2.22,.096,.095,.044)
   const lamps=lights.mesh(root);lamps.name='lamps'
   lamps.material.emissive.setHex(0xffe8b9)
   if(bus.manual){
     const b=batch()
     for(const s of [-1,1])b.box(0xff3527,s*.7,.684,2.14,.136,.266,.02,.01)
     const tail=b.mesh(root);tail.name='tail'
     tail.material.emissive.setHex(0xff3015)
     const band=batch()
     band.box(0xffffff,0,.795,2.107,1.16,.069,.012)
     for(const s of [-1,1])band.box(0xffffff,s*.871,1.046,.624,.014,.052,2.649)
     band.mesh(root).name='rank'
   }
   root.userData.guests=new Map()
   models.set(bus.id,root);scene.add(root)
  }
  const seats=root.userData.guests
  for(const [slot,o] of seats){
   if(!riders.some(p=>p.bus===bus.id&&p.slot===slot&&o.userData.skin===p.skin&&o.userData.m===p.m&&o.userData.npc===p.npc)){
    root.remove(o);seats.delete(slot)
   }
  }
  for(const p of riders){
   if(p.bus!==bus.id||seats.has(p.slot))continue
   const model=passenger(p.m,p.npc,p.skin)
   model.userData.skin=p.skin
   model.userData.npc=p.npc
   model.userData.m=p.m
   model.position.set((p.slot%2?1:-1)*.422,.901,-.28+.9*Math.floor((p.slot-1)/2))
   root.add(model);seats.set(p.slot,model)
  }
  root.visible=true;root.position.copy(bus.at);root.rotation.set(bus.pitch,bus.yaw,0,'YXZ')
  for(const o of root.children){
   if(o.name==='axle')o.rotation.x=-bus.metres/.276
   if(o.name==='driver')o.visible=!bus.cockpit
   if(o.name==='steering')o.rotation.z=-(bus.steer||0)*1.4
   if(o.name==='tail')o.visible=bus.brake
   if(o.name==='rank')o.material.color.setHex([0x1f867b,0x296adc,0xe6a632][bus.badge]||0x1f867b)
   if(o.name==='lamps')o.visible=night
  }
 }
 function stations(eye){
  for(const [i,stop] of platforms.entries()){
   let pole=signs[i]
   if(eye.distanceToSquared(stop.at)>108**2){if(pole)pole.visible=false;continue}
   if(!pole){
    pole=signs[i]=new T.Group();scene.add(pole)
    const b=batch()
    b.bar(trim,[0,-.1,0],[0,2.13,0],.034)
    b.box(blue,0,2.03,0,1.012,.58,.079,.036)
    b.box(0xffc073,0,2.325,0,.97,.035,.071)
    b.mesh(pole)
    const sign=surface(512,256,c=>{
     c.fillStyle='#19375b';c.fillRect(0,0,512,256)
     c.fillStyle='#ffd08b';c.font='bold 37px sans-serif';c.fillText('小白   /   0'+(i+1),29,49)
     c.fillStyle='white';c.font='bold 60px sans-serif';c.fillText(stop.name,26,141)
     c.font='38px sans-serif';c.fillText('开往'+stop.terminal+'    →',27,219)
    })
    for(const s of [-1,1])label(pole,sign,.98,.514,0,2.03,s*.044,s>0?0:pi)
    pole.name='小白候车点 · '+stop.name;pole.position.copy(stop.at).addScaledVector(stop.forward,-3.7)
    pole.rotation.y=Math.atan2(-stop.side.x,-stop.side.z)+.61
   }
   pole.visible=true
  }
 }
 return {curb,show,stations,models}
}
