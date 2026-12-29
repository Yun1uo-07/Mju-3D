import {schemes} from './scooter.js'
import {platforms,path} from './shuttle-line.js'
import {cargo,dilemma} from './encounters.js'
const $=id=>document.getElementById(id)
const tabs={today:'校园',play:'游玩',bus:'小白',map:'地图',garage:'车库',camera:'视角'}
const heading=(a,b)=>'<div class="wx-head"><strong>'+a+'</strong><span>'+b+'</span></div>'
const button=(id,text,on=false)=>'<button id="wx-'+id+'" class="'+(on?'accent':'')+'">'+text+'</button>'
const row=(a,b)=>'<div class="wx-row">'+a+b+'</div>'
const metres=(a,b)=>Math.round(Math.hypot(a.x-b.x,a.z-b.z))+' m'
const cash=n=>'◈ '+n
export function worldMenu({journal,world:w,panel,close,tell,walker,modal}){
 const {profile:p,people,clock}=w
 const phone=document.createElement('button')
 phone.id='world-phone';phone.title='校园手机 · M 打开地图';phone.setAttribute('aria-label','校园手机')
 phone.innerHTML='<svg width="15" height="18" viewBox="0 0 16 20" stroke="currentColor" stroke-width="1.65" fill="none"><rect x="2" y="1.5" width="12" height="17" rx="2.5"/><path d="M6 15.5h4"/></svg><span>手机</span><kbd>M</kbd>'
 $('book').before(phone)
 const view=document.createElement('button')
 view.id='wx-view';view.textContent='车内视角';view.onclick=()=>walker.toggle()
 phone.after(view)
 const badge=document.createElement('button')
 badge.id='wx-status';badge.hidden=true;document.body.append(badge)
 let tab='',playKey,eventKey,drawMap=null,boardKey='',departure=0,mode='local'
 const driver=w.driver
 const bind=(name,fn)=>{const b=$('wx-'+name);if(b)b.onclick=fn}
 const nearest=()=>platforms.reduce((a,b)=>walker.position.distanceTo(a.at)<walker.position.distanceTo(b.at)?a:b)
 const eta=s=>{const n=w.nextBus(s).eta;return n<=0?'已到站':Math.ceil(n)+' 秒'}
 const serviceKey=()=>{
  const r=driver.state
  return [r?.id,r?.open,r?.trip,r?.seats.length,driver.aboard,driver.seat?.off,w.rider].join('/')
 }
 function dispatch(){
   const r=driver.state
   if(driver.aboard){
     const {remaining,orders}=driver.summary,o=r.order
     const line=orders[o.kind]
     return '<section class="cab-ticket">'+heading(driver.driving?'我的班次':driver.owner+'的 6 号车',r.mode==='express'?'大站快线':'站站停')+
       '<h3>'+platforms[r.stop].name+' → '+platforms[r.next].name+'</h3><p>'+line[0]+' · '+o.count+' 位同学　'+r.seats.length+' 位好友</p>'+
       (driver.driving?'<p>本单 '+cash(o.count*o.fare)+(o.seconds?'　准时 +6 · <span id="cab-time">'+remaining+' 秒</span>':'')+
         '<br>本班已送 '+r.served+' 人　收入 '+cash(r.earned)+'　连送 '+r.chain+' 站</p>':'')+
       button('cab-action',driver.prompt()==='班次详情'?'继续驾驶':driver.prompt(),true)+'</section>'+
       (driver.driving?'<p class="wx-tip">向前推或 W 加速，左右转向，向后拉或 S 减速。按 Q 切换辅助，空格刹车。停稳后按 E 接送，连续三站多赚 10 币。</p>'+
        row(button('cab-toggle',driver.assisted?'切换自由驾驶':'恢复转向辅助'),r.open?button('resume','返回车上'):button('cab-recover','返回上站'))+
        button('cab-exit','交班 · 留存已赚校园币'):'<p class="wx-tip">停靠时可以下车，行驶时预约下一站。提前离开会回到上一个站台。</p>'+button('cab-exit','提前离车'))
   }
   if(w.rider)return ''
   if(w.job||walker.riding||walker.inRace)return '<p class="wx-tip">先下车并结束委托，再来驾驶 6 号小白。</p>'
   if(r){
     const avail=6-r.order.count-r.seats.length
     return '<section class="cab-ticket">'+heading(driver.owner+'正在开小白','6 号车')+
       '<p id="cab-public">'+driver.status+'</p>'+
       (r.open&&avail?button('cab-board','前往 '+platforms[r.stop].name+' 搭车 · '+avail+' 空位',true):
          r.open?'<p>本班已满座</p>':button('cab-wait','去'+platforms[r.next].name+'等好友',true))+'</section>'
   }
   return '<section class="cab-ticket">'+heading('我来开小白','6 号车 · 赚校园币')+
     '<div class="cab-route">'+button('all','站站停',mode==='local')+button('express','大站快线',mode==='express')+'</div>'+
     '<select aria-label="接班站台" id="cab-station">'+platforms.map((s,i)=>'<option value="'+i+'" '+(departure===i?'selected':'')+'>'+s.name+'　往'+s.terminal+'</option>').join('')+'</select>'+
     button('drive','接班驾驶 · 接送同学',true)+
     '<p class="wx-tip">累计送达 '+p.delivered+' 人　最佳连送 '+p.bestChain+' 站　收入 '+cash(p.serviceCoins)+'<br>'+(p.delivered>=20?'金色车身饰条已解锁':p.delivered>=5?'已解锁蓝色饰条 · 再送 '+(20-p.delivered)+' 人升级金色':'再送 '+(5-p.delivered)+' 人解锁蓝色车身饰条')+'</p></section>'
 }
 function show(){
  const s=w.event
  const near=nearest()
  if(tab==='play'){
    playKey=w.cats.schedule
    if(w.league.active)return w.league.rows()
    const board=w.court.scores
    return '<div id="wx-play-score" hidden></div><button id="wx-again" hidden>再来五球</button>'+w.league.rows()+w.study.card(button,heading)+
      '<section class="pickup-card">'+heading('致强 · 五球挑战','最高 '+p.courtBest+' 分')+
      '<p>按住蓄力，进绿区松开。投进 3 球额外赚 6 币。</p>'+
      (w.rider||walker.riding||w.job?'<p>先下车并结束委托，再开始挑战。</p>':
       '<div class="wx-row">'+button('court2','南场 · 两分',true)+button('court3','北场 · 三分')+'</div>')+
      '<p class="wx-tip">累计进球 '+p.baskets+'　·　完成 '+p.courtGames+' 场</p></section>'+
      (board.length?'<section>'+heading('房间投篮榜','五球最佳')+board.map(([name,score])=>'<div class="court-place">'+name+'<strong>'+score+' 分</strong></div>').join('')+'</section>':'')+
      w.cats.page()
  }
  if(tab==='today'){
   if(w.duty.active)return '<section>'+heading('现场值班',w.duty.status)+'<div class="wx-row">'+button('duty','本单详情')+button('resume','继续值班',true)+'</div></section>'
   if(driver.aboard)return '<section>'+heading('小白 6 号车',driver.owner+'驾驶')+'<p>'+driver.status+'</p>'+button('station','查看班次',true)+'</section>'
   let order=''
   if(w.job?.route){
    order='<section class="cab-ticket">'+heading('六意三连送','<span id="wx-timer"></span>')+
      '<p>任选送达顺序 · 靠近后下车签收</p>'+
      w.job.route.map(id=>'<button data-via="'+id+'">'+(w.job.to===id?'◆ ':'')+people[id].title+' · '+people[id].who+'　'+metres(walker.position,people[id].at)+'</button>').join('')+
      row(button('cancel','退还物品'),button('locate','地图查看',true))+'</section>'
   }else if(w.job){
    const j=w.job
    order='<section>'+heading('送给'+people[j.to].who+' · '+cargo(j.item)[0],cash(j.reward))+
     '<p>'+people[j.to].title+'　·　<span id="wx-distance"></span>　·　靠近后下车交给对方</p>'+
     row(button('cancel','退还物品'),button('locate','地图查看',true))+'</section>'
   }else{
    order='<section>'+heading('同学互助','已送达 '+p.done+' 单')+
      '<p>和身边的同学聊聊，或去六意超市取件。</p>'+
      (w.rider?'':row(button('shop','去六意超市'),button('start','找小禾接单',true)))+'</section>'
   }
   if(!w.rider&&!w.job)order+='<section>'+heading('六意三连送','最高 ◈ 48')+
     '<p>去六意取货，自选路线送三份补给。限时内送齐多得 18 币。</p>'+button('relay','取货出发 · 已完成 '+p.relays+' 次')+'</section>'
   const pal=w.outing.peer
   return '<div class="cup-tools"><button class="cup-link" id="wx-schedule"><b>山水杯 · 本周赛程</b><span>'+w.league.count()+' / 6　›</span></button>'+button('duty','校园值班')+(w.openTeam?button('versus','好友约赛'):'')+'</div><div class="cast-pair">'+button('characters','选择角色')+'<button id="wx-now"><b>同学在哪</b><span id="wx-forecast">'+w.rhythm.forecast+'</span>　›</button></div><div class="out-tools">'+button('eats','去食堂')+button('pal',pal?pal.who+'同行':'找人散步')+button('footprint','足迹与组队')+'</div>'+w.commons.ribbon()+w.daily.card()+order+'<section class="notice">'+heading(s.title,'<span id="wx-remaining"></span>')+
     '<p>'+s.line+' · '+people[s.to].title+'</p>'+
     (w.claimed?'<strong>已参加　+6 校园币</strong>':w.job?'送件结束后可参加':button('event',walker.position.distanceTo(people[s.to].at)<6&&!walker.riding&&!w.rider?s.action+' · +6':'标记活动 · +6',true))+
     '</section>'+row(button('sky',w.auto?'时间流动中 · 暂停光照':'恢复自动光照'),button('station',near.name+' · 等小白'))
  }
  if(tab==='bus'){
   const b=w.currentBus()
   boardKey=serviceKey()
   if(driver.aboard)return dispatch()
   return dispatch()+'<section class="notice">'+heading('小白 · 校园线','游戏线路')+
    '<p id="wx-arrive"></p>'+
    (b?button('off','下站下车',true):w.job?button('walk','标记最近站点',true):button('fast','去即将发车的站台',true))+
    '</section><div class="wx-line">'+platforms.map((s,i)=>
     '<button data-platform="'+i+'" '+(b?'disabled':'')+'><i></i><b>'+s.name+
      '</b><span>往'+s.terminal+' · '+metres(s.at,walker.position)+'</span><em id="eta-'+i+'"></em></button>').join('')+'</div>'+
    '<p class="wx-tip">'+(b?'到站可下车，拖动画面环顾四周。':w.job?'点站名标记候车点。':'点站名去候车，到站自动上车，走开取消。')+'</p>'
  }
  if(tab==='map'){
   return row(button('characters','选择角色'),button('audit','教学楼校对 · 标问题',true))+'<canvas id="wx-map" width="760" height="770"></canvas>'+
    '<div class="wx-legend"><span>● 自己</span><span>● 小白</span><span>● 目标</span></div>'+
    '<p class="wx-tip">'+(w.job?'送件中 · 橙色标记是收件人':'点下方地点标记方向，雷达边缘的橙点指向目标')+'</p>'+
    (w.job||w.rider?button('resume','返回校园',true):'<div class="wx-points">'+Object.values(people).map(v=>'<button data-point="'+v.id+'">'+v.title+'</button>').join('')+(w.target?button('cancel','清除标记'):'')+'</div>')
  }
  if(tab==='camera'){
    const opt=walker.viewInput.settings
    const slider=(key,text)=>'<label class="view-slider">'+text+'<output id="value-'+key+'">'+opt[key]+'%</output><input aria-label="'+text+'" type="range" min="35" max="200" step="5" value="'+opt[key]+'" data-sensitivity="'+key+'"></label>'
    return '<section>'+heading('镜头控制','本机保存')+slider('mouse','鼠标灵敏度')+slider('touch','滑动灵敏度')+
      '<label class="view-check"><input type="checkbox" id="look-click" '+(opt.click?'checked':'')+'>电脑单击画面进入鼠标跟随</label>'+
      '<label class="view-check"><input type="checkbox" id="look-return" '+(opt.follow?'checked':'')+'>行驶时自动回正镜头</label>'+
      '<p>电脑按 L 切换跟随，Esc 释放鼠标，X 回正。手机左手移动，右手滑动环顾。</p>'+
      row(button('defaults','恢复默认'),button('center','镜头回正',true))+'</section>'
  }
  return '<section>'+heading('电动车改色',cash(p.balance)+' 校园币')+'<p>完成跑腿或参与活动解锁新车色。</p></section>'+
   schemes.map(([name,color,price],i)=>'<button data-finish="'+i+'" '+(!p.owned.includes(i)&&price>p.balance?'disabled':'')+'><i style="background:#'+color.toString(16).padStart(6,'0')+'"></i>'+name+'<span>'+(p.paint===i?'使用中':p.owned.includes(i)?'换上':cash(price)+' 兑换')+'</span></button>').join('')
 }
 function open(page='today'){
  if(!walker.active||walker.inRace||!w.event)return
  if(page==='bus'&&tab!=='bus')departure=platforms.indexOf(nearest())
  tab=page;eventKey=w.event.token;drawMap=null
  panel('<div id="wx-page"><div class="wx-header"><b>闽大生活</b><button id="wx-weather" title="切换天气" aria-label="切换天气">'+w.outing.weather.label+'</button><time id="wx-time">'+clock.label+'</time><span>'+cash(p.balance)+'</span></div>'+
   '<div class="wx-tabs">'+Object.keys(tabs).map(k=>'<button class="'+(tab===k?'selected':'')+'" data-wxtab="'+k+'">'+tabs[k]+'</button>').join('')+'</div>'+show()+'</div>')
  const setup=(key,fn)=>$('wx-page').querySelectorAll('[data-'+key+']').forEach(b=>b.onclick=()=>fn(b.dataset[key]))
  setup('wxtab',open)
  w.study.bind(bind)
  w.league.bind(bind)
  bind('versus',w.openTeam)
  bind('duty',w.duty.board)
  bind('now',w.rhythm.board)
  bind('characters',()=>w.commons.characters())
  bind('eats',w.outing.venues)
  bind('pal',w.outing.partner)
  bind('footprint',journal)
  if(tab==='today')w.commons.bindHome()
  bind('weather',()=>{$('wx-weather').textContent=w.outing.weather.next()})
  bind('court2',()=>w.court.visit(0,0))
  bind('court3',()=>w.court.visit(1,1))
  if(tab==='play')w.cats.bind()
  if(tab==='camera'){
    $('wx-page').querySelectorAll('[data-sensitivity]').forEach(el=>el.oninput=()=>{
      const key=el.dataset.sensitivity
      walker.viewInput.change({[key]:Number(el.value)})
      $('value-'+key).textContent=el.value+'%'
    })
    $('look-click').onchange=e=>walker.viewInput.change({click:e.target.checked})
    $('look-return').onchange=e=>walker.viewInput.change({follow:e.target.checked})
    bind('center',()=>{close();walker.viewInput.centre()})
    bind('defaults',()=>{walker.viewInput.change({click:true,follow:true,mouse:100,touch:100});open('camera')})
  }
  setup('via',id=>{if(w.job?.route?.includes(id)){w.job.to=id;close()}})
  bind('relay',w.relay)
  setup('finish',i=>{w.changePaint(+i);open('garage')})
  setup('platform',i=>{if(!w.rider)w.standBy(platforms[i],!w.job)})
  setup('point',id=>w.select(people[id]))
  if($('cab-station'))$('cab-station').onchange=e=>{departure=+e.target.value}
  bind('all',()=>{mode='local';open('bus')})
  bind('express',()=>{mode='express';open('bus')})
  bind('drive',()=>driver.start(departure,mode))
  bind('cab-board',driver.board)
  bind('cab-wait',()=>w.jump(platforms[driver.state.next].id))
  bind('cab-action',()=>{close();if(driver.prompt()!=='班次详情')driver.action()})
  bind('cab-toggle',()=>{close();driver.switchMode()})
  bind('cab-recover',driver.recover)
  bind('cab-exit',()=>driver.exit())
  bind('sky',()=>{w.toggleSky();open()})
  bind('station',()=>open('bus'));bind('locate',()=>open('map'))
  if(tab==='today')w.daily.bindCard()
  bind('shop',w.daily.visit);bind('cancel',w.cancel)
  bind('start',()=>{w.jump('gate');w.ask(people.gate)})
  bind('event',()=>{
   if(!w.rider&&!walker.riding&&walker.position.distanceTo(people[w.event.to].at)<6)w.joinEvent()
   else {w.select('event');tell('橙色标记 · '+people[w.event.to].title)}
  })
  bind('walk',()=>w.standBy(nearest()))
  bind('off',()=>{close();w.rideAction()})
  bind('fast',()=>{
   const ordered=platforms.map(s=>({s,t:w.nextBus(s).eta})).filter(x=>x.t>-8).sort((a,b)=>a.t-b.t)
   w.standBy(ordered[0].s,true)
  })
  bind('resume',close)
  if(tab==='map')drawMap=campusMap($('wx-map'),w,walker)
  update()
 }
 function update(){
  if(w.rider)view.textContent=walker.first?'车外视角':'车内视角'
  const status=w.status
  if(status!==badge.textContent){badge.textContent=status;badge.hidden=!status}
  if(!modal.open||!$('wx-page')||$('duty-panel')||$('school-now'))return
  if(tab==='today')w.daily.refresh()
  if(tab==='today'&&eventKey!==w.event.token){open();return}
  if(tab==='play'&&playKey!==w.cats.schedule){open('play');return}
  if(tab==='bus'&&boardKey!==serviceKey()){open('bus');return}
  const put=(id,str)=>{const el=$(id);if(el&&str!==el.textContent)el.textContent=str}
  put('wx-forecast',w.rhythm.forecast)
  put('wx-weather',w.outing.weather.label)
  put('wx-time',clock.label)
  put('wx-remaining','同场活动 · '+Math.ceil(240-clock.seconds%240)+' 秒')
  if(w.job?.route)put('wx-timer',w.job.skipped?'传送 · ◈ 2':w.timeLeft()?w.timeLeft()+' 秒内 ◈ 48':'基础 ◈ 30')
  if(w.job)put('wx-distance',metres(people[w.job.to].at,walker.position))
  if(tab==='bus'){
   put('cab-public',driver.status)
   if(driver.aboard){put('cab-time',driver.summary.remaining+' 秒');return}
   const b=w.currentBus(),s=nearest()
   put('wx-arrive',b?w.status:'最近 · '+s.name+'　'+metres(s.at,walker.position)+'　'+eta(s))
   if(b)put('wx-off',b.stop?'在本站下车':w.autoOff?'取消下车':'下站下车')
   platforms.forEach((s,i)=>put('eta-'+i,eta(s)))
  }
  if(drawMap)drawMap()
 }
 function choices(who,items){
  panel('<div id="wx-page"><small>同学互助　/　'+(p.met[who]?'已帮过 '+p.met[who]+' 次':'初次委托')+'</small><h2>'+who+'</h2><p>'+dilemma(items[0].item)+'</p>'+
   items.map((j,i)=>'<section>'+heading(cargo(j.item)[0],cash(j.reward))+'<p>'+cargo(j.item)[1]+'</p>'+
    button('take'+i,'送给'+people[j.to].who+' · '+people[j.to].title,i===0)+'</section>').join('')+
   '<p class="wx-tip">步行、骑车或坐小白送达。使用传送只得 2 校园币。</p></div>')
  items.forEach((j,i)=>bind('take'+i,()=>w.accept(j)))
  tab='choices';drawMap=null
 }
 function receipt(who,msg,amount){
  tab='receipt';drawMap=null
  panel('<div id="wx-page"><small>跑腿完成 · +'+amount+' 校园币</small><h2>'+who+'</h2><p class="dialogue">'+msg+'</p>'+
   row(button('resume','继续逛逛'),button('finish','去车库',true))+'</div>')
  bind('resume',close);bind('finish',()=>open('garage'))
 }
 phone.onclick=()=>w.baton?.active?w.openTeam():open(w.league.active?'play':driver.aboard?'bus':'today')
 badge.onclick=()=>w.duty.active?w.duty.board():open(w.league.active?'play':w.rider||w.queued?'bus':'map')
 return {open,update,choices,receipt}
}

