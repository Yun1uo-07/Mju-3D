import course from '../course.json' with {type:'json'}
// One local scorecard per campus week. Monday 00:00 in Fuzhou.
const day=86400000
export const weekId=(now=Date.now())=>Math.floor((now+8*3600000+3*day)/(7*day))
export const tracks=course.tracks
export function dailyStar(now=Date.now()){
 const date=Math.floor((now+8*3600000)/day)
 return {date,id:tracks[date%tracks.length].id,step:1+(Math.floor(date/tracks.length)%3)}
}
export const events=[...tracks,
 {id:'bar',title:'致强 · 跨栏',tag:'50 米'},
 {id:'hoop',title:'致强 · 投篮',tag:'五球'},
 {id:'ride',title:'东侧路 · 骑行',tag:'四道门'}]
const valid=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max
const cap=id=>id==='bar'?1000:id==='hoop'?15:3600000
const timed=id=>id!=='bar'&&id!=='hoop'
export function readLeague(raw,now=Date.now()){
 const week=weekId(now),state={week,marks:{},star:raw?.star===dailyStar(now).date?raw.star:null,medals:valid(raw?.medals,99999)?raw.medals:0}
 if(raw?.week!==week)return state
 for(const {id} of events){
   const n=raw.marks?.[id]
   if(valid(n,cap(id))&&grade(id,n))state.marks[id]=n
 }
 return state
}
export function grade(id,value){
 if(!value||value<0)return 0
 if(id==='hoop')return value>=10?3:value>=5?2:value>=2?1:0
 if(id==='bar')return value>=800?3:value>=500?2:value>=100?1:0
 const [gold,silver]=id==='ride'?[19500,25500]:id==='three'?[8700,12600]:[9800,14300]
 return value<=gold?3:value<=silver?2:1
}
export const display=(id,value)=>timed(id)?(value/1000).toFixed(2)+' 秒':value+' 分'
export function record(state,id,value,now=Date.now(),caught=null){
 if(!events.some(t=>t.id===id)||!valid(value,cap(id))||!grade(id,value))return null
 if(state.week!==weekId(now))Object.assign(state,readLeague(state,now))
 const last=state.marks[id],better=last==null||(timed(id)?value<last:value>last)
 if(better)state.marks[id]=value
 const count=Object.keys(state.marks).length
 const star=dailyStar(now)
 const bonus=star.date===caught&&star.id===id&&state.star!==star.date
 if(bonus)state.star=star.date
 const regular=last!=null?0:4+(count===3?8:count===6?20:0)
 if(last==null&&count===6)state.medals++
 return {coins:regular+(bonus?3:0),bonus,count,better,stars:grade(id,value),best:state.marks[id]}
}
