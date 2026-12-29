import {rest,unpack,decor,keepsakes,palettes} from './commons-rules.js'

// The visitor is a local first-person camera. Never broadcast interior coordinates.
const clamp=(n,a,b)=>Math.min(b,Math.max(n,a))
const bounds=[[-2.4,-.66,-.93,1.83],[-.51,2.4,-1.9,-.69],[.16,1.14,-.78,.11],[1.22,2.4,.41,1.5],[1.73,2.4,-.85,.55]]
const blocked=(x,z)=>bounds.some(([a,b,c,d])=>x>a&&x<b&&z>c&&z<d)
export function dormWalk({world:w,panel,modal,persist,room,close},ui,preview,term,shop,visit,mates){
 const {$,home}=ui,p=w.profile,s=p.commons
 let run
 const active=()=>!!(run&&modal.open&&run.canvas.isConnected)
 const keys=new Set(),motion=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyE']
 function release(){
   keys.clear()
   if(run){run.h=0;run.v=0;run.knob.style.transform=''}
 }
 window.addEventListener('blur',release)
 document.addEventListener('visibilitychange',release)
 window.addEventListener('keydown',e=>{
   if(!active()||!motion.includes(e.code))return
   e.preventDefault();e.stopImmediatePropagation()
   if(e.code==='KeyE'){if(!e.repeat)$('dw-use').click()}
   else keys.add(e.code)
 },true)
 window.addEventListener('keyup',e=>keys.delete(e.code),true)
 function enter(peer,pose){
   keys.clear()
   panel('<div id="dw-view"><canvas id="dw-scene" aria-label="宿舍室内，拖动转头"></canvas>'+
     '<header><button id="dw-leave">‹ '+(peer?room.names[peer.slot]+'的宿舍':'我的宿舍')+'</button>'+
     (peer?'<span>串门中</span>':'<button id="dw-edit">布置</button>')+'</header>'+
     '<div id="dw-keys">WASD 移动　拖动转头　E 互动</div>'+
     '<div id="dw-stick" aria-label="移动"><i></i></div><div id="dw-ops">'+
     '<span id="dw-info"></span><button id="dw-more"></button><button id="dw-use"></button></div></div>')
   const canvas=$('dw-scene'),stick=$('dw-stick'),knob=stick.firstChild
   const a=run={canvas,knob,h:0,v:0,member:peer?.member,pose:pose||{x:0,z:1.51,yaw:.06,pitch:-.20},last:performance.now()}
   function leave(){
     const live=peer&&room.poses.find(v=>v.member===peer.member)
     if(peer)return live?.home==null?mates.roster():visit(live)
     home()
   }
   $('dw-leave').onclick=leave
   if(!peer)$('dw-edit').onclick=()=>term.store(()=>enter(null,a.pose))
   function drag(el,fn,end){
     let id,x,y
     el.onpointerdown=e=>{
       if(id!=null)return
       id=e.pointerId;x=e.clientX;y=e.clientY;el.setPointerCapture(id);fn(e,0,0)
     }
     el.onpointermove=e=>{
       if(e.pointerId!==id)return
       fn(e,e.clientX-x,e.clientY-y);x=e.clientX;y=e.clientY
     }
     el.onpointercancel=el.onlostpointercapture=el.onpointerup=e=>{
       if(id===e.pointerId){id=null;end?.()}
     }
   }
   drag(stick,e=>{
     const rect=stick.getBoundingClientRect(),x=e.clientX-rect.left-rect.width/2,y=e.clientY-rect.top-rect.height/2
     const r=Math.max(rect.width*.32,Math.hypot(x,y))
     a.h=x/r;a.v=y/r
     knob.style.transform='translate('+a.h*59+'%,'+a.v*59+'%)'
   },release)
   drag(canvas,(_,x,y)=>{
     const rate=3/Math.max(380,canvas.clientWidth)
     a.pose.yaw-=x*rate;a.pose.pitch=clamp(a.pose.pitch-y*rate,-1.32,1.14)
   })
   tick(performance.now())
 }
 function tick(now){
   if(!active()){run=null;return}
   const a=run,{canvas,pose:v,member}=a,guest=member!=null
   const code=guest?room.poses.find(q=>q.member===member)?.home:decor(s)
   if(code==null){run=null;mates.roster();return}
   const dt=clamp((now-a.last)/1000,0,.07);a.last=now
   const held=id=>Number(keys.has(id))
   v.yaw+=(held('ArrowLeft')-held('ArrowRight'))*dt*1.92
   const h=a.h+held('KeyD')-held('KeyA'),f=a.v+held('KeyS')-held('KeyW')+held('ArrowDown')-held('ArrowUp')
   const r=1.52*dt/Math.max(1,Math.hypot(h,f)),c=Math.cos(v.yaw),b=Math.sin(v.yaw)
   const x=clamp(v.x+(c*h+b*f)*r,-2.1,2.12),z=clamp(v.z+(-b*h+c*f)*r,-1.55,1.54)
   if(!blocked(x,v.z))v.x=x
   if(!blocked(v.x,z))v.z=z
   const width=canvas.clientWidth,height=canvas.clientHeight
   if(!width||!height)return
   const scale=Math.min(devicePixelRatio,1.6,1500/Math.max(width,height))
   const sig=[width,height,scale,code,v.x,v.z,v.yaw,v.pitch].join(':')
   if(a.sig!==sig){
     if(a.code!==code){
       canvas.setAttribute('aria-label',palettes[code%4][0]+' · 宿舍室内，拖动转头')
       a.code=code
     }
     a.sig=sig
     if(canvas.width!==Math.round(width*scale)||canvas.height!==Math.round(height*scale)){
       canvas.width=Math.round(width*scale);canvas.height=Math.round(height*scale)
     }
     preview.walk(canvas,guest?unpack(code):s,v)
   }
   const main=$('dw-use'),more=$('dw-more'),info=$('dw-info')
   const place=v.x<-.28&&v.z>-.93?'床边':v.z<.37&&v.x>1.18?'衣柜':v.z<.56?'书桌':v.x>.66?'窗边角落':'门口'
   const wait=Math.max(0,Math.ceil((Math.max(s.rest,p.daily.boost)-Date.now())/1000))
   const key=[place,code,wait].join()
   if(key===a.key)return
   a.key=key
   info.textContent=place
   const back=()=>enter(null,v)
   const action=(title,fn,alt,fn2)=>{
     main.textContent=title;main.onclick=fn;main.disabled=!fn
     more.hidden=!alt;more.textContent=alt||'';more.onclick=fn2||null
   }
   if(guest)return action('结束串门',()=>$('dw-leave').click())
   switch(place){
     case '床边':action(wait?'再等 '+wait+' 秒':'小憩 · 加速',wait?null:()=>{if(rest(p,Date.now())){persist();a.key=null}});break
     case '衣柜':action('试衣换装',()=>shop(undefined,undefined,back));break
     case '书桌':action('查看账本',()=>term.ledger(back),s.lamp?'关台灯':'开台灯',()=>{s.lamp=!s.lamp;persist()});break
     case '窗边角落':action('换摆件',()=>{s.ornament=(s.ornament+1)%keepsakes.length;persist()});info.textContent=keepsakes[s.ornament];break
     default:action('回校园',close)
   }
 }
 return {enter,active,tick,get pose(){return run?.pose}}
}
