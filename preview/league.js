import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {events,tracks,dailyStar,grade,readLeague,record,weekId,display} from './league-rules.js'

export function makeLeague({world:w,walker,views,scene,tell,persist,close,room}){
 const log=w.profile.league
 let duelId=0,active=null,last='',resultUntil=0
 const gate=new T.Group()
 gate.name='山水杯 · 计时门'
 const paint=new T.MeshBasicMaterial({color:0x05ae95,transparent:true,opacity:.82,depthWrite:false})
 const white=new T.MeshBasicMaterial({color:0xffefc5})
 const trim=[],frame=[]
 function part(x,y,z,sx,sy,sz,mat=paint){
   const pieces=mat===white?trim:frame
   pieces.push(new T.BoxGeometry(sx,sy,sz).translate(x,y,z))
 }
 for(const side of [-1,1]){
   part(side*1.21,1.05,0,.062,2.10,.08)
   for(const h of [.23,1.8,1.94])part(side*1.21,h,0,.068,.067,.09,white)
 }
 part(0,2.1,0,2.48,.07,.08)
 part(0,.026,0,2.48,.035,.18)
 for(let j=0;j<10;j++)part(-1.08+j*.24,.052,j%2?.045:-.045,.235,.014,.09,white)
 gate.add(new T.Mesh(mergeGeometries(frame),paint),new T.Mesh(mergeGeometries(trim),white))
 const shape=new T.Shape()
 for(let i=0;i<10;i++){
   const r=i%2?.14:.32,t=i*Math.PI/5
   shape[i?'lineTo':'moveTo'](Math.sin(t)*r,Math.cos(t)*r)
 }
 shape.closePath()
 const gold=new T.MeshBasicMaterial({color:0xffc544,side:T.DoubleSide})
 const star=new T.Mesh(new T.ShapeGeometry(shape),gold)
 star.position.y=1.63;gate.add(star)
 const pad=new T.Mesh(mergeGeometries([0,1,2].map(i=>new T.BoxGeometry(1.4,.022,.095).translate(0,0,i*.21))),gold)
 pad.position.y=.018;gate.add(pad)
 scene.add(gate);gate.visible=false
 function refresh(){
   if(log.week!==weekId()){Object.assign(log,readLeague(log));last=''}
 }
 function save(id,value,caught){
   refresh()
   const result=record(log,id,value,Date.now(),caught)
   if(!result)return ''
   w.profile.balance+=result.coins
   persist('山水杯')
   resultUntil=performance.now()+4400
   last=events.find(e=>e.id===id).title+'　'+display(id,value)+' · '+(result.coins?(result.bonus?'★ 摘星 · 合计 +':'首过 +')+result.coins+' 币':result.better?'本周新纪录':'已完赛')
   return last
 }
 function end(message){
   if(active?.duel&&room.state?.activity?.id===active.duel&&!room.state.activity.result)room.act('cancel',{id:active.duel})
   active=null;gate.visible=false
   if(message)tell(message,2300)
 }
 function showGate(){
   const a=active,z=a.course.z+(a.course.end-a.course.z)*a.step/4
   a.target={title:a.step===4?'冲线':'计时门 '+a.step+'/4',at:new T.Vector3(a.course.x,a.h,z)}
   star.visible=pad.visible=a.prize?.step===a.step
   if(star.visible){
     a.target.title='金线起跳摘星'
     pad.position.z=Math.sign(a.course.z-a.course.end)*1.76-.21
   }
   gate.position.copy(a.target.at)
   gate.visible=true;paint.color.setHex(a.step===4?0xe69225:0x098c7d)
 }
 const busy=()=>w.duty?.active||!walker.active||w.job||w.queued||w.rider||w.driver.aboard||walker.inRace||walker.atHoop||room?.state?.activity||room?.state?.ride||w.study.target
 function start(id){
   if(active||busy()||walker.riding){tell('请先下车并结束当前活动');return}
   const i=tracks.findIndex(c=>c.id===id)
   if(i<0){
     if(id==='ride')w.rideRace()
     if(id==='bar')w.practiceRace()
     if(id==='hoop')w.court.visit(0,0)
     return
   }
   enter(i)
 }
 function enter(i,duel=0){
   const course=tracks[i],{z,end,level}=course,h=.24+(level-1)*3.3
   const x=course.x+(duel?(room.state.team.members[0]===room.state.me?-.42:.42):0)
   const look=[x,h+1.49,end]
   views.cup={name:course.title,building:'0400'+(i+1),spawn:[x,h,z],pin:look,look,eye:[x,h+1.6,z],pitch:-.089}
   w.jump('cup')
   const daily=dailyStar(),prize=!duel&&daily.id===course.id&&log.star!==daily.date?daily:null
   active={course,duel,step:1,h,previous:walker.position.clone(),started:false,elapsed:0,prize,lift:0}
   showGate()
   if(duel){room.act('ready',{id:duel});tell('两人就位后倒数 3 秒 · 按住跑步前进',2000);return}
   tell(course.tag+'　穿过四道门'+(prize?' · 第 '+prize.step+' 门可跳起摘星':''),2600)
 }
 // In room races, positions are sampled by the host. The participant
 // cannot submit a score or advance the checkpoint locally.
 const heat=()=>room?.state?.activity
 const held=()=>!!active?.duel&&(!heat()?.start||room.now()<heat().start||active.done)
 walker.holdSprint=held
 walker.racingFriend=()=>!!active?.duel
 function syncSprint(){
   const game=room.state,race=game?.activity
   if(active?.duel&&active.duel!==race?.id){
     const receipt=game?.receipt
     if(receipt?.id===active.duel)credit(receipt,game.me)
     end()
   }
   if(race?.mode!=='sprint')return
   if(race.result){
     if(active?.duel===race.id){credit(race,game.me);end()}
     return
   }
   if(duelId!==race.id){
     duelId=race.id
     if(walker.occupied()||walker.riding||!walker.active||w.rider){
       room.act('cancel',{id:race.id});tell('本轮取消，双方需空闲步行');return
     }
     enter(tracks.findIndex(t=>t.id===race.track),race.id)
   }
   if(!active?.duel)return
   const mine=race.runners.find(r=>r.member===game.me)
   active.done=!!(mine.reason||mine.ms)
   if(active.done)gate.visible=false
   else if(mine.gate+1!==active.step){active.step=mine.gate+1;showGate()}
   const now=room.now(),left=Math.ceil((race.start-now)/1000)
   // Allow normal room polling delay before directing a player back to a missed gate.
   const ahead=(walker.position.z-active.target.at.z)*Math.sign(active.course.end-active.course.z)
   const status=ahead>1.8?'折返第 '+active.step+' 道门':'约赛 '+mine.gate+'/4'
   active.label=active.done?(mine.reason||display(race.track,mine.ms))+' · 等同伴':
     !race.start?'等待同伴就位':left>0?'准备　'+left:
     status+' · '+((now-race.start)/1000).toFixed(1)+' 秒'
 }
 function credit(race,me){
   const r=race.runners.find(r=>r.member===me)
   if(r?.ms)save(race.track,r.ms)
 }
 function tick(now,dt){
   if(room)syncSprint()
   const a=active
   if(!a||a.duel)return
   if(busy()||walker.riding||walker.origin!=='cup')return end('本轮已结束')
   const p=walker.position,{x,z,end:finish,id}=a.course
   if(Math.abs(p.y-a.h)>.4||Math.abs(p.x-x)>3.6||p.z<Math.min(z,finish)-3||p.z>Math.max(z,finish)+3||p.distanceTo(a.previous)>1.6)return end('离开赛道，本轮未计时')
   // Use the same simulation step as movement and cycling. Slow frames,
   // background tabs and opening the phone cannot inflate the running time.
   if(!a.started&&Math.hypot(p.x-x,p.z-z)>.001)a.started=true
   const ms=Math.max(0,Math.min(.064,dt||0))*1000
   if(a.started)a.elapsed+=ms
   if(a.elapsed>90000)return end('本轮超时，可从赛程重试')
   if(star.visible)star.rotation.z=Math.sin(now*.004)*.16
   const dz=p.z-a.previous.z
   if(dz*(finish-z)>0){
     const t=(a.target.at.z-a.previous.z)/dz
     if(t>=0&&t<=1&&Math.abs(a.previous.x+t*(p.x-a.previous.x)-x)<1.24){
       if(a.step===4){
         const msg=save(id,Math.round(a.elapsed-ms*(1-t)),a.caught)
         end()
         tell(msg+'　·　'+Object.keys(log.marks).length+'/6',4200)
         return
       }
       if(star.visible){
         a.caught=a.lift+t*(walker.jumpHeight-a.lift)>=.32?a.prize.date:null
         tell(a.caught?'★ 摘到了 · 完赛加 3 币':'错过金星，继续冲线',1300)
       }
       a.step++;showGate()
     }
   }
   a.lift=walker.jumpHeight
   a.previous.copy(p)
 }
 const nearby=()=>tracks.find(c=>Math.abs(walker.position.y-3.54)<.35&&Math.hypot(walker.position.x-c.x,walker.position.z-c.z)<2.2)
 function prompt(hint){
   if(active||busy()||walker.riding)return false
   const c=nearby()
   if(!c)return false
   hint('E','山水杯 · '+c.title,()=>start(c.id))
   return true
 }
 function count(){refresh();return Object.keys(log.marks).length}
 function rows(){
   refresh()
   const daily=dailyStar()
   const stars=events.reduce((s,e)=>s+grade(e.id,log.marks[e.id]),0)
   const title=active?'正在参赛':count()===6?'本周全满贯':'每周一更新'
   return '<section class="cup-card"><div class="cup-head"><div><small>MINJIANG　/　'+title+'</small><strong>山水杯 <em>校园周赛</em></strong></div><b>'+count()+'<small> / 6</small></b></div>'+
     '<div class="cup-meter">'+events.map(e=>'<i class="'+(log.marks[e.id]!=null?'won':'')+'"></i>').join('')+'</div>'+
     '<div class="wx-head"><span>★ '+stars+' / 18　·　满贯 '+log.medals+' 次</span><span>首过 +4　集 3 项 +8　满 6 项 +20</span></div>'+
     (last?'<p class="cup-last">'+last+'</p>':'')+
     (active?.duel?'<p>房间计时不会暂停</p><div class="wx-row"><button id="wx-resume" class="accent">继续跑</button><button id="wx-cup-stop">取消约赛</button></div>':active?'<div class="wx-row"><button id="wx-resume" class="accent">继续跑</button><button id="wx-cup-stop">退出本轮</button></div>':
       (busy()||walker.riding?'<p>下车并结束当前活动后可参赛</p>':'')+
       events.map(e=>{
         const n=log.marks[e.id],desc=e.id==='bar'?'过 1 栏':e.id==='hoop'?'进 1 球':e.id==='ride'?'依次通过':Math.abs(e.z-e.end)+' m'
         const extra=e.id!==daily.id?'':log.star===daily.date?'<small class="cup-star">★ 今日已摘星</small>':'<small class="cup-star">★ 第 '+daily.step+' 门跳起摘星 +3</small>'
         return '<div class="cup-event"><div><b>'+e.title+'</b><small>'+e.tag+' · '+desc+'</small>'+extra+'</div><div class="cup-mark">'+(n==null?'未赛':display(e.id,n)+'<small>'+'★'.repeat(grade(e.id,n))+'</small>')+'</div><button id="wx-cup-'+e.id+'" '+(busy()||walker.riding?'disabled':'')+'>'+(n==null?'参赛':'再赛')+'</button></div>'
       }).join(''))+'</section>'
 }
 function bind(fn){
   fn('schedule',()=>w.open('play'))
   fn('cup-stop',()=>{end('已退出本轮');close()})
   for(const e of events)fn('cup-'+e.id,()=>start(e.id))
 }
 return {tick,end,save,rows,bind,count,prompt,get active(){return !!active},get showingResult(){return performance.now()<resultUntil},get target(){return active?.target},
   get status(){
     if(!active)return ''
     if(active.duel)return active.label||'等待就位'
     const a=active,passed=(walker.position.z-a.target.at.z)*(a.course.end-a.course.z)>0
     return (passed?'折返回漏过的门':a.target.title)+' · '+(a.started?(a.elapsed/1000).toFixed(1)+' s':'起步计时')
   }}
}