function campusMap(canvas,w,walker){
 const c=canvas.getContext('2d'),x=n=>380+n*760/2100,y=n=>385+n*770/2100
 function dot(a,b,color,r){
  c.beginPath();c.arc(a,b,r,0,Math.PI*2);c.fillStyle=color;c.fill()
  c.strokeStyle='#082421';c.lineWidth=3;c.stroke()
 }
 return ()=>{
  c.drawImage(w.basemap,0,0,760,770)
  c.beginPath()
  for(let i=0;i<1024;i+=4)c.lineTo(x(path[i].x),y(path[i].z))
  c.strokeStyle='#80edcf';c.lineWidth=5;c.stroke()
  for(const s of platforms)dot(x(s.at.x),y(s.at.z),'#74ebbd',6)
  c.font='bold 23px sans-serif';c.lineWidth=6;c.strokeStyle='#092220';c.fillStyle='#fff4d8'
  for(const [key,dx,dy,title] of [['gate',-90,10],['furong',-108,0],['clock',-100,6],['field',12,16,'致强'],['boxue',-110,0],['pic302',18,10,'一堂'],['mingda',-114,0],['04047',10,36]]){
    const a=w.people[key],tx=x(a.at.x)+dx,ty=y(a.at.z)+dy
    c.strokeText(title||a.title,tx,ty);c.fillText(title||a.title,tx,ty)
  }
  for(const b of w.buses)dot(x(b.at.x),y(b.at.z),b.manual?'#ffd070':'white',b.manual?11:7)
  if(w.job?.route)for(const id of w.job.route){const a=w.people[id].at;dot(x(a.x),y(a.z),'#ffcf86',8)}
  if(w.target)dot(x(w.target.at.x),y(w.target.at.z),'#ff8757',13)
  dot(x(walker.position.x),y(walker.position.z),'#7ff5cd',10)
 }
}
