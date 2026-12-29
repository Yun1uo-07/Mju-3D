import {draw} from './encounters.js'

// Bearings in sixteenths of one turn from +X. Only use the 20 m strips
// probed with the pedestrian collision solver in scripts/duty-paths.mjs.
export const sites={gate:9,furong:14,gallery:2,clock:13,boxue:10,boardwalk:15,field:4,'04047':0,mingda:0}
export const roles=[
 {name:'失物协寻',post:'招领员',gear:'寻物标签',price:18,perk:'直接标出目标书包',pay:12,verb:'归还书包'},
 {name:'路灯报修',post:'巡灯员',gear:'快接插头',price:24,perk:'每盏灯少接一段',pay:16,verb:'夜灯复亮'},
 {name:'校跑补给',post:'赛务员',gear:'便携路锥',price:20,perk:'布点范围增加 1 米',pay:14,verb:'赛道就绪'}
]
export const ranks=['见习','正式','骨干']
export const grade=n=>Number(n>=2)+Number(n>=5)
export const windowMs=240000
export const period=now=>Math.floor(now/windowMs)
export const shades=['珊瑚红','海蓝','柠檬黄']
export const labels=['圆圈','星星','三角']
const valid=(v,cap=1e9)=>Number.isSafeInteger(v)&&v>=0&&v<=cap
export function readDuty(raw){
 return {tools:valid(raw?.tools,7)?raw.tools:0,
   jobs:roles.map((_,i)=>{
     const r=raw?.jobs?.[i]
     return {n:valid(r?.n)?r.n:0,last:valid(r?.last)?r.last:-1}
   })}
}
export function calls(p,now=Date.now()){
 const cycle=period(now)
 const roll=(...args)=>draw(p.salt,'dispatch',cycle,...args)
 const choices=Object.keys(sites).map(id=>[id,roll(id)]).sort((a,b)=>a[1]-b[1])
 const urgent=Math.floor(roll('hot')*roles.length)
 return roles.map((job,i)=>{
   const status=p.duty.jobs[i],tool=!!(p.duty.tools&(1<<i))
   return {cycle,i,site:choices[i][0],done:status.last>=cycle,tool,urgent:i===urgent,
     reward:job.pay+3*grade(status.n)+(urgent===i?5:0),
     clue:Math.floor(roll('bag')*3),colors:[0,1,2].sort((a,b)=>roll('hue',a)-roll('hue',b)),
     wires:[0,1].map(n=>[0,1,2].sort((a,b)=>roll('line',a,n)-roll('line',b,n)).slice(0,tool?2:3))}
 })
}
export function buy(p,i){
 if(!Number.isInteger(i)||!roles[i]||p.duty.tools&(1<<i)||p.balance<roles[i].price)return false
 p.balance-=roles[i].price
 p.duty.tools|=1<<i
 return true
}
export function take(p,i,cycle,now=Date.now()){
 const request=Number.isInteger(i)&&calls(p,now)[i]
 if(!request||request.done||request.cycle!==cycle)return null
 return {...request,step:0,wire:0,paid:false,elapsed:0,running:false}
}
// Only advance an accepted call. This keeps the budget fixed across a refresh
// and rejects stale UI callbacks as well as duplicated interaction taps.
export function advance(p,j,index,code=null){
 if(!j||j.done||j.paid||!Number.isInteger(index)||index<0||index>2)return
 if(j.i===0){
   if(!j.step){
     if(j.colors[index]!==j.clue)return 'wrong'
     j.step=1;return 'found'
   }
   if(index!==0)return
 }else if(j.i===1){
   if(index!==j.step)return
   const line=j.wires[index]
   if(code!==line[j.wire]){j.wire=0;return 'retry'}
   if(++j.wire<line.length)return 'next'
   j.wire=0
   if(++j.step<2)return 'lit'
 }else{
   if(index!==j.step)return
   if(++j.step<3)return 'placed'
 }
 const status=p.duty.jobs[j.i]
 if(status.last>=j.cycle)return
 if(j.i===2&&j.running&&j.elapsed>0&&j.elapsed<=6){j.reward+=3;j.fast=true}
 j.paid=true;status.last=j.cycle;status.n++
 p.balance+=j.reward
 return 'paid'
}
