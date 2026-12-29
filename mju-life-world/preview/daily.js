import {bond} from './commons-rules.js'
import * as T from 'three'
import {person} from './passers.js'
import {inShop,frontX,frontZ} from './market.js'
import {contactKey,goods,shifts,duty,stories,offer,contacts,price,buy,consume,give,giftWait,cooldown,questReward,finish} from './daily-rules.js'

// Three clear spots per landmark, sampled in walking mode. Absolute
// coordinates keep the pickups identical across different aspect ratios.
const sites=[
 [581.05,848.95,.302,.302,.302],[383.03,576.52,.125,.125,.125],
 [318.1,226.38,.14,.14,.14],[357.25,369.88,.035,.035,.035],
 [18.67,43.98,.14,.075,.159],[288.81,427.6,.035,.035,.219],
 [476.44,170.08,.162,.162,.162],[-172.62,-741.8,.157,.157,.157],
 [-262.95,-793.1,.148,.075,.035]
]
export function pointsFor(i){
 const [x,z,...heights]=sites[i]
 const offsets=i===1?[[-4,5],[4,2],[7,-3]]:i===8?[[-4,-2],[6,-4],[2,6]]:[[-4,-2],[0,-6],[4,2]]
 return offsets.map(([a,b],k)=>new T.Vector3(x+a,heights[k],z+b))
}
const $=id=>document.getElementById(id)
const bitCount=mask=>(mask&1)+(mask>>1&1)+(mask>>2&1)
const stamp=()=>Date.now()
const token=i=>'<i class="daily-icon item-'+i+'" aria-hidden="true"></i>'
function paper(scene){
 const root=new T.Group()
 const add=(x,y,z,w,h,color)=>{
   const o=new T.Mesh(new T.BoxGeometry(w,h,.014),new T.MeshBasicMaterial({color}))
   o.position.set(x,y,z);root.add(o)
 }
 add(0,0,0,.39,.3,0xf9ba4c)
 add(0,0,.012,.342,.25,0xfff3c9)
 add(-.086,.035,.023,.098,.105,0x359587)
 for(let i=0;i<3;i++)add(.065,.067-i*.044,.024,.115,.013,0x986342)
 const base=new T.Mesh(new T.RingGeometry(.31,.345,28).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xffd48c,side:T.DoubleSide}))
 scene.add(root,base)
 return {root,base}
}
export function dailyLife({scene,walker,camera,world:w,room,siteReady,close,tell,panel,persist}){
 const p=w.profile,d=p.daily,staff=[],tokens=[]
 const counter=new T.Vector3(379.45,.21,frontZ)
 let assignment,spots=[],focused=false,clerk=-1,last=0
 const onFoot=()=>walker.active&&!walker.inRace&&!walker.atHoop&&!walker.riding&&walker.bus==null
 const atTill=()=>onFoot()&&siteReady('pic302')&&inShop(walker.position)&&walker.position.distanceTo(counter)<3.38
 const busy=()=>!!w.job||w.rider||walker.inRace||walker.atHoop||w.queued||room?.state?.activity||room?.state?.ride
 function makeSpots(){
   if(!d.quest||d.quest.id===assignment)return
   assignment=d.quest.id
   spots=pointsFor(assignment).map((at,id)=>({at,id,title:stories[assignment][2]}))
 }
 function personAt(i){return w.people[stories[i][0]]}
 function target(){
   if(!focused||!d.quest)return null
   makeSpots()
   const dest=personAt(assignment)
   if(d.quest.bits===7||walker.position.distanceToSquared(dest.at)>400)return dest
   let nearest=null,dist=Infinity
   for(const spot of spots)if(!(d.quest.bits&1<<spot.id)){
     const r=walker.position.distanceToSquared(spot.at)
     if(r<dist){dist=r;nearest=spot}
   }
   if(nearest)nearest.title=stories[assignment][2]+' '+bitCount(d.quest.bits)+'/3'
   return nearest
 }
 function tick(now){
   const dt=Math.min(.1,(now-last)/1000);last=now
   // Independent day, evening and overnight shifts. Models are lazy and reused.
   const shift=duty(w.clock.hour)
   const show=siteReady('pic302')&&camera.position.distanceToSquared(counter)<25*25
   if(clerk!==shift||!show){
     if(staff[clerk])staff[clerk].root.visible=false
     clerk=shift
   }
   if(show){
     const model=staff[shift]??=person(scene,shift+11,shifts[shift][0])
     const pos=model.root.position
     model.root.visible=true;pos.set(378.55,.21,frontZ)
     const dx=walker.position.x-pos.x,dz=walker.position.z-pos.z
     const aim=dx>0?Math.atan2(-dx,-dz):-Math.PI/2
     model.root.rotation.y=T.MathUtils.damp(model.root.rotation.y,aim,7,dt)
     model.pose(now*.001,0,0,dx>0&&dx<5&&Math.abs(dz)<1.85&&(walker.greeting||now%12500<2000)?1:0)
   }
   if(!d.quest||!focused||!walker.active||w.job||w.rider||walker.inRace||walker.atHoop){
     for(const t of tokens)if(t)t.root.visible=t.base.visible=false
     return
   }
   makeSpots()
   for(const {id,at} of spots){
     const dist=walker.position.distanceToSquared(at)
     if(!(d.quest.bits&1<<id)&&dist<1.47&&onFoot()){
       d.quest.bits|=1<<id;persist()
       tell(d.quest.bits===7?'找齐了 · 交还给'+personAt(assignment).who:stories[assignment][2]+'  '+bitCount(d.quest.bits)+' / 3',1350)
     }
     if((d.quest.bits&1<<id)||dist>36*36){
       if(tokens[id])tokens[id].root.visible=tokens[id].base.visible=false
       continue
     }
     const {root,base}=tokens[id]??=paper(scene)
     root.visible=base.visible=true
     root.position.copy(at);root.position.y+=.73+.084*Math.sin(now*.003+id)
     root.quaternion.copy(camera.quaternion);root.rotateZ(.12*Math.sin(now*.002+id))
     base.position.copy(at);base.position.y+=.036
   }
 }
 function page(title,tag,body){
   panel('<div id="daily-page"><small>'+tag+'</small><h2>'+title+'<em>◈ '+p.balance+'</em></h2>'+body+'</div>')
 }
 const btn=(id,text,primary=false,disabled=false)=>'<button id="daily-'+id+'" class="'+(primary?'go':'')+'" '+(disabled?'disabled':'')+'>'+text+'</button>'
 function bind(id,fn){const el=$('daily-'+id);if(el)el.onclick=fn}
 const home=()=>w.open('today')
 function stock(sale,msg=''){
   if(sale&&!atTill())return
   const [who,shift,line]=shifts[duty(w.clock.hour)]
   const remaining=Math.ceil((d.boost-stamp())/1000)
   const perks=[remaining>0?'奔跑加速 '+remaining+' 秒':'',d.bonus?'下次送件 +9':''].filter(Boolean)
   const info=contacts(d)>=3?'熟客价 · 每件已减 1 币':'赠礼 '+contacts(d)+' / 3 人解锁熟客价'
   const rows=goods.map((item,i)=>{
     const cost=price(d,i),unavailable=d.bag[i]>=9||p.balance<cost
     const action=sale?btn('buy'+i,d.bag[i]>=9?'已满':unavailable?'差 '+(cost-p.balance)+' 币':'买 · '+cost,true,unavailable):
       i===2?'<small>聊天时送出</small>':btn('use'+i,item.use,true,!d.bag[i]||(i===0?remaining>0:d.bonus))
     return '<div class="supply">'+token(i)+'<div><b>'+item.name+' × '+d.bag[i]+'</b><small>'+(sale?'◈ '+cost+'　':'')+item.tip+'</small></div>'+action+'</div>'
   }).join('')
   page(sale?'六意超市':'随身背包',sale?shift+'店员 · '+who:'校园日常　/　'+info,
     '<p class="day-line" role="status">'+(msg||(sale?line:perks.join(' · ')||'可自己用，也能在聊天时送给同学。'))+'</p>'+
     (sale&&!d.sample?btn('sample','初次到店 · 免费领一个红豆包',true):'')+
     rows+(sale?'<small>'+info+'　·　店内陈设与价格为游戏设定</small>':'')+
     '<div class="day-actions">'+(sale?btn('bag','打开背包')+btn('exit','回到店门'):btn('back','返回校园')+btn('shop',atTill()?'找店员':'去六意超市',true,busy()||walker.riding))+'</div>'+
     (sale&&!busy()?btn('job','帮小店跑腿'):''))
   function purchase(i,free=false){
     if(atTill()&&buy(p,i,free)){
       persist('超市购物');stock(true,(free?'已领取':'已买入')+goods[i].name+' · 放入背包')
     }
   }
   goods.forEach((g,i)=>{
     bind('buy'+i,()=>purchase(i))
     bind('use'+i,()=>{
       if(!consume(d,i,stamp()))return
       persist();stock(false,i===0?'已喝冰柠茶 · 奔跑加速 90 秒':'下笔亲自送达的订单多得 9 币')
     })
   })
   bind('sample',()=>purchase(1,true));bind('bag',()=>stock(false));bind('back',home)
   bind('shop',()=>atTill()?stock(true):visit())
   bind('job',()=>{if(atTill()&&!busy())w.ask(w.people.pic302)})
   bind('exit',()=>{if(atTill()){close();walker.enter('shopout',true)}})
 }
 function visit(){
   if(busy()||!onFoot()){tell('请先下车并结束当前活动');return}
   w.jump('shopfront')
 }
 function prompt(hint){
   if(!onFoot())return false
   const a=walker.position
   if(atTill()){hint('E','六意超市 · 购物',()=>stock(true));return true}
   if(Math.abs(a.z-frontZ)<1.34&&a.x>=frontX-1.5&&a.x<frontX+5.4&&a.y<.7){
     const ready=siteReady('pic302')
     hint('E',ready?'走到收银台':'店内加载中',()=>{
       if(onFoot()&&siteReady('pic302')&&Math.abs(walker.position.z-frontZ)<1.34)walker.enter('liuyi',true)
     })
     return true
   }
   if(inShop(a)){
     hint('E','打开背包',()=>stock(false));return true
   }
   if(d.quest&&focused&&d.quest.bits===7&&a.distanceTo(personAt(d.quest.id).at)<5.6){
     const person=personAt(d.quest.id)
     hint('E','交还给'+person.who,()=>{
       if(!onFoot()||!d.quest||walker.position.distanceTo(person.at)>=5.6)return
       const msg=stories[d.quest.id][4],amount=finish(p,stamp())
       if(!amount)return
       bond(p,person.id,'find');focused=false;persist('失物招领');walker.wave()
       page(person.who,'校园偶遇　/　+'+amount+' 校园币','<p class="day-line">'+msg+'</p>'+btn('done','继续散步',true))
       bind('done',close)
     });return true
   }
   return false
 }
 function giftButtons(o){
   const key=contactKey(o),g=d.friends[key],wait=giftWait(d,key,stamp())
   const favorite=(o.i+1)%2
   const box=document.createElement('div')
   box.className='day-gift'
   box.innerHTML='<small>'+(g?'已分享 '+g.level+' 次 · ':'')+(wait?'刚收到心意，过一会儿再来吧':'喜欢'+goods[favorite].name)+'</small>'+
     (wait?'':'<div class="day-actions">'+[favorite,2].map(i=>btn('give'+i,'送'+goods[i].name+' × '+d.bag[i],false,!d.bag[i])).join('')+'</div>')
   const i=offer(p,w.clock)
   if(!d.quest&&!cooldown(d,stamp())&&!busy()&&onFoot()&&o===personAt(i)){
     box.innerHTML+='<small>'+stories[i][3]+'</small>'+btn('join','帮忙 · '+stories[i][1]+'　+'+questReward(d),true)
   }
   $('pages').append(box)
   bind('join',()=>start(i,false))
   for(const i of [favorite,2])bind('give'+i,()=>{
     if(!onFoot()||o.at.distanceTo(walker.position)>6||!give(d,key,i,stamp()))return
     persist()
     const reply=['刚跑完步，正想喝点凉的。','正好有点饿了，分你一半！','这张我会夹在书里。'][i]
     page(o.who,'收到心意　/　第 '+d.friends[key].level+' 次','<p class="day-line">'+reply+'</p><small>'+
       (contacts(d)>=3?'已解锁六意超市熟客价':'再认识 '+(3-contacts(d))+' 位同学解锁熟客价')+'</small>'+btn('done','回头见',true))
     bind('done',()=>{close();walker.wave()})
   })
 }
 function memory(o){
   const g=d.friends[contactKey(o)]
   if(!g)return ''
   return ['上次那杯冰柠茶真解暑。','上次的红豆包很好吃。','你送的明信片还在我书里。'][g.gift]
 }
 function start(i,move){
   if(busy()||!onFoot()||!d.quest&&cooldown(d,stamp()))return
   if(i!==offer(p,w.clock))return home()
   if(!d.quest){d.quest={id:i,bits:0};persist()}
   if(move)w.jump(stories[i][0])
   else close()
   w.clearQueue();focused=true;makeSpots()
   tell(d.quest.bits===7?'去找'+personAt(i).who:'走近金色卡片 · 找齐后交给'+personAt(i).who,2500)
 }
 function card(){
   const i=offer(p,w.clock),q=d.quest,o=personAt(i),wait=cooldown(d,stamp())
   const title=q?stories[i][1]+' · '+bitCount(q.bits)+'/3':wait?'已帮忙 '+d.helped+' 次':stories[i][1]+' · +'+questReward(d)
   const buttons=!q&&wait?'<p>下一次偶遇 · <span id="day-wait">'+wait+'</span> 秒后</p>':
     '<p>'+o.who+' · '+o.title+'　'+(q?'步行拾取金色卡片，再找我交还。':stories[i][3])+'</p>'+
     (busy()||!onFoot()?'<small>下车并结束当前活动后可参加</small>':
       '<div class="wx-row">'+btn('trace',q&&focused?'暂停指路':'指路')+btn('start',q?'回到现场':'去帮忙',true)+'</div>')
   return '<section class="day-card" data-story="'+i+'"><div class="wx-head"><strong>'+title+'</strong>'+btn('bag','背包 · '+d.bag.reduce((a,b)=>a+b,0))+'</div>'+buttons+'</section>'
 }
 function bindCard(){
   bind('bag',()=>stock(false))
   const i=Number(document.querySelector('[data-story]')?.dataset.story)
   bind('start',()=>start(i,true))
   bind('trace',()=>{if(focused){focused=false;close()}else start(i,false)})
 }
 function refresh(){
   const timer=$('day-wait')
   if(!timer)return
   const t=cooldown(d,stamp())
   if(!t){home();return}
   if(timer.textContent!==String(t))timer.textContent=t
 }
 walker.runScale=()=>d.boost>stamp()?1.2:1
 focused=!!d.quest
 return {tick,card,bindCard,refresh,prompt,giftButtons,memory,visit,stock,target,start,pointsFor,
   get spots(){makeSpots();return spots},get focused(){return focused},suspend(){focused=false}}
}
