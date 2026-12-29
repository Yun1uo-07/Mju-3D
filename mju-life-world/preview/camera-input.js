// Click-to-capture for desktop, multi-touch drag for phones. Accumulate
// relative deltas so camera collision rays run at most once per input frame.
const store='mju.camera.1'
export function cameraInput({canvas,enabled,rotate,centre,tell,wake}){
 const settings={mouse:100,touch:100,follow:true,click:true}
 function configure(options){
   for(const key of ['mouse','touch']){
     if(Number.isFinite(options?.[key]))settings[key]=Math.min(200,Math.max(35,options[key]))
   }
   for(const key of ['follow','click'])if(typeof options?.[key]==='boolean')settings[key]=options[key]
 }
 try{configure(JSON.parse(localStorage.getItem(store)))}catch{}
 let drag=null,pending=false,lastUnlock=-Infinity,lastMotion=-Infinity,dx=0,dy=0
 const locked=()=>document.pointerLockElement===canvas
 function available(){
   return enabled()&&!document.hidden&&!document.querySelector('dialog[open]')&&!document.body.classList.contains('walk-tools')
 }
 function dropDrag(){
   const p=drag;drag=null
   if(p&&canvas.hasPointerCapture(p.id))canvas.releasePointerCapture(p.id)
 }
 function reset(){
   dx=dy=0;dropDrag()
 }
 function release(){
   const consume=locked()||pending||performance.now()-lastUnlock<480
   pending=false;reset()
   if(locked())document.exitPointerLock()
   return consume
 }
 const button=document.createElement('button')
 button.id='free-look';button.type='button'
 button.innerHTML='<svg width="18" height="20" viewBox="0 0 20 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="1.5" width="14" height="21" rx="7"/><path d="M10 5v5M3 12h14"/></svg><kbd>L</kbd>'
 document.getElementById('book').before(button)
 function label(){
   const s=locked()?'释放鼠标 · Esc':'鼠标跟随 · L'
   button.title=s;button.setAttribute('aria-label',s);button.setAttribute('aria-pressed',String(locked()))
 }
 label()
 function denied(){
   if(!pending)return
   pending=false
   if(available()&&!locked())tell('浏览器未捕获鼠标 · 按住拖动，或稍后按 L 重试',2400)
 }
 function capture(){
   if(!available()||locked()||pending)return
   pending=true
   try{
     if(!canvas.requestPointerLock){denied();return}
     canvas.requestPointerLock()?.catch(denied)
   }catch{denied()}
 }
 button.onclick=()=>{button.blur();if(locked())release();else capture()}
 document.addEventListener('pointerlockerror',denied)
 document.addEventListener('pointerlockchange',()=>{
   if(locked()&&(!pending||!available())){release();return}
   pending=false;reset();label()
   if(locked())tell('移动鼠标环顾 · Esc 释放 · X 回正',1900)
   else lastUnlock=performance.now()
   wake()
 })
 function add(x,y,touch){
   if(!Number.isFinite(x+y)||Math.abs(x)+Math.abs(y)<.01)return
   const scale=touch?settings.touch/100*Math.min(.009,3.45/Math.min(innerWidth,innerHeight)):settings.mouse*.000033
   dx+=x*scale;dy+=y*scale*.87
   lastMotion=performance.now();wake()
 }
 document.addEventListener('mousemove',e=>{
   if(locked()&&available())add(e.movementX,e.movementY,false)
 })
 canvas.addEventListener('pointerdown',e=>{
   if(drag||!available()||locked()||e.button!==0)return
   drag={id:e.pointerId,x:e.clientX,y:e.clientY,travel:0,touch:e.pointerType!=='mouse'}
   canvas.setPointerCapture(e.pointerId)
 })
 canvas.addEventListener('pointermove',e=>{
   if(locked()||drag?.id!==e.pointerId||!available())return
   const a=e.clientX-drag.x,b=e.clientY-drag.y
   drag.x=e.clientX;drag.y=e.clientY;drag.travel+=Math.hypot(a,b)
   add(a,b,drag.touch)
 })
 canvas.addEventListener('pointerup',e=>{
   if(drag?.id!==e.pointerId)return
   const engage=!drag.touch&&drag.travel<4&&settings.click
   dropDrag()
   if(engage)capture()
 })
 for(const name of ['pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>{
   if(drag?.id===e.pointerId)dropDrag()
 })
 window.addEventListener('keydown',e=>{
   if(!available()||e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.target.matches?.('input,textarea,select'))return
   if(e.code==='KeyL'){if(locked())release();else capture()}
   if(e.code==='KeyX'){reset();centre()}
 })
 window.addEventListener('blur',release)
 document.addEventListener('visibilitychange',release)
 const panelObserver=new MutationObserver(()=>{if(!available())release()})
 document.querySelectorAll('dialog').forEach(d=>panelObserver.observe(d,{attributes:true,attributeFilter:['open']}))
 return {settings,release,reset,centre,capture,
   change(options){
     configure(options)
     try{localStorage.setItem(store,JSON.stringify(settings))}catch{}
   },
   recentre(){return settings.follow&&!drag&&performance.now()-lastMotion>1350},
   flush(){
     if(!dx&&!dy)return
     if(available())rotate(dx,dy)
     dx=dy=0
   }}
}
