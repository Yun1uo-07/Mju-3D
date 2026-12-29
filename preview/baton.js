import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import config from '../course.json'

const [x,y,z]=config.places.field
const {dx,dz,leg,offset}=config.baton
const along=p=>(p.x-x)*dx+(p.z-z)*dz
const at=(s,side,h=y)=>[x+dx*s+side*dz,h,z+dz*s-side*dx]

function course(scene){
 const root=new T.Group()
 root.name='致强 · 交接区'
 root.position.set(x,y+.032,z)
 root.rotation.y=Math.atan2(dx,dz)
 const white=new T.MeshBasicMaterial({color:0xfff3d3})
 const orange=new T.MeshLambertMaterial({color:0xf99b39})
 const mint=new T.MeshBasicMaterial({color:0x4becbd})
 const bar=(w,h,d,a,b,c)=>new T.BoxGeometry(w,h,d).translate(a,b,c)
 const posts=[],checks=[],tips=[]
 for(const mark of [leg,leg*2]){
   for(const side of [-1,1]){
     const u=side*2.13
     posts.push(bar(.07,2,.07,u,1,mark),bar(.3,.09,.37,u,.045,mark))
     tips.push(bar(.1,.44,.1,u,1.58,mark),bar(.1,.19,.1,u,1.95,mark))
     checks.push(bar(.08,.025,2.8,u,.025,mark))
   }
   for(let i=0;i<20;i++){
     checks.push(bar(.207,.02,.21,(i-9.5)*.21,.018,mark+i%2*.21))
     tips.push(bar(.207,.02,.21,(i-9.5)*.21,.018,mark+(1-i%2)*.21))
   }
 }
 root.add(new T.Mesh(mergeGeometries(posts),orange),new T.Mesh(mergeGeometries(checks),white),new T.Mesh(mergeGeometries(tips),mint))
 const stick=new T.Mesh(new T.CylinderGeometry(.047,.047,.47,10),orange)
 for(const sign of [-1,1]){
   const band=new T.Mesh(new T.CylinderGeometry(.049,.049,.045,10),white)
   band.position.y=.148*sign;stick.add(band)
 }
 stick.rotation.z=-.52
 root.add(stick);scene.add(root)
 return {root,stick}
}

export function makeBaton({scene,walker,room,world:w,views,tell}){
 let active,seen,objects
 const previous=walker.holdSprint,duel=walker.racingFriend
 const data=()=>room.state?.activity
 walker.racingFriend=()=>!!active||duel()
 walker.holdSprint=()=>{
   if(!active)return previous()
   const r=data()
   if(!r?.start||room.now()<r.start||r.result)return true
   return active.second?r.phase!=='second'||along(walker.position)>=2*leg+.06:
     r.phase!=='first'||along(walker.position)>=leg+.06
 }
 function end(){
   if(active&&data()?.id===active.id&&!data().result)room.act('cancel',{id:active.id})
   active=null
   if(objects)objects.root.visible=false
 }
 function tick(){
   const r=data(),me=room.state?.me
   if(!walker.active||r?.mode!=='baton'||r.result){end();return}
   if(seen!==r.id){
     seen=r.id
     if(walker.occupied()||walker.riding||w.rider){room.act('cancel',{id:r.id});return}
     const second=r.ids[1]===me,side=second?offset:-offset
     const spawn=at(second?leg:0,side),look=at(second?0:leg,side,1.54)
     views.baton={name:'致强 · 双人接力',spawn,look,pin:look,eye:at(second?leg:0,side,1.68),pitch:-.105}
     w.jump('baton')
     active={id:r.id,second}
     objects??=course(scene)
     objects.root.visible=true
     room.act('ready',{id:r.id})
     tell(second?'第二棒 · 等队友到达，接棒后向前跑':'第一棒 · 倒数后向前跑进交接区',2700)
   }
   if(!active)return
   if(walker.origin!=='baton'||walker.riding||w.rider){end();return}
   if(active.second&&!active.turned&&r.phase==='second'){
     active.turned=true;walker.faceTrack(dx,dz)
     tell('接棒成功 · 向前跑到终点',1900)
   }
   const runner=r.phase==='second'?1:0
   const carrier=r.ids[runner]===me?walker.position:room.poses.find(o=>o.member===r.ids[runner])
   const s=objects.stick
   s.visible=!!carrier
   if(carrier){
     s.position.set((carrier.x-x)*dz-(carrier.z-z)*dx+(runner?-.54:.54),.91,along(carrier))
     s.rotation.z=runner?.56:-.56
   }
 }
 function prompt(hint){
   if(!active)return false
   if(active.second&&data()?.phase==='handoff'){
     const id=active.id
     hint('E','接棒，向前跑',()=>room.act('handoff',{id}))
   }else hint('','',null)
   return true
 }
 return {tick,prompt,end,get active(){return !!active}}
}
