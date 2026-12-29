import * as T from 'three'
import {catModel} from './cat-model.js'

// Fictional encounters. These paths and paved spots were sampled with walker.inspectPath.
// [label, x, y, z, offset to a clear place to stand, ...]
const spots=[
 ['南门',575.05,.302,848.95,0,2],['钟楼',351.25,.035,369.88,0,2],['新图书馆',12.67,.075,43.98,0,2],
 ['风雨连廊',312.1,.14,226.38,0,2],['群芳栈道',282.81,.163,427.6,2,0],['致强田径场',470.44,.075,170.08,0,2],
 ['第四食堂',-178.62,.157,-741.8,0,2],['明达社区',-268.95,.035,-789.1,0,2],['六意超市',388.21,.21,-49.05,0,-2]
]
const names=['橘子','墨点','三花']
const turn=a=>Math.atan2(Math.sin(a),Math.cos(a))
const siteMask=id=>7<<(3*id)
export function makeCats({scene,camera,walker,views,world:w,room,persist,tell,close}){
 const p=w.profile
 p.catSpots&=511
 if(p.buddy>3||p.buddy&&!(p.catSpots&siteMask(p.buddy-1)))p.buddy=0
 const cats=names.map((name,id)=>({name,id,at:new T.Vector3(),spot:-1,petUntil:0}))
 let last=0
 const unlocked=c=>!!(p.catSpots&siteMask(c.id))
 const following=c=>p.buddy===c.id+1
 function place(c){
   const {seed,seconds}=w.clock
   const k=c.id*3+((seed>>>0)+Math.floor(seconds/480)+c.id)%3
   if(k===c.spot)return
   const [name,x,y,z,dx,dz]=spots[k]
   c.at.set(x,y,z);c.sample=-1;c.title=c.name+' · '+name;c.spot=k
   const spawn=[x+dx,y,z+dz],pin=[x,y+.33,z]
   views['cat'+c.id]={spawn,eye:spawn,pin,look:pin,name:c.title,pitch:-.56,closeup:true}
 }
 // The companion follows recent footfalls, including turns and changes of level.
 // Discard old samples on teleports and when entering a vehicle.
 const trail=[],behind=new T.Vector3()
 function footprint(){
   const foot=walker.position,prev=trail.at(-1)
   if(!prev||prev.distanceToSquared(foot)>16)trail.length=0
   if(trail.length&&prev.distanceToSquared(foot)<.0225)return
   trail.push(foot.clone())
   let length=0
   for(let k=trail.length-1;k>0;k--){
     const from=trail[k],to=trail[k-1],segment=from.distanceTo(to)
     if(length+segment>=1.02){
       behind.copy(from).lerp(to,(1.02-length)/segment)
       // Keep the middle of the phone clear. Only move alongside on level, open ground.
       const x=behind.x+.63*(to.z-from.z)/segment,z=behind.z-.63*(to.x-from.x)/segment
       const [floor,,blocked]=walker.inspectPath(x,behind.y,z,from.x-to.x,from.z-to.z)
       if(!blocked&&floor!=null&&Math.abs(floor-behind.y)<.08)behind.set(x,floor,z)
       trail.splice(0,k-1)
       return
     }
     length+=segment
   }
   behind.copy(trail[0])
 }
 function tick(now){
   const dt=Math.min(.1,(now-last)/1000);last=now
   const walking=walker.active&&walker.bus==null&&!walker.riding&&!walker.inRace&&!walker.atHoop
   if(walking&&p.buddy){if(!walker.jumpHeight||!trail.length)footprint()}
   else trail.length=0
   for(const c of cats){
     place(c)
     const pal=following(c)
     const at=pal?behind:c.at
     if((pal&&(!walking||trail.length<2))||camera.position.distanceToSquared(at)>40*40){
       if(c.model)c.model.root.visible=false
       continue
     }
     if(!pal&&c.sample!==c.spot){
       at.y=walker.groundAt(at)
       c.sample=c.spot
     }
     c.model??=catModel(scene,c.id)
     const {root,pose}=c.model
     const player=walker.position
     const before=root.position
     const snap=!root.visible||before.distanceToSquared(at)>16
     const d=snap?0:before.distanceTo(at)*(1-Math.exp(-dt*12))
     if(snap||!pal)before.copy(at)
     else before.lerp(at,1-Math.exp(-dt*12))
     const near=before.distanceToSquared(player)
     root.visible=!walker.active||near>.18
     const facing=near<49?Math.atan2(before.x-player.x,before.z-player.z):c.id*1.73
     root.rotation.y+=turn(facing-root.rotation.y)*(snap&&!pal?1:1-Math.exp(-dt*7))
     pose(now*.001,d,c.petUntil>now,turn(facing-root.rotation.y),!pal&&near>25)
   }
 }
 const closeBy=c=>!following(c)&&c.at.distanceToSquared(walker.position)<7.29&&Math.abs(walker.position.y-c.at.y)<1.1
 function pet(c){
   if(!closeBy(c)||walker.riding||walker.bus!=null||walker.atHoop||walker.inRace||!walker.active)return
   const bit=1<<c.spot,met=!!(p.catSpots&bit),first=!unlocked(c)
   c.petUntil=performance.now()+1900
   if(w.target===c)w.clearQueue()
   if(met){tell(c.name+'蹭了蹭你的手',1400);return}
   p.catSpots|=bit
   const reward=p.catSpots===511?24:6
   p.balance+=reward;persist('校园猫咪')
   tell((reward===24?'九处足迹集齐':first?c.name+'愿意跟你散步了':c.title)+' · +'+reward+' 校园币',2700)
 }
 function prompt(hint){
   const c=cats.find(closeBy)
   if(!c)return false
   hint('E','摸摸'+c.name,()=>pet(c));return true
 }
 function canVisit(){return walker.active&&!walker.riding&&!walker.inRace&&walker.bus==null&&!w.job&&!room?.state?.activity&&!room?.state?.ride&&!walker.atHoop}
 function canMark(){return !w.job&&!w.driver.aboard&&!walker.inRace&&!w.queued}
 function page(){
   const count=spots.filter((_,k)=>p.catSpots&(1<<k)).length
   return '<section class="cat-card"><div class="wx-head"><strong>校园猫 · 足迹</strong><span>'+count+' / 9</span></div>'+
     '<p>每处初遇 +6 币，集齐再得 18 币。摸过的猫可以陪你散步。</p>'+
     cats.map(c=>{
       place(c)
       const pal=following(c),i=c.id
       const badges=spots.slice(i*3,i*3+3).map(([label],j)=>'<i class="'+(p.catSpots&1<<(i*3+j)?'found':'')+'" title="'+label+'"></i>').join('')
       return '<div class="cat-row"><span class="coat coat-'+i+'"></span><div><strong>'+c.name+'</strong>'+badges+
         '<small>'+(pal?'陪你散步中':spots[c.spot][0])+'</small></div>'+
         (!pal&&canMark()?'<button data-trace="'+i+'">指路</button>':'')+
         (!pal&&canVisit()?'<button data-cat="'+i+'">直达</button>':'')+
         (unlocked(c)?'<button data-pal="'+i+'">'+(pal?'送回':'同行')+'</button>':'')+'</div>'
     }).join('')+'<p class="wx-tip">'+(canVisit()?'猫咪随校园时段换地方。':'结束活动并下车后可前往。')+'球赛和校园猫均为游戏设定。</p></section>'
 }
 function bind(){
   for(const b of document.querySelectorAll('[data-trace]'))b.onclick=()=>{
     if(!canMark())return
     const c=cats[+b.dataset.trace]
     place(c);w.select(c);tell('跟着橙点去找'+c.name+' · '+spots[c.spot][0])
   }
   for(const b of document.querySelectorAll('[data-cat]'))b.onclick=()=>{
     if(canVisit()){const c=cats[+b.dataset.cat];place(c);w.jump('cat'+c.id)}
   }
   for(const b of document.querySelectorAll('[data-pal]'))b.onclick=()=>{
     const c=cats[+b.dataset.pal]
     if(!unlocked(c))return
     if(w.target===c)w.clearQueue()
     p.buddy=following(c)?0:c.id+1
     trail.length=0;persist();close()
     tell(following(c)?'步行时'+c.name+'会跟着你':c.name+'回去休息了')
   }
 }
 return {tick,prompt,page,bind,cats,spots,get schedule(){return cats.map(c=>c.spot).join('/')}}
}
