import {draw} from './encounters.js'
import {bond,score} from './commons-rules.js'

export const posts=[
 {id:'boxue',name:'图书上架',guide:'按书脊编号从小到大上架。',titles:['植物图鉴','建筑手绘','福州小吃','城市漫步','天文年鉴','闽江诗选']},
 {id:'field',name:'田径计时',guide:'看准目标秒数，点停表。误差不超过 0.35 秒。'},
 {id:'04047',name:'茶饮调配',guide:'看清每杯配方，按顺序加入原料。',titles:['红茶','牛奶','茉莉','柠檬','冰块','珍珠']}
]
export const extras=[['流萤灯串',18],['桌面鱼缸',32]]

export const wages=['见习','熟手','领班']

export const grade=n=>n>=6?2:n>=2?1:0
export const remaining=(until,now=Date.now())=>Math.max(0,Math.ceil((until-now)/1000))
const n=(v,max=1e14)=>Number.isSafeInteger(v)&&v>=0&&v<=max?v:0
export function readTerm(data){
 const s=data||{},a=s.date
 const date=a&&n(a.i,8)===a.i&&n(a.until)?{i:a.i,until:a.until,mode:n(a.mode,2),distance:Math.min(100,Math.max(0,Number(a.distance)||0)),goal:Math.max(25,n(a.goal,75))}:null
 return {jobs:posts.map((_,i)=>({count:n(s.jobs?.[i]?.count),until:n(s.jobs?.[i]?.until)})),
   income:n(s.income),cost:n(s.cost),ledger:Array.isArray(s.ledger)?s.ledger.filter(r=>Array.isArray(r)&&n(r[0])&&typeof r[1]==='string'&&/^[\u4e00-\u9fff]{1,14}$/.test(r[1])&&n(Math.abs(r[2]))&&Number.isInteger(r[2])).slice(0,24):[],
   date,again:n(s.again),series:n(s.series),last:n(s.last,8),visits:n(s.visits),
   bought:n(s.bought,3),paid:typeof s.paid==='string'?s.paid.slice(0,100):'',together:n(s.together)}
}
export function account(p,before,title,time=Date.now()){
 const t=p.term,delta=p.balance-before
 if(!delta)return
 t[delta>0?'income':'cost']+=Math.abs(delta)
 t.ledger.unshift([time,title||(delta>0?'校园奖励':'校园消费'),delta]);t.ledger.length=Math.min(24,t.ledger.length)
}
export function decorate(p,i){
 if(!Number.isInteger(i)||!extras[i])return false
 const bit=1<<i
 if(!(p.term.bought&bit)){
   if(p.balance<extras[i][1])return false
   p.balance-=extras[i][1]
   p.term.bought|=bit
 }
 p.commons.extra^=bit
 return true
}
export const popular=(p,now)=>Math.floor((now/300000+draw(p.salt,'career')*3))%3
export function shift(p,i,now){
 if(!Number.isInteger(i)||!posts[i])return
 const job=p.term.jobs[i]
 if(now<job.until)return
 const level=grade(job.count),hot=popular(p,now)===i
 const rng=(...args)=>draw(p.salt,'shift',i,job.count,now,...args)
 const mix=(a,j)=>a.map((v,k)=>[v,rng(k,j)]).sort((x,y)=>x[1]-y[1]).map(z=>z[0])
 const list=[]
 for(let j=0;j<3;j++){
   if(i===0)list.push(mix(Array.from({length:4+Math.min(level,1)},(_,k)=>100+Math.floor(rng('shelf',j,k)*145)+150*k),j))
   if(i===1)list.push(1.5+Math.floor(rng('watch',j)*16)*.1)
   if(i===2)list.push(mix([0,1,2,3,4,5],j).slice(0,2+j))
 }
 return {i,level,hot,list,serial:job.count,hits:0,round:0,used:[],done:false,started:null}
}
export function work(g,v){
 if(g.done)return
 const seq=g.list[g.round]
 let ok
 if(g.i===1){
   if(!Number.isFinite(v)||v<0)return
   if(g.started===null){g.started=v;return 'start'}
   if(v<g.started)return
   g.elapsed=(v-g.started)/1000;ok=Math.abs(g.elapsed-seq)<=.350001;g.started=null
 }else{
   if(!Number.isInteger(v)||v<0||v>=(g.i===0?seq.length:6)||g.used.includes(v))return
   const next=g.i===0?seq.indexOf(Math.min(...seq.filter((_,j)=>!g.used.includes(j)))):seq[g.used.length]
   ok=v===next
   if(ok){g.used.push(v);if(g.used.length<seq.length)return 'add'}
   g.used=[]
 }
 if(ok)g.hits++
 g.done=++g.round===3
 return ok?'right':'miss'
}
export function earn(p,g,now){
 const j=p.term.jobs[g.i]
 if(!g.done||g.serial!==j.count||g.paid||now<j.until)return
 g.paid=true
 const amount=g.hits*(4+g.level)+(g.hits===3?4:0)+(g.hot&&g.hits>=2?4:0)
 if(g.hits>=2){j.count++;j.until=now+90000}
 else if(g.hits)j.until=now+20000
 p.balance+=amount
 return amount
}
export const invitationWait=210000
export function propose(p,places,now){
 const s=p.term
 if(s.date||now<s.again)return
 const candidates=places.filter(o=>o.i!==s.last||!s.series)
 const weight=o=>draw(p.salt,s.series,'want',o.id)+score(p,o.id)*.05
 const picked=candidates.sort((a,b)=>weight(b)-weight(a))[0]
 s.series++;s.last=picked.i
 return s.date={i:picked.i,mode:0,distance:0,until:now+180000,goal:30+5*Math.floor(draw(p.salt,s.series)*5)}
}
export function endInvite(p,now){
 p.term.date=null
 p.term.again=now+invitationWait
}
export function finishDate(p,o,now){
 const d=p.term.date
 if(!d||d.i!==o.i||d.mode!==2||d.distance<d.goal||now>=d.until||p.outings.pal!==o.id)return false
 p.term.visits++;endInvite(p,now)
 const added=bond(p,o.id,'date',now)
 p.balance+=8;return {added}
}
export function pairPay(p,a,member){
 const t=a?.result?.token
 if(a?.mode!=='lights'||!a.result?.success||!a.ids.includes(member)||!t||t===p.term.paid)return false
 p.term.paid=t;p.term.together++;p.balance+=24;return true
}
