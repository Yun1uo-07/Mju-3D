import {contactKey} from './daily-rules.js'
import {begin,turn,ticket,breakLeft,eat,dishes,prices,countHalls,timeBand,favorite} from './outings-rules.js'
import {forecast} from './outing-weather.js'
import {studentLife} from './outing-scene.js'

const $=id=>document.getElementById(id)
const btn=(id,text,hot=false,off=false)=>'<button id="out-'+id+'" class="'+(hot?'go':'')+'" '+(off?'disabled':'')+'>'+text+'</button>'
const bind=(id,fn)=>{const b=$('out-'+id);if(b)b.onclick=fn}
const row=(a,b)=>'<div class="out-row">'+a+b+'</div>'
const food=(i,name)=>'<span class="out-dish"><i class="bowl dish'+i+'" aria-hidden="true"></i>'+name+'</span>'
export function outings({world:w,scene,walker,camera,stops,passers,light,room,persist,tell,panel,close}){
 const people=[...Object.values(w.people).filter(o=>o.id!=='pic302'),...passers.people]
 const p=w.profile,s=p.outings,clock=w.clock
 const weather=forecast(scene,walker,camera,light,clock)
 const actors=studentLife(scene,walker,camera,stops)
 let peer=people.find(o=>contactKey(o)===s.pal),last=0,active=null
 const free=()=>walker.active&&!walker.inRace&&!walker.atHoop&&!walker.riding&&walker.bus==null
 const canTravel=()=>free()&&!w.job&&!w.queued&&!room?.state?.activity&&!room?.state?.ride
 const near=site=>free()&&walker.position.distanceToSquared(site.at)<3.6**2
 const serving=()=>stops.find(near)
 const present=site=>near(site)&&!walker.jumpHeight
 function page(kicker,title,html){
   panel('<div id="out-page"><small>'+kicker+'</small><h2>'+title+'<em>◈ '+p.balance+'</em></h2>'+html+'</div>')
 }
 function invite(o){
   if(!free())return
   peer=peer===o?null:o
   s.pal=peer?contactKey(peer):'';persist();close();walker.wave()
   tell(peer?peer.who+'加入散步 · 挥手打招呼，手机里可约饭':'和'+o.who+'道别了',2400)
 }
 function social(o){
   const block=document.createElement('div')
   block.className='out-call'
   const times=s.meals[contactKey(o)]||0
   block.innerHTML=btn('join',peer===o?'结束同行':peer?'换'+o.who+'同行':'一起散步')+
     (times?'<small>一起吃过 '+times+' 次饭</small>':'')
   $('pages').insertBefore(block,document.querySelector('.day-gift'))
   bind('join',()=>{if(o.at.distanceTo(walker.position)<6)invite(o)})
 }
 function partner(){
   if(!peer){
     const next=people.filter(o=>o.id).sort((a,b)=>a.at.distanceToSquared(walker.position)-b.at.distanceToSquared(walker.position))[0]
     page('校园伙伴','找人散步','<p>和路过的同学聊天，点「一起散步」。你挥手时，对方也会回应。</p>'+
       '<div class="out-story"><b>'+next.who+' · '+next.title+'</b><p>'+next.line+'</p></div>'+
       row(btn('near','标记位置',false,!canTravel()),btn('meet','去找'+next.who,true,!canTravel()))+btn('back','返回手机'))
     bind('near',()=>{if(canTravel())w.select(next)})
     bind('meet',()=>{if(canTravel())w.jump(next.id)})
   }else{
     const o=peer,key=contactKey(o),at=serving()
     page('同行中　/　一起吃过 '+(s.meals[key]||0)+' 次饭',o.who,
       '<p class="out-story">'+(weather.label.includes('雨')?'下雨啦，去食堂吃点热的吧。':'走累了叫我，今天想去哪儿吃？')+'</p>'+
       '<p>骑车、乘车和比赛时各自活动，步行时再会合。</p>'+
       row(btn('leave','结束同行'),btn('lunch',at?'一起点餐':'去吃饭',true))+btn('back','返回手机'))
     bind('lunch',()=>at?menu(at):venues())
     bind('leave',()=>{if(free())invite(o);else{s.pal='';peer=null;persist();close()}})
   }
   bind('back',()=>w.open())
 }
 function venues(){
   const order=stops.slice().sort((a,b)=>a.at.distanceToSquared(walker.position)-b.at.distanceToSquared(walker.position))
   page(timeBand(clock.hour)+'　/　尝过 '+countHalls(s.tastes)+' 座','校园食堂',
     '<p>'+(peer?'和'+peer.who+'一起去吃。':'第一次吃遍四堂，奖励 18 币。')+'门口还可帮厨赚币。</p>'+
     order.map(site=>{
       const i=site.i,dist=Math.round(walker.position.distanceTo(site.at))
       return '<section class="out-stop"><b>'+site.title+'　'+(s.tastes&1<<i?'✓':'')+'</b><small>'+dist+' m</small>'+
         '<p>'+dishes[i].join('　')+'</p>'+row(btn('mark'+i,'指路',false,!canTravel()),btn('visit'+i,near(site)?'点餐':'去'+('一二三四'[i])+'堂',true,!near(site)&&!canTravel()))+'</section>'
     }).join('')+(!canTravel()?'<p>下车并结束活动后可前往。</p>':'')+btn('back','返回手机'))
   for(const site of stops){
     bind('mark'+site.i,()=>{if(canTravel())w.select(site)})
     bind('visit'+site.i,()=>{
       if(present(site))return menu(site)
       if(!canTravel())return
       w.jump(site.key)
     })
   }
   bind('back',()=>w.open())
 }
 function menu(site){
   if(!present(site))return
   const i=site.i,wait=breakLeft(s,Date.now()),dish=peer?favorite(peer.i,i):-1
   page(timeBand(clock.hour)+'　/　'+clock.label,site.title,
     (peer?'<p class="out-story">'+peer.who+'想吃'+dishes[i][dish]+'，点两份会和你平摊。</p>':'')+
     dishes[i].map((name,k)=>'<div class="out-item">'+food(k,name)+btn('eat'+k,'一份 · '+prices[k],false,prices[k]>p.balance)+
       (peer?btn('give'+k,'两份 · '+2*prices[k],dish===k,prices[k]*2>p.balance):'')+'</div>').join('')+
     '<p>帮厨 · 记住三位同学的点餐顺序，最高赚 18 币。</p>'+
     row(btn('list','换一家'),btn('work',wait?'休息 '+wait+' 秒':'来帮厨',true,!!wait))+
     '<small>菜品、价格和帮厨均为游戏设定</small>')
   const order=(k,together)=>{
     if(!present(site)||together&&!peer)return
     const result=eat(p,i,k,together?{i:peer.i,key:contactKey(peer)}:null)
     if(!result)return
     persist('食堂用餐');walker.wave()
     const reaction=together?(result.likes?peer.who+'说「就想吃这个，我付自己那份！」':peer.who+'说「这回你请，下回我来。」'):'趁热吃吧。'
     page(site.title+'　/　'+(together?'两份':'一份'),dishes[i][k],'<p class="out-story">'+reaction+'</p><p>消费 '+result.cost+' 币'+
       (result.likes?' · 平摊返还 '+prices[k]+' 币':'')+(result.complete?' · 吃遍四堂 +18':'')+'</p>'+
       row(btn('again','再看看'),btn('go','继续逛',true)))
     bind('again',()=>menu(site));bind('go',close)
   }
   for(let k=0;k<3;k++){bind('eat'+k,()=>order(k,false));bind('give'+k,()=>order(k,true))}
   bind('list',venues)
   bind('work',()=>{
     if(!present(site))return
     active=begin(p,i,Date.now())
     if(active)round(site,active)
   })
 }
 function round(site,game,notice=''){
   const list=ticket(p.salt,game.hall,game.shift,game.round)
   const show=game.phase==='show',names=dishes[game.hall]
   const cells=list.map((k,j)=>'<li class="'+(show?'shown':j===game.step?'next':'')+'">'+
     (show||j<game.step?food(k,names[k]):'<span>'+(j+1)+'</span>')+'</li>').join('')
   const controls=show?btn('start','记好了 · 开始配餐',true):
     '<div class="out-picks">'+names.map((name,k)=>btn('pick'+k,food(k,name))).join('')+'</div>'+
     btn('review','再看一次 · 本单减半')
   page(site.title+'　/　帮厨 '+(game.round+1)+' / 3',show?'记住顺序':'按顺序出餐',
     '<p aria-live="polite">'+(notice|| (show?'每单全对 4 币，三单独立完成再加 6 币。':'点下面的餐品，按顺序放上托盘。'))+'</p>'+
     '<ol class="out-tray">'+cells+'</ol>'+controls+'<small>退出本轮不结算</small>')
   function choose(value){
     if(!present(site)||active!==game)return
     const event=turn(p,game,value,Date.now())
     if(!event)return
     if(event==='paid'){
       active=null;persist('食堂帮厨')
       page('帮厨结束　/　最佳 '+s.best+' 单','+'+game.pay+' 校园币','<p class="out-story">独立完成 '+game.good+' 单 · 复看完成 '+game.assisted+' 单</p>'+
         row(btn('order','去点餐'),btn('go','下班',true)))
       bind('order',()=>menu(site));bind('go',close);return
     }
     round(site,game,event==='miss'?'上单配错了，看看这份新订单。':event==='served'?'送对啦！记住下一份。':'')
   }
   bind('start',()=>choose('start'));bind('review',()=>choose('review'))
   for(let k=0;k<3;k++)bind('pick'+k,()=>choose(k))
 }
 function prompt(hint){
   const site=serving()
   if(!site||walker.jumpHeight)return false
   hint('E',site.title+' · 点餐与帮厨',()=>menu(site))
   return true
 }
 function tick(now){
   const dt=Math.min(.1,(now-last)*.001);last=now
   weather.tick(now,dt)
   actors.tick(peer,now,dt)
   const wait=$('out-work')
   if(wait?.disabled){
     const n=breakLeft(s,Date.now())
     const t=n?'休息 '+n+' 秒':'来帮厨'
     if(t!==wait.textContent)wait.textContent=t
     wait.disabled=n>0
   }
 }
 return {weather,tick,actors,stops,social,partner,venues,prompt,start(o){if(peer!==o)invite(o);else close()},get peer(){return peer}}
}
