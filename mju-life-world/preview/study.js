import * as T from 'three'
import {studyTrace} from './study-trace.js'
import {makeBoard} from './plan-board.js'

const routes=[
 ['1A101','1A102','1A104','1A105'],
 ['2A101','2A102','2A105','2A106'],
 ['3A102','3A103-1','3A103-2','3A103-3']
]
const block=i=>'0400'+(i+1)
export const readStudy=v=>routes.map((_,i)=>{
 const val=v?.[i]
 return {best:Number.isSafeInteger(val?.best)&&val.best>0?val.best:0,paid:Number.isSafeInteger(val?.paid)&&val.paid>0&&val.paid<=Date.now()?val.paid:0}
})
const seconds=ms=>(ms/1000).toFixed(1)+' 秒'
const point=v=>[v.x,v.z].map(n=>+n.toFixed(2))
async function plans(){
 const data=document.getElementById('teaching-plans').textContent
 const bytes=Uint8Array.from(atob(data),v=>v.charCodeAt(0))
 return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json()
}
export function makeStudy({scene,meta,views,walker,camera,world:w,room,persist,tell,close}){
 const state=w.profile.study
 let run,dialog,plan,trace
 const unpaid=i=>!state[i].paid||Date.now()-state[i].paid>=180000
 function here(){
   const pos=walker.position
   if(!walker.active||walker.bus!=null||pos.y>19)return
   const aim=camera.getWorldDirection(new T.Vector3()).setY(0).normalize()
   let best=1e6,pick
   for(const [mid,info] of Object.entries(plan.buildings)){
     const floor=Math.min(6,Math.max(1,Math.round((pos.y-info.heights[1])/3.3)+1))
     for(const loop of info.levels[floor-1].floor){
       let inside=false,edge=1e6
       for(let j=0;j<loop.length;j++){
         const [x,z]=loop[j],[u,v]=loop[(j+1)%loop.length],a=u-x,b=v-z
         if((z>pos.z)!==(v>pos.z)&&pos.x<x+a*(pos.z-z)/b)inside=!inside
         const t=Math.max(0,Math.min(1,((pos.x-x)*a+(pos.z-z)*b)/(a*a+b*b||1)))
         edge=Math.min(edge,Math.hypot(pos.x-x-a*t,pos.z-z-b*t))
       }
       const score=inside?0:edge
       if(score<best){best=score;pick={mid,floor,path:[point(pos),point(pos.clone().addScaledVector(aim,3))]}}
     }
   }
   if(best<=13)return pick
 }
 async function board(){
   if(dialog)return
   const d=dialog=document.createElement('dialog')
   d.id='pb-dialog';d.setAttribute('aria-label','教学楼校对')
   d.innerHTML='<button id="pb-close" aria-label="关闭校对">×</button><div id="pb-root">正在读取教学楼平面…</div>'
   document.body.append(d)
   let cleanup
   d.onclose=()=>{cleanup?.();d.remove();dialog=null}
   d.firstChild.onclick=()=>d.close()
   d.showModal()
   try{
     if(!plan)plan=await plans()
     if(!d.open)return
     cleanup=makeBoard(d.lastChild,plan,{here,get tracing(){return !!trace},show(item){
       clearTrace()
       if(item)trace=studyTrace(scene,plan,item)
       d.close();close()
       tell(item?'橙色标注 · '+item.floor+' 层 · 90 秒后隐藏':'已隐藏标注',2600)
     },visit(mid,lv,no){
       const b=plan.buildings[mid],h=b.heights[lv]
       const corridor={'04001':[376.5,270,376.5,302],'04002':[372.1,170,372.1,148],'04003':[277.93,66,277.93,48]}
       if(!no&&mid!=='04001'&&lv===1)return
       const options=no?b.doors.filter(([floor,n])=>floor===lv&&n===no)
         .map(([, ,x,z,dx,dz])=>[x+dx*1.18,z+dz*1.18,x,z]):[corridor[mid]]
       // Probe the actual floor and the standing space on the corridor side of the threshold.
       const point=options.find(([x,z,a,c])=>{
         const [alt,,blocked]=walker.inspectPath(x,h,z,a-x,c-z)
         return alt!=null&&Math.abs(alt-h)<.12&&!blocked
       })
       if(!point)return
       return ()=>{
         if(busy()||run)return false
         const [x,z,a,c]=point,look=[a,h+1.55,c]
         views.surveyVisit={name:no||mid.at(-1)+' 教 · '+lv+' 层连廊',building:mid,spawn:[x,h,z],look,pin:look,eye:[x,h+1.63,z],closeup:true,pitch:-.055}
         d.close();w.jump('surveyVisit')
         return true
       }
     },go(id){
       if(busy()||run){tell('请先结束当前任务或下车');return}
       d.close();w.jump(id)
     }})
   }catch(err){d.lastChild.textContent='无法读取平面，请打开独立版教学楼校对.html';console.warn('plan',err)}
 }
 function busy(){
   return w.duty?.active||w.job||!walker.active||w.rider||walker.riding||walker.inRace||w.driver.aboard||room?.state?.activity||room?.state?.ride||walker.atHoop
 }
 function route(i){
   const info=meta.indoor_buildings[block(i)]
   return routes[i].map((no,j)=>{
     const [, ,x,z,dx,dz]=info.door_axes.find(([level,label])=>level===1&&label===no)
     return {title:no+' · '+j+'/3',no,at:new T.Vector3(x+1.4*dx,info.level_elevations[1],z+1.4*dz)}
   })
 }
 function play(i){
   if(run||busy()||!routes[i])return
   const path=route(i),start=path[0].at,look=path[1].at.clone().setY(1.63).toArray()
   const view='lesson'+i
   views[view]={spawn:start.toArray(),building:block(i),pin:look,look,eye:start.clone().setY(1.71).toArray(),name:'课间 · '+(i+1)+' 号楼',pitch:-.086}
   w.jump(view)
   run={i,path,step:1,start:performance.now()}
   tell('到 '+path[1].no+' 门前，按 E 或点提示签到',3000)
 }
 function clearTrace(){trace?.remove();trace=null}
 function reset(){run=null;clearTrace()}
 function tick(now){
   if(trace&&(now>=trace.until||!walker.active))clearTrace()
   if(run&&(!walker.active||walker.riding||w.rider||walker.inRace||w.job||room?.state?.activity||room?.state?.ride))run=null
 }
 function check(){
   return run&&!busy()&&run.path[run.step].at.distanceTo(walker.position)<2.1&&Math.abs(walker.position.y-run.path[run.step].at.y)<.9
 }
 function prompt(hint){
   if(!check())return false
   const current=run,next=current.path[current.step]
   hint('E','签到 · '+next.no,()=>{
     if(current!==run||!check()||run.path[run.step]!==next)return
     if(++run.step<run.path.length){tell('下一间 · '+run.path[run.step].no);return}
     const {i,start}=run,time=Math.max(1,Math.round(performance.now()-start)),stat=state[i]
     const record=!stat.best||stat.best>time
     if(record)stat.best=time
     const pay=unpaid(i)
     if(pay){w.profile.balance+=8;stat.paid=Date.now()}
     reset();persist('课间寻教室')
     tell((record?'新纪录 · ':'完成 · ')+seconds(time)+(pay?'　+8 校园币':'　练习完成'),3200)
   })
   return true
 }
 function card(button,heading){
   return '<section>'+heading('课间寻教室',run?run.path[run.step].title:'一层 · 三站')+
     (run?'<p>步行到 '+run.path[run.step].no+' 门前签到，传送会结束这一趟。</p>'+button('resume','继续找教室',true)+button('lesson-end','结束本次'):
       busy()?'<p>请先下车并完成当前活动。</p>':'<p>从 A 区出发，跟着门牌步行签到。每栋楼 3 分钟内首次完成 +8 币。</p>'+
       routes.map((r,i)=>'<div class="wx-row">'+button('lesson'+i,(i+1)+' 号楼 · '+r[0],true)+'<span>'+(state[i].best?seconds(state[i].best):'未挑战')+(unpaid(i)?'':' · 练习')+'</span></div>').join(''))+'</section>'
 }
 function bind(fn){
   fn('audit',board)
   fn('lesson-end',()=>{reset();close()})
   routes.forEach((_,i)=>fn('lesson'+i,()=>play(i)))
 }
 return {board,route,card,bind,reset,prompt,tick,get target(){return run?.path[run.step]||trace},get editing(){return !!dialog?.open}}
}
