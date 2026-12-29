import * as T from 'three'
import {avatar,cast} from './characters.js'
import {sites} from './duty-rules.js'

const books=['山海经','飞鸟集','西游记','红楼梦']
function shuffle(a){
 for(let j=a.length-1;j>0;j--){
   const i=Math.floor(Math.random()*(j+1))
   ;[a[j],a[i]]=[a[i],a[j]]
 }
 return a
}

// An encounter never locks the avatar, changes the room clock or overwrites
// another quest. The reward is personal and can only be paid once per guest.
export function cameos({world:w,walker,scene,views,room,modal,close,tell,persist,light},ui){
 const {page,bind,row,button,free}=ui
 const p=w.profile
 const guests=cast.map(c=>{
   const a=sites[c.site]*Math.PI/8,dir=new T.Vector3(Math.cos(a),0,Math.sin(a))
   const at=w.people[c.site].start.clone().addScaledVector(dir,10.1)
   return {...c,dir,at}
 })
 const librarian={name:w.people.boxue.who,at:w.people.boxue.at,stamp:'博学印',bit:4}
 const count=()=>guests.filter(earned).length+Number(earned(librarian))
 let match=null,near=null
 const earned=g=>!!(p.souvenirs&g.bit)
 const ready=()=>free()&&!walker.occupied?.()&&!w.commons.inside&&!room?.state?.invite
 const closeTo=g=>walker.position.distanceToSquared(g.at)<=3.65**2&&Math.abs(walker.position.y-g.at.y)<1.4
 function visit(id){
   const g=guests.find(o=>o.id===id)
   if(!g||!ready()){tell('请先结束当前活动，步行时再去见面');return}
   const point=g.at.clone().addScaledVector(g.dir,-2.52)
   point.y=walker.groundAt(point)
   // Keep the guest clear of the player's shoulders, including in portrait.
   const look=g.at.clone()
   look.x+=g.dir.z*1.09;look.z-=g.dir.x*1.09;look.y+=g.id==='egg'?.84:1.32
   views.cameo={name:g.place,spawn:point.toArray(),eye:point.clone().setY(point.y+1.55).toArray(),
     pin:look.toArray(),look:look.toArray(),pitch:g.id==='egg'?-.184:-.108}
   match=null;w.jump('cameo')
   tell(g.place+' · '+g.name+'在等你')
 }
 function award(g){
   match=null
   const paid=!earned(g)
   if(paid){p.souvenirs|=g.bit;p.balance+=8;persist('校园相遇 · '+g.name)}
   g.cheer=performance.now()+2300
   tell(paid?g.stamp+'　+8 校园币'+(p.souvenirs===7?'　·　角色页已解锁合影':''):g.name+' · 配合默契！',2900)
 }
 function library(){
   const g=librarian
   if(!ready()||walker.position.distanceTo(g.at)>5.6){tell('请先步行到新图书馆的知秋身边');return}
   const order=shuffle(books.slice()),picks=[]
   const choices=shuffle(books.slice())
   page('图书接龙',g.name+'　·　新图书馆','<p>记住书名的顺序，稍后按顺序归还。</p><p class="cc-quote" id="cast-order">'+order.join('　→　')+'</p>'+
     row(button('recall','记住了',true),button('leave','下次再玩')))
   bind('leave',close)
   bind('recall',turn)
   function turn(){
     const i=picks.length
     page('图书接龙','归还第 '+(i+1)+' 本　/　4','<p class="cc-quote">'+(i?picks.join('　→　'):'先还哪本书？')+'</p>'+
       [0,2].map(k=>row(...choices.slice(k,k+2).map((name,j)=>button('book'+(k+j),name,false,picks.includes(name))))).join('')+row(button('leave','结束')))
     bind('leave',close)
     choices.forEach((name,j)=>bind('book'+j,()=>{
       if(!ready()||walker.position.distanceTo(g.at)>5.6){close();return}
       if(order[i]!==name){
         page('再试一次',g.name+'　·　新图书馆','<p>这次第 '+(i+1)+' 本是《'+order[i]+'》。</p>'+row(button('again','再来一局',true),button('leave','结束')))
         bind('again',()=>library());bind('leave',close);return
       }
       picks.push(name)
       if(picks.length<order.length)turn()
       else{close();award(g)}
     }))
   }
 }
 function meet(g){
   if(!ready()||!closeTo(g))return
   const name=g.id==='egg'?'默契挥手':'反应跳'
   page(g.name,g.place+'　·　'+(earned(g)?g.stamp+' 已获得':'首次完成 +8 校园币'),
     '<p class="cc-quote">'+g.line+'</p>'+row(button('play',name,true),button('leave','待会儿见')))
   bind('leave',close)
   bind('play',()=>{
     if(!ready()||!closeTo(g)){close();return}
     close()
     match={g,start:performance.now(),delay:1450+Math.random()*1550,air:walker.jumpHeight>.001,waving:walker.greeting}
   })
 }
 function tick(now,dt){
   near=null
   for(const g of guests){
     const d=g.at.distanceToSquared(walker.position)
     if(!walker.active||w.commons.inside||d>45**2||w.duty.active||w.league.active||walker.inRace){
       if(g.actor?.root.visible){g.actor.root.visible=false;g.actor.shadePose(null,false)}
       continue
     }
     const actor=g.actor??=avatar(scene,g.id,true)
     if(!actor.root.visible){g.at.y=walker.groundAt(g.at);actor.root.position.copy(g.at)}
     actor.root.visible=true
     const yaw=d<49?Math.atan2(g.at.x-walker.position.x,g.at.z-walker.position.z):Math.atan2(g.dir.x,g.dir.z)
     const dy=yaw-actor.root.rotation.y
     actor.root.rotation.y+=Math.atan2(Math.sin(dy),Math.cos(dy))*(1-Math.exp(-dt*12))
     if(closeTo(g))near=g
     const cue=match?.g===g&&now-match.start>=match.delay
     actor.wave(dt,now/1000,cue||g.cheer>now||!match&&d<31&&now%6000<1450)
     actor.animate(0,dt,false,yaw,g.cheer>now?.145*Math.abs(Math.sin((g.cheer-now)*.009)):0)
     actor.shadePose(light.dir,light.daylight)
   }
   if(!match)return
   if(near!==match.g||!ready()||modal.open){match=null;return}
   const {g,start,delay}=match
   if(g.id==='egg'){
     if(!match.waving&&walker.greeting){award(g);return}
     match.waving=walker.greeting
     if(now-start>12000)match=null
   }else{
     const jumped=walker.jumpHeight>.005
     if(!match.air&&jumped){
       if(now-start>=delay&&now-start<delay+1480){award(g);return}
       tell('早了一点，等我挥手再跳');match=null;return
     }
     match.air=jumped
     if(now-start>delay+1480){tell('慢了一步，再试试！');match=null}
   }
 }
 function prompt(hint){
   if(!near||!ready())return false
   const g=near
   if(!match)hint('E','和'+g.name+'聊聊',()=>meet(g))
   else if(g.id==='egg')hint('G','一起挥手',()=>walker.wave())
   else hint('空格',performance.now()-match.start>=match.delay?'现在跳！':'等挥手再跳',()=>walker.tryJump())
   return true
 }
 return {visit,tick,prompt,guests,earned,ready,count,librarian,library}
}
