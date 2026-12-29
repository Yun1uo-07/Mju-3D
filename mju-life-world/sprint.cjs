// One room clock, one server-side gate sequence per runner.
// Keep samples on the team only. Peers just receive checkpoint totals and times.
const {tracks}=require('./course.json')
const course=id=>tracks.find(t=>t.id===id)
function begin(team,a,track,now){
  Object.assign(a,{track,until:now+30000,runners:team.members.map(member=>({member,gate:0,ms:0,reason:''}))})
  team.samples=new Map()
}
const done=r=>r.reason||r.ms
function settle(a){
  if(!a.runners.every(done))return
  const [x,y]=a.runners
  const tie=x.ms&&y.ms&&Math.abs(x.ms-y.ms)<=50
  a.result={winner:tie||(!x.ms&&!y.ms)?0:!x.ms?y.member:!y.ms||x.ms<y.ms?x.member:y.member,tie:!!tie}
}
function expire(a,now){
  if(a?.mode!=='sprint'||a.result||now<a.until)return
  for(const r of a.runners)if(!done(r))r.reason=a.start?'超时':'未就位'
  settle(a)
}
function ready(team,p,now){
  const a=team.activity,t=course(a.track)
  if(a.ready.includes(p.member))return
  if(p.b||p.bus!=null||Math.abs(p.x-t.x)>1||Math.abs(p.y-3.54)>.35||Math.abs(p.z-t.z)>.5)return '请在起跑线就位'
  a.ready.push(p.member)
  team.samples.set(p.member,{x:p.x,z:p.z,at:now,slack:1.8})
  if(a.ready.length===2){
    a.start=now+3000;a.until=a.start+90000
    for(const v of team.samples.values())v.at=a.start
  }
}
function sample(team,p,now){
  const a=team?.activity
  if(a?.mode!=='sprint'||a.result||!a.ready.includes(p.member))return
  const r=a.runners.find(r=>r.member===p.member)
  if(done(r))return
  const t=course(a.track),prev=team.samples.get(p.member)
  const fail=reason=>{r.reason=reason;settle(a)}
  if(p.b||p.bus!=null||Math.abs(p.y-3.54)>.4||Math.abs(p.x-t.x)>3.6||
    p.z<Math.min(t.z,t.end)-3||p.z>Math.max(t.z,t.end)+3)return fail('离开赛道')
  if(!a.start||now<a.start){
    if(Math.abs(p.z-t.z)>.5||Math.abs(p.x-t.x)>1)return fail('抢跑')
    return
  }
  const dt=now-prev.at,dz=p.z-prev.z,dist=Math.hypot(p.x-prev.x,dz)
  // A little slack for polling jitter, never enough to skip a full gate.
  prev.slack=Math.min(1.8,prev.slack+dt*.0075-dist)
  if(dt<0||prev.slack<0||dist>8)return fail('路线中断')
  if(dz*(t.end-t.z)>0){
    const plane=t.z+(t.end-t.z)*(r.gate+1)/4
    const u=(plane-prev.z)/dz
    if(u>=0&&u<=1&&Math.abs(prev.x+u*(p.x-prev.x)-t.x)<1.24){
      if(++r.gate===4){r.ms=Math.round(prev.at+dt*u-a.start);settle(a)}
    }
  }
  Object.assign(prev,{x:p.x,z:p.z,at:now})
}
module.exports={course,begin,expire,ready,sample}
