import * as T from 'three'
import courts from '../courts.cjs'
import {surface} from './stone.js'

const $=id=>document.getElementById(id)
const {hoops,nearest,value,ideal,distance,margin,flight,record,apply}=courts
const meters=[4.8,7.4]
const siteKeys=['pic303','pic304']
const zoneName=['致强南场','致强北场']
function basketball(scene){
 const group=new T.Group()
 const tex=surface(512,256,c=>{
   c.fillStyle='#df6624';c.fillRect(0,0,512,256)
   c.fillStyle='#a233184f'
   for(let i=0;i<512;i+=6)for(let j=0;j<256;j+=6){
     c.beginPath();c.arc(i+j%4,j,1.58,0,Math.PI*2);c.fill()
   }
   c.strokeStyle='#271c17';c.lineWidth=5
   for(const y of [0,-1,1]){
     c.beginPath()
     for(let x=0;x<=512;x+=2)c.lineTo(x,128+y*(45+21*Math.cos(Math.PI*x/128)))
     c.stroke()
   }
   for(let x=0;x<=512;x+=128)c.fillStyle='#271c17',c.fillRect(x-2,0,4,256)
 })
 const ball=new T.Mesh(new T.SphereGeometry(.119,28,18),new T.MeshStandardMaterial({map:tex,roughness:.87,emissive:0x50220e,emissiveIntensity:.32}))
 ball.castShadow=true;ball.name='球'
 const shade=new T.Mesh(new T.CircleGeometry(.146,18).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0x112022,transparent:true,opacity:.26,depthWrite:false}))
 group.add(ball,shade);scene.add(group);group.visible=false
 return group
}
// A phone can reach the court before its detail bundle arrives.
// Draw only the close hoops until the corresponding survey mesh attaches.
function temporaryHoop(){
 const root=new T.Group()
 const red=new T.MeshStandardMaterial({color:0xc24a35}),metal=new T.MeshStandardMaterial({color:0x43564e})
 const board=new T.MeshStandardMaterial({color:0xf7f3ed})
 function add(g,m,y,z){
   const mesh=new T.Mesh(g,m)
   mesh.position.set(0,y,z);root.add(mesh)
 }
 add(new T.BoxGeometry(.15,3.02,.15),metal,-1.58,-2.785)
 add(new T.BoxGeometry(.13,.14,2.52),metal,.35,-1.56)
 add(new T.BoxGeometry(1.8,1.07,.072),board,.416,-.331)
 add(new T.BoxGeometry(.62,.435,.022),red,.276,-.284)
 add(new T.BoxGeometry(.548,.359,.021),board,.276,-.265)
 add(new T.TorusGeometry(.227,.021,6,24).rotateX(Math.PI/2),red,0,0)
 return root
}
function net(){
 const p=[]
 for(let i=0;i<12;i++){
   const a=Math.PI*i/6
   for(let j=0;j<5;j++)for(const s of [-1,1]){
     for(let k=0;k<=1;k++){
       const b=a+((j+k)%2?s*Math.PI/12:0),r=.22-.014*(j+k)
       p.push(Math.cos(b)*r,-.082*(j+k),Math.sin(b)*r)
     }
   }
 }
 return new T.LineSegments(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(p,3)),
   new T.LineBasicMaterial({color:0xf9f7e6,transparent:true,opacity:.88}))
}
export function makePickup({scene,walker,camera,siteReady,room,persist,profile,modal,close,tell,views,world:w}){
 const local=record(),remote=new Map(),nets=new Map()
 let fallback
 let live=null,charging=null,began=0,active=null,pending=null,ballModel,netModel
 let result='',resultUntil=0,tally=null,endAt=0,hitFx=0
 const wraps=document.createElement('div')
 wraps.id='pickup'
 wraps.innerHTML='<div id="court-head"><button id="court-exit" aria-label="离开球场挑战">‹　离场</button>'+
   '<div><strong id="court-name"></strong><span id="court-rule"></span></div><b id="court-total"></b></div>'+
   '<div id="court-feedback" role="status"></div><div id="court-controls"><div id="court-meter"><i></i><b></b></div>'+
   '<button id="court-shoot">按住蓄力</button></div>'
 document.body.appendChild(wraps)
 const shoot=$('court-shoot'),bar=$('court-meter')
 function canPlay(){
   return walker.active&&!walker.riding&&!walker.inRace&&!walker.jumpHeight&&walker.bus==null&&!w.job&&!room?.state?.ride&&!room?.state?.activity&&!w.queued
 }
 for(const [i,id] of [0,10].entries()){
   const h=hoops[id]
   for(let j=0;j<2;j++){
     const at=[h.x,.16,h.z+meters[j]],pin=[h.x,h.y,h.z]
     views['court'+i+j]={name:zoneName[i],spawn:at,look:pin,pin,eye:at,pitch:.15}
   }
 }
 const stats=()=>room?room.state?.hoops||local:local
 function feedback(s,time=1400){result=s;resultUntil=performance.now()+time}
 function enter(){
   const h=nearest(walker.position)
   if(!canPlay()||!h||pending||live||active)return
   const d=distance(walker.position,h)
   active={h,d,target:ideal(d)}
   w.clearQueue();close()
   document.body.classList.add('shooting')
   walker.aimCourt(h)
   $('court-name').textContent=zoneName[h.zone]+' · '+value(d)+' 分区'
   const idealZone=bar.querySelector('i')
   idealZone.style.left=(ideal(d)-margin(d))*100+'%'
   idealZone.style.width=margin(d)*200+'%'
   feedback('进绿区时松开',2500)
 }
 function visit(zone,far){
   if(!canPlay()||pending||live){tell('请先结束当前活动并下车');return}
   w.jump('court'+Number(zone)+Number(far))
   enter()
 }
 function leave(){
   cancel();active=null;walker.aimCourt(null)
   document.body.classList.remove('shooting')
   if(ballModel&&!live)ballModel.visible=false
 }
 function prompt(hint){
   if(active){hint('','',null);return true}
   if(!canPlay()||!nearest(walker.position)||pending||live)return false
   hint('E','投篮 · 五球挑战',enter);return true
 }
 const getBall=()=>ballModel??=basketball(scene)
 function animate(model,f,t){
   const [ball,shade]=model.children
   model.visible=t>=0&&t<f.duration
   if(!model.visible)return
   const k=t*60,i=Math.min(f.path.length-2,k|0),a=f.path[i],b=f.path[i+1]
   ball.position.set(...a).lerp(new T.Vector3(...b),k-i)
   ball.rotation.set(t*9,.3,t*1.4)
   shade.position.set(ball.position.x,.187,ball.position.z)
   shade.visible=true
   shade.scale.setScalar(.87+.28*Math.min(ball.position.y,3))
 }
 function drawNets(t){
   if(fallback)fallback.visible=false
   for(const h of hoops){
     let mesh=nets.get(h.id)
     if(Math.abs(camera.position.x-h.x)>32||Math.abs(camera.position.z-h.z)>32||camera.position.y>26){
       if(mesh)mesh.visible=false
       continue
     }
     if(!siteReady(siteKeys[h.zone])){
       if(active?.h!==h){if(mesh)mesh.visible=false;continue}
       if(!fallback){fallback=temporaryHoop();scene.add(fallback)}
       fallback.position.set(h.x,h.y,h.z);fallback.rotation.y=h.s>0?0:Math.PI
       fallback.visible=true
     }
     if(!mesh){
       netModel??=net()
       mesh=netModel.clone();mesh.position.set(h.x,h.y,h.z);scene.add(mesh);nets.set(h.id,mesh)
     }
     mesh.visible=true
     const wave=active?.h===h?Math.max(0,hitFx-t):0
     mesh.rotation.x=wave*.0012*Math.sin(wave*.022)
   }
 }
 function drawPeers(){
   if(!room)return
   for(const m of remote.values())m.model.visible=false
   for(const peer of room.poses){
     const s=peer.shot
     if(!s||distance(camera.position,s.origin)>55)continue
     let m=remote.get(peer.slot)
     if(!m){
       const model=getBall().clone();model.visible=false;scene.add(model)
       m={model};remote.set(peer.slot,m)
     }
     if(m.at!==s.at){
       m.at=s.at;m.f=flight(s.origin,hoops[s.hoop],s.power)
     }
     animate(m.model,m.f,(room.now()-s.at)/1000)
   }
 }
 function charge(id){
   if(!active||modal.open||charging!==null||live||pending)return
   charging=id;began=performance.now()
 }
 const power=t=>1-Math.abs(1-((t-began)/1090)%2)
 function cancel(){charging=null}
 function release(id){
   if(!active||id!==charging)return
   const t=performance.now(),force=power(t)
   cancel()
   if(modal.open||!canPlay())return
   const {h}=active,origin=walker.position.clone()
   const f=flight(origin,h,force)
   const prior=stats().tries===5?0:stats().score
   if(room){
     if(!room.state||!room.act('shoot',{power:force,hoop:h.id})){feedback('等待房间连接');return}
     pending={at:t,old:room.state.shot?.n,who:room.state.me}
   }else apply(local,f.points)
   live={t,f,force,shown:false,prior}
   endAt=t+Math.max(1920,f.duration*1000)
   resultUntil=0
 }
 function settle(t,round){
   const pts=live.f.points
   if(pts){profile.baskets++;hitFx=t+360}
   if(round.tries===5){
     const bonus=round.hits>=3?6:0
     const coins=round.score+bonus
     profile.balance+=coins;profile.courtGames++
     profile.courtBest=Math.max(profile.courtBest,round.score)
     tally={...round,coins}
   }
   persist('球场挑战')
   if(round.tries===5){
     const before=profile.balance
     w.league.save('hoop',round.score)
     tally.coins+=profile.balance-before
   }
   feedback(pts?(live.f.board?'打板':live.f.rim?'颠进':'空心')+'　+'+pts:live.force<ideal(active?.d||5)?'短了 · 再多蓄一点力':'偏远 · 提前松开')
   live.shown=true
 }
 function finish(){
   const r=tally
   tally=null
   if(!active||!r)return
   const zone=active.h.zone
   leave()
   if(modal.open)return
   w.open('play')
   $('wx-play-score').innerHTML='<strong>五球 · '+r.hits+' 中　'+r.score+' 分</strong><span>+'+r.coins+' 校园币</span>'
   $('wx-play-score').hidden=false
   $('wx-again').hidden=false
   $('wx-again').onclick=()=>{close();if(nearest(walker.position))enter();else visit(zone,0)}
 }
 function tick(t){
   drawNets(t);drawPeers()
   if(active&&(!walker.atHoop||!canPlay()||!walker.active||nearest(walker.position)!==active.h))leave()
   if(pending){
     const state=room.state
     if(state?.me===pending.who&&state.shot&&state.shot.n!==pending.old){
       live.f.points=state.shot.points
       pending=null
     }else if(!state||state.me!==pending.who||t-pending.at>4500){
       pending=null;live=null;feedback('房间未确认本次投篮')
       if(ballModel)ballModel.visible=false
     }
   }
   if(live){
     const sec=(t-live.t)/1000
     animate(getBall(),live.f,sec)
     if(!pending&&!live.shown&&sec>=(live.f.made||1.63))settle(t,stats())
     if(!pending&&t>endAt){
       live=null
       if(tally)finish()
     }
   }
   if(!active)return
   const {d}=active
   const strength=charging===null?0:power(t)
   if(!live){
     const model=getBall(),[ball,shade]=model.children
     model.visible=true;shade.visible=false
     const offset=camera.aspect<.8?.092:.212
     ball.position.set(offset*(1-strength*.54),-.225+.041*strength,-.795).applyQuaternion(camera.quaternion).add(camera.position)
     ball.rotation.set(.8+strength*.46,-.34,.38)
   }
   const r=stats(),next=r.tries===5&&!live?1:Math.min(5,r.tries+(!live||pending?1:0))
   const text=(id,s)=>{const node=$(id);if(node.textContent!==s)node.textContent=s}
   text('court-rule',d.toFixed(1)+' 米　·　第 '+next+' / 5 球')
   text('court-total',(live&&!live.shown?live.prior:r.tries===5&&!live?0:r.score)+' 分')
   text('court-feedback',t<resultUntil?result:'')
   text('court-shoot',live?pending?'同步中':'已出手':charging!==null?'松开投篮':matchMedia('(pointer:coarse)').matches?'按住蓄力':'按住空格或此处')
   bar.querySelector('b').style.left=(strength*100)+'%'
   bar.classList.toggle('sweet',Math.abs(strength-active.target)<=margin(d))
 }
 $('court-exit').onclick=leave
 shoot.onpointerdown=e=>{if(e.button===0){e.preventDefault();shoot.setPointerCapture(e.pointerId);charge(e.pointerId)}}
 shoot.onpointerup=e=>release(e.pointerId)
 shoot.oncontextmenu=e=>e.preventDefault()
 for(const type of ['pointercancel','lostpointercapture'])shoot.addEventListener(type,e=>{if(charging===e.pointerId)cancel()})
 window.addEventListener('keydown',e=>{
   if(!active||modal.open||e.repeat)return
   if(e.code==='Space'){e.preventDefault();charge('space')}
   if(e.code==='KeyE'){e.stopImmediatePropagation();leave()}
 })
 window.addEventListener('keyup',e=>{if(e.code==='Space')release('space')})
 window.addEventListener('blur',cancel);document.addEventListener('visibilitychange',cancel)
 return {tick,prompt,enter,visit,leave,stats,get active(){return active},get loadingHoop(){return !!fallback?.visible},get flying(){return !!live},
   get scores(){return (room?.state?.hoopBoard||[]).map(p=>[room.names[p.slot],p.best])}}
}
