import {path,platforms} from './shuttle-line.js'
import {MathUtils as math} from 'three'
const length=[0]
for(let i=1;i<path.length;i++)length.push(length[i-1]+path[i].distanceTo(path[i-1]))
const loop=length.at(-1)
const wrap=d=>(d%loop+loop)%loop
const lerp=math.lerp,clamp=math.clamp
const delta=(to,from)=>Math.atan2(Math.sin(to-from),Math.cos(to-from))
const point=(d)=>{
 d=wrap(d)
 let i=0,j=length.length-1
 while(i+1<j){const m=(i+j)>>1;if(length[m]<=d)i=m;else j=m}
 return path[i].clone().lerp(path[j],(d-length[i])/(length[j]-length[i]))
}
function sample(u,offset=0){
 const p=point(u),t=point(u+1).sub(point(u-1))
 const a=Math.atan2(-t.x,-t.z)
 return {x:p.x+Math.cos(a)*offset,y:p.y,z:p.z-Math.sin(a)*offset,
   a,h:Math.atan((point(u+1.8).y-point(u-1.8).y)/3.6)}
}
// The driver bay sits one car length beyond the scheduled service.
export const bays=platforms.map(s=>wrap(length[s.index]+5.3))
export const docks=bays.map(u=>sample(u))
export const gap=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z)
const driveable=new Set(['road_asphalt','yellow_line','white_line','Ivory','Slab'])
export function createMotor(inspect) {
 let car,progress,left,side,wheel,mode=true,blocked=false
 const speed=()=>Math.abs(car.v)
 const reset=i=>{
   progress=bays[i];wheel=side=0;blocked=false
   car={...docks[i],v:0,d:0}
 }
 function switchMode(target){
   if(!mode){
     // Recover the nearest *forward* point of the current leg only.
     let best=Infinity,u=0
     const goal=bays[target]
     for(let t=-4;t<wrap(goal-progress)+.51;t+=.75){
       const p=sample(progress+t),dist=gap(car,p)
       if(dist<best&&Math.abs(delta(car.a,p.a))<1.45){best=dist;u=t}
     }
     if(best>3.8)return false
     progress=wrap(progress+Math.min(u,wrap(goal-progress)))
     side=wheel=0;Object.assign(car,sample(progress));car.v=Math.max(0,car.v)
   }
   blocked=false;mode=!mode
   return true
 }
 function step(dt,input,target){
   const goal=docks[target]
   left=wrap(bays[target]-progress)
   if(left>loop-.01)left=0
   let max=13.5
   blocked=false
   const {throttle,turn,brake}=input
   if(mode){
     // Approach braking and speed limits through the two tight turnarounds.
     max=Math.min(max,Math.sqrt(8*left))
     const bend=Math.abs(delta(sample(progress+9).a,car.a))
     if(bend>.26)max=Math.min(max,bend>.92?2.25:7.75)
   }
   if(brake||!throttle)car.v=math.damp(car.v,0,brake?10:1.32,dt)
   else car.v+=throttle*dt*(throttle*car.v<0?7.6:3.7)
   car.v=clamp(car.v,mode?0:-4.6,max)
   if(speed()<.081&&(!throttle||brake))car.v=0
   wheel=math.damp(wheel,turn,6.5,dt)
   if(!car.v)return
   const step=car.v*dt
   if(mode){
     side=clamp(side+wheel*step*.23,-.87,.87)
     if(Math.abs(wheel)<.18||left<8)side=math.damp(side,0,2,dt)
     const advance=Math.min(left,step)
     progress=wrap(progress+advance)
     car.d+=advance
     Object.assign(car,sample(progress,side))
     car.a-=wheel*.09
     left-=advance
     if(left<.025){progress=bays[target];left=car.v=0;Object.assign(car,goal)}
   }else{
     const a=car.a-wheel*step*(.45-speed()*.013)/2.55
     const x=car.x-Math.sin(a)*step,z=car.z-Math.cos(a)*step
     const dx=-Math.sin(a)*Math.sign(step),dz=-Math.cos(a)*Math.sign(step)
     const surface=inspect(x,car.y,z,dx,dz)
     const clear=([height,material,hit])=>!hit&&height!=null&&Math.abs(height-car.y)<.36&&driveable.has(material)
     if(!clear(surface)||[-.76,.76].some(t=>!clear(inspect(x+dx*1.58-dz*t,car.y,z+dz*1.58+dx*t,dx,dz)))){
       blocked=true;car.v=0;return
     }
     car.h=math.damp(car.h,clamp(Math.atan((surface[0]-car.y)/step),-.16,.16),4,dt)
     Object.assign(car,{x,y:surface[0],z,a:delta(a,0),d:car.d+step})
   }
 }
 function marker(n){return point(progress+Math.min(left??0,n))}
 return {reset,switchMode,step,marker,get car(){return car},get assisted(){return mode},
    get blocked(){return blocked},get left(){return left},get wheel(){return wheel}}
}
