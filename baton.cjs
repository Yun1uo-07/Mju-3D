const {places:{field:[x,y,z]},baton:{dx,dz,leg,offset}}=require('./course.json')
const {randomUUID}=require('node:crypto')

function begin(team,a,from,to,now){
  Object.assign(a,{ids:[from,to],until:now+30000,phase:'ready',metres:0})
  team.batonSamples=new Map()
}
function finish(a,reason){
  a.result={success:false,reason}
}
function expire(a,now){
  if(a?.mode==='baton'&&!a.result&&now>=a.until)finish(a,a.start?'接力超时':'未就位')
}
function point(p){
  return {s:(p.x-x)*dx+(p.z-z)*dz,side:(p.x-x)*dz-(p.z-z)*dx}
}
function outside(p){
  return p.bus!=null||p.b||Math.abs(p.y-y)>.36
}
function ready(team,p,now){
  const a=team.activity,i=a.ids.indexOf(p.member),{s,side}=point(p)
  if(a.ready.includes(p.member))return
  if(i<0||outside(p)||Math.abs(s-leg*i)>.5||Math.abs(side-(i?offset:-offset))>.6)return '请回到自己的起点'
  a.ready.push(p.member)
  team.batonSamples.set(p.member,{s,side,when:now,margin:1.8})
  if(a.ready.length===2){
    a.start=now+3000;a.phase='first';a.until=a.start+60000
    for(const v of team.batonSamples.values())v.when=a.start
  }
}
function pass(team,p,now){
  const a=team.activity
  if(a.phase!=='handoff'||a.ids[1]!==p.member)return '请由第二棒在交接区接棒'
  const v=team.batonSamples.get(a.ids[0]),b=point(p)
  if(now-v.when>1800||Math.hypot(v.s-b.s,v.side-b.side)>2.75)return '请等队友靠近后再接棒'
  a.phase='second';a.pass=now
  team.batonSamples.get(p.member).when=now
}
// Every poll contributes at most a short step. Runner two stays at the
// exchange line until the host has received a valid hand-off from that seat.
function sample(team,p,now){
  const a=team?.activity
  if(a?.mode!=='baton'||a.result||!a.ready.includes(p.member))return
  const i=a.ids.indexOf(p.member),{s,side}=point(p)
  if(outside(p)||Math.abs(side)>2.3||s< -2||s>2*leg+3)return finish(a,'离开跑道')
  const prev=team.batonSamples.get(p.member)
  if(!a.start||now<a.start||i===1&&a.phase!=='second'){
    if(Math.abs(s-leg*i)>.65||Math.abs(side-(i?offset:-offset))>.8)finish(a,'抢跑')
    return
  }
  const dt=now-prev.when,dist=Math.hypot(s-prev.s,side-prev.side)
  prev.margin=Math.min(1.8,prev.margin+dt*.0075-dist)
  if(dt<0||prev.margin<0||dist>8)return finish(a,'路线中断')
  if(i===0&&a.phase==='first'&&s>=leg){
    a.phase='handoff';a.metres=leg;a.split=now-a.start
  }
  if(i===0&&a.phase!=='first'&&Math.abs(s-leg)>1.5)return finish(a,'离开交接区')
  if((!i&&a.phase==='first')||(i&&a.phase==='second'))a.metres=Math.max(a.metres,Math.floor(s))
  if(i===1&&s>=leg*2){
    a.metres=leg*2
    const ms=Math.round(prev.when-a.start+dt*(leg*2-prev.s)/(s-prev.s))
    a.result={success:true,ms,token:randomUUID()}
  }
  Object.assign(prev,{s,side,when:now})
}
module.exports={begin,ready,expire,pass,sample}
