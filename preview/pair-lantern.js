import * as T from 'three'

// A temporary paper lantern is visible only to the two participants.
// Its light is baked into a soft sprite, so it adds no dynamic lights to campus.
function makeLamp(scene){
 const root=new T.Group()
 root.name='同游 · 纸灯'
 const metal=new T.MeshStandardMaterial({color:0x7a382a,roughness:.72})
 const gold=new T.MeshBasicMaterial({color:0xffd879})
 const paper=new T.MeshStandardMaterial({color:0xff6c43,emissive:0xff8837,roughness:1})
 function part(geometry,m,y){
   const mesh=new T.Mesh(geometry,m)
   root.add(mesh);mesh.position.y=y;return mesh
 }
 const glow=document.createElement('canvas')
 glow.width=glow.height=96
 const pen=glow.getContext('2d'),r=pen.createRadialGradient(48,48,0,48,48,48)
 r.addColorStop(0,'#ffc25dee');r.addColorStop(.4,'#ffb63b80');r.addColorStop(1,'#ff922b00')
 pen.fillStyle=r;pen.fillRect(0,0,96,96)
 const halo=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(glow),transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
 halo.position.y=1.52;halo.scale.setScalar(1.85);root.add(halo)
 part(new T.SphereGeometry(.29,16,10),paper,1.52).scale.y=1.17
 for(let i=0;i<6;i++){
   const wire=part(new T.TorusGeometry(.293,.005,4,28),metal,1.52)
   wire.scale.y=1.17;wire.rotation.y=Math.PI*i/6
 }
 for(const y of [1.22,1.82]){
   part(new T.CylinderGeometry(.153,.153,.07,16),metal,y)
   part(new T.CylinderGeometry(.158,.158,.017,16),gold,y)
 }
 part(new T.CylinderGeometry(.018,.02,.22,8),gold,1.085)
 part(new T.CylinderGeometry(.02,.05,.21,8),paper,.9)
 part(new T.RingGeometry(.66,.702,36),gold,.075).rotation.x=-Math.PI/2
 part(new T.ConeGeometry(.088,.118,5),gold,2.055).rotation.z=Math.PI
 const capsule=new T.Group()
 for(const item of root.children.slice())if(item.position.y>.4)capsule.add(item)
 root.add(capsule);scene.add(root)
 return {root,light(lit,t){
   capsule.position.y=.043*Math.sin(t*.0024)
   gold.color.set(lit?0xfffcce:0xffd078)
   paper.emissiveIntensity=lit?1.6:.13
   halo.material.opacity=lit?.88:.23
 }}
}
export function pairLantern(scene,room,walker,places){
 const motion=matchMedia('(prefers-reduced-motion: reduce)')
 let lamp
 return (now,hint)=>{
   const game=room.state,a=game?.activity
   if(lamp)lamp.root.visible=false
   if(!walker.active||a?.mode!=='lights'||a.result||a.until<=room.now())return false
   const id=a.sites[a.round][a.ids.indexOf(game.me)],o=places.find(p=>p.id===id)
   if(!o||walker.position.distanceToSquared(o.start)>80**2)return false
   const lit=a.lit.includes(game.me)
   lamp??=makeLamp(scene)
   const pos=lamp.root.position
   pos.copy(o.start).addScaledVector(o.f,2.25)
   pos.x+=o.f.z*.92;pos.z-=o.f.x*.92
   pos.y=walker.groundAt(pos)
   lamp.root.visible=true
   lamp.light(lit,motion.matches?0:now)
   if(walker.position.distanceToSquared(o.start)>64||walker.riding||walker.bus!=null||walker.atHoop)return false
   const seconds=a.sync?' · '+Math.max(0,Math.ceil((a.sync-room.now())/1000))+' 秒':''
   if(lit)return false
   hint('E','点亮纸灯'+seconds,()=>room.act('light',{id:a.id,round:a.round}))
   return true
 }
}
