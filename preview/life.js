import {role} from './characters.js'
import {makeWorld} from './world.js'
import {pairLantern} from './pair-lantern.js'
import {makeTeam} from './team.js'
import {makeHurdles} from './hurdles.js'
import {makePassers} from './passers.js'
import * as T from 'three'
import {invitePanel} from './invitation.js'
import {createStudent} from './student.js'
import {makeRoom,makeRunners} from './classmates.js'

const stops=[
 ['gate','南门','小禾','初遇','第一次来？一起拍张入校照吧。把红色校名放进画面，我站旁边。','photo'],
 ['furong','芙蓉广场','阿榕','照面','旗杆前等你的就是我，隔着广场也能认出来。挥个手打声招呼吧。','wave'],
 ['gallery','风雨连廊','梨子','檐下','雨天我最喜欢这段连廊。试着把廊柱和背后的光一起拍进去。','photo'],
 ['clock','教学楼钟楼','余声','听钟','先别低头看手机，抬头找找钟楼。能帮我拍下塔顶吗？','photo'],
 ['boxue','新图书馆','知秋','晚读','傍晚在馆前等朋友时，玻璃会映出暖色。换到黄昏，再来拍一张。','dusk'],
 ['boardwalk','群芳栈道','青竹','水岸','在这段水边停一下，顺着栈道望过去。留一张带着水光的照片吧。','photo'],
 ['field','致强田径场','林野','追风','顺着直道往前跑 30 米。我来计时，骑车可不算哦。','run'],
 ['04047','第四食堂','可可','开饭','下课一起吃饭吗？我在门口，朝我挥挥手就一起走。','wave'],
 ['mingda','明达社区','程澈','归途','今天逛得怎么样？把宿舍楼拍下来，留作这一天的最后一张吧。','photo']
]
const $=id=>document.getElementById(id),vec=a=>new T.Vector3(...a)
const key='mju-life.album.1'
const label={photo:'接下拍照',dusk:'接下拍照',wave:'打声招呼',run:'准备起跑'}
export function createLife({counters,scene,walker,camera,meta,light,views,canvas,go,tell,quality,sky,siteReady}) {
  const places=stops.map(([id,title,who,stamp,line,kind],i)=>{
    const start=vec(views[id].spawn),target=vec(views[id].pin)
    const f=target.clone().sub(start).setY(0).normalize()
    const at=start.clone().addScaledVector(f,id==='gate'?3.1:2.1)
    const side=id==='boardwalk'?.84:id==='gate'?(camera.aspect<.78?1.62:2.45):1.38
    at.x-=f.z*side;at.z+=f.x*side
    return {id,title,who,stamp,line,kind,start,target,f,at,i}
  })
  const passers=makePassers(scene,walker)
  const runners=makeRunners(scene,meta,walker,light), room=makeRoom(scene,walker,light,tell)
  let partner='',paired=false
  try{if(localStorage.getItem('mju-life.pair')==='1')partner='同游纪念'}catch{}
  let album={},near,task,action,lastGreeting=0,high=false,runTime=0,started=false,progress=0
  const modal=$('diary'),body=$('pages'),aim=new T.Vector3(),ray=new T.Vector3(),offset=new T.Vector3()
  try{
    const data=JSON.parse(localStorage.getItem(key)||'{}')
    for(const {id} of places)if(data[id] && (data[id]===true||/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(data[id])))album[id]=data[id]
  }catch{}
  const count=()=>Object.keys(album).length
  function update(){ $('collected').textContent=count()===9?'全收集':count()+' / 9' }
  update()
  function panel(html){
    document.body.classList.remove('clean')
    body.innerHTML=html
    if(!modal.open)modal.showModal()
    modal.scrollTop=0
  }
  function close(){if(modal.open)modal.close();document.activeElement?.blur()}
  $('close-life').onclick=close
  modal.onclick=e=>{if(e.target===modal)close()}
  const world=makeWorld({meta,counters,passers,journal,scene,camera,siteReady,walker,room,views,places,sky,light,travel,panel,close,tell,modal})
  function travel(id){
    task=null;near=null;action=null;close()
    go(id)
  }
  function rankTitle(n){
    if(n>=9)return '山水闽大 · 满册'
    if(n>=6)return '青芝行者'
    if(n>=3)return '博学探秘'
    return '初入闽大'
  }
  function invite(){ invitePanel(room,panel,journal,close) }
  $('invite-friends').onclick=invite
  const hurdles=makeHurdles(scene,meta,walker,(hits,score,best)=>{
    const series=world.league.save('bar',score)
    panel('<small>致强田径场　/　50 米跨栏</small><h2>成功跨过 '+hits+' 栏<em>共 5 栏</em></h2>'+
      '<p class="dialogue">本轮 '+score+' 分　·　个人最佳 '+best+' 分</p>'+
      (series?'<p>山水杯 · '+series+'</p>':'')+
      '<div class="invite-footer"><button id="hurdle-leave">自由漫游</button><button class="go" id="hurdle-again">再跑一轮</button></div>')
    $('hurdle-again').onclick=startHeat
    $('hurdle-leave').onclick=close
    $('hurdle-again').focus()
  },room)
  const team=room?makeTeam({room,walker,places,panel,body,modal,invite,journal,travel,tell,relayBest:()=>world.profile.rhythm.best}):null
  world.openTeam=team?.open||invite
  walker.occupied=()=>!!(world.job||walker.inRace||walker.atHoop||world.queued||world.study.target||world.duty?.active||world.baton?.active||world.rhythm?.active||world.league.active||task||walker.openHouse!=null)
  const beacon=room&&pairLantern(scene,room,walker,places)
  walker.onCourse((kind,ms)=>{
    room?.act(kind)
    if(kind==='cross')return world.league.save('ride',ms)
  })
  world.rideRace=()=>{close();task=null;go('rideRoad',true)}
  world.practiceRace=practice
  function startHeat(){
    travel('field');hurdles.start();tell('')
  }
  function practice(){
    panel('<small>致强田径场　/　单人挑战</small><h2>50 米跨栏</h2>'+
      '<p class="dialogue">自动向前跑。看到「跳！」时，按空格或点跳跃键。连续跨过 5 栏，越接近最高点过栏，得分越高。</p>'+
      '<div class="invite-footer"><button id="hurdle-back">返回足迹</button><button class="go" id="hurdle-start">开始挑战</button></div>')
    $('hurdle-back').onclick=journal
    $('hurdle-start').onclick=startHeat
  }
  function journal(){
    const options=[['day','晴天'],['sunset','黄昏'],['night','夜晚']]
    const current=document.querySelector('[data-time].active')?.dataset.time
    const n=count(), pct=Math.round((n/9)*100), dash=113.1, offset=(dash*(1-n/9)).toFixed(1)
    const nextUncollected=places
      .filter(p=>!album[p.id])
      .sort((a,b)=>walker.active?a.at.distanceTo(walker.position)-b.at.distanceTo(walker.position):a.i-b.i)[0]
    panel(
      '<div class="codex-head">'+
        '<div class="codex-ring" aria-hidden="true">'+
          '<svg viewBox="0 0 44 44"><circle class="ring-bg" cx="22" cy="22" r="18"/><circle class="ring-fg" cx="22" cy="22" r="18" stroke-dasharray="'+dash+'" stroke-dashoffset="'+offset+'"/></svg>'+
          '<span>'+n+'<small>/9</small></span>'+
        '</div>'+
        '<div class="codex-title">'+
          '<small>MINJIANG CODEX · 探索图鉴</small>'+
          '<h2>'+(n===9?'山水闽大 · 足迹满册':'我的校园足迹')+'</h2>'+
          '<div class="codex-meta"><span class="rank-pill">'+rankTitle(n)+'</span><em>探索度 '+pct+'%</em></div>'+
        '</div>'+
      '</div>'+
      '<button id="invite-lite" class="journal-invite"><strong>邀请好友</strong><span>'+(room?'联机中 · 扫码加入':'单机中 · 如何开房')+'　›</span></button>'+
      (room?'<button id="team-open"><strong>好友组队</strong><span>跨栏 · 寻宝 · 骑行榜　›</span></button>':'')+
      '<button id="hurdle-intro"><b>跨栏挑战</b><span>致强田径场　·　50 米　›</span></button>'+
      '<section class="cards">'+places.map(p=>{
        const d=walker.active?Math.round(p.at.distanceTo(walker.position)):null
        const isNext=!album[p.id]&&(task===p||(!task&&nextUncollected===p))
        return '<button data-trip="'+p.id+'" class="'+(album[p.id]?'stamped':'')+(isNext?' tracking':'')+'">'+
          '<span class="card-top"><b>'+(album[p.id]?'✓':('0'+(p.i+1)))+'</b>'+(isNext?'<i class="next-tag">推荐</i>':d!==null?'<i>'+d+'m</i>':'')+'</span>'+
          '<strong>'+p.title+'</strong>'+
          '<span class="card-stamp">'+(album[p.id]?p.stamp:p.who+(d!==null&&isNext?' · '+d+'m':''))+'</span>'+
        '</button>'
      }).join('')+'</section>'+
      '<div class="lightstrip">'+options.map(([id,name])=>'<button data-sky="'+id+'" class="'+(current===id?'chosen':'')+'">'+name+'</button>').join('')+'<button id="skin">'+('换'+role(walker.lastSkin).name)+'</button><button id="quality">'+(high?'清晰优先':'流畅优先')+'</button></div>'+
      '<div class="codex-travel"><button id="hallVisit" class="hall-btn">进大厅</button>'+
      '<select aria-label="实拍点、生活区和河岸" id="quarters" class="codex-select"><option value="">快速传送：实拍点、宿舍或食堂…</option>'+[...Object.keys(views).filter(k=>views[k].photoRoute),'trackGate','schoolHall1','schoolHall2','schoolHall3','furongWater','furongSign',...Object.keys(views).filter(k=>k.startsWith('pic')),'zhishan','boardwalk','riverEast','riverBank',...Object.keys(meta.quarters).sort((a,b)=>(meta.quarters[b].typ==="meal")-(meta.quarters[a].typ==="meal")||a.localeCompare(b))].map(k=>'<option value="'+k+'">'+(k==='04015'?'一区二 · 立德2号楼（一堂侧）':meta.quarters[k]?.name||views[k].name)+'</option>').join('')+'</select></div>'+
      '<div class="shortcuts"><button data-trip="zhiyuan">致远跑道</button><button data-trip="aien">爱恩跑道</button><button id="race">骑行计时</button><button id="album">留影相册</button></div>'+
      (room?'<div class="mates">'+room.status()+' '+room.poses.map(p=>'<button data-peer="'+p.slot+'">会合 · '+room.names[p.slot]+'</button>').join('')+'</div><p class="pair">'+(partner?'✓ 双人印章 · 同游纪念':'相距六米内，同时挥手收集双人印章。')+'</p>':partner?'<p class="pair">✓ 双人印章 · 同游纪念</p>':'')+
      (matchMedia('(pointer: coarse)').matches?'<p class="tip">点地点直接传送出发 · 拖动画面转向 · 靠近同学点对话</p>':'<p class="tip">点印章直接传送 · 拖拽转向 · 滚轮调焦<br>WASD 移动 · Shift 疾跑 · 空格跳跃或刹车 · F 骑车 · V 视角 · E 对话 · G 挥手 · B 换装 · K 拍照 · J 足迹 · H 隐藏</p>'))
    $('invite-lite').onclick=invite
    if(team)$('team-open').onclick=team.open
    $('hurdle-intro').onclick=practice
    const house=walker.room?.h.id||(walker.origin==='pic121'?'04017':walker.origin?.replace(/^(?:lobby|pic116_)/,''))
    const entry=meta.lobbies[house]?house:'04056'
    const visit=$('hallVisit')
    visit.textContent='进'+meta.quarters[entry].name.replace('号楼','')+'大厅'
    visit.onclick=()=>travel('lobby'+entry)
    $('quarters').onchange=e=>{if(e.target.value)travel(e.target.value)}
    body.querySelectorAll('[data-trip]').forEach(b=>b.onclick=()=>travel(b.dataset.trip))
    body.querySelectorAll('[data-peer]').forEach(b=>b.onclick=()=>{
      const p=room.poses.find(p=>p.slot===Number(b.dataset.peer))
      if(!p)return journal()
      const loc=new T.Vector3(p.x,p.y,p.z)
      const closest=places.reduce((a,b)=>a.start.distanceTo(loc)<b.start.distanceTo(loc)?a:b)
      travel(closest.id);tell('已到最近会合点 · '+closest.title)
    })
    body.querySelectorAll('[data-sky]').forEach(b=>b.onclick=()=>{sun(b.dataset.sky);close()})
    $('skin').onclick=()=>{close();walker.switchSkin()}
    $('quality').onclick=()=>{high=!high;quality(high);journal()}
    $('album').onclick=photos
    $('race').onclick=world.rideRace
  }
  function sun(value){document.querySelector('[data-time="'+value+'"]').click()}
  function photos(){
    panel('<small>MINJIANG ALBUM · 校园留影</small><h2>我的足迹相册<em>'+count()+' / 9</em></h2><section class="memories">'+places.filter(p=>album[p.id]).map(p=>
      '<figure>'+(album[p.id]===true?'<div class="stamp-only"><span>'+p.stamp+'</span></div>':('<a download="闽江大学-'+p.title+'.jpg" href="'+album[p.id]+'"><img src="'+album[p.id]+'" alt="'+p.title+'"></a>'))+'<figcaption>'+p.title+' · '+p.stamp+'</figcaption></figure>').join('')+'</section>'+
      '<p class="tip">'+(count()?'点击照片即可保存原图到本机。':'在校园里寻找金色信标伙伴，带回第一枚印章。')+'</p><button id="backlife" class="go">返回探索图鉴</button>')
    $('backlife').onclick=journal
  }
  function chat(p){
    p.pause=1.4
    const place=places.find(t=>t.id===p.to)?.title||views[p.to].name
    panel('<small>路上偶遇　/　'+(p.routine?p.routine.title+' · '+p.routine.action:p.role)+'</small><h2>'+p.who+'</h2><p class="dialogue">'+(p.routine?world.rhythm.line(p):world.chat(p))+'</p>'+
      '<div class="invite-footer"><button id="pass-wave">挥手道谢</button><button id="pass-visit" class="go">去'+place+'</button></div>')
    world.visitHint(p)
    $('pass-wave').onclick=()=>{close();wave();tell(p.who+'也向你挥了挥手',1450)}
    $('pass-visit').onclick=()=>travel(p.to)
    world.rhythm.attach(p)
  }
  function speak(p){
    panel('<small>校园伙伴 · '+p.title+'</small><h2>'+p.who+'<em>印章「'+p.stamp+'」</em></h2><p class="dialogue">'+world.chat(p)+'</p><button class="go" id="accept">'+(album[p.id]?'再次挑战':'接下委托 · '+label[p.kind])+'</button>')
    if(p.id==='field'){
      const button=document.createElement('button')
      button.id='hurdle-npc';button.textContent='和林野练跨栏';button.onclick=practice
      body.append(button)
      const hoops=document.createElement('button')
      hoops.id='court-npc';hoops.textContent='去球场投五球';hoops.onclick=()=>world.open('play')
      body.append(hoops)
    }
    if(p.id==='boxue'){
      const guests=world.commons.guests
      const button=document.createElement('button')
      button.id='book-game';button.textContent='图书接龙'+(guests.earned(guests.librarian)?' · 已获博学印':' · 首次 +8 币')
      button.disabled=!guests.ready();button.onclick=guests.library
      body.append(button)
    }
    world.visitHint(p)
    world.duty.attach(p)
    $('accept').onclick=()=>{close();task=p;runTime=progress=0;started=false;lastGreeting=performance.now()+1800}
  }
  function award(image=true){
    const p=task
    if(!p)return
    album[p.id]=image;task=null;update()
    let msg=count()===9?'足迹满册 · 山水闽大':'获得「'+p.stamp+'」　'+count()+' / 9'
    try{localStorage.setItem(key,JSON.stringify(album))}catch{msg+=' · 仅本次有效'}
    tell(msg+(p.kind==='run'?'　'+runTime.toFixed(1)+' 秒':''),2900)
  }
  function photo(){
    if(!walker.active||!task||!['photo','dusk'].includes(task.kind))return false
    if(task.kind==='dusk'&&!document.querySelector('[data-time="sunset"].active')){sun('sunset');return true}
    const cos=camera.getWorldDirection(aim).dot(ray.copy(task.target).sub(camera.position).normalize())
    if(cos<.922||walker.position.distanceTo(task.start)>24){tell('回到'+task.title+'，对准'+(task.id==='clock'?'塔顶':task.title));return true}
    const pic=document.createElement('canvas');pic.width=640;pic.height=Math.round(640*canvas.height/canvas.width)
    pic.getContext('2d').drawImage(canvas,0,0,pic.width,pic.height)
    award(pic.toDataURL('image/jpeg',.86));return true
  }
  function wave(){
    if(walker.riding)return tell('先停好车再挥手')
    walker.wave();world.rhythm.act(0);lastGreeting=performance.now()+2400
    if(task?.kind==='wave'&&near===task)award()
  }
  function shortcut(e){
    if(world.study.editing)return
    if(e.altKey||e.ctrlKey||e.metaKey||e.repeat||e.target.matches?.('input,textarea,select'))return
    if(modal.open){if(e.code==='KeyJ'||e.code==='KeyM')close();return}
    if(!walker.active)return
    if(hurdles.active||walker.atHoop)return
    if(e.code==='KeyM'&&world.baton?.active){team.open();return}
    if(e.code==='KeyM'&&world.duty.active){world.duty.board();return}
    if(e.code==='KeyM')world.open(world.league.active?'play':'map')
    if(world.driver.driving&&e.code==='KeyQ')world.driver.switchMode()
    if(walker.bus!=null){if(e.code==='KeyE')world.rideAction();return}
    if(e.code==='KeyJ')journal()
    if(e.code==='KeyE'){
      if(!action&&!task)world.court.prompt(hint)
      action?.()
    }
    if(e.code==='KeyG')wave()
    if(e.code==='KeyB')walker.switchSkin()
  }
  $('book').onclick=journal;$('social').onclick=wave;$('interact').onclick=()=>action?.()
  window.addEventListener('keydown',shortcut)
  function hint(k,name,on){
    const button=$('interact')
    action=on
    button.hidden=!name
    if(name&&button.textContent!==k+name)button.innerHTML='<kbd>'+k+'</kbd>'+name
  }
  function tick(dt,now) {
    room?.tick(dt,now)
    if(team){
      hurdles.sync(travel)
      team.tick()
    }
    if(room){const s=room.status();if($('crowd').textContent!==s)$('crowd').textContent=s}
    if(room&&walker.active){
      const friend=room.poses.find(p=>p.w&&!p.b&&walker.position.distanceToSquared(p)<36)
      const together=!!friend&&walker.greeting
      if(together&&!paired){
        world.commons.mates.celebrate(friend,now)
        partner='同游纪念'
        try{localStorage.setItem('mju-life.pair','1')}catch{}
        tell('与'+room.names[friend.slot]+'碰面 · 获得「同游纪念」',3100)
      }else if(friend&&!paired&&!walker.greeting&&now-lastGreeting>3600){
        tell(room.names[friend.slot]+'向你挥手啦 · G 回应',1400)
        lastGreeting=now
      }
      paired=together
    }
    hurdles.tick(dt,modal.open)
    world.tick(now,dt)
    runners(dt,camera,hurdles.active,world.clock)
    const actors=world.outing.actors
    const passer=passers.tick(dt,modal.open,world.clock,actors,now,world.outing.weather.current==='rain')
    if(!walker.active){task=null;near=null}
    let local=null
    for(const p of places) {
      const d=p.at.distanceTo(walker.position)
      if(actors.follows(p)){
        if(!p.model){p.at.y=walker.groundAt(p.at);p.model=createStudent(scene,p.i+1,true)}
        actors.escort(p,dt,now,light)
        p.walked=true
        continue
      }
      if(walker.active&&d<45&&!(hurdles.active&&p.id==='field')){
        if(!p.model){
          p.at.y=walker.groundAt(p.at)
          p.model=createStudent(scene,p.i+1,true)
          p.model.root.position.copy(p.at);p.model.root.name='校园伙伴 · '+p.who
        }
        const a=p.model
        if(p.walked){
          a.root.position.copy(p.at)
          a.animate(0,.2,false,a.root.rotation.y)
          p.walked=false
        }
        a.root.visible=d>.42
        const target=d<10?walker.position:p.start
        a.root.rotation.y=Math.atan2(p.at.x-target.x,p.at.z-target.z)
        if(d<5.6 && Math.abs(walker.position.y-p.at.y)<1.5){
          local=p
          if(near!==p)lastGreeting=now+1750
        }
        a.wave(dt,now/1000,local===p&&now<lastGreeting)
        a.shadePose(light.dir,light.daylight)
      }else if(p.model?.root.visible){p.model.root.visible=false;p.model.shadePose(light.dir,false)}
    }
    near=local
    if(world.baton?.prompt(hint)||world.rhythm.prompt(hint))return
    if(beacon?.(now,hint))return
    if(!task&&walker.origin==='meeting'&&!walker.riding&&!world.duty.active&&!world.league.active&&!world.job){
      const guest=world.rhythm.guest
      if(guest&&guest.model?.root.visible&&guest.at.distanceTo(walker.position)<3.35){hint('E','和'+guest.who+'碰面',()=>chat(guest));return}
    }
    if(!walker.active)return
    if(hurdles.active){hint('','',null);return}
    if(walker.bus!=null)task=null
    if(!task&&world.commons.guests.prompt(hint))return
    if(!task&&world.prompt(hint))return
    if(task&&(task.start.distanceTo(walker.position)>(task.kind==='run'?60:28)||walker.riding))task=null
    if(task){
      const p=task
      if(p.kind==='wave'){if(near===p)hint('G','朝'+p.who+'挥手',wave);else hint('J','靠近'+p.who,journal)}
      else if(p.kind==='run'){
        offset.copy(walker.position).sub(p.start)
        progress=offset.dot(p.f)
        if(progress>.2)started=true
        if(started)runTime+=dt
        if(Math.abs(offset.x*p.f.z-offset.z*p.f.x)>4||progress< -4){task=null;tell('离开跑道，重新起跑吧')}
        else if(progress>=30)award()
        else hint('W','直道冲刺　'+Math.max(0,Math.floor(progress))+' / 30 m',()=>tell('向前跑，按住 Shift 加速'))
      }else{
        const dusk=p.kind==='dusk'&&!document.querySelector('[data-time="sunset"].active')
        hint('K',dusk?'切换黄昏':'拍下'+p.title,()=>$('shot').click())
      }
    }else if(near&&world.duty.offering(near)&&(!passer||walker.position.distanceToSquared(near.start)<1||
       near.at.distanceToSquared(walker.position)<=passer.at.distanceToSquared(walker.position))){const npc=near;hint('E',npc.who+'有事找你',()=>speak(npc))}
    else if(passer&&!walker.riding&&(!near||passer.at.distanceTo(walker.position)<near.at.distanceTo(walker.position))){
      hint('E','和'+passer.who+'聊聊',()=>chat(passer))
    }else if(near&&!walker.riding){const p=near;hint('E','和'+p.who+'聊聊',()=>speak(p))}
    else hint('','',null)
  }
  function state(){
    return {
      collected:count(),
      total:places.length,
      album,
      task,
      near,
      progress,
      places,
      peers:room?.poses||[]
    }
  }
  return {tick,photo,world,journal,invite,passers,hurdles,places,travel,state,get game(){return room?.state},get peers(){return room?.poses.length||0}}
}
