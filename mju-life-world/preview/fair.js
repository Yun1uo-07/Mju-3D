import * as T from 'three'
import {scenes,popUp,round,play,collect,waste,bins,shutter} from './commons-rules.js'
const names=['榕树','白鹭','红瓦','荷花']
const colors=['#83dfb7','#cbe7ff','#f9a67c','#f9bbcd']

export function createFair(ctx,ui){
 const {world:w,scene,walker,places,modal,persist,tell,close}=ctx
 const {$,page,button,bind,row,free}=ui,p=w.profile
 const time=()=>Date.now()
 let started,game,revision=-1,site,last=0,mark,pin
 function marker(){
   const map=document.createElement('canvas');map.width=map.height=120
   const c=map.getContext('2d')
   c.beginPath();c.arc(60,60,52,0,Math.PI*2);c.fillStyle='#153835';c.fill()
   c.lineWidth=5;c.strokeStyle='#ffce77';c.stroke()
   c.fillStyle='#ffe4a8';c.textAlign='center';c.font='bold 77px Arial';c.fillText('!',60,86)
   const tex=new T.CanvasTexture(map);tex.colorSpace=T.SRGBColorSpace
   const sprite=new T.Sprite(new T.SpriteMaterial({map:tex,depthWrite:false}))
   sprite.scale.setScalar(.48);scene.add(sprite);return sprite
 }
 const near=o=>free()&&walker.position.distanceToSquared(o.at)<7**2
 const remaining=e=>Math.max(0,Math.ceil((e.until-time())/1000))+' 秒'
 const current=()=>popUp(p,time())
 function open(){
   const e=current(),o=places[e.place],here=near(o),[name,line]=scenes[e.kind]
   game=null
   page(name,'限时社团　·　<span id="cc-limit">'+remaining(e)+'</span>',
     '<p class="cc-quote">'+o.who+'　/　'+o.title+'<br>'+line+'</p>'+
     (e.done?'<p>已经领到「'+scenes[e.kind][2]+'」，稍后会有新活动。</p>'+button('room','看纪念架',true):
     '<p>成功 +12 校园币　·　'+o.who+'好感 +4</p>'+
     (here?button('start','加入活动',true):row(button('track','指路',false,!free()),button('go','去'+o.title,true,!free()))+
     '<p class="cc-hint">'+(free()?'到场后找'+o.who+'，也可从手机加入。':'先下车并结束当前委托或比赛。')+'</p>')))
   bind('room',()=>ui.home())
   bind('track',()=>{if(free()){pin=o;w.select(o)}})
   bind('go',()=>{if(free())w.jump(o.id)})
   bind('start',()=>{
     if(current().id!==e.id||current().done||!near(o))return open()
     game=round(p,e);started=performance.now();paint()
   })
 }
 function attach(o,el){
   const e=current()
   if(e.done||o!==places[e.place])return
   const b=document.createElement('button');b.id='cc-local'
   b.textContent='社团 · '+scenes[e.kind][0]+'　›';b.onclick=open
   el.after(b)
 }
 function paint(){
   const g=game,e=g.event,k=e.kind,o=places[e.place]
   const [title,line,souvenir]=scenes[k]
   if(!near(o)||time()>=e.until)return open()
   if(g.done){
     const won=collect(p,g,o.id,time())
     if(won){persist('社团活动');walker.wave()}
     page(title,won?'已完成 · '+g.hits+' 次成功':'这次差一点',
       (won?'<p class="cc-quote">'+o.who+'送你「'+souvenir+'」，已经放到宿舍纪念架上。</p><p>+12 校园币　·　好感 +'+won.added+'</p>':
       '<p>这回成功了 '+g.hits+' 次。活动结束前还能再试。</p>')+
       row(button('exit','继续漫游'),button('after',won?'看纪念架':'再来一次',true)))
     bind('exit',close)
     bind('after',()=>{if(!won)return open();ui.home()})
     game=null;return
   }
   const stage=k===0?
     '<div class="cc-flip">'+g.items.map((v,i)=>{
       const ok=g.pairs.includes(i),visible=ok||g.opened.includes(i)
       return button('pick'+i,visible?'<b style="color:'+colors[v]+'">'+names[v]+(ok?' ✓':'')+'</b>':'◆ '+(i+1),false,ok)
     }).join('')+'</div>':
     k===1?'<div class="cc-shutter"><i id="cc-dot"></i></div>'+button('snap','按快门',true):
     '<h2 class="cc-trash">'+waste[g.items[g.attempts]][0]+'</h2>'+row(...bins.map((v,i)=>button('bin'+i,v)))
   const status='成功 '+g.hits+'　·　'+(k===0?'翻牌 '+g.attempts+'/10':'尝试 '+g.attempts+'/6')
   page(title,status+'　·　<span id="cc-limit">'+remaining(e)+'</span>',
     '<p>'+line+'</p>'+stage+'<p id="cc-tip" class="cc-hint" aria-live="polite">'+(g.tip||'')+'</p>')
   function choose(i){
     if(game!==g)return
     const prev=g.hits,a=g.attempts
     play(g,i)
     g.tip=prev<g.hits?'对了！':a===g.attempts?'再翻一张':k===0?'不一样，再试一次':k===1?'错过了，下次看准金色区域':'应该投进'+bins[waste[g.items[a]][1]]+'桶'
     if(k===1)started=performance.now()
     paint()
   }
   if(k===0)g.items.forEach((_,i)=>bind('pick'+i,()=>choose(i)))
   else if(k===1)bind('snap',()=>choose(g.seen??0))
   else bins.forEach((_,i)=>bind('bin'+i,()=>choose(i)))
 }
 function tick(now){
   if(modal.open&&game&&$('cc-dot')){
     game.seen=shutter(now-started)
     $('cc-dot').style.left=(100*game.seen)+'%'
   }
   if(now<last)return
   last=now+170
   const e=current()
   if(e.id!==revision){
     if(pin&&w.target===pin)w.clearQueue()
     pin=null;revision=e.id;site=places[e.place]
     if(modal.open&&$('cc-limit'))open()
     else if(walker.active&&revision>0&&!modal.open&&now>15000&&free())tell('社团快讯 · '+site.title+'有'+scenes[e.kind][0],2500)
   }
   if(modal.open&&$('cc-limit'))$('cc-limit').textContent=remaining(e)
   if($('cc-club')){
     const label=e.done?'社团 · 已完成':scenes[e.kind][0]+' · '+site.title
     if($('cc-club').textContent!==label)$('cc-club').textContent=label
   }
   const active=walker.active&&!e.done&&site.at.distanceToSquared(walker.position)<37**2&&!walker.inRace
   if(active){
     mark??=marker()
     mark.position.copy(site.at);mark.position.y+=2.12
   }
   if(mark)mark.visible=active
 }
 return {tick,attach,open,current}
}
