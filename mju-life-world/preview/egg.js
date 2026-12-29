import * as T from 'three'
import {BLUE,WHITE,contact,dye,form,group,line,oval,shell} from './cast-geometry.js'
import {createScooter} from './scooter.js'

const honey=0xffd347,cream=0xffdd52
function build(root){
 const body=group(root,'pear',0,.48,0)
 shell(body,cream,[[-.399,0,0],[-.385,.157,.147],[-.344,.271,.248],
   [-.254,.364,.323],[-.123,.408,.367,-.009],[.013,.402,.363,-.012],
   [.142,.36,.322],[.26,.296,.271],[.37,.245,.231],[.448,.181,.174],[.503,.092,.09],[.514,0,0]
 ],48,4)
 oval(body,cream,0,-.178,.345,.063,.058,.066,24)
 const eyes=group(body,'eyes',0,.329,-.19)
 for(const s of [-1,1]){
   const socket=group(eyes,'iris'+s,s*.148,0,0)
   socket.rotation.set(.37,-s*.53,0,'YXZ')
   oval(socket,0x8aa342,0,0,0,.065,.068,.023,24)
   oval(socket,0xc2d977,0,0,-.005,.061,.066,.025,24)
   oval(socket,0x131714,-s*.006,-.003,-.023,.035,.039,.017,24)
   oval(socket,0xfbfcec,-.013,.013,-.038,.006,.006,.003)
   const wing=group(body,'wing'+s,s*.323,.108,0)
   wing.rotation.z=s*.69
   shell(wing,cream,[[-.186,0,0],[-.173,.036,.04],[-.133,.051,.056],[-.061,.062,.068],[.034,.057,.067],[.057,0,0]],22)
   const foot=group(root,'foot'+s,s*.216,.137,0)
   shell(foot,honey,[[-.136,0,0,-.04],[-.13,.073,.114,-.04],[-.107,.094,.138,-.04],
     [-.066,.093,.13,-.032],[-.028,.085,.09],[.064,.107,.103],[.113,0,0]])
   for(const x of [-.046,0,.046])oval(foot,honey,x,-.1,-.139+Math.abs(x)*.38,.042,.034,.047,14)
 }
 line(body,0x69371a,[[-.082,.251,-.264],[-.045,.242,-.278],[0,.239,-.282],[.045,.242,-.278],[.082,.251,-.264]],.0064,20)
 const hat=group(body,'hat',0,.465,0)
 shell(hat,BLUE,[[-.043,.222,.223],[.011,.218,.213],[.08,.177,.169],[.131,.089,.086],[.144,0,0]])
 shell(hat,WHITE,[[-.037,.224,.224],[-.014,.225,.224]])
 oval(hat,BLUE,0,-.026,-.166,.181,.017,.145,24)
 oval(hat,WHITE,0,.144,0,.022,.013,.022)
}
export function egg(scene,footOnly){
 const root=form('egg',build),get=name=>root.getObjectByName(name)
 const body=get('pear'),hat=get('hat'),eyes=get('eyes')
 const limbs=[-1,1].map(s=>({s,wing:get('wing'+s),foot:get('foot'+s)}))
 const bike=footOnly?null:createScooter(root)
 const pad=contact(root),shadow=contact(scene)
 root.name='奶蛋';root.visible=shadow.visible=false;scene.add(root)
 root.traverse(o=>o.layers.enable(4));shadow.layers.enable(4)
 const change=dye(root)
 function dress(id){hat.visible=!!id;change(id)}
 function shadePose(sun,on){
   shadow.visible=on&&root.visible
   if(!shadow.visible)return
   const factor=.46/Math.max(.24,sun.y)
   shadow.position.copy(root.position).addScaledVector(sun,-factor)
   shadow.position.y=root.position.y+.024
   shadow.rotation.y=Math.atan2(sun.x,sun.z)
   shadow.scale.z=factor+.4
   shadow.material.opacity=.47
 }
 let phase=0,w=0,greeting=0,mounted=false
 function wave(dt,t,on){
   greeting=T.MathUtils.damp(greeting,on?1:0,12,dt)
   eyes.scale.y=.07+.93*T.MathUtils.smoothstep(Math.abs((t+.07)%3.9-.16),.016,.105)
   limbs[0].wing.rotation.z=-.69-greeting*(1.51+.39*Math.sin(t*12))
 }
 function animate(d,dt,run,yaw,air=0){
   const diff=yaw-root.rotation.y
   if(d>.0001)root.rotation.y+=Math.atan2(Math.sin(diff),Math.cos(diff))*(1-Math.exp(-dt*16))
   w=T.MathUtils.damp(w,d>.0001?1:0,12,dt)
   phase=(phase+d/(run?2.08:1.23))%1
   const a=phase*Math.PI*2,swing=Math.sin(a)*w,tuck=T.MathUtils.smoothstep(air,0,.55)
   body.position.y=.48+air+Math.abs(swing)*(run?.067:.033)
   body.rotation.set(-w*.09-tuck*.1,-swing*.08,swing*.073)
   for(const {s,foot,wing} of limbs){
     foot.position.set(s*.216,.137+air+Math.max(0,s*w*Math.cos(a))*(run?.13:.075)+.056*tuck,s*swing*(run?.214:.123)-tuck*.092)
     foot.rotation.set(-s*swing*.19+tuck*.41,-s*.11,0)
     wing.rotation.x=s*swing*.82
     if(s>0)wing.rotation.z=.69+tuck*.79
   }
   pad.material.opacity=.71-air*.43
   return true
 }
 function mount(on){
   mounted=on
   if(bike)bike.base.visible=on
   root.rotation.z=0;pad.scale.set(on?.75:1,1,on?1.72:1)
   for(const {wing} of limbs)wing.scale.y=1
   w=greeting=0;body.position.z=0;body.scale.setScalar(on?.8:1)
   if(!on){animate(0,0,false,0);wave(0,0,false)}
 }
 function ride(d,yaw,turn,lean,braking,kph){
   bike.update(d,turn,braking,kph)
   root.rotation.set(0,yaw,lean,'YXZ')
   body.position.set(0,1.084,.072)
   body.rotation.set(braking?-.17:-.085,turn*.16,-lean*.36)
   for(const {s,foot,wing} of limbs){
     foot.position.set(s*.16,.81,-.068);foot.rotation.set(.51,-s*.18,0)
     wing.rotation.set(1.43,0,s*.22);wing.scale.y=2.96
   }
 }
 dress(0);mount(false)
 return {root,body,dress,mount,ride,animate,wave,shadePose,headlight:bike?.beam,
   showRider(on){body.visible=on;for(const {foot} of limbs)foot.visible=on;pad.visible=on||mounted}}
}
