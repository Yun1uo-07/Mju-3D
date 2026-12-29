import {makeBaton} from './baton.js'
import {campusRhythm} from './rhythm.js'
import {readRhythm} from './routine-rules.js'
import {makeDuty} from './duty.js'
import {readDuty} from './duty-rules.js'
import {makeLeague} from './league.js'
import {readLeague} from './league-rules.js'
import {makeStudy,readStudy} from './study.js'
import {makeCommons} from './commons.js'
import {account,readTerm} from './term-rules.js'
import {readCommons,bond,decor} from './commons-rules.js'
import {outings} from './outings.js'
import {readOutings} from './outings-rules.js'
import {dailyLife} from './daily.js'
import {contactKey,readDaily,deliveryBonus} from './daily-rules.js'
import {makeCats} from './cats.js'
import {makePickup} from './pickup.js'
import {driverService} from './driver.js'
import * as T from 'three'
import {campusTime,publicEvent,cargo,offers,greeting,draw} from './encounters.js'
import {platforms,vehicle,arrivals,fleetSize} from './shuttle-line.js'
import {shuttleModels} from './xiaobai.js'
import {schemes} from './scooter.js'
import {worldMenu} from './world-menu.js'

const $=id=>document.getElementById(id)
const salt=()=>crypto.getRandomValues(new Uint32Array(1))[0]
const saveKey='mju.world.1'
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const inside=(point,target,r)=>distance(point,target)<r&&Math.abs(point.y-target.y)<2.5

