import {person} from './passers.js'
import * as T from 'three'
import {dishes,halls,prices,lunchBreak} from './outings-rules.js'

const colors=['#166453','#a1402d','#364f78','#8e5c23']
function drawSign(site){
 const c=document.createElement('canvas');c.width=384;c.height=512
 const g=c.getContext('2d')
 const ink=colors[site.i]
 g.fillStyle='#faefd2';g.fillRect(0,0,384,512)
 g.fillStyle=ink;g.fillRect(0,0,384,133);g.fillRect(0,418,384,94)
 g.textAlign='center';g.fillStyle='#fff9e1'
 g.font='bold 49px sans-serif';g.fillText(site.title,192,63)
 g.font='600 23px sans-serif';g.fillText('CAMPUS    /    0'+(site.i+1),192,107)
 g.font='bold 35px sans-serif';g.fillText('点  餐   ·   帮  厨',192,477)
 for(const [j,food] of dishes[site.i].entries()){
   const y=193+j*90
   g.fillStyle=ink;g.textAlign='left';g.font='bold 37px sans-serif'
   g.fillText(food,40,y);g.textAlign='right';g.fillText('◈ '+prices[j],338,y)
   g.fillStyle='#b093684c';g.fillRect(36,y+22,312,2)
 }
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace
 const label=new T.Mesh(new T.PlaneGeometry(.78,1.04),new T.MeshBasicMaterial({map:tex}))
 label.position.z=.061
 site.sign.add(label)
}

// Use the same local axes as the surveyed entrance. Counters are game props.
export function foodStops(meta,scene,views,collisions){
 return halls.map((id,i)=>{
   const hall=meta.quarters[id],[x,y,a,b]=hall.door
   const point=(side,out,h=[.075,.035,.075,.157][i])=>new T.Vector3(x+a*side+b*out,h,-y-b*side+a*out)
   const sign=new T.Mesh(new T.BoxGeometry(.86,1.14,.11),new T.MeshLambertMaterial({color:0x593e2c}))
   sign.position.copy(point(-2.85,2.17));sign.position.y+=.88
   sign.rotation.y=Math.atan2(b,a);sign.name=hall.name+' · 今日菜单'
   const base=new T.Mesh(new T.BoxGeometry(.65,.36,.32),sign.material)
   base.position.y=-.70;sign.add(base);scene.add(sign);sign.updateWorldMatrix(true,true)
   sign.visible=false;collisions.push(sign)
   const key='counter'+i,at=point(-2.18,2.6),title=hall.name
   const spawn=point(-2.2,i===1?4.07:4.47).toArray(),pin=point(-2.2,2.17,1.04).toArray()
   views[key]={name:title+' · 点餐',spawn,pin,eye:spawn,look:pin,pitch:-.19,closeup:true,
     phoneCounter:point(-4.76,4.06).toArray()}
   return {i,id,key,at,title,point,sign,lit:false,server:point(-1.72,2.14)}
 })
}

export function studentLife(scene,walker,camera,stops){
 const trail=[],goal=new T.Vector3()
 let peer=null
 const walking=()=>walker.active&&!walker.riding&&walker.bus==null&&!walker.inRace&&!walker.atHoop
 function tick(friend,now,dt){
   for(const s of stops){
     const visible=camera.position.distanceToSquared(s.at)<45*45
     if(visible&&!s.lit){drawSign(s);s.lit=true}
     s.sign.visible=visible
     const serving=walker.active&&camera.position.distanceToSquared(s.server)<22**2&&walker.position.distanceToSquared(s.server)>.33
     if(serving){
       const npc=s.npc??=person(scene,16+s.i,s.title,new T.Color(colors[s.i]).getHex())
       const pos=npc.root.position
       pos.copy(s.server)
       const yaw=Math.atan2(pos.x-walker.position.x,pos.z-walker.position.z)
       npc.root.rotation.y=npc.root.visible?npc.root.rotation.y+Math.atan2(Math.sin(yaw-npc.root.rotation.y),Math.cos(yaw-npc.root.rotation.y))*(1-Math.exp(-dt*8)):yaw
       npc.root.visible=true
       npc.pose(now*.001,0,0,walker.greeting?1:0)
     }else if(s.npc)s.npc.root.visible=false
   }
   if(peer!==friend||!walking())trail.length=0
   peer=friend
   if(!peer||!walking()||walker.jumpHeight)return
   const feet=walker.position,last=trail.at(-1)
   if(last&&last.distanceToSquared(feet)<.04)return
   if(last&&last.distanceToSquared(feet)>12)trail.length=0
   trail.push(feet.clone())
   let sum=0
   for(let i=trail.length-1;i>0;i--){
     const a=trail[i],b=trail[i-1],len=a.distanceTo(b)
     if(sum+len>=1.63){
       goal.copy(a).lerp(b,(1.63-sum)/len)
       const x=goal.x-.8*(b.z-a.z)/len,z=goal.z+.8*(b.x-a.x)/len
       const [floor,mat,blocked]=walker.inspectPath(x,goal.y,z,goal.x-x,goal.z-z)
       if(!blocked&&floor!==null&&Math.abs(floor-goal.y)<.08&&!/water|pool/.test(mat))goal.set(x,floor,z)
       trail.splice(0,i-1);return
     }
     sum+=len
   }
   goal.copy(trail[0])
 }
 function follows(p){
   return peer===p&&walking()&&(!p.id||p.at.distanceToSquared(walker.position)>36)
 }
 function escort(p,dt,now,light){
   if(!follows(p))return false
   const actor=p.model
   if(!actor)return true
   const obj=actor.root,feet=walker.position
   if(trail.length<2||goal.distanceToSquared(feet)<.49){
     obj.visible=false;actor.shadePose?.(light.dir,false);return true
   }
   const prev=obj.position,d=prev.distanceTo(goal)
   const step=!obj.visible||d>3.2?0:d*(1-Math.exp(-dt*12))
   if(!step)prev.copy(goal);else prev.lerp(goal,step/d)
   const yaw=Math.atan2(prev.x-feet.x,prev.z-feet.z)
   obj.visible=true;obj.rotation.y=yaw
   if(p.role){
     p.phase+=step*4.2
     actor.pose(now*.001,p.phase,Math.min(1,step*35),walker.greeting?1:0)
   }else{
     actor.animate(step,dt,step>dt*3.2,yaw)
     actor.wave(dt,now*.001,walker.greeting)
     actor.shadePose(light.dir,light.daylight)
   }
   return true
 }
 function atMeal(p,clock){
   const next=lunchBreak(clock,p.i)
   // Do not warp either end of a route while the player is beside it.
   if(p.hall==null)p.hall=next
   if(next!==p.hall&&!p.pause&&p.at.distanceToSquared(walker.position)>32**2&&
      (next<0||stops[next].at.distanceToSquared(walker.position)>32**2))p.hall=next
   if(p.hall<0)return false
   if(p.pause&&p.mealYaw!=null)return true
   const angle=(clock.seconds-(p.delay||0)+p.i)*.57
   const site=stops[p.hall]
   p.at.copy(site.point(3.65+1.48*Math.sin(angle),2.52))
   p.mealStill=Math.abs(Math.cos(angle))<.15
   p.mealYaw=site.sign.rotation.y+(Math.cos(angle)>0?-1:1)*Math.PI/2
   return true
 }
 return {tick,escort,atMeal,follows}
}
