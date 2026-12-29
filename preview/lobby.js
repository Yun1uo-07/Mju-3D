import * as T from 'three'

// All coordinates and state belong to the game. This never processes an image or an identity.
function readerMap(mode){
 const c=document.createElement('canvas');c.width=192;c.height=252
 const g=c.getContext('2d',{willReadFrequently:true})
 const lit=['#77e3ff','#ffe9ae','#69ffcc'][mode]
 const bg=g.createLinearGradient(0,0,0,252)
 bg.addColorStop(0,'#09192c');bg.addColorStop(1,mode===2?'#0b624e':'#154d73')
 g.fillStyle=bg;g.fillRect(0,0,192,252)
 g.fillStyle=lit;g.strokeStyle=lit;g.lineWidth=6;g.lineCap='round'
 for(let x of [-1,1])for(let y of [-1,1]){
   g.beginPath();g.moveTo(96+42*x,109+69*y);g.lineTo(96+66*x,109+69*y);g.lineTo(96+66*x,109+44*y);g.stroke()
 }
 if(mode===2){
   g.beginPath();g.moveTo(55,109);g.lineTo(87,137);g.lineTo(136,79);g.stroke()
 }else{
   g.beginPath();g.ellipse(96,85,23,28,0,0,Math.PI*2);g.stroke()
   g.beginPath();g.arc(96,166,44,Math.PI+.17,2*Math.PI-.17);g.stroke()
   if(mode===1){g.fillStyle='#88ffdb';g.fillRect(26,103,142,5)}
 }
 g.textAlign='center';g.font='bold 28px Microsoft YaHei,sans-serif'
 g.fillText(['请靠近','识别中','请通行'][mode],96,222)
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 return new T.MeshBasicMaterial({map:tex,toneMapped:false})
}
export function entranceSystem(parent,meta){
 const screens=[0,1,2].map(readerMap), glass=new T.MeshPhysicalMaterial({color:0x89bbbc,metalness:.1,roughness:.22,transparent:true,opacity:.42,side:T.DoubleSide,depthWrite:false})
 const steel=new T.MeshStandardMaterial({color:0xb6c2c3,metalness:.61,roughness:.27})
 const light=['#38aaff','#ffc66c','#47ffae'].map(color=>new T.MeshBasicMaterial({color,toneMapped:false}))
 const box=new T.BoxGeometry(),panel=new T.PlaneGeometry(.166,.217)
 const root=new T.Group();parent.add(root);root.name='公寓门厅 · 通行'
 const halls=Object.entries(meta.lobbies).map(([id,c])=>{
  const [x,y,u,v]=meta.quarters[id].door
  return {id,...c,x,z:-y,u,v}
 })
 const sets=new Map()
 function anchor(h,x,s,y){return [h.x+x*h.u-s*h.v,h.threshold+y,h.z-x*h.v-s*h.u]}
 function build(h){
   const group=new T.Group();group.position.set(...anchor(h,0,h.gate,0));group.rotation.y=Math.atan2(h.v,h.u)
   group.name='通道_'+h.id;root.add(group)
   const gates=h.centres.map(x=>{
    const pad=new T.Mesh(panel,screens[0]);pad.position.set(x-h.spacing/2,1.352,.563);group.add(pad)
    const blades=[-1,1].map(side=>{
      const hinge=new T.Group();group.add(hinge)
      hinge.position.set(x+side*(h.spacing/2-.135),.597,0)
      const width=h.spacing/2-.154
      function piece(mat,r,y,w,height,d){
       const obj=new T.Mesh(box,mat);obj.scale.set(w,height,d);obj.position.set(-side*r,y,0);hinge.add(obj);return obj
      }
      piece(glass,width/2,0,width,.548,.029)
      piece(steel,width-.009,0,.021,.552,.038)
      const bar=piece(light[0],width/2,.174,width,.031,.039)
      return {hinge,side,bar}
    })
    return {pad,x,blades,angle:0,progress:0,hold:0,dir:1,stage:0}
   })
   group.traverse(o=>o.layers.enable(4))
   sets.set(h.id,{group,gates})
   return sets.get(h.id)
 }
 function near(p){
  if(!p)return null
  for(const h of halls){
   const dx=p.x-h.x,dz=p.z-h.z
   if(Math.abs(dx)>16||Math.abs(dz)>16)continue
   const x=dx*h.u-dz*h.v,s=-dx*h.v-dz*h.u
   if(Math.abs(x)<h.w+.15&&s>=-4.6&&s<h.depth+.12&&Math.abs(p.y-h.threshold)<1.85)return {h,x,s}
  }
  return null
 }
 let active=null,inside=null
 function state(g,n){
  if(g.stage===n)return
  g.pad.material=screens[n];g.stage=n
  for(const {bar} of g.blades)bar.material=light[n]
 }
 function rotate(g){
  const k=g.angle*g.angle*(3-2*g.angle)
  for(const {hinge,side} of g.blades)hinge.rotation.y=-g.dir*side*k*1.49
 }
 function reset(set){
  for(const g of set.gates){
   g.angle=g.progress=g.hold=0;state(g,0);rotate(g)
  }
 }
 function update(dt,p,riding){
   const loc=near(p)
   if(active&&active.h!==loc?.h){reset(sets.get(active.h.id));active=null}
   inside=loc
   if(!loc)return
   const {h,x,s}=loc
   const set=sets.get(h.id)||build(h)
   active=loc
   for(const g of set.gates){
    const dz=h.gate-s,across=Math.abs(x-g.x)
    const present=!riding&&across<h.spacing*.48&&Math.abs(dz)<1.87&&Math.abs(p.y-h.threshold)<.36
    if(present){
     if(g.progress===0&&g.angle===0)g.dir=dz>=0?1:-1
     g.progress=Math.min(.42,g.progress+dt)
     if(g.progress>=.42)g.hold=1.25
    }else {g.progress=0;g.hold=Math.max(0,g.hold-dt)}
    const occupied=Math.abs(dz)<.87&&across<h.spacing*.56
    if(occupied&&g.angle>.84)g.hold=Math.max(.32,g.hold)
    g.angle=T.MathUtils.clamp(g.angle+(g.hold>0?dt*2.83:-dt*2.21),0,1)
    state(g,g.hold>0?2:present?1:0);rotate(g)
   }
 }
 function blocked(p,move,amount){
  const l=inside
  if(!l||!amount)return false
  const {x,s,h}=l
  const nextX=x+(move.x*h.u-move.z*h.v)*amount
  const ds=(-move.x*h.v-move.z*h.u)*amount,nextS=s+ds
  if(Math.min(s,nextS)>h.gate+.98||Math.max(s,nextS)<h.gate-.98)return false
  const d=Math.abs(nextS-h.gate)
  const gate=sets.get(h.id).gates.find(g=>Math.abs(g.x-nextX)<h.spacing/2-.258)
  if(!gate)return d<.879&&d<Math.abs(s-h.gate)
  return gate.angle<.85&&d<.414&&Math.abs(s-h.gate)>=d
 }
 // Only restrict rendering when ALL four corner rays face the closed
 // interior and the eye is already inside the entrance. Keep the world
 // collision index and shadow casters intact for walking back out.
 const front=new T.Vector3()
 function enclosed(cam){
   const r=near(cam.position)
   if(!r||!inside||r.h!==inside.h||Math.abs(r.x)>1.41)return false
   const dy=cam.position.y-r.h.threshold
   if(r.s<(r.h.id==='04056'?.19:-1.14)||dy<.18||dy>r.h.ceiling-.14)return false
   cam.getWorldDirection(front)
   const cos=-(front.x*r.h.v+front.z*r.h.u)
   const cone=Math.tan(cam.fov*Math.PI/360)*Math.hypot(1,cam.aspect)
   return cos>cone/Math.sqrt(1+cone*cone)+.019
 }
 function show(pos){
   for(const h of halls){
    const visible=Math.abs(pos.x-h.x)<27&&Math.abs(pos.z-h.z)<27&&pos.y<22
    if(visible&&!sets.has(h.id))build(h)
    const set=sets.get(h.id);if(set)set.group.visible=visible
   }
 }
 return {update,blocked,near,enclosed,show,reset(){update(0,null,false)},
   get here(){return inside},get open(){return active?sets.get(active.h.id).gates.filter(g=>g.angle>.85).length:0}}
}

