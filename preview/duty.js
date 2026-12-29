import * as T from 'three'
import {bond} from './commons-rules.js'
import {roles,ranks,sites,calls,period,windowMs,grade,shades,labels,buy,take,advance} from './duty-rules.js'
import {dutyProps} from './duty-props.js'

export function makeDuty({world:w,scene,walker,views,room,persist,panel,close,modal,tell}){
 const p=w.profile,player=walker.position
 const $=name=>document.getElementById('duty-'+name)
 const button=(key,text,hot=false,off=false)=>'<button id="duty-'+key+'" class="'+(hot?'accent':'')+'" '+(off?'disabled':'')+'>'+text+'</button>'
 const bind=(name,fn)=>{if($(name))$(name).onclick=fn}
 let active,stops=[],props,requests=[],batch=-1,shownBatch=-1,nextScan=0,local,fade=0,paidUntil=0
 function refresh(){
   const now=Date.now()
   if(period(now)!==batch){requests=calls(p,now);batch=period(now);local=null}
 }
 // A single marker is enough, as the nine service areas do not overlap.
 const marker=new T.Group(),gold=new T.MeshBasicMaterial({color:0xffc844})
 marker.add(new T.Mesh(new T.CylinderGeometry(.082,.051,.32,6),gold))
 const dot=new T.Mesh(new T.SphereGeometry(.062,8,6),gold)
 dot.position.y=-.27;marker.add(dot);marker.visible=false;scene.add(marker)
 const available=()=>walker.active&&!walker.riding&&!w.rider&&!w.queued&&!w.job&&!walker.inRace&&!walker.atHoop&&
   !room?.state?.activity&&!room?.state?.ride&&(active||!room?.state?.invite)&&!w.league.active&&!w.study.target&&!w.commons.inside
 const progress=j=>p.duty.jobs[j.i].n
 const targetIndex=j=>j.i===0?j.colors.indexOf(j.clue):j.step
 function point(){
   const j=active
   if(!j)return null
   if(j.i===0&&j.step)return w.people[j.site]
   if(j.i===0&&!j.tool)return null
   return {title:roles[j.i].name,at:stops[targetIndex(j)]}
 }
 function label(j){
   if(j.i===0)return j.step?'交还给'+w.people[j.site].who:'找'+shades[j.clue]+'书包'
   return j.i===1?'点亮路灯 '+j.step+'/2':'摆放路锥 '+j.step+'/3'+(j.running&&j.elapsed<6?' · '+(6-j.elapsed).toFixed(1)+' s':'')
 }
 function brief(j){
   return [j.step?'沿原路返回，把书包交给我。':'我落下了一个'+shades[j.clue]+'书包，找到后请带回来。','两盏临时灯不亮了，依次靠近，照着图案接通。','沿金色标记跑过三处。起步后 6 秒内布置完再奖 3 币。'][j.i]
 }
 function page(title,html){
   panel('<div id="wx-page"><div id="duty-panel"><div class="duty-title">'+button('back','‹ 校园')+
     '<strong>'+title+'</strong><span>◈ '+p.balance+'</span></div>'+html+'</div></div>')
   bind('back',()=>w.open('today'))
 }
 function board(){
   refresh()
   if(active){
     page('值班中','<section class="duty-card"><b>'+w.people[active.site].title+' · '+roles[active.i].name+'</b>'+
       '<p>'+brief(active)+'</p><div class="wx-row">'+button('stop','结束值班')+button('resume','继续 · '+label(active),true)+'</div></section>')
     bind('resume',close);bind('stop',()=>{cancel('已退回本单');close()})
     return
   }
   shownBatch=batch
   const can=available()
   page('校园值班','<div class="duty-head"><span id="duty-time"></span>'+button('tools','装备铺')+'</div>'+
     (can?'':'<p>请先下车，结束当前活动或处理邀请。</p>')+
     requests.map(j=>{
       const role=roles[j.i],site=w.people[j.site],n=progress(j),k=grade(n)
       return '<section class="duty-card'+(j.urgent?' urgent':'')+'"><div class="wx-head"><b>'+role.name+(j.urgent?' <em>急单 +5</em>':'')+'</b><span>◈ '+j.reward+'</span></div>'+
         '<small>'+site.title+' · '+site.who+'</small><p>'+brief(j)+'</p><div class="duty-footer"><small>'+ranks[k]+role.post+' · '+(k<2?n+' / '+[2,5][k]+' 单':n+' 单')+'</small>'+
         button('take'+j.i,j.done?'已完成':'去现场',!j.done,!can||j.done)+'</div></section>'
     }).join(''))
   bind('tools',shop)
   for(const j of requests)bind('take'+j.i,()=>start(j))
   clock()
 }
 function clock(){
   if(!$('time'))return
   const left=Math.ceil((windowMs-Date.now()%windowMs)/1000)
   $('time').textContent=Math.floor(left/60)+' 分 '+String(left%60).padStart(2,'0')+' 秒后换单'
 }
 function shop(){
   page('值班装备铺','<p>买一次，之后每次接单都能用。累计完成 2 单和 5 单各加一级，每级加薪 3 币。</p>'+
     roles.map((r,i)=>{
       const has=p.duty.tools&(1<<i)
       return '<section class="duty-card"><div class="wx-head"><b>'+r.gear+'</b><span>'+r.post+'</span></div><p>'+r.perk+'</p>'+
         button('buy'+i,has?'已装备':p.balance<r.price?'还差 '+(r.price-p.balance)+' 币':'购买 · ◈ '+r.price,!has,has||p.balance<r.price)+'</section>'
     }).join('')+'<div class="wx-row">'+button('ledger','账本')+button('list','返回值班',true)+'</div>')
   bind('list',board);bind('ledger',()=>w.commons.term.ledger())
   roles.forEach((role,i)=>bind('buy'+i,()=>{
     if(!active&&buy(p,i)){persist(role.gear);batch=-1;shop()}
   }))
 }
 function start(call){
   const j=take(p,call.i,call.cycle)
   if(!j||!available()||active){board();return}
   const site=w.people[j.site],o=site.start,theta=sites[j.site]*Math.PI/8
   const dir=new T.Vector3(Math.cos(theta),0,Math.sin(theta))
   const look=o.clone().addScaledVector(dir,18).setY(o.y+1.5).toArray()
   views.duty={name:site.title,spawn:o.toArray(),eye:o.clone().setY(o.y+1.7).toArray(),pin:look,look,pitch:-.1}
   w.jump('duty')
   active=j;local=null;fade=0;marker.visible=false
   stops=(j.i===1?[7,17]:[6,12,18]).map(d=>{
     const pos=o.clone().addScaledVector(dir,d)
     // Leave the centre clear and separate the silhouettes on small screens.
     if(j.i!==2){
       const offset=d===12||d===17?-.58:.58
       pos.x-=offset*dir.z;pos.z+=offset*dir.x
     }
     pos.y=walker.groundAt(pos)
     return pos
   })
   props??=dutyProps(scene)
   j.angle=Math.atan2(-dir.x,-dir.z)
   props.update(j,stops,j.angle)
   tell(site.who+' · '+brief(j),3500)
 }
 function cancel(msg){
   if(!active)return
   active=null;props.clear()
   if($('wires')&&modal.open)close()
   if(msg)tell(msg,1800)
 }
 function finish(j){
   const role=roles[j.i],who=w.people[j.site]
   const relation=bond(p,j.site,'errand')
   const up=grade(progress(j))!==grade(progress(j)-1)
   persist(role.verb)
   active=null;batch=-1;local=null
   fade=performance.now()+8000;paidUntil=performance.now()+4100
   close();walker.wave()
   tell((j.fast?'极速布点':role.verb)+' · +'+j.reward+' 币'+(relation?' · '+who.who+'好感 +'+relation:'')+(up?' · 晋升'+ranks[grade(progress(j))]+role.post:''),4000)
 }
 function work(j,i,code){
   if(!j||j!==active||!available())return
   const place=j.i===0&&j.step?w.people[j.site].at:stops[i]
   if(!place||player.distanceTo(place)>radius(j))return
   const result=advance(p,j,i,code)
   if(!result)return
   if(result==='wrong'){tell('这是'+shades[j.colors[i]]+'书包，再看看别的',1700);return}
   if(result==='retry'||result==='next'){wiring(j,result==='retry');return}
   props.update(j,stops,j.angle)
   if(result==='paid'){finish(j);return}
   if(result==='found')tell('找到了 · 回到'+w.people[j.site].who+'身边交还',2200)
   if(result==='lit'){close();tell('第一盏亮了，再去下一盏',1800)}
 }
 function wiring(j,retry=false){
   if(j!==active||player.distanceTo(stops[j.step])>radius(j))return
   const i=j.step,seq=j.wires[i],icons=['●','★','▲']
   page('巡灯员 · '+(i+1)+' / 2','<section class="duty-card" id="duty-wires"><b>'+(retry?'接错了，重新按顺序点':'从左到右接通图案')+'</b>'+
     '<div class="duty-seq">'+seq.map((c,k)=>'<i class="'+(k<j.wire?'on':'')+'">'+icons[c]+'</i>').join('')+'</div>'+
     '<div class="wx-row">'+icons.map((icon,c)=>button('wire'+c,icon+' '+labels[c])).join('')+'</div></section>'+button('resume','回到现场'))
   bind('back',close);bind('resume',close)
   icons.forEach((_,c)=>bind('wire'+c,()=>work(j,i,c)))
 }
 const radius=j=>j.i===0&&j.step?4.25:j.i===2&&j.tool?2.95:1.95
 function prompt(hint){
   const j=active
   if(!j)return false
   const i=j.i===0?(j.step?0:stops.findIndex(v=>player.distanceTo(v)<radius(j))):j.step
   if(i<0||j.i===2||(j.step&&j.i===0?w.people[j.site].at:stops[i]).distanceTo(player)>radius(j))hint('','',null)
   else if(j.i===0)hint('E',j.step?'交还书包':'查看'+shades[j.colors[i]]+'书包',()=>work(j,i))
   else hint('E','接通路灯',()=>wiring(j))
   return true
 }
 function offering(npc){
   if(!npc||active||w.target||!available()||w.outing.actors.follows(npc))return false
   // After fast travel the nearest NPC may change before the next marker scan.
   refresh()
   if(local?.site!==npc.id)local=requests.find(c=>!c.done&&c.site===npc.id)
   return !!local
 }
 function attach(npc){
   if(!offering(npc))return
   const call=local,el=document.createElement('button')
   el.id='duty-request';el.className='tm-npc'
   el.textContent=(call.urgent?'急单 · ':'值班 · ')+roles[call.i].name+'　+'+call.reward+' 币'
   el.onclick=()=>start(call)
   document.getElementById('accept')?.after(el)
 }
 function tick(t,dt){
   const j=active
   if(!j&&fade&&t>fade){props.clear();fade=0}
   if(!j&&t>=nextScan){
     nextScan=t+450
     refresh()
     if(modal.open&&$('time')){if(shownBatch!==batch)board();else clock()}
     local=available()&&!w.target?requests.find(c=>!c.done&&player.distanceTo(w.people[c.site].at)<24):null
   }
   if(!j){
     const npc=local&&w.people[local.site]
     marker.visible=!!(npc?.model?.root.visible&&!w.outing.actors.follows(npc)&&available()&&!w.target)
     if(marker.visible){
       marker.position.copy(npc.at)
       marker.position.y+=2.36+.06*Math.sin(t*.004)
     }
     return
   }
   if(!available()||walker.origin!=='duty'||player.distanceTo(w.people[j.site].start)>48){
     cancel('已离开值班现场');return
   }
   props.tick(t,j.i)
   if(j.i===2&&!modal.open){
     if(!j.running&&player.distanceToSquared(w.people[j.site].start)>.16)j.running=true
     if(j.running)j.elapsed+=Math.min(.064,dt||0)
     work(j,j.step)
   }
 }
 return {board,tick,prompt,cancel,offering,attach,get active(){return !!active},get showingResult(){return performance.now()<paidUntil},
   get target(){return point()},get status(){
     if(!active)return ''
     const at=point()?.at
     return label(active)+(at?' · '+Math.round(at.distanceTo(player))+' m':'')
   }}
}
