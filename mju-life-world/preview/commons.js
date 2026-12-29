import {cameos} from './cameos.js'
import {cast,role} from './characters.js'
import {dormWalk} from './dorm-walk.js'
import {createTerm} from './term.js'
import {contactKey} from './daily-rules.js'
import {outfits,palettes,keepsakes,scenes,ranks,rank,score,bond,canChat,acquire,rest,decor,unpack,popUp} from './commons-rules.js'
import {makeShowcase} from './little-room.js'
import {createFair} from './fair.js'
import {roomMates} from './room-mates.js'

const $=id=>document.getElementById(id)
const cash=n=>'◈ '+n
const button=(id,label,hot=false,off=false)=>'<button id="cc-'+id+'" '+(hot?'class="go" ':'')+(off?'disabled ':'')+'>'+label+'</button>'
const row=(...buttons)=>'<div class="cc-row">'+buttons.join('')+'</div>'
const bind=(id,fn)=>{const b=$('cc-'+id);if(b)b.onclick=fn}
const count=ms=>Math.max(0,Math.ceil((ms-Date.now())/1000))
const meter=n=>'<span class="cc-bond"><i style="width:'+n*6.25+'%"></i></span>'
const greetings=[
 ['新学期最喜欢哪条路？','给你留了一张迎新地图，下次一起走吧。','还记得我们第一次在南门见面吗？'],
 ['今天风很大，广场上好多风筝。','我排练的时候，帮我看看动作吧。','下一场演出，第一排给你留着。'],
 ['下雨的时候，沿廊走就不会淋湿。','等你路过，给你看新画的连廊。','画里站在廊下的那个人就是你。'],
 ['到整点，我们一起听钟声吧。','已经习惯放学后在这里等你了。','毕业那天，我们再来这里合张影吧。'],
 ['今天想借本诗集。','我发现了一本很适合你的书。','下次去自习，窗边的位置我帮你占。'],
 ['今天河水有点灰蓝。','看，有只白鹭在等我们。','那张栈道的水彩，我想送给你。'],
 ['来一圈热身吗？','慢点，我跟你一起跑。','跑不动就歇一会，我陪你走到终点。'],
 ['刚才闻到了炒粉的香味。','食堂上新了，改天去尝尝吧。','好久没和你坐在老地方吃饭了。'],
 ['晚点回宿舍记得带伞。','你书架上还缺个小摆件。','今天的小白车模终于拼好了，留给你。']
]

