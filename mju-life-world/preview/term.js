import {posts,extras,wages,grade,remaining,decorate,popular,shift,work,earn,propose,endInvite,finishDate,pairPay} from './term-rules.js'

const invites=['我拿了张新生地图，想看看上面的小路通向哪。','排练刚结束，陪我去吹吹风吧。','沿着廊柱慢慢走，正好聊聊今天的课。','想和你一起听钟声。','书看累了，想出去透透气。','刚才水边有只白鹭，想再去看一眼。','热身还缺个搭子。','饭后消消食，一起走一段吧。','回宿舍前，想和你聊聊今天的趣事。']
const pad=v=>String(v).padStart(2,'0')
const clock=t=>pad(t.getHours())+':'+pad(t.getMinutes())
const wait=until=>{const s=remaining(until);return Math.floor(s/60)+':'+pad(s%60)}
const tag=money=>'◈ '+money
const put=(el,msg)=>{if(el&&el.textContent!==msg)el.textContent=msg}
export function createTerm({world:w,walker,persist,tell,modal,room,places,close},ui){
 const {$,row,button,bind,page,free,home}=ui,p=w.profile,s=p.term
 const near=o=>free()&&walker.position.distanceTo(o.at)<6
 const dateLabel=()=>s.date?places[s.date.i].who+(s.date.mode?' · 赴约':' 来信'):'邀约'
 function ribbon(){
   return '<div class="out-tools cc-tools tm-tools">'+button('jobs','勤工兼职')+button('money','账本')+button('date',dateLabel())+'</div>'
 }
 function bindHome(){
   bind('jobs',jobs);bind('money',()=>ledger());bind('date',letter)
 }
 function ledger(back){
   page('校园账本','余额　'+tag(p.balance)+'　·　最近 24 笔',
     '<div class="tm-sum"><div>累计收入<b>'+(s.income?'＋'+s.income:0)+'</b></div><div>累计支出<b>'+(s.cost?'−'+s.cost:0)+'</b></div></div>'+
     row(button('jobs','勤工兼职',true),button('deco','宿舍小铺'))+
     s.ledger.map(([time,why,n])=>{
       const d=new Date(time)
       return '<div class="tm-transaction"><small>'+(d.getMonth()+1)+'/'+d.getDate()+' '+clock(d)+'</small><span>'+why+'</span><b class="'+(n>0?'positive':'')+'">'+(n>0?'+':'')+n+'</b></div>'
     }).join('')+'<p class="cc-hint">从本次升级起累计，仅保存在此浏览器。</p>')
   bind('jobs',jobs);bind('deco',()=>store())
   if(back){$('cc-back').textContent='‹ 宿舍';bind('back',back)}
 }
 function store(back=()=>home()){
   page('宿舍小铺','余额　'+tag(p.balance),extras.map(([name,price],i)=>{
     const bought=s.bought&(1<<i),on=p.commons.extra&(1<<i)
     return '<div class="tm-line"><div><strong>'+name+'</strong><small>'+(i?'放在书桌右边，替换书本':'挂在窗帘与纪念架上方')+'</small></div>'+
       button('item'+i,bought?(on?'收起':'摆上'):tag(price)+' 购入',!on,!bought&&p.balance<price)+'</div>'
   }).join('')+row(button('return','回宿舍',true),button('jobs','去兼职')))
   extras.forEach(([name],i)=>bind('item'+i,()=>{
     if(decorate(p,i)){persist(name);store(back)}
   }))
   bind('return',back);bind('jobs',jobs)
 }
 let game
 function vacancy(i){
   const n=remaining(s.jobs[i].until)
   return n?n+' 秒后':near(w.people[posts[i].id])?'上班':'前往'
 }
 function jobs(){
   const hot=popular(p,Date.now())
   page('勤工兼职','余额　'+tag(p.balance)+'　·　每班三轮',
     posts.map(({name,id},i)=>{
       const j=s.jobs[i],k=grade(j.count)
       return '<div class="tm-line"><div><strong>'+name+'</strong>'+(i===hot?'<em>急招 +4</em>':'')+
         '<small>'+w.people[id].title+' · '+wages[k]+' '+j.count+' 班</small><small>满分 '+(16+k*3+(i===hot?4:0))+' 币</small></div>'+
         button('post'+i,vacancy(i),true,!free()||!!remaining(j.until))+'</div>'
     }).join('')+row(button('money','账本'),button('deco','宿舍小铺'))+
     '<p class="cc-hint">'+(free()?'到岗后用手机或找同学开工。每班答对两轮算完工，累计 2 / 6 班晋级，急招完工加 4 币。':'进入漫游，步行并结束其他任务后可上班。')+'</p>')
   $('cc-post0').dataset.hot=hot
   posts.forEach(({id},i)=>bind('post'+i,()=>{
     if(free()&&!remaining(s.jobs[i].until))near(w.people[id])?start(i):w.jump(id)
   }))
   bind('money',()=>ledger());bind('deco',()=>store())
 }
 function start(i){
   if(!near(w.people[posts[i].id]))return jobs()
   game=shift(p,i,Date.now())
   if(!game)return jobs()
   showRound('')
 }
 function showRound(feedback){
   const g=game,{i,round:j,used}=g,seq=g.list[j],post=posts[i]
   const meta=wages[g.level]+'　·　'+(g.hot?'急招　·　':'')+'第 '+(j+1)+' / 3 轮'
   let task,choices
   if(i===1){
     task='目标 '+seq.toFixed(1)+' 秒'
     choices='<div id="tm-watch">0.00</div>'+row(button('watch','开始计时',true))
   }else{
     task=i===0?'已上架　'+used.length+' / '+seq.length:seq.map((v,k)=>(k<used.length?'✓':'')+post.titles[v]).join(' → ')
     choices='<div class="tm-grid '+(i===0?'tm-books':'')+'">'+(i===0?seq:post.titles).map((n,k)=>
       button('piece'+k,i===0?'<strong>'+n+'</strong><small>'+post.titles[n%6]+'</small>':n,false,used.includes(k))).join('')+'</div>'
   }
   page(post.name,meta,'<div id="tm-shift"><p class="cc-hint">'+post.guide+'</p><p class="cc-quote">'+task+'</p>'+choices+
     '<p role="status">'+feedback+'</p></div>'+row(button('jobs','放弃本班')))
   bind('jobs',jobs)
   bind('watch',()=>answer(performance.now()))
   for(let k=0;k<6;k++)bind('piece'+k,()=>answer(k))
 }
 function answer(value){
   const g=game
   if(!g)return
   const post=posts[g.i]
   if(!near(w.people[post.id]))return jobs()
   const result=work(g,value)
   if(!result)return
   if(result==='start')return put($('cc-watch'),'停表')
   const feedback=result==='add'?'':(result==='right'?'正确':'这轮没对上')+(g.i===1?' · 实际 '+g.elapsed.toFixed(2)+' 秒':'')
   if(!g.done)return showRound(feedback)
   const amount=earn(p,g,Date.now())
   if(amount==null)return jobs()
   persist(post.name)
   const j=s.jobs[g.i]
   page(g.hits>=2?'本班完工':'再练一练',post.name+'　·　'+feedback,
     '<div class="tm-pay"><small>答对 '+g.hits+' / 3</small><b>+'+amount+' 币</b><span>'+wages[grade(j.count)]+' · 已完工 '+j.count+' 班'+(grade(j.count)>g.level?' · 晋级！':'')+'</span></div>'+
     row(button('money','查看账本'),button('jobs','其他岗位',true)))
   bind('jobs',jobs);bind('money',()=>ledger())
 }
 function attach(o,b){
   const j=posts.findIndex(v=>v.id===o.id)
   const add=(id,name,fn)=>{
     const el=document.createElement('button')
     el.className='tm-npc';el.id='cc-'+id;el.textContent=name;el.onclick=fn;b.after(el)
   }
   if(j>=0)add('work',posts[j].name+' · '+vacancy(j),()=>start(j))
   if(s.date?.i===o.i&&o.id)add('meetup','散步邀约　›',letter)
 }
 const together=d=>d?.mode===2&&p.outings.pal===places[d.i].id
 function letter(){
   const d=s.date
   if(!d){
     page('散步邀约','已赴约 '+s.visits+' 次','<p class="cc-quote">暂时没有新消息。回校园逛逛，和你熟悉的同学更常写信。</p>'+button('outside','继续漫游',true))
     bind('outside',close);return
   }
   const o=places[d.i],here=near(o),walking=together(d)
   page(o.who+'的邀约',o.title+'　·　剩余 <span id="tm-time">'+wait(d.until)+'</span>',
     '<p class="cc-quote">'+(walking?'再陪我走 '+Math.ceil(d.goal-d.distance)+' 米吧。':invites[o.i]+'我在'+o.title+'等你。')+'</p>'+
     '<p class="cc-hint">结伴步行 '+d.goal+' 米　·　+8 币　·　好感最多 +4</p>'+
     (walking?row(button('resume','继续散步',true)):row(button('meet',here?'一起出发':'前往赴约',true,!free()),button('mark','标记地点',false,!free())))+
     (!walking&&w.outing.peer&&w.outing.peer!==o?'<p class="cc-hint">出发后会切换同行的伙伴。</p>':'')+
     button('no',d.mode?'结束邀约':'下次再约'))
   const valid=()=>s.date===d&&Date.now()<d.until&&free()
   bind('meet',()=>{
     if(!valid())return letter()
     if(!near(o)){d.mode=1;persist();w.jump(o.id);tell('已到约定地点 · 打开手机或和'+o.who+'对话出发',2900);return}
     if(d.mode!==2)d.until=Date.now()+180000
     d.mode=2;persist();w.clearQueue();w.outing.start(o);resetWalk()
   })
   bind('resume',close)
   bind('mark',()=>{if(valid()){d.mode=1;persist();w.select(o)}})
   bind('no',()=>{if(w.target===o)w.clearQueue();endInvite(p,Date.now());persist();w.open()})
 }
 let last,prev=0,first=0
 const resetWalk=()=>{last=null}
 const status=()=>{
   const d=s.date
   if(!d||d.mode===0)return ''
   const o=places[d.i]
   return together(d)?o.who+'同行 · '+Math.floor(d.distance)+' / '+d.goal+' m':o.who+'在'+o.title+'等你 · 手机赴约'
 }
 function tick(time){
   const now=Date.now(),state=room?.state
   if(state&&pairPay(p,state.activity||state.receipt,state.me)){
     persist('双人点灯');tell('点亮校园 · +24 校园币')
   }
   if(game&&(!modal.open||!$('tm-shift')))game=null
   if(game&&game.started!==null)put($('tm-watch'),((performance.now()-game.started)*.001).toFixed(2))
   let d=s.date
   if(d&&now>=d.until){
     if(w.target===places[d.i])w.clearQueue()
     endInvite(p,now);persist();d=null
     if(modal.open&&$('tm-time'))letter()
   }
   if(!modal.open&&free()){
     if(!first)first=time
     if(!d&&!w.duty?.showingResult&&!w.league?.showingResult&&time-first>=8000&&now>=s.again){
       d=propose(p,places,now);persist()
       tell(places[d.i].who+'约你散步 · 打开手机查看',3500)
     }
     if(together(d)){
       const pos=walker.position
       if(last){
         const metres=Math.hypot(pos.x-last.x,pos.z-last.z)
         if(metres<=1&&metres>0){
           const before=Math.floor(d.distance/5)
           d.distance+=metres
           const o=places[d.i],result=finishDate(p,o,now)
           if(result){persist('结伴散步');tell(o.who+'和你走完了全程 · +8 币'+(result.added?' · 好感 +'+result.added:''),3200)}
           else if(Math.floor(d.distance/5)>before)persist()
         }
       }else last=pos.clone()
       last.copy(pos)
     }else resetWalk()
   }else resetWalk()
   if(!modal.open||time<prev)return
   prev=time+300
   put($('cc-date'),dateLabel())
   if(d)put($('tm-time'),wait(d.until))
   if($('cc-post0')&&Number($('cc-post0').dataset.hot)!==popular(p,now))return jobs()
   if($('cc-post0'))posts.forEach((_,i)=>{
     const el=$('cc-post'+i);put(el,vacancy(i));el.disabled=!free()||!!remaining(s.jobs[i].until)
   })
 }
 return {tick,bindHome,ribbon,store,ledger,attach,status,resetWalk,get shift(){return game}}
}