// Brushed steel, tiled stone, timber and wall contact shading are calculated in
// hall space, so diagonal buildings use the same physical scale.
export function materials(obj,id,meta){
 const h=meta.lobbies[id], [x,y,u,v]=meta.quarters[id].door
 const origin=new T.Vector3(x,h.threshold,-y),axis=new T.Vector2(u,-v)
 const own=new Map()
 obj.traverse(o=>{
  if(!o.isMesh)return
  const orig=o.material
  if(own.has(orig)){o.material=own.get(orig);return}
  const m=o.material=orig.clone();own.set(orig,m)
  const name=m.name
  if(name==='Courts_clear'){
   m.transparent=true;m.opacity=.26;m.depthWrite=false;m.side=T.DoubleSide;m.envMapIntensity=1.25
   return
  }
  if(name==='Courts_lighting'||name==='Courts_status'||name==='Courts_lcd'){
   m.emissive.setHex(name==='Courts_lighting'?0xffedcf:name==='Courts_status'?0x29ef9d:0x196883)
   m.emissiveIntensity=name==='Courts_lighting'?1.25:.73;return
  }
  m.envMapIntensity=name==='Courts_brushed'?1.82:.51
  m.customProgramCacheKey=()=>name+'-vestibule'
  m.onBeforeCompile=shader=>{
   shader.uniforms.doorOrigin={value:origin}
   shader.uniforms.doorAxis={value:axis}
   shader.uniforms.doorSize={value:new T.Vector4(h.w,h.depth,h.ceiling,h.gate)}
   shader.vertexShader='uniform vec3 doorOrigin; uniform vec2 doorAxis; varying vec3 vRoom;\n'+shader.vertexShader.replace('#include <project_vertex>',`
     #include <project_vertex>
     vec3 r=(modelMatrix*vec4(transformed,1.)).xyz-doorOrigin;
     vRoom=vec3(dot(r.xz,doorAxis),r.y,dot(r.xz,vec2(doorAxis.y,-doorAxis.x)));
   `)
   const vary=name==='Courts_tile'?`
      vec2 uv=R.xz/.80;
      vec2 px=max(fwidth(uv),vec2(.0003));
      vec2 dd=abs(fract(uv)-.5);
      float joint=max(1.-smoothstep(.001,px.x+.003,dd.x),1.-smoothstep(.001,px.y+.003,dd.y));
      float stone=noiseR(floor(uv+.5));
      float marbling=sin((uv.x+uv.y*.65+stone)*11.+sin(uv.y*5.)+sin(uv.x*9.));
      albedo*=.79+.118*stone+.022*marbling-.37*joint;
      float marks=noiseR(floor(uv*190.));albedo*=.98+.04*marks;
      float gx=abs(R.x)-.594;
      float shoes=length(vec2(max(0.,abs(gx)-.106),max(0.,abs(R.z-doorSize.w)-.62)));
      albedo*=1.-.45*exp(-shoes*6.);
      float striplight=exp(-pow(abs(abs(R.x)-1.4)*1.45,2.));
      albedo+=vec3(.055,.045,.02)*striplight;
      vec3 eye=normalize(cameraPosition-vRoomPos);
      float side=dot(eye.xz,doorAxis);
      float across=dot(eye.xz,vec2(doorAxis.y,-doorAxis.x));
      vec2 refl=R.xz-vec2(side,across)*doorSize.z/max(.06,eye.y);
      float gloss=exp(-pow(abs(abs(refl.x)-1.38)*4.,2.))*smoothstep(0.,.8,refl.y)*(1.-smoothstep(doorSize.y-.9,doorSize.y,refl.y));
      albedo+=vec3(.28,.245,.205)*gloss;
      albedo*=1.-.27*exp(-pow(abs(R.z-doorSize.w)*1.6,2.));
   `:name==='Courts_timber'?`
      albedo*=.95+.041*sin(R.x*83.+sin(R.z*4.))+.045*noiseR(floor(R.xz*vec2(93.,3.)));
   `:name==='Courts_brushed'?`
      albedo*=.94+.076*noiseR(floor(R.yz*vec2(380.,2.)));
      albedo+=vec3(.07)*smoothstep(.31,.96,R.y);
   `:''
   shader.fragmentShader=`
     varying vec3 vRoom;uniform vec4 doorSize;uniform vec2 doorAxis;uniform vec3 doorOrigin;
     float noiseR(vec2 v){vec3 t=fract(v.xyx*.1031);t+=dot(t,t.yzx+33.33);return fract((t.x+t.y)*t.z);}
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 R=vRoom;
      vec3 vRoomPos=doorOrigin+vec3(dot(vec2(doorAxis.x,doorAxis.y),R.xz),R.y,dot(vec2(doorAxis.y,-doorAxis.x),R.xz));
      vec3 albedo=diffuseColor.rgb;
      ${vary}
      float edge=min(doorSize.x-abs(R.x),doorSize.y-R.z);
      float shade=.77+.23*smoothstep(0.,.52,edge);
      shade*=.81+.19*smoothstep(0.,.28,R.y+.018);
      shade*=1.-.18*(1.-smoothstep(.02,.45,doorSize.z-R.y));
      shade+=.14*(1.-smoothstep(.12,2.7,R.z));
      float cove=1.-smoothstep(.10,.85,abs(doorSize.x-abs(R.x)));
      float splash=.18+.14*cos((R.z-.8)*3.12);
      albedo+=cove*vec3(.31,.27,.22)*splash*smoothstep(.4,2.57,R.y);
      diffuseColor.rgb=albedo*shade;
    `)
  }
 })
}
