import config from '../course.json'
import {createHeat} from './heat.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Solo practice or a two-lane heat. Gates exist only on the course.
export function makeHurdles(scene,meta,walker,finish,room){
 const $=id=>document.getElementById(id)
 const panel=$('hurdle-score'),counter=panel.querySelector('b'),cue=panel.querySelector('strong')
 const [[x,z],[a,b]]=meta.tracks.field.loop
 const dir=new T.Vector3(a-x,0,b-z).normalize()
 const group=new T.Group()
 group.name='致强 · 直道跨栏';group.visible=false;scene.add(group)
 group.rotation.y=Math.atan2(dir.x,dir.z)
 const gates=config.gates
 const pale=new T.MeshLambertMaterial({color:0xf1ead8}),blue=new T.MeshLambertMaterial({color:0x195c79})
 const gold=new T.MeshBasicMaterial({color:0xffcb58}),ok=new T.MeshBasicMaterial({color:0x46d8ab}),miss=new T.MeshBasicMaterial({color:0xed6950})
 const box=(w,h,d,u,v,t)=>new T.BoxGeometry(w,h,d).translate(u,v,t)
 const frame=mergeGeometries([-1,1].flatMap(s=>[box(.053,.43,.06,s*.94,.215,0),box(.088,.056,.6,s*.94,.028,.18)]))
 const plank=box(2.06,.098,.061,0,.429,0)
 const bands=mergeGeometries([-3,-1,1,3].map(j=>box(.24,.101,.066,j*.248,.429,0)))
 const mark=box(1.9,.016,.12,0,.018,0)
 const bars=gates.map(t=>{
   const bar=new T.Group();group.add(bar);bar.position.z=t
   const stripe=new T.Mesh(bands,blue)
   bar.add(new T.Mesh(frame,blue),new T.Mesh(plank,pale),stripe)
   const line=new T.Mesh(mark,gold);line.position.z=t-2.45;group.add(line)
   return {bar,stripe,line}
 })
 const line=new T.Mesh(box(2.28,.025,.24,0,.019,50),pale);group.add(line)
 const second=group.clone()
 second.visible=false;scene.add(second)
 let heat=null,retired=0
 let active=false,count=0,hits=0,score=0,previous=0,lastY=0,stuck=0
 function stop(){
   active=group.visible=second.visible=false;panel.hidden=true;heat=null
   document.body.classList.remove('hurdling')
   if(walker.inRace)walker.trackRun(false)
 }
 function cancel(){
   if(heat){
     retired=heat.id
     room.act('cancel',{id:retired})
   }
   stop()
 }
 $('end-hurdles').onclick=cancel
 function start(duel=null){
   heat=duel
   group.scale.x=heat ? .54 : 1
   group.position.set(x,walker.position.y+.012,z)
   if(heat){
     group.position.x=heat.start.x;group.position.z=heat.start.z
     second.scale.x=.54
     second.position.copy(group.position)
     second.position.x+=dir.z*heat.laneDelta
     second.position.z-=dir.x*heat.laneDelta
     second.visible=true
   }
   count=hits=score=previous=lastY=stuck=0
   for(const {bar,stripe,line} of bars){bar.rotation.x=0;stripe.material=blue;line.material=gold}
   walker.trackRun(true,heat)
   active=group.visible=true;panel.hidden=false
   document.body.classList.add('hurdling')
   counter.textContent=heat?'双人跨栏':'跨栏 0 / 5'
   cue.classList.remove('jump-now');cue.textContent='看到提示就跳'
 }
 function sync(travel){
   const game=room.state,a=game?.activity
   if(!a||a.mode!=='race'||a.result||!game.team){
     if(heat)stop()
     return
   }
   if(heat?.id===a.id||retired===a.id||!walker.active)return
   if(active)stop()
   travel('field')
   // The field anchor is the middle of a lane. Its neighbour is 1.22 m away.
   const side=game.team.members.indexOf(game.me)
   const offset=(a.lane+side)*1.22
   const startAt=walker.position.clone()
   startAt.x+=dir.z*offset;startAt.z-=dir.x*offset
   start(createHeat(room,a.id,startAt,dir,side?-1.22:1.22))
   room.act('ready',{id:a.id})
 }
 function tick(dt,paused){
   if(!active)return
   if(!walker.active||!walker.inRace||walker.riding)return cancel()
   if(heat){
     const ms=heat.elapsed()
     if(ms<0){
       cue.textContent=Number.isFinite(ms)?'准备  '+Math.min(3,Math.ceil(-ms/1000)):'等同伴就位'
       return
     }
     if(heat.last>=50&&count===gates.length){
       cue.classList.remove('jump-now')
       cue.textContent='等待成绩'
       heat.submit()
       return
     }
   }else if(paused)return
   const distance=heat?heat.last:(walker.position.x-x)*dir.x+(walker.position.z-z)*dir.z
   const y=walker.jumpHeight
   stuck=distance<=previous+.001?stuck+dt:0
   if(stuck>2&&!heat){stop();return}
   while(count<gates.length&&distance>=gates[count]){
     const alpha=Math.max(0,(gates[count]-previous)/Math.max(.00001,distance-previous))
     const height=heat?heat.height(gates[count]*1000/5.4):lastY+(y-lastY)*alpha
     const cleared=height>=.46,{bar,line,stripe}=bars[count++]
     if(cleared){hits++;score+=Math.round(100+100*T.MathUtils.smoothstep(height,.46,.723))}
     else bar.rotation.x=1.35
     stripe.material=line.material=cleared?ok:miss
     counter.textContent='过栏 '+hits+' / 5'
   }
   const remain=gates[count]-distance
   const signal=remain>0&&remain<=3.55
   const msg=distance<3?'看到提示就跳':(count&&distance-gates[count-1]<2.7)?
      (bars[count-1].bar.rotation.x?'碰栏':'漂亮！'):count===5?'冲线':signal?'跳！':'前方 '+Math.ceil(remain)+' m'
   if(cue.textContent!==msg)cue.textContent=msg
   cue.classList.toggle('jump-now',signal)
   if(count<bars.length)bars[count].stripe.material=signal?gold:blue
   previous=distance;lastY=y
   if(distance>=50&&!heat){
     stop()
     let best=score
     try{
       best=Math.max(score,Number(localStorage.getItem('mju.hurdles.best'))||0)
       localStorage.setItem('mju.hurdles.best',String(best))
     }catch{}
     finish(hits,score,best)
   }
 }
 return {start,stop,tick,sync,get active(){return active},get distance(){return previous},gates}
}
