import {bond} from './commons-rules.js'
import {goods,contactKey} from './daily-rules.js'
import {weatherAt} from './outings-rules.js'
import {regulars,sequence,roundAt,collect,relayPay,incident,remember,decide} from './routine-rules.js'

const $=id=>document.getElementById(id)
const sky={sun:'晴',cloud:'多云',rain:'小雨'}
const captions={sun:'趁着有太阳，一起活动一下？',rain:'雨点打在伞上，像不像节拍？',cloud:'今天不晒，来试试默契吧。'}
export function campusRhythm({world:w,walker,passers,room,views,close,modal,persist,tell,panel}){
 const p=w.profile,weather=w.outing.weather
 const friends=regulars.map(k=>passers.people.find(o=>o.key===k))
 const free=()=>walker.active&&!w.rider&&!walker.riding&&!walker.inRace&&!walker.atHoop&&!w.job&&!w.queued&&
   !w.duty.active&&!w.league.active&&!w.study.target&&!w.commons.inside&&!room?.state?.invite&&!room?.state?.activity&&!room?.state?.ride
 const canMeet=o=>free()&&o.routine&&!o.routine.asleep&&w.outing.peer!==o
 const paid=o=>p.rhythm.wins[o.key]>=roundAt(Date.now())
 const forecast=()=>{
   const seconds=w.clock.seconds
   if(weather.manual)return weather.label+' · 手动'
   const next=(Math.floor(seconds/120)+1)*120
   return sky[weather.current]+'　→　'+Math.ceil(next-seconds)+' 秒后 '+sky[weatherAt({...w.clock,seconds:next})]
 }
 let active,guest,deadline=0,nextUpdate=0
 function locate(o){
   if(!canMeet(o))return board()
   // Place the player on the same strip, looking at the actual moving actor.
   const choices=o.points.filter(v=>v.distanceTo(o.at)>=2.08&&v.distanceTo(o.at)<2.75)
   const point=choices[0]
   if(!point){tell('稍等一下，同学正在换地点');return}
   const look=o.at.clone();look.y+=1.33
   // Keep the partner just beside the avatar's silhouette on narrow phones.
   const cameraBias=matchMedia('(max-width:600px)').matches?.44:.63
   const scale=cameraBias/point.distanceTo(o.at)
   look.x+=(point.z-o.at.z)*scale
   look.z-=(point.x-o.at.x)*scale
   views.meeting={name:o.routine.title,spawn:point.toArray(),eye:point.clone().setY(point.y+1.55).toArray(),look:look.toArray(),pin:look.toArray(),pitch:-.092}
   guest=o;o.pause=5
   w.jump('meeting')
   tell(o.who+' · '+o.routine.action,2000)
 }
 function board(){
   panel('<div id="wx-page"><div id="school-now"><div class="now-top"><button id="now-back">‹ 校园</button><b>同学在哪</b><span id="now-clock"></span></div>'+
     '<button id="now-weather" aria-label="切换天气"></button>'+
     friends.map(o=>'<section><div><b>'+o.who+'</b><small id="now-stop-'+o.key+'"></small></div><button id="now-meet-'+o.key+'" class="accent">去碰面</button></section>').join('')+
     '<p>跟同学学动作 · 完成 '+p.rhythm.completed+' 次</p></div></div>')
   $('now-back').onclick=()=>w.open('today')
   $('now-weather').onclick=()=>{weather.next();refresh()}
   for(const o of friends)$('now-meet-'+o.key).onclick=()=>locate(o)
   refresh()
 }
 function refresh(){
   const put=(el,s)=>{if(el.textContent!==s)el.textContent=s}
   put($('now-clock'),w.clock.label)
   put($('now-weather'),forecast()+'　↻')
   for(const o of friends){
     const r=o.routine,b=$('now-meet-'+o.key),peer=w.outing.peer===o
     b.disabled=!canMeet(o)
     put(b,peer?'同行中':r?.asleep?'休息中':!free()?'忙碌中':'去碰面')
     put($('now-stop-'+o.key),peer?'正和你同行':!r?'出发中':r.asleep?'清晨再来吧':r.title+' · '+r.action)
   }
 }
 function story(o,event){
   const gift=goods[event.item].name,full=p.daily.bag[event.item]>=9
   panel('<div id="school-note"><small>'+o.who+'　/　路上小事</small><h2>'+event.title+'</h2><p class="dialogue">'+event.line+'</p>'+
     '<p>谢谢你陪我说话。这里还有一份'+gift+'，你要吗？</p><button id="note-talk" class="go">'+event.reply+'</button>'+
     '<button id="note-take" '+(full?'disabled':'')+'>'+(full?'背包已满':'收下'+gift)+'</button></div>')
   function respond(choice){
     const result=canMeet(o)&&o.at.distanceTo(walker.position)<5&&decide(p,event,choice)
     close()
     if(!result)return tell('这次没赶上，等下次再聊')
     persist();walker.wave()
     tell(choice?'收入背包 · '+gift+' × 1':o.who+'记住了这次聊天'+(result.points?' · 好感 +'+result.points:''),2600)
   }
   $('note-talk').onclick=()=>respond(0)
   $('note-take').onclick=()=>respond(1)
 }
 function attach(o){
   if(!o.routine||!canMeet(o))return
   const event=incident(p,o.key,weather.current,w.clock.hour,roundAt(Date.now()))
   const visit=$('pass-visit')
   if(event){visit.textContent=event.title+'　›';visit.onclick=()=>story(o,event)}
   else{visit.textContent='同学在哪';visit.onclick=board}
   const btn=document.createElement('button')
   btn.id='now-game';btn.className='tm-npc'
   btn.textContent=paid(o)?'再练一次 · 本轮已领奖':'跟我做动作　+8 币'
   btn.onclick=()=>{
     if(!canMeet(o)||o.at.distanceTo(walker.position)>4.5){close();return}
     const round=roundAt(Date.now())
     close()
     active={o,round,moves:sequence(p,o.key,round),step:0,begin:performance.now(),waiting:false}
     deadline=active.begin+24000
     o.pause=2
     tell('看'+o.who+'做动作，再跟着做',1600)
   }
   $('pass-wave').parentElement.before(btn)
 }
 function stop(msg){
   if(!active)return
   const {o}=active
   delete o.cueWave;delete o.cueJump
   o.pause=1.5;active=null
   if(msg)tell(msg,2600)
 }
 function act(move){
   const a=active
   if(!a?.waiting||modal.open||performance.now()>=deadline)return
   if(move!==a.moves[a.step]){
     tell('看仔细，再试一次',1100)
   }else if(++a.step===a.moves.length){
     if(collect(p,a.o.key,a.round)){
       const more=bond(p,contactKey(a.o),'errand')
       persist('校园默契')
       stop('默契满分 · +8 币'+(more?' · 好感 +'+more:''))
     }else stop('默契满分 · 本轮已领奖')
     return
   }
   // The next move must not prompt for a second jump in mid-air.
   a.begin=performance.now()+(move?520:150);a.waiting=false
 }
 walker.onSignal(act)
 function tick(now){
   const game=room?.state
   if(game&&relayPay(p,game.activity||game.receipt,game.me)){
     persist('致强接力');tell('接力成功 · +18 币')
   }
   if(now>=nextUpdate&&modal.open&&$('school-now')){refresh();nextUpdate=now+400}
   if(!active)return
   const {o,step,moves,begin}=active
   if(!canMeet(o)||o.at.distanceTo(walker.position)>5||modal.open||now>=deadline){
     stop(now>=deadline?'时间到了，下次再约':'已结束练习');return
   }
   const t=Math.max(0,(now-begin)*.001-.35)
   o.pause=2
   o.cueJump=moves[step]?Math.max(0,t*(3.92-5.3*t)):0
   o.cueWave=!moves[step]&&t>0&&t<.85?1:0
   active.waiting=t>.18&&(!moves[step]||walker.jumpReady)
 }
 function prompt(hint){
   if(!active)return false
   const {step,moves,waiting}=active,jump=moves[step]
   hint(waiting?(jump?'空格':'G'):'', (step+1)+'/3　'+(waiting?(jump?'跳一下':'挥挥手'):'看动作'),waiting?()=>{
     if(jump)walker.tryJump()
     else{walker.wave();act(0)}
   }:null)
   return true
 }
 return {board,locate,attach,act,tick,stop,prompt,get guest(){return guest},get active(){return !!active},get forecast(){return forecast()},
   line:o=>remember(p,o.key)||o.routine.line+captions[weather.current]}
}
