import {schedule,regulars} from './routine-rules.js'
import {stroll} from './encounters.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {surface} from './stone.js'
import paths from './npc-paths.json'

// A small, local cast. It never occupies network slots or unlocks pair stamps.
const cast=[
 ['east','阿川','迎新志愿者','第一次来？往里走到旗杆前，就是芙蓉广场。我在那儿等过好多次室友。','furong'],
 ['west','星然','摄影社','想拍倒影的话，建议傍晚去栈道。顺着水岸走就能找到好角度。','boardwalk'],
 ['pool','小棠','散步的同学','我喜欢沿水渠去看台阶那边的喷泉。要一起去芙蓉广场吗？','furong'],
 ['lotus','子瑜','校报记者','今天想拍红瓦和钟楼。从主楼外侧能把它们都拍进去。','clock'],
 ['flag','大可','轮滑社','想找个地方跑两圈？去致强吧，林野在那儿等人一起跑。','field'],
 ['gallery','阿岑','赶课的同学','一号楼和二号楼之间有折返楼梯。从那儿可以上风雨廊。','pic301'],
 ['stairs','阿葵','建筑爱好者','每次走过这段石板路，我都会抬头看一眼连廊的柱子。','gallery'],
 ['library','书言','读书会','刚还完书，准备去第四食堂。一起去看看吃点什么？','04047'],
 ['lane','小黎','田径队','要不要试试直道冲刺？在场边找林野，他会帮你计时。','field'],
 ['dorm','安安','学生助理','第一次来找立德二号楼吗？门厅在靠第一食堂的这一边。','pic302'],
 ['cafe','豆子','美食社','我刚吃完，准备去青芝河边散散步。走栈道那一段吧。','boardwalk'],
 ['mingda','阿夏','明达同学','去食堂吗？我和舍友约在菊园餐厅碰面。','04047'],
 ['garden','叶青','植物社','从这儿往教学楼走，路上能看到一排红屋顶。想去看看吗？','teachingWalk'],
 ['boardwalk','小屿','写生社','光线快变了，我想去图书馆前再画一张。要去博学广场吗？','boxue']
]
const shade=surface(64,64,c=>{
 const g=c.createRadialGradient(32,32,2,32,32,32)
 g.addColorStop(0,'#111c19b5');g.addColorStop(.6,'#111c1944');g.addColorStop(1,'#111c1900')
 c.fillStyle=g;c.fillRect(0,0,64,64)
})
const ink=new T.MeshLambertMaterial({vertexColors:true}),shadow=new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false})
const shadowGeo=new T.PlaneGeometry(.94,.64).rotateX(-Math.PI/2)
const tau=Math.PI*2
// Rigid pieces share one vertex-coloured mesh per joint. No rider, scooter,
// extra lights, cloth textures or per-frame canvas redraws on a passer-by.
export function person(scene,id,name,apron){
 const root=new T.Group(),body=new T.Group(),arms=[],legs=[]
 root.name=(apron?'食堂搭档 · ':'路过的同学 · ')+name
 root.add(body);scene.add(root)
 const blob=new T.Mesh(shadowGeo,shadow);blob.position.y=.015;root.add(blob)
 root.scale.setScalar([.98,1.025,.955,1,.94][id%5])
 const palette=[0x45677b,0xb36a57,0xe4c7a1,0x718b67,0x455280,0xe4b24f,0x864b57,0x578f87]
 const coat=apron?0xeee6d5:palette[id%8],denim=[0x334354,0x454444,0x626457][id%3]
 const linen=0xefe8d8,skin=[0xe2ae8c,0xd09a76,0xeebf97][id%3],hair=id%2?0x281f20:0x3c302c
 const bag=[0x273435,0x595978,0x86513b,0x647456][id%4]
 const cap=id%3===0,ponytail=id%3===1
 function piece(parent,x,y,z,draw){
   const all=[]
   function part(color,g,a,b,c,rx=0,rz=0){
     g.rotateX(rx);g.rotateZ(rz);g.translate(a,b,c);g.deleteAttribute('uv')
     const col=new T.Color(color),v=new Float32Array(g.attributes.position.count*3)
     for(let j=0;j<v.length;j+=3)col.toArray(v,j)
     g.setAttribute('color',new T.BufferAttribute(v,3))
     all.push(g)
   }
   const egg=(color,x,y,z,w,h,d,rot=0)=>part(color,new T.SphereGeometry(1,9,6).scale(w,h,d),x,y,z,rot)
   const bar=(color,x,y,z,w,h,d,rz=0)=>part(color,new T.BoxGeometry(w,h,d),x,y,z,0,rz)
   const tube=(color,x,y,z,top,base,len,depth=1,rz=0)=>part(color,new T.CylinderGeometry(top,base,len,10).scale(1,1,depth),x,y,z,0,rz)
   draw(egg,bar,tube)
   const m=new T.Mesh(mergeGeometries(all),ink)
   m.position.set(x,y,z);m.receiveShadow=true;parent.add(m)
   return m
 }
 const trunk=piece(body,0,.91,0,(egg,bar,tube)=>{
   tube(coat,0,.24,0,.198,.161,.5,.66)
   tube(denim,0,-.007,0,.158,.144,.11,.7)
   egg(coat,0,.44,0,.235,.103,.13)
   tube(linen,0,.485,-.008,.096,.105,.06)
   tube(skin,0,.556,-.008,.06,.057,.095)
   egg(skin,0,.688,-.03,.111,.142,.11)
   egg(hair,0,.733,-.003,.122,.13,.115)
   egg(hair,0,.78,-.067,.117,.065,.079)
   for(const side of [-1,1]){
     egg(skin,side*.103,.676,-.035,.018,.03,.023)
     egg(hair,side*.042,.692,-.133,.009,.012,.008)
     if(apron)continue
     bar(bag,side*.125,.33,-.092,.033,.34,.048,-.063*side)
     bar(bag,side*.138,.51,.025,.043,.038,.161)
   }
   egg(0xa45b4a,0,.632,-.131,.021,.004,.004)
   if(apron){
     tube(coat,0,.831,-.019,.138,.125,.094)
     egg(coat,0,.874,-.019,.147,.058,.145)
     tube(apron,0,.8,-.019,.126,.126,.022)
     bar(apron,0,.17,-.127,.304,.487,.03)
     bar(0xf2cb89,0,.183,-.148,.165,.095,.012)
     for(const side of [-1,1])bar(apron,.103*side,.416,-.121,.03,.18,.032,-.17*side)
     return
   }
   if(cap){
     egg(bag,0,.793,-.021,.134,.085,.134)
     egg(bag,0,.774,-.152,.118,.015,.087)
   }
   if(ponytail)egg(hair,0,.652,.119,.067,.126,.067,-.35)
   bar(bag,0,.274,.151,.287,.344,.133)
   egg(bag,0,.438,.144,.144,.058,.074)
   bar(denim,0,.215,.225,.247,.146,.037)
   bar(linen,0,.355,.223,.062,.025,.009)
   bar(linen,0,.252,-.117,.012,.4,.014)
 })
 for(const s of [-1,1]){
   const arm=piece(trunk,s*.213,.447,0,(egg,bar,tube)=>{
     egg(coat,0,0,0,.072,.075,.081);tube(coat,0,-.147,0,.077,.059,.303)
     tube(linen,0,-.135,0,.076,.073,.03)
   })
   const elbow=piece(arm,0,-.282,0,(egg,bar,tube)=>{
     tube(coat,0,-.117,0,.062,.042,.269);tube(linen,0,-.249,0,.044,.043,.032)
     egg(skin,0,-.309,0,.037,.068,.046)
   })
   const thigh=piece(body,s*.081,.886,0,(egg,bar,tube)=>tube(denim,0,-.196,0,.089,.07,.437,1.02))
   const calf=piece(thigh,0,-.394,0,(egg,bar,tube)=>{
     tube(denim,0,-.201,0,.071,.051,.43)
     egg(linen,0,-.43,-.044,.065,.061,.132)
     bar(bag,0,-.469,-.041,.123,.03,.226)
   })
   arms.push({s,arm,elbow});legs.push({s,thigh,calf})
 }
 let umbrella
 function cover(){
   const cloth=[0xd66448,0x318c88,0xe2a44c,0x455884,0x835779][id%5]
   const canopy=piece(body,.205,0,-.212,(egg,bar,tube)=>{
     tube(0x363f46,0,1.52,0,.012,.014,1.07)
     tube(0x765037,0,1.04,0,.025,.025,.16)
     tube(cloth,0,1.99,0,.08,.44,.14)
     tube(cloth,0,1.84,0,.44,.655,.16)
     tube(linen,0,1.75,0,.656,.656,.025)
     egg(0x354444,0,2.073,0,.031,.041,.031)
   })
   return canopy
 }
 return {root,rain(show){
   if(show)umbrella??=cover()
   if(umbrella)umbrella.visible=show
 },pose(time,phase,moving,greeting,hop=0){
   blob.scale.setScalar(1-.35*hop)
   body.position.y=hop+.006*Math.sin(time*2.1)+.018*moving*Math.abs(Math.sin(phase))
   trunk.rotation.y=.083*moving*Math.cos(phase)
   for(const {s,arm,elbow} of arms){
     const wave=s===-1?greeting:0
     arm.rotation.x=-s*.37*Math.cos(phase)*moving*(1-wave)
     arm.rotation.z=s*(.11+wave*1.62)
     elbow.rotation.x=.22+.28*moving-.16*wave
     elbow.rotation.z=wave*(-1.1+.31*Math.sin(10*time))
     if(s===1&&umbrella?.visible){arm.rotation.x=.08;arm.rotation.z=0;elbow.rotation.x=1.36}
   }
   for(const {s,thigh,calf} of legs){
     const knee=Math.max(0,-s*Math.sin(phase))
     thigh.rotation.x=moving*(s*.4*Math.cos(phase)+.19*knee)
     calf.rotation.x=-moving*(.08+.62*knee*knee)
   }
 }}
}
export function makePassers(scene,walker){
 const routes={}
 for(const [key] of cast){
   const points=paths[key].map(p=>new T.Vector3(...p)),length=[0]
   for(let j=1;j<points.length;j++)length.push(length.at(-1)+points[j].distanceTo(points[j-1]))
   routes[key]={points,length,total:length.at(-1)}
 }
 const people=cast.map(([key,who,role,line,to],i)=>{
   const {total}=routes[key]
   return {key,who,role,line,to,i,...routes[key],at:new T.Vector3(),heading:0,
     pos:total*([.78,.18,.34,.08,.23,.39,.52,.23][i%8]),speed:1.03+(i%5)*.108,
     dir:1,phase:i,pause:0,greeting:0,moving:0}
 })
 let elapsed=0
 function tick(dt,paused,clock,actors,now,raining){
   elapsed+=dt
   let nearby=null,closest=3.35
   for(const p of people){
     if(actors.follows(p)){
       p.model??=person(scene,p.i,p.who)
       p.model.rain(false)
       actors.escort(p,dt,now)
       p.spawned=false
       continue
     }
     if(regulars.includes(p.key)){
       const minute=Math.floor(clock.seconds)
       if(!p.plan||p.minute!==minute||p.seed!==clock.seed){
         p.minute=minute;p.seed=clock.seed;p.plan=schedule(p.key,clock)
       }
       // Finish the visible stretch first. Never move a watched actor across campus.
       if(!p.routine||(!p.pause&&(!p.model?.root.visible||p.at.distanceToSquared(walker.position)>39**2||
          (p.plan.route===p.routine.route&&p.plan.asleep===p.routine.asleep)))){
         if(p.routine!==p.plan){
           p.routine=p.plan
           Object.assign(p,routes[p.plan.route],{line:p.plan.line,to:p.plan.to})
         }
       }
     }
     const {points,length,at}=p
     const distance=at.distanceTo(walker.position)
     const greet=!walker.riding&&distance<6.5&&walker.greeting
     const talking=distance<3.35&&!walker.riding
     const journey=stroll(p,clock)
     if((p.routine?p.routine.asleep:journey.away)&&!p.pause){
       if(p.model)p.model.root.visible=false
       continue
     }
     // Resume in place after a conversation rather than snapping to the clock.
     if(p.pause>0){
       p.delay=(p.delay||0)+dt
       if(!paused)p.pause=Math.max(0,p.pause-dt)
     }else {p.pos=journey.pos;p.dir=journey.dir}
     let k=Math.min(points.length-1,1+Math.floor(p.pos/p.total*(points.length-1)))
     while(k>1&&length[k-1]>p.pos)k--
     while(k<points.length-1&&length[k]<p.pos)k++
     const a=points[k-1],b=points[k]
     const meal=!p.routine&&actors.atMeal(p,clock)
     if(!meal)at.lerpVectors(a,b,(p.pos-length[k-1])/(length[k]-length[k-1]))
     const d=at.distanceTo(walker.position)
     if(!walker.active||d>39||d<.55||Math.abs(at.y-walker.position.y)>5){
       if(p.model)p.model.root.visible=false
       continue
     }
     // A peer who stopped to talk keeps focus when someone else walks by.
     if(d<3.35&&Math.abs(at.y-walker.position.y)<1.1){
       const priority=d-(p.pause>0?3.35:0)
       if(priority<closest){nearby=p;closest=priority}
     }
     const face=talking||greet?Math.atan2(at.x-walker.position.x,at.z-walker.position.z):meal?p.mealYaw:Math.atan2((a.x-b.x)*p.dir,(a.z-b.z)*p.dir)
     const model=p.model??=person(scene,p.i,p.who)
     if(!model.root.visible||!p.spawned){p.heading=face;p.spawned=true}
     p.heading+=Math.atan2(Math.sin(face-p.heading),Math.cos(face-p.heading))*(1-Math.exp(-dt*8))
     model.root.visible=true;model.root.position.copy(at);model.root.rotation.y=p.heading
     p.greeting=T.MathUtils.damp(p.greeting,greet?1:0,10,dt)
     p.moving=T.MathUtils.damp(p.moving,(meal?p.mealStill:journey.rests)||p.pause>0?0:1,9,dt)
     p.phase+=dt*tau*journey.speed*p.moving/1.46
     if(raining&&(!p.roofCheck||now>=p.roofCheck)){
       p.covered=walker.sheltered(at);p.roofCheck=now+550
     }
     model.rain(raining&&!p.covered)
     model.pose(elapsed+p.i,p.phase,p.moving,p.cueWave??p.greeting,p.cueJump)
   }
   return nearby
 }
 return {tick,people}
}