export function makeCommons(ctx){
 const {world:w,walker,passers,panel,persist,tell,room,places,modal}=ctx
 const p=w.profile,s=p.commons,people=[...places,...passers.people]
 const preview=makeShowcase()
 walker.dress(s.outfit)
 const points=o=>score(p,contactKey(o))
 const friend=()=>people.some(o=>points(o)>=8)
 const free=()=>walker.active&&!w.duty?.active&&!w.league?.active&&!walker.atHoop&&!walker.inRace&&!w.job&&!w.queued&&!w.rider&&!walker.riding&&!room?.state?.activity&&!room?.state?.ride
 const back=()=>w.open('today')
 function page(title,meta,html){
   panel('<div id="commons"><div class="cc-title">'+button('back','‹ 手机')+'<strong>'+title+'</strong></div><p class="cc-sub">'+meta+'</p>'+html+'</div>')
   bind('back',back)
 }
 const ui={$,page,button,bind,row,free,home}
 const guests=cameos(ctx,ui)
 const term=createTerm(ctx,ui)
 const fair=createFair(ctx,ui)
 const mates=roomMates(ctx,ui,visit)
 const dorm=dormWalk(ctx,ui,preview,term,shop,visit,mates)
 let angle=0,wearAngle=.44
 function frame(label){
   return '<div class="cc-view"><canvas id="cc-scene" width="768" height="480" aria-label="'+label+'"></canvas>'+
     button('left','‹')+button('right','›')+'</div>'
 }
 function exhibit(mode,item){
   const c=$('cc-scene'),isRoom=mode==='room'
   const show=delta=>{
     if(isRoom)angle=Math.max(-1,Math.min(1,angle+delta))
     else wearAngle+=delta
     preview.show(c,mode,item,isRoom?angle:wearAngle)
   }
   show(0)
   let last
   c.onpointerdown=e=>{last=e.clientX;c.setPointerCapture(e.pointerId)}
   c.onpointermove=e=>{
     if(!c.hasPointerCapture(e.pointerId)||last==null)return
     show((last-e.clientX)*.013);last=e.clientX
   }
   c.onpointerup=c.onlostpointercapture=c.onpointercancel=()=>{last=null}
   for(const [id,k] of [['left',-1],['right',1]]){
     $('cc-'+id).ariaLabel=k<0?'向左旋转':'向右旋转'
     bind(id,()=>show(k*(isRoom?.48:.82)))
   }
 }
 const swatches=(list,i,active,owned)=>'<div class="cc-colors">'+list.map(([name,price,color],j)=>
   '<button id="cc-color'+j+'" aria-label="'+name+'" aria-pressed="'+(j===i)+'" title="'+name+'"><i style="background:#'+color.toString(16).padStart(6,'0')+'"></i>'+
   (active===j?'<span>✓</span>':owned.includes(j)?'<span>·</span>':'')+'</button>').join('')+'</div>'
 function choose(type,i){
   if(!acquire(p,type,i,friend()))return
   if(type==='outfit')walker.dress(i)
   persist(type==='outfit'?'服装店':'宿舍主题')
 }
 function decorText(obj){
   return '<p class="cc-hint">纪念架　'+(scenes.filter((_,i)=>obj.stickers&(1<<i)).map(v=>v[2]).join(' · ')||'参加社团活动，带回三枚纪念章')+'</p>'
 }
 function home(i=s.theme){
   const [name,cost]=palettes[i],owned=s.themes.includes(i),active=s.theme===i
   const wait=count(s.rest),boost=count(p.daily.boost)
   page('我的宿舍','私人布置　·　'+cash(p.balance),
     frame('宿舍预览，左右拖动观察')+swatches(palettes,i,s.theme,s.themes)+
     row(button('enter',free()?'走进宿舍':'空闲步行时进入',true,!free()),button('store','宿舍小铺'))+
     row(button('apply',name+' · '+(active?'已布置':owned?'布置':cost+' 币购入'),!active,active||!owned&&p.balance<cost))+
     row(button('lamp',s.lamp?'关台灯':'开台灯'),button('ornament',keepsakes[s.ornament]+'　›'),button('closet','去换装'))+
     row(button('rest',boost?'奔跑加速中':wait?'小憩冷却 '+wait+' 秒':'小憩 · 加速 90 秒',false,!!(wait||boost)))+
     (room?row(button('share',walker.openHouse!=null?'停止展示':'向本房展示',walker.openHouse==null),button('visits','好友串门')):'')+
     decorText(s)+'<p class="cc-hint">拖动转向，切换摆件。房间是游戏布景。'+(room?'仅展示已布置的房间，退出漫游后自动关闭。':'')+'</p>')
   exhibit('room',{...s,theme:i})
   palettes.forEach((_,j)=>bind('color'+j,()=>home(j)))
   bind('enter',()=>{if(free())dorm.enter()})
   bind('store',()=>term.store())
   bind('apply',()=>{choose('theme',i);home()})
   const save=()=>{persist();home(i)}
   bind('lamp',()=>{s.lamp=!s.lamp;save()})
   bind('ornament',()=>{s.ornament=(s.ornament+1)%3;save()})
   bind('closet',()=>shop())
   bind('share',()=>{walker.openHouse=walker.openHouse!=null?undefined:decor(s);home(i)})
   bind('visits',mates.roster)
   bind('rest',()=>{if(rest(p,Date.now()))save()})
 }
 function visit(peer){
   const r=unpack(peer.home)
   page(room.names[peer.slot]+'的宿舍',palettes[r.theme][0]+'　·　'+keepsakes[r.ornament],
     '<div id="cc-guest" data-id="'+peer.member+'" data-home="'+peer.home+'">'+frame('好友的房间')+decorText(r)+
     row(button('enter','走进宿舍',true,!free()))+row(button('return','返回好友'),button('like','夸夸宿舍',true))+'</div>')
   exhibit('room',r)
   bind('enter',()=>{if(free())dorm.enter(peer)})
   bind('like',()=>mates.send(peer,4))
   bind('return',mates.roster)
 }
 function choices(kind,select){
   cast.forEach(c=>{
     const el=$('cc-cast-'+c.id)
     el.setAttribute('aria-pressed',String(c.id===kind))
     el.onclick=()=>select(c.id)
   })
 }
 const picker=()=>'<div class="cast-grid" role="group" aria-label="预览角色">'+cast.map(c=>
   button('cast-'+c.id,'<i style="--ink:'+c.color+'"></i>'+c.name)).join('')+'</div>'
 function postcard(kind,outfit=0){
   if(p.souvenirs!==7)return
   page('相遇纪念卡','相遇印章 3 / 3　·　全收集',
     '<div class="cc-view"><canvas id="cc-card" width="1200" height="800" aria-label="奶娃和奶蛋在校园合影"></canvas></div>'+
     row(button('roles','返回角色'),s.outfit?button('match',outfit?'原装':'同款换装'):'',button('save','保存图片',true)))
   const canvas=$('cc-card')
   preview.show(canvas,'souvenir',outfit)
   bind('roles',()=>characters(kind))
   bind('match',()=>postcard(kind,outfit?0:s.outfit))
   bind('save',()=>{
     if(!canvas.dataset.ready)return tell('正在绘制合影')
     const link=document.createElement('a')
     link.href=canvas.toDataURL('image/png');link.download='闽大同游-相遇纪念卡.png';link.click()
   })
 }
 function characters(kind=walker.skin){
   wearAngle=.24
   const c=role(kind),g=guests.guests.find(q=>q.id===kind)
   const current=walker.skin===kind,count=guests.count()
   page('选择角色','当前 · '+role(walker.skin).name+'　　 相遇印章 '+count+' / 3',
     '<div class="cast-stage">'+frame(c.name+'，左右拖动转身')+'<b>'+c.name+'</b></div>'+
     picker()+row(button('use',current?'继续漫游':'使用'+c.name,true),button('salon','试穿服装'))+
     '<div class="cast-visit"><div><b>'+g.place+'</b><small>'+(!guests.ready()?'空闲步行时可前往':guests.earned(g)?'✓ '+g.stamp:'首次完成 +8 校园币')+'</small></div>'+
       button('meet','去见'+c.name,false,!guests.ready())+'</div>'+
     row(button('library',(guests.earned(guests.librarian)?'✓ ':'')+'图书接龙 · 找知秋',false,!guests.ready()),count===3?button('postcard','相遇纪念卡',true):''))
   bind('library',()=>{if(guests.ready())w.jump('boxue')})
   bind('postcard',()=>postcard(kind))
   exhibit(kind,s.outfit)
   choices(kind,characters)
   bind('use',()=>{if(!current)walker.switchSkin(kind);ctx.close()})
   bind('salon',()=>shop(s.outfit,kind))
   bind('meet',()=>guests.visit(kind))
 }
 function shop(i=s.outfit,kind=walker.skin,back){
   const [name,price]=outfits[i],owned=s.wear.includes(i),active=s.outfit===i&&kind===walker.skin
   const locked=!owned&&i===5&&!friend(),poor=!owned&&price>p.balance
   const action=active?'穿着中':locked?'好友解锁':poor?'还差 '+(price-p.balance)+' 币':owned?'换上':price?'购买并穿上 · '+price+' 币':'免费穿上'
   page('服装店',role(kind).name+'　·　'+cash(p.balance),
     frame(name+'试穿，左右拖动旋转')+swatches(outfits,i,s.outfit,s.wear)+
     '<div class="cc-look"><b>'+name+'</b><span>'+(i===0?'初始装扮':kind==='mascot'?'围巾 · 帽子':'撞色棒球帽')+'</span></div>'+
     row(button('apply',action,!active&&!locked&&!poor,active||poor||locked))+
     row(button('model',kind==='mascot'?'试穿奶蛋款':'试穿奶娃款'),button('home',back?'回到衣柜':'我的宿舍'))+
     '<p class="cc-hint">'+(locked?'和任意一位同学达到 8 点好感，免费领取。':'拖动转身。选好再换上，漫游时好友也能看见。')+'</p>')
   exhibit(kind,i)
   outfits.forEach((_,j)=>bind('color'+j,()=>shop(j,kind,back)))
   bind('apply',()=>{
     if(locked||poor)return
     choose('outfit',i)
     if(kind!==walker.skin)walker.switchSkin(kind)
     shop(s.outfit,walker.skin,back)
   })
   bind('model',()=>shop(i,kind==='mascot'?'egg':'mascot',back))
   bind('home',back||(()=>home()))
 }
 function contacts(){
   const met=people.filter(o=>points(o)>0)
   const sorted=[...people].sort((a,b)=>points(b)-points(a))
   page('同学录','已认识 '+met.length+' / '+people.length+'　·　'+(friend()?'星夜限定已解锁':'交到一位好友解锁星夜限定'),
     '<div class="cc-list">'+sorted.map(o=>{
       const n=points(o)
       return button('person'+people.indexOf(o),'<b>'+o.who+'</b><span>'+(o.title||o.role)+'</span>'+meter(n)+'<strong>'+ranks[rank(n)]+'</strong>')
     }).join('')+'</div>')
   people.forEach((o,j)=>bind('person'+j,()=>card(o)))
 }
 function card(o){
   const n=points(o),level=rank(n),key=contactKey(o)
   const memories=p.outings.meals[key]||0
   const location=o.routine?(o.routine.asleep?'休息中':o.routine.title+' · '+o.routine.action):o.title||o.role
   const msg=o.id?greetings[o.i][Math.max(0,level-1)]:[o.line,'又见面了！'+o.line,'有空的话，今天也一起走一段吧。','有你作伴，赶课的路都变短了。'][level]
   page(o.who+' · '+ranks[level],location+'　·　好感 '+n+' / 16',
     meter(n)+'<p class="cc-quote">'+(level?msg:o.line)+'</p>'+
     '<p>收到礼物 '+(p.daily.friends[key]?.level||0)+' 次　·　一起吃饭 '+memories+' 次</p>'+
     row(button('list','同学录'),button('meet',o.routine?.asleep?'休息中':o.routine||o.id?'去找对方':'标记位置',true,!free()||o.routine?.asleep))+
     '<p class="cc-hint">每隔 24 分钟首次聊天 +1，约饭 +2，送礼、找物或亲自跑腿 +3，参加社团或赴约散步 +4。达到 3 / 8 / 16 点成为熟人、好友、挚友。</p>'+
     (level>=2?button('unlock','星夜限定 · 去试穿'):''))
   bind('list',contacts)
   bind('meet',()=>{if(free())o.routine?w.rhythm.locate(o):o.id?w.jump(o.id):w.select({...o,title:o.who})})
   bind('unlock',()=>shop(5))
 }
 function greet(o){
   const key=contactKey(o)
   const change=canChat(p,key,Date.now())?bond(p,key,'talk'):0
   if(change)persist()
   const n=points(o),b=document.createElement('button')
   b.id='cc-relationship'
   b.innerHTML='<b>'+ranks[rank(n)]+'　'+n+'/16</b>'+meter(n)+'<span>'+(change?'好感 +1':'同学录')+'　›</span>'
   b.onclick=()=>card(o)
   $('pages').querySelector('h2').after(b)
   if(o.id==='mingda'){
     const el=document.createElement('button')
     el.id='cc-return-home';el.textContent='看看我的宿舍';el.onclick=()=>home();b.after(el)
   }
   fair.attach(o,b)
   term.attach(o,b)
 }
 function tick(now,dt){
   guests.tick(now,dt)
   if(!walker.active)walker.openHouse=undefined
   fair.tick(now)
   mates.tick(now)
   term.tick(now)
   dorm.tick(now)
   if(!modal.open)return
   if($('cc-rest')){
     const wait=count(s.rest),boost=count(p.daily.boost),el=$('cc-rest')
     const text=boost?'奔跑加速 '+boost+' 秒':wait?'小憩冷却 '+wait+' 秒':'小憩 · 加速 90 秒'
     if(el.textContent!==text){el.textContent=text;el.disabled=!!(wait||boost)}
   }
 }
 const ribbon=()=>{
   const e=popUp(p,Date.now())
   return '<div class="out-tools cc-tools">'+button('home','我的宿舍')+button('shop','服装店')+button('pals',mates.label())+'</div>'+term.ribbon()+
     '<div class="cc-ribbon">'+button('club',e.done?'社团 · 已完成':scenes[e.kind][0]+' · '+places[e.place].title)+button('contacts','同学录')+'</div>'
 }
 function bindHome(){
   term.bindHome()
   bind('home',()=>home());bind('shop',()=>shop());bind('contacts',contacts)
   bind('pals',mates.roster);bind('club',fair.open)
 }
 return {tick,characters,guests,term,dorm,get inside(){return dorm.active()},render:preview.render,ribbon,bindHome,greet,fair,mates}
}
