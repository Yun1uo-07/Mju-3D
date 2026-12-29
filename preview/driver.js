import * as T from 'three'
import rules from '../dispatch.cjs'
import {platforms} from './shuttle-line.js'
import {createMotor,docks,gap} from './driver-road.js'
const {createDispatch,coachId}=rules
const $=id=>document.getElementById(id)
const orders=[
 ['下课拼车','前排给我们留个座吧。'],
 ['社团出行','排练刚结束，辛苦师傅啦。'],
 ['新生看校园','第一次坐小白，想看看沿途风景。'],
 ['赶课专车','要上课了，能准时到就太好了！']
]
const money=n=>'◈ '+n
const title=n=>platforms[n].name
const angle=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b))
export function driverService({room,scene,walker,modal,profile,persist,tell,close,world:w}){
 const solo=!room&&createDispatch(docks),motor=createMotor(walker.inspectPath)
 const now=()=>room?room.now():performance.now()
 const mine=()=>room?room.state?.me:1
 const state=()=>room?room.state?.service:solo.view()
 const on=(r)=>r&&(r.owner===mine()||r.seats.some(p=>p.member===mine()))
 const driving=()=>!!run&&run.owner===mine()&&walker.bus===coachId
 const car={id:coachId,at:new T.Vector3(),yaw:0,speed:0,pitch:0,metres:0,manual:true}
 let run=null,holding=false,started=false,blockedUntil=0,prev=0,token='',join='',drop=false
 let received=0,served=0,trips=0,lastSpot=0,brake=false,waiting=false
 const seat=()=>run?.seats.find(p=>p.member===mine())
 const label=()=>room?.names?.[run?.slot]||'我'
 const remaining=()=>run&&run.order.seconds?Math.max(0,Math.ceil(run.order.seconds-(run.open?0:(now()-run.since)/1000))):0
 const hud=document.createElement('div')
 hud.id='cab'
 hud.innerHTML='<button id="cab-next"><i id="cab-arrow">↑</i><span><small id="cab-line"></small><b id="cab-title"></b></span><strong id="cab-distance"></strong></button>'+
   '<div id="cab-meter"><strong id="cab-speed">0</strong><small>km/h</small><span id="cab-riders"></span><b id="cab-earn"></b></div>'+
   '<div id="cab-tools"><button id="cab-mode"></button><button id="cab-brake">刹车<kbd>空格</kbd></button></div>'
 document.body.append(hud)
 $('cab-next').onclick=()=>w.open('bus')
 const brakeKey=$('cab-brake')
 brakeKey.onpointerdown=e=>{
   if(e.button!==0)return
   e.preventDefault();brakeKey.setPointerCapture(e.pointerId);walker.driverBrake=brake=true
 }
 function clearBrake(){brake=walker.driverBrake=false}
 for(const name of ['pointerup','pointercancel','lostpointercapture'])brakeKey.addEventListener(name,clearBrake)
 window.addEventListener('blur',clearBrake)
 document.addEventListener('visibilitychange',clearBrake)
 $('cab-mode').onclick=switchMode
 function switchMode(){
   if(!driving())return
   if(!motor.switchMode(run.next))return tell('靠近原车道并顺向行驶，或在手机里返回上站')
   tell(motor.assisted?'转向辅助 · 到站自动减速':'手动转向 · 后拉刹停后可倒车')
   render()
 }
 const marks=new T.Group()
 marks.name='司机导航 · 车道箭头'
 const arrow=new T.Shape()
 arrow.moveTo(-.6,-.32);arrow.lineTo(0,.13);arrow.lineTo(.6,-.32);arrow.lineTo(.6,-.04);arrow.lineTo(0,.43);arrow.lineTo(-.6,-.04)
 const geo=new T.ShapeGeometry(arrow).rotateX(-Math.PI/2)
 const mat=new T.MeshBasicMaterial({color:0x82ffe2,transparent:true,opacity:.82,depthWrite:false,side:T.DoubleSide})
 for(let i=0;i<4;i++)marks.add(new T.Mesh(geo,mat))
 const goal=new T.Mesh(new T.RingGeometry(1.92,2.13,40).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xffbe56,side:T.DoubleSide,transparent:true,opacity:.9,depthWrite:false}))
 scene.add(marks,goal);goal.visible=marks.visible=false
 function request(kind,data={}){
   const r=state()
   if(kind!=='shift'&&!r)return false
   const op={id:r?.id,trip:r?.trip,...data}
   if(room){
     if(!room.act(kind,op)){if(!room.state)tell('正在连接房间');return false}
   }else{
     const error=solo.act(1,1,{kind,...op},now())
     if(error){tell(error);return false}
   }
   return true
 }
 function ready(){
   if(w.job||walker.inRace||walker.riding||walker.bus!=null||room?.state?.ride||room?.state?.activity||room?.state?.invite){
     tell('请先下车、送完委托或结束当前活动');return false
   }
   return walker.active
 }
 function start(stop,mode){
   if(!ready()||state())return
   if(request('shift',{stop,mode,style:profile.delivered>=20?2:profile.delivered>=5?1:0})){close();w.clearQueue()}
 }
 function board(){
   if(!ready()||!run?.open)return
   if(request('board6',{stop:run.stop})){close();w.clearQueue()}
 }
 function detach(returnToPad=true){
   if(walker.bus===coachId&&returnToPad&&walker.active)walker.enter(platforms[lastSpot].id,true)
   walker.coach=null;document.body.classList.remove('driving-six')
   started=waiting=false;token='';join='';clearBrake()
   marks.visible=goal.visible=false
 }
 function exit(returnToPad=true){
   if(!started)return
   if(run&&on(run))request('exit6')
   drop=run?.id
   const bill=driving()&&run?'本班送达 '+run.served+' 人 · 收入 '+run.earned+' 校园币':'已返回站台'
   detach(returnToPad);close()
   if(returnToPad)tell(bill,2900)
 }
 function recover(){
   if(!driving()||run.open)return
   request('recover6');close()
 }
 const distance=()=>gap(car.at,docks[run.next])
 const parked=()=>distance()<8.25&&Math.abs(car.speed)<.58
 function action(){
   if(!started||!run)return
   if(driving()){
     if(run.open)request('depart')
     else if(parked())request('dock')
     else if(distance()<8.25)tell('请先刹停再接客')
     else w.open('bus')
   }else if(run.open)exit()
   else request('request6')
 }
 const prompt=()=>driving()?run.open?'发车':parked()?'开门接送':distance()<8.25?'请刹停':'班次详情':
   run?.open?'本站下车':seat()?.off?'取消下车':'下站下车'
 function setup(r,driver){
   join=r.id
   lastSpot=r.stop;received=r.earned;served=r.served;trips=r.trip
   started=true;holding=false
   if(driver){
     document.body.classList.add('driving-six')
     tell('乘客上车 · '+orders[r.order.kind][1],2600)
   }else tell('已上车 · '+label()+'驾驶',2000)
 }
 function sync(dt){
   const fresh=state()
   if(drop&&(!fresh||fresh.id!==drop||!on(fresh)))drop=false
   const aboard=on(fresh)&&fresh.id!==drop
   if(started&&(!aboard||fresh.id!==join)){
     if(fresh&&fresh.id===join&&fresh.open)lastSpot=fresh.stop
     detach()
     tell(fresh&&fresh.id===join?'已到达'+title(lastSpot):'司机已交班 · 返回上个站台')
   }
   run=fresh
   if(!run){token='';return}
   const driver=aboard&&run.owner===mine()
   if(aboard&&!started){
     if(!walker.active||walker.inRace||walker.riding||walker.bus!=null){
       request('exit6');drop=run.id;return
     }
     setup(run,driver)
   }
   if(aboard)lastSpot=run.stop
   const key=run.id+'-'+run.trip+'-'+run.open
   const changed=key!==token
   token=key
   if(changed&&modal.open&&$('wx-page')&&aboard&&started)w.open('bus')
   if(driver){
     if(run.open&&changed)motor.reset(run.stop)
     if(!motor.car)motor.reset(run.stop)
     if(run.earned>received){
       const amount=run.earned-received
       profile.balance+=amount;profile.serviceCoins+=amount
       profile.delivered+=run.served-served;profile.shifts+=run.trip-trips
       profile.bestChain=Math.max(profile.bestChain,run.chain)
       received=run.earned;served=run.served;trips=run.trip;persist('小白接送')
       tell('送达 '+run.last.count+' 人 · +'+amount+' 校园币'+(run.last.bonus?'（含奖励 '+run.last.bonus+'）':''),3100)
     }
     const pause=modal.open||document.hidden||room?.status().includes('重连')||waiting
     const input=walker.driverInput(pause,dt)
     if(pause)clearBrake()
     if(run.open){
       if(input.throttle<.12)holding=false
       if(!holding&&input.throttle>.24&&!pause){holding=true;request('depart')}
     }else{
       if(input.throttle>.24)holding=true
       let time=dt
       while(time>.00001){
         const h=Math.min(time,.035);motor.step(h,input,run.next);time-=h
       }
       if(motor.blocked&&now()>blockedUntil){blockedUntil=now()+2500;tell('前方不是车道 · 反向退回或在手机里返回上站')}
       // Never keep driving locally on a stale connection. Reconcile to the
       // host's last accepted point if the gap exceeds the packet budget.
       if(room&&gap(motor.car,run.car)>35&&!waiting){waiting=request('recover6')}
     }
     if(run.open)waiting=false
     const packet=walker.coach={...motor.car,id:run.id,trip:run.trip}
     if(solo)solo.feed(1,packet,now())
   }
   const p=driver?motor.car:run.car
   const blend=driver||changed||gap(car.at,p)>8?1:1-Math.exp(-dt*12)
   car.at.x+=(p.x-car.at.x)*blend;car.at.z+=(p.z-car.at.z)*blend;car.at.y+=(p.y-car.at.y)*blend
   car.yaw+=angle(p.a,car.yaw)*blend;car.speed=p.v;car.pitch=p.h;car.metres=p.d
   car.driver=driver;car.cockpit=driver&&walker.first;car.stop=run.open?platforms[run.stop]:null;car.next=platforms[run.next]
   car.door=run.open;car.brake=run.open||Math.abs(p.v)<.6||driver&&brake
   car.steer=driver?motor.wheel:0
   car.npc=run.order.count;car.age=Math.max(0,(now()-run.since)*.001)
   car.trip=run.trip;car.arriving=run.last?.count||0;car.badge=run.style
   if(!aboard)return
   walker.follow(car)
   if(driver){
     goal.visible=marks.visible=!run.open
     goal.position.copy(docks[run.next]);goal.position.y+=.054
     marks.children.forEach((m,i)=>{
       const n=6+i*5
       m.visible=motor.assisted&&n<motor.left-1
       if(m.visible){
         m.position.copy(motor.marker(n));m.position.y+=.064
         const v=motor.marker(n+1).sub(m.position)
         m.rotation.y=Math.atan2(-v.x,-v.z)
       }
     })
     render()
   }
 }
 function render(){
   const c=car.at,g=docks[run.next]
   const d=distance()
   const set=(id,v)=>{const el=$(id);if(el.textContent!==String(v))el.textContent=v}
   set('cab-title',title(run.next))
   set('cab-line',run.open?'从 '+title(run.stop)+' 出发':parked()?'停稳 · 可以接送':run.order.seconds?'赶课 · '+remaining()+' 秒':'6 号车 · '+(run.mode==='express'?'大站快线':'站站停'))
   set('cab-speed',Math.round(Math.abs(car.speed)*3.6))
   set('cab-distance',Math.round(d)+' m')
   set('cab-riders',run.order.count+' 人'+(run.seats.length?' + '+run.seats.length+' 好友':''))
   set('cab-earn',money(run.earned))
   set('cab-mode',motor.assisted?'辅助转向':'自由驾驶')
   $('cab-arrow').style.transform='rotate('+angle(car.yaw,Math.atan2(c.x-g.x,c.z-g.z))+'rad)'
 }
 const api={start,board,exit,recover,action,switchMode,prompt,
   get state(){return run},get car(){return run?car:null},get driving(){return driving()},
   get aboard(){return started},get seat(){return seat()},get owner(){return label()},
   get target(){return driving()?platforms[run.next]:null},
   get open(){return !!run?.open},get assisted(){return motor.assisted},
   get nearby(){return run?.open&&gap(walker.position,car.at)<11},
   get status(){return run?(run.open?'6 号车 · '+title(run.stop):'下一站 '+title(run.next)+' · '+Math.round(distance())+' m'):''},
   get summary(){return {orders,remaining:remaining()}},
   tick(t){
     if(started&&(!walker.active||walker.bus!==coachId)){exit(false)}
     const dt=Math.min(.2,Math.max(.001,(t-prev)/1000));prev=t
     sync(dt)
   }}
 return api
}