function loadProgress(){
 const p={souvenirs:0,rhythm:readRhythm(),duty:readDuty(),league:readLeague(),study:readStudy(),term:readTerm(),commons:readCommons(),outings:readOutings(),daily:readDaily(),salt:salt(),turn:0,balance:0,done:0,serviceCoins:0,delivered:0,shifts:0,bestChain:0,relays:0,courtGames:0,courtBest:0,baskets:0,catSpots:0,buddy:0,paint:0,owned:[0],past:{},met:{},lastEvent:''}
 try{
  const o=JSON.parse(localStorage.getItem(saveKey))
  if(!o)return p
  if(Number.isInteger(o.souvenirs))p.souvenirs=o.souvenirs&7
  p.rhythm=readRhythm(o.rhythm)
  p.duty=readDuty(o.duty)
  p.league=readLeague(o.league)
  p.study=readStudy(o.study)
  p.commons=readCommons(o.commons)
  p.term=readTerm(o.term)
  p.commons.extra&=p.term.bought
  p.daily=readDaily(o.daily)
  p.outings=readOutings(o.outings)
  for(const k of ['salt','turn','balance','done','serviceCoins','delivered','shifts','bestChain','relays','courtGames','courtBest','baskets','catSpots','buddy'])if(Number.isSafeInteger(o[k])&&o[k]>=0)p[k]=o[k]
  p.owned=schemes.map((_,i)=>i).filter(i=>i===0||o.owned?.includes(i))
  if(p.owned.includes(o.paint))p.paint=o.paint
  if(typeof o.lastEvent==='string')p.lastEvent=o.lastEvent
  for(const [k,v] of Object.entries(o.past||{}))if(Number.isInteger(v)&&v>=0&&cargo(v))p.past[k]=v
  for(const [k,v] of Object.entries(o.met||{}))if(Number.isSafeInteger(v)&&v>0)p.met[k]=v
 }catch{}
 return p
}
export function makeWorld({meta,counters,passers,journal,scene,camera,siteReady,walker,room,views,places,sky,light,travel,panel,close,tell,modal}){
 const profile=loadProgress()
 const start=performance.now(),seed=salt()
 const people=Object.fromEntries(places.map(p=>[p.id,p]))
 // Preserve 0.11's unambiguous passer records. Legacy entries shared by
 // a route and a landmark stay with the landmark.
 for(const id of Object.keys(profile.past)){
   if(people[id]||id==='pic302'||id.startsWith('walk'))continue
   profile.past[contactKey({key:id})]??=profile.past[id]
   delete profile.past[id]
 }
 people.pic302={at:new T.Vector3(...views.pic302.spawn),title:'六意超市',who:'小店同学',id:'pic302'}
 for(const p of platforms){
  const target=p.at.clone().addScaledVector(p.side,-3).setY(1.23)
  views[p.id]={spawn:p.pad.toArray(),pin:target.toArray(),look:target.toArray(),eye:p.pad.clone().setY(2.1).toArray(),name:'小白 · '+p.name,pitch:-.096}
 }
 const servicePoint=[379.45,1.61,-52.73]
 views.liuyi={name:'六意超市 · 收银台',spawn:[381.46,.21,-52.73],pitch:-.045,closeup:true,pin:servicePoint,look:servicePoint,eye:[381.46,1.74,-52.73]}
 views.shopfront={name:'六意超市 · 店门',spawn:[388.47,.21,-52.73],pitch:0,closeup:true,pin:servicePoint,look:servicePoint,eye:[388.47,1.74,-52.73]}
 views.shopout={name:'六意超市 · 店外',spawn:[387.56,.21,-52.73],pitch:-.08,pin:[398,1.5,-52.73],look:[398,1.5,-52.73],eye:[387.56,1.74,-52.73]}
 const shuttles=shuttleModels(scene),buses=[]
 const clock=campusTime(seed,0)
 let shared,encounter,stamp='',auto=true,lastSky='day',pin,job,queued=false,autoOff=false,offStop=null
 let lastSeen,deadline=0,lastStatus='',lastSaveError=false
 walker.repaint(profile.paint)
 let lastBalance=profile.balance
 function persist(label){
  account(profile,lastBalance,label)
  lastBalance=profile.balance
  if(walker.openHouse!=null)walker.openHouse=decor(profile.commons)
  try{localStorage.setItem(saveKey,JSON.stringify(profile))}
  catch{if(!lastSaveError)tell('当前浏览器仅保留本次进度');lastSaveError=true}
 }
 persist()
 const updateClock=now=>{
  const packet=room?.state?.world
  if(packet)shared=packet
  const time=shared?(room.now()-shared.epoch)*.001:(now-start)*.001
  Object.assign(clock,campusTime(shared?.seed??seed,time))
  if(auto&&lastSky!==clock.sky){sky(clock.sky);lastSky=clock.sky}
  const nextKey=clock.seed+'-'+clock.shift
  if(stamp!==nextKey){
   stamp=nextKey;encounter=publicEvent(clock.seed,clock.shift)
   if(pin==='event')pin=null
  }
 }
 function manualSky(){auto=false}
 function toggleSky(){
  auto=!auto
  if(auto){lastSky=clock.sky;sky(lastSky)}
 }
 function target(){
  if(world.driver?.target)return world.driver.target
  if(job)return people[job.to]
  if(world.duty?.active)return world.duty.target
  if(world.league?.target)return world.league.target
  if(world.study?.target)return world.study.target
  if(pin==='event')return people[encounter.to]
  return pin||world.daily?.target()
 }
 const recording=()=>!!room?.state?.ride||walker.inRace
 function currentTask(){
  const dest=target()
  if(!dest)return null
  return {name:dest.title||dest.name,metres:Math.round(distance(walker.position,dest.at))}
 }
 function choose(source,who){
  return offers(profile,clock,source,Object.keys(people)).map(q=>({...q,who}))
 }
 function accept(choice){
  if(job||!walker.active||choice.turn!==profile.turn||walker.bus!=null)return
  profile.turn++;persist()
  world.study.reset();daily.suspend();job=choice;pin=null;close()
  tell('已接过'+cargo(job.item)[0]+' · 送到'+people[job.to].title)
 }
 // One pickup, three addresses. All remaining recipients are valid in any order.
 function relay(){
   if(job||!walker.active||walker.bus!=null||walker.inRace||recording()||room?.state?.activity)return
   const source='pic302'
   const pick=id=>draw(profile.salt,'relay',profile.turn,id,clock.shift)
   const route=places.map(p=>p.id).sort((a,b)=>pick(a)-pick(b)).slice(0,3)
   jump(source)
   let at=people[source].at,metres=0
   for(const id of route){metres+=distance(at,people[id].at);at=people[id].at}
   const budget=Math.ceil(metres/7)+75
   job={source,who:'小店同学',to:route[0],item:4,reward:30,turn:profile.turn++,route,
     deadline:performance.now()+budget*1000}
   persist();pin=null;close()
   tell('六意三连送 · 已取货，手机可换送达顺序',2700)
 }
 function timeLeft(){return job?.route?Math.max(0,Math.ceil((job.deadline-performance.now())/1000)):0}
 function deliver(){
  if(!job||!inside(walker.position,people[job.to].at,6)||walker.riding||walker.bus!=null)return
  if(job.route){
   const who=people[job.to].who
   job.route=job.route.filter(k=>k!==job.to)
   if(job.route.length){
    job.to=job.route.reduce((a,b)=>distance(walker.position,people[a].at)<distance(walker.position,people[b].at)?a:b)
    tell(who+'已签收 · 还剩 '+job.route.length+' 处',1900)
   }else{
    const extra=deliveryBonus(profile.daily,job.skipped)
    const amount=job.skipped?2:job.reward+(timeLeft()>0?18:0)+extra
    profile.balance+=amount;profile.relays++;profile.done++;job=null;persist('接力送件')
    menu.receipt('六意三连送',(amount>=48?'三处准时签收，额外获得 18 枚校园币！':'三份补给全部送到了。')+(extra?' 红豆包 +9':''),amount)
   }
   return
  }
  const {item,who,reward,to}=job
  profile.past[job.source]=item
  if(!job.skipped&&job.source!=='pic302')bond(profile,job.source,'errand')
  const extra=deliveryBonus(profile.daily,job.skipped)
  job=null;profile.balance+=reward+extra;profile.done++
  profile.met[who]=(profile.met[who]||0)+1
  persist('跑腿送件')
  menu.receipt(people[to].who,cargo(item)[2]+(extra?' 红豆包 +9':''),reward+extra)
 }
 function changePaint(id){
  const [name,,price]=schemes[id]
  if(!profile.owned.includes(id)){
   if(price>profile.balance)return
   profile.owned.push(id);profile.balance-=price
  }
  profile.paint=id;walker.repaint(id);persist('车身涂装')
  tell('电动车已换上'+name,1400)
 }
 function joinEvent(){
  if(profile.lastEvent===encounter.token||!inside(walker.position,people[encounter.to].at,6)||walker.riding||walker.bus!=null)return
  profile.lastEvent=encounter.token;profile.balance+=6;pin=null;persist('校园活动')
  walker.wave();close();tell(encounter.title+' · 到场 +6 校园币')
 }
 function cancel(){
  if(world.duty.active){world.duty.cancel();close();return}
  if(world.league.active){world.league.end();close();return}
  if(job){job=null;tell('已把物品退还给同学')}
  else {world.study.reset();pin=null;daily.suspend()}
  close()
 }
 function jump(id){
  if(job){tell('送件中可步行、骑车或乘小白');return}
  travel(id)
 }
 function beforeTravel(){
  world.baton?.end()
  world.rhythm?.stop()
  world.duty?.cancel()
  world.league?.end()
  world.study?.reset()
  world.commons?.term.resetWalk()
  if(walker.active)world.daily?.suspend()
  if(world.driver.aboard)world.driver.exit(false)
  // Game modes and other existing teleports stay available. A trip that
  // bypasses the route only grants the basic thank-you, not full credit.
  if(job&&!job.skipped){
   job.skipped=true;job.reward=2;tell('使用传送，本单改为 2 校园币')
  }
  queued=false;pin=null
 }
 function chat(p){
  const previous=profile.past[contactKey(p)]
  const memory=Number.isInteger(previous)?cargo(previous)[3]:''
  const social=daily.memory(p)
  if(social||memory){
   // A single callback keeps the invitation visible on small screens.
   const recentGift=Date.now()-profile.daily.friends[contactKey(p)]?.stamp<1440000
   const recall=social&&(!memory||recentGift||clock.shift%2)?social:memory
   return recall+(p.role?'':p.line.replace('第一次来？',''))
  }
  if(p.role)return greeting(profile,clock,p)
  const topics=['','今天想不想一起逛逛？','等会儿还有一班小白。']
  return topics[Math.floor(draw(profile.salt,p.who,clock.shift,profile.turn)*topics.length)]+p.line
 }
 function ask(p){
  const source=contactKey(p)
  menu.choices(p.who,choose(source,p.who))
 }
 function visitHint(p){
  if(walker.bus!=null)return
  daily.giftButtons(p)
  outing.social(p)
  commons.greet(p)
  if(job)return
  const btn=document.createElement('button')
  btn.id='world-ask';btn.textContent=profile.met[p.who]?'老朋友 · 还有事要帮忙吗？':'帮忙跑腿 · 赚校园币'
  btn.onclick=()=>ask(p);$('pages').appendChild(btn)
 }
 function localStation(){
  let stop,d=8.9
  for(const p of platforms){
   const k=distance(walker.position,p.at)
   const side=(walker.position.x-p.at.x)*p.side.x+(walker.position.z-p.at.z)*p.side.z
   if(k<d&&Math.abs(walker.position.y-p.at.y)<2.5&&side>-4){
    d=k;stop=p
   }
  }
  return stop
 }
 function board(b){
  if(walker.riding||walker.inRace||walker.jumpHeight||!b?.stop||localStation()!==b.stop||walker.bus!=null)return
  close();queued=false;pin=null;autoOff=false;offStop=b.stop
  walker.follow(b)
  tell('已上车 · 拖动画面看沿途',2000)
 }
 function leave(b){
  if(!b?.stop||walker.bus==null)return
  const station=b.stop
  queued=false;autoOff=false
  walker.enter(station.id,true)
  tell('已抵达'+station.name,1800)
 }
 function nextBus(station){return arrivals(clock.seconds,station)}
 function standBy(s,move=false){
  if(walker.bus!=null||walker.inRace||recording())return
  if(move&&job)return
  close()
  if(move)jump(s.id)
  if(!job)pin=s
  queued=localStation()===s?s:null
  if(queued)tell('候车中 · 到站自动上车，走开取消',2200)
  else tell('已标记'+s.name+'候车点')
 }
 function currentBus(){return buses[walker.bus]}
 function toggleOff(){autoOff=!autoOff;tell(autoOff?'已预约下一站下车':'继续乘车',1500)}
 function rideAction(){
  if(world.driver.aboard)return world.driver.action()
  const b=currentBus()
  if(!b)return
  if(b.stop)leave(b)
  else toggleOff()
 }
 const world={profile,people,buses,clock,manualSky,toggleSky,chat,visitHint,ask,accept,relay,timeLeft,changePaint,joinEvent,deliver,
  standBy,nextBus,currentBus,rideAction,currentTask,jump,cancel,beforeTravel,
  clearQueue(){queued=false;pin=null;autoOff=false},
  select(point){if(!job){world.study.reset();daily.suspend();pin=point}close()},
  get auto(){return auto},get job(){return job},get event(){return encounter},
  get target(){return target()},get queued(){return queued},get autoOff(){return autoOff},
  get local(){return localStation()},get claimed(){return profile.lastEvent===encounter.token},
  get busModels(){return shuttles.models},get rider(){return walker.bus!=null},
  get status(){return lastStatus},open:(tab='today')=>menu.open(tab)}
 walker.onTravel(beforeTravel)
 const driver=world.driver=driverService({room,scene,walker,modal,profile,persist,tell,close,world})
 const court=world.court=makePickup({scene,camera,siteReady,room,walker,views,persist,profile,tell,close,modal,world})
 const cats=world.cats=makeCats({scene,camera,walker,views,world,room,persist,tell,close})
 const daily=world.daily=dailyLife({scene,walker,camera,world,room,siteReady,close,tell,panel,persist})
 const outing=world.outing=outings({world,scene,walker,camera,stops:counters,passers,light,room,persist,tell,panel,close})
 const commons=world.commons=makeCommons({world,scene,walker,views,light,places,passers,room,persist,tell,panel,close,modal})
 const study=world.study=makeStudy({scene,meta,views,walker,camera,world,room,persist,tell,close})
 const league=world.league=makeLeague({scene,views,walker,world,room,persist,tell,close})
 const duty=world.duty=makeDuty({scene,walker,world,views,persist,panel,close,modal,tell,room})
 const rhythm=world.rhythm=campusRhythm({world,walker,passers,room,views,close,modal,persist,tell,panel})
 if(room)world.baton=makeBaton({scene,walker,room,world,views,tell})
 const menu=worldMenu({journal,world,panel,close,tell,walker,modal})
 const ring=new T.Mesh(new T.RingGeometry(.74,.89,32).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xff9259,transparent:true,opacity:.9,depthWrite:false}))
 ring.visible=false;scene.add(ring)
 function tick(now,dt){
  updateClock(now)
  for(let i=0;i<fleetSize;i++)buses[i]=vehicle(i,clock.seconds)
  driver.tick(now)
  court.tick(now)
  cats.tick(now)
  daily.tick(now)
  outing.tick(now)
  commons.tick(now,dt)
  study.tick(now)
  league.tick(now,modal.open?0:dt)
  duty.tick(now,dt)
  rhythm.tick(now)
  world.baton?.tick()
  buses.length=fleetSize
  if(driver.car)buses.push(driver.car)
  else if(shuttles.models.has(fleetSize))shuttles.models.get(fleetSize).visible=false
  if(!walker.active||walker.bus==null){
   autoOff=false
   if(!walker.active||walker.riding||walker.inRace||queued&&localStation()!==queued)queued=false
   if(queued&&!modal.open)board(buses.find(b=>!b.manual&&b.stop===queued))
  }
  const b=currentBus()
  if(b&&!b.manual){
   if(!b.stop)offStop=null
   if(autoOff&&b.stop&&offStop!==b.stop)leave(b)
   else walker.follow(b)
  }
  const riders=room?.poses?[...room.poses]:[]
  if(walker.bus!=null)riders.push({bus:walker.bus,slot:room?.state?.slot||1,skin:walker.skin,m:walker.skin==='mascot'})
  for(const car of buses){
   if(car.manual){
    if(walker.bus!=null&&walker.bus<fleetSize&&distance(car.at,buses[walker.bus].at)<4.7){
      const root=shuttles.models.get(fleetSize);if(root)root.visible=false
      continue
    }
    const r=driver.state
    const seated=r.seats.map((seat,i)=>({bus:car.id,slot:i+1,skin:seat.member===room?.state?.me?walker.skin:room?.poses.find(p=>p.member===seat.member)?.skin,m:seat.member===room?.state?.me?walker.skin==='mascot':!!room?.poses.find(p=>p.member===seat.member)?.m}))
    for(let i=0;i<r.order.count;i++)if(!r.open||car.age>=1.25+i*.43)
      seated.push({bus:car.id,slot:6-i,m:false,npc:1+(r.trip+i)%4})
    shuttles.show(car,camera.position,light.night,seated)
   }else{
    shuttles.show(car,camera.position,light.night,riders)
    if(driver.car&&walker.bus!==car.id&&(
       distance(car.at,driver.car.at)<4.7&&Math.cos(car.yaw-driver.car.yaw)>.45||
       driver.aboard&&!walker.first&&new T.Line3(camera.position,driver.car.at).closestPointToPoint(car.at,true,new T.Vector3()).distanceTo(car.at)<3.55)){
      const root=shuttles.models.get(car.id);if(root)root.visible=false
    }
   }
  }
  shuttles.curb(driver.car,camera.position)
  shuttles.stations(camera.position)
  const point=target()
  ring.visible=!league.active&&!!point&&walker.active&&walker.bus==null&&distance(point.at,walker.position)<70
  if(ring.visible)ring.position.copy(point.at).setY(point.at.y+.06)
  if(now>=deadline||lastSeen!==walker.bus){
   lastSeen=walker.bus;deadline=now+215
   const goal=currentTask(),stop=localStation()
   if(league.active)lastStatus=league.status
   else if(duty.active)lastStatus=duty.status
   else if(driver.aboard)lastStatus=driver.status
   else if(b)lastStatus=b.stop?b.stop.name+' · '+Math.ceil(b.left)+' 秒发车':'下一站 '+b.next.name+' · '+Math.ceil(b.eta)+' 秒'
   else if(queued)lastStatus='候车 · '+Math.max(0,Math.ceil(nextBus(queued).eta))+' 秒'
   else if(goal)lastStatus=(job?.route?job.route.length+' 处 · ':'')+goal.name+' · '+goal.metres+' m'+(timeLeft()&&!job.skipped?' · '+timeLeft()+' 秒':'')
   else lastStatus=commons.term.status()
   menu.update(stop)
  }
 }
 function prompt(hint){
  const b=currentBus()
  if(driver.aboard){hint('E',driver.prompt(),rideAction);return true}
  if(b){hint('E',b.stop?'下车':autoOff?'取消下车':'下站下车',rideAction);return true}
  if(walker.riding||walker.inRace||!walker.active)return false
  if(job?.route){
   const here=job.route.find(id=>inside(walker.position,people[id].at,6))
   if(here){hint('E','送给'+people[here].who,()=>{if(job?.route?.includes(here)){job.to=here;deliver()}});return true}
  }
  if(job&&inside(walker.position,people[job.to].at,6)){hint('E','送达'+cargo(job.item)[0],deliver);return true}
  if(!job&&pin==='event'&&inside(walker.position,people[encounter.to].at,6)){hint('E',encounter.action,joinEvent);return true}
  if(league.active){hint('','',null);return true}
  if(duty.active)return duty.prompt(hint)
  if(study.prompt(hint)||league.prompt(hint))return true
  if(court.prompt(hint))return true
  if(!queued&&daily.prompt(hint))return true
  if(!queued&&outing.prompt(hint))return true
  if(!queued&&cats.prompt(hint))return true
  if(driver.nearby&&!job&&!queued){hint('E','搭乘'+driver.owner+'的车',driver.board);return true}
  const stop=localStation()
  if(stop){
   const car=buses.find(o=>!o.manual&&o.stop===stop)
   if(car)hint('E','上小白 · 往'+stop.terminal,()=>board(car))
   else if(queued)hint('E','取消候车',()=>{queued=false;pin=null})
   else hint('E','等小白 · '+Math.max(1,Math.ceil(nextBus(stop).eta))+' 秒',()=>standBy(stop))
   return true
  }
  if(!job&&inside(walker.position,people.pic302.at,4)){hint('E','六意超市 · 帮忙',()=>ask(people.pic302));return true}
  return false
 }
 return Object.assign(world,{tick,prompt})
}
