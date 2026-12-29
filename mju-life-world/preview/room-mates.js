import * as T from 'three'
const notes=['一起去吃饭吧！','南门见！','去球场玩？','等我一下！','你的宿舍真好看！']
const hands=['石头','布','剪刀']
export function roomMates({room,scene,world:w,tell,walker,modal,close},ui,visit){
 const {$,button,row,bind,page}=ui
 let seen='',voice=0,revision='',cooldown=0
 let beacon,burst,start=-Infinity
 function celebrate(peer,now){
   if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
   if(!burst){
     const geo=new T.PlaneGeometry(.07,.13)
     burst=new T.InstancedMesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide}),52)
     burst.frustumCulled=false;burst.name='同游 · 彩纸'
     const colors=[0x62edcd,0xffbf59,0xf68e81,0xfdf6d7]
     for(let i=0;i<burst.count;i++)burst.setColorAt(i,new T.Color(colors[i%4]))
     scene.add(burst)
   }
   burst.position.copy(walker.position).lerp(peer,.5)
   burst.visible=true;start=now
 }
 const piece=new T.Object3D()
 function updateBurst(t){
   if(!burst?.visible)return
   if(t>2||!walker.active){burst.visible=false;return}
   for(let i=0;i<burst.count;i++){
     const a=2.4*i,r=t*(.42+i%6*.165)
     piece.position.set(Math.cos(a)*r,1.51+t*(3.6+i%5*.27)-t*t*3.06,Math.sin(a)*r)
     piece.rotation.set(t*6+a,i+t*8,a-t*5)
     piece.scale.setScalar(Math.min(1,Math.max(0,piece.position.y*4)))
     piece.updateMatrix();burst.setMatrixAt(i,piece.matrix)
   }
   burst.instanceMatrix.needsUpdate=true
 }
 const label=()=>room?.state?.duel?'猜拳消息':'同游好友'
 const name=m=>room?.names[room.poses.find(p=>p.member===m)?.slot]||'同学'
 const post=(type,data)=>room.act(type,data)
 function send(p,text){
   if(performance.now()<cooldown)return
   if(post('hello',{to:p.member,text})){
     cooldown=performance.now()+2650
     walker.wave()
     if(text===4){$('cc-like').textContent='已送出赞美';$('cc-like').disabled=true}
     else{
       const status=$('cc-sent')
       if(status)status.textContent='已发送「'+notes[text]+'」'
     }
   }
 }
 function roster(){
   if(!room){
     page('同游好友','单机模式','<p>电脑运行「双击开房」，同学在同一局域网扫码进入后，可以串门、发招呼和猜拳。</p>'+button('invite','查看邀请方式',true))
     bind('invite',()=>{close();$('invite-friends').click()})
     return
   }
   const g=room.state,d=g?.duel,n=g?.note
   const free=!d||d.result
   const other=d?.ids.find(id=>id!==g.me)
   let prompt=''
   if(d){
     const index=d.ids.indexOf(g.me)
     const content=d.result?
       '<h2>'+(d.winner===0?'平局':d.winner===g.me?'你赢了':'对方赢了')+'</h2><p>我出'+hands[d.result[index]]+'，'+name(other)+'出'+hands[d.result[1-index]]+'。</p>':
       '<p>'+name(other)+(index?'邀请你猜拳。':'还没出拳。')+'　<span id="cc-count"></span></p>'+
       (index?row(...hands.map((h,i)=>button('reply'+i,h))):'')
     prompt='<section class="cc-duel">'+content+button('fold',free?'知道了':index?'拒绝':'撤回')+'</section>'
   }
   const msg=n?'<p class="cc-quote">'+room.names[n.slot]+'　'+notes[n.text]+'</p>':''
   page('同游好友',room.status(),'<div id="cc-peers">'+prompt+msg+
     (room.poses.length?room.poses.map(p=>{
       const open=p.home!=null
       return '<div class="cc-contact"><b>'+room.names[p.slot]+'</b><span id="cc-dist'+p.member+'"></span>'+
         button('visit'+p.member,open?'去串门':'未开放',false,!open)+button('call'+p.member,'互动',true)+'</div>'
     }).join(''):'<p>房间里只有你，邀请同学来串门吧。</p>')+
     row(button('team','组队 · 双人点灯',true))+row(button('open','我的宿舍'),button('invite','邀请好友'))+'</div>')
   bind('team',w.openTeam)
   revision=signature()
   for(const peer of room.poses){
     bind('visit'+peer.member,()=>{if(peer.home!=null)visit(peer)})
     bind('call'+peer.member,()=>actions(peer))
   }
   hands.forEach((_,i)=>bind('reply'+i,()=>post('reply',{id:d.id,hand:i})))
   bind('fold',()=>post('fold',{id:d.id}))
   bind('open',()=>ui.home())
   bind('invite',()=>{close();$('invite-friends').click()})
 }
 function actions(peer){
   const id=peer.member
   const d=room.state?.duel
   page(room.names[peer.slot],'房间互动','<div id="cc-actions" data-peer="'+id+'">'+
     button('find',beacon&&w.target===beacon&&id===beacon.member?'取消位置标记':'在地图上跟随好友',true,!ui.free())+
     '<p class="cc-hint">跟着橙色标记走，碰面后一起挥手会有彩纸。</p><p>发个招呼</p>'+row(button('msg0',notes[0]),button('msg1',notes[1]))+
     row(button('msg2',notes[2]),button('msg3',notes[3]))+
     '<p id="cc-sent" class="cc-hint" aria-live="polite"></p><p>猜拳 · 对方回应后一起揭晓</p>'+
     (d&&!d.result?button('active','查看本轮邀请'):row(...hands.map((h,i)=>button('hand'+i,h))))+
     '<p class="cc-hint">对方有 25 秒回应，也可以拒绝。</p>'+button('return','返回好友')+'</div>')
   bind('find',()=>{
     if(!ui.free())return
     if(beacon&&w.target===beacon&&id===beacon.member){w.clearQueue();beacon=null;close();return}
     const target=room.poses.find(v=>v.member===id)
     if(!target)return roster()
     beacon={member:id,title:name(id),at:new T.Vector3().copy(target)}
     w.select(beacon)
   })
   for(let i=0;i<4;i++)bind('msg'+i,()=>send(peer,i))
   bind('active',roster);bind('return',roster)
   hands.forEach((_,i)=>bind('hand'+i,()=>{if(post('duel',{to:id,hand:i}))roster()}))
 }
 function signature(){
   return JSON.stringify([room.state?.duel,room.state?.note,room.poses.map(p=>[p.member,p.home!=null])])
 }
 function tick(now){
   if(!room)return
   updateBurst((now-start)*.001)
   if(beacon){
     if(w.target!==beacon)beacon=null
     else{
       const target=room.poses.find(v=>v.member===beacon.member)
       if(target&&walker.active)beacon.at.copy(target)
       else {w.clearQueue();beacon=null;if(walker.active)tell('好友已离开，位置标记已清除')}
     }
   }
   const g=room.state,d=g?.duel,n=g?.note
   const id=d?d.id+'-'+!!d.result:''
   if(seen!==id){
     seen=id
     if(d?.result)tell('猜拳 · '+(!d.winner?'平局':d.winner===g.me?'你赢了':'对方赢了'),2400)
     else if(d?.ids[1]===g?.me&&d)tell(name(d.ids[0])+'邀你猜拳 · 手机 → 猜拳消息',4200)
     if(modal.open&&$('cc-actions'))roster()
   }
   if(n&&voice!==n.id){
     voice=n.id;tell(room.names[n.slot]+'　'+notes[n.text],3200)
   }
   if(!modal.open)return
   if($('cc-pals')&&$('cc-pals').textContent!==label())$('cc-pals').textContent=label()
   if($('cc-peers')){
     if(signature()!==revision)roster()
     for(const p of room.poses){
       const el=$('cc-dist'+p.member)
       const dist=Math.round(walker.position.distanceTo(p))+' m'
       if(el&&el.textContent!==dist)el.textContent=dist
     }
     if(d&&$('cc-count'))$('cc-count').textContent=Math.max(0,Math.ceil((d.end-room.now())/1000))+' 秒'
   }
   const guest=$('cc-guest')
   if(guest){
     const peer=room.poses.find(p=>p.member===+guest.dataset.id)
     if(peer?.home==null)roster()
     else if(peer.home!==+guest.dataset.home)visit(peer)
   }
   if($('cc-actions')&&!room.poses.some(p=>p.member===+$('cc-actions').dataset.peer))roster()
   for(const b of document.querySelectorAll('#cc-actions [id^=cc-msg],#cc-like')){
     const disabled=performance.now()<cooldown
     if(b.disabled!==disabled)b.disabled=disabled
     if(!disabled&&b.id==='cc-like'&&b.textContent!=='夸夸宿舍')b.textContent='夸夸宿舍'
   }
 }
 return {label,roster,send,tick,celebrate}
}
