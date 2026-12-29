import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {readRhythm,schedule,regulars,roundAt,sequence,collect,incident,decide,remember,relayPay} from '../preview/routine-rules.js'
import {readDaily} from '../preview/daily-rules.js'
import {readCommons} from '../preview/commons-rules.js'
import {campusTime} from '../preview/encounters.js'
const routes=JSON.parse(readFileSync('preview/npc-paths.json'))
for(const key of regulars){
 const movements=new Set()
 for(let t=0;t<1440;t++){
   const c=campusTime(71,t),s=schedule(key,c)
   assert.deepEqual(schedule(key,c),s)
   assert(routes[s.route]?.length>=2)
   movements.add(s.action)
   if(c.hour<6)assert(s.asleep)
 }
 for(const name of ['去上课','课间','去吃饭','晚自习','回宿舍'])assert(movements.has(name))
 if(key==='lane')assert(movements.has('去运动'))
}
assert.equal(schedule('east',campusTime(1,0)),null)
const p={balance:12,salt:432,rhythm:readRhythm(),daily:readDaily(),outings:{meals:{}},commons:readCommons()}
const now=1798500000000,round=roundAt(now)
assert.deepEqual(readRhythm({wins:{pool:'foo'},best:2e6,memories:{pool:{id:240,round,choice:1}}}),readRhythm())
const samples=new Set()
for(let i=0;i<40;i++){
 const moves=sequence(p,'pool',round+i)
 assert.equal(new Set(moves).size,2)
 samples.add(moves.join(''))
}
assert.equal(samples.size,6)
assert(collect(p,'pool',round))
assert(!collect(p,'pool',round))
assert.equal(p.balance,20)
const note=incident(p,'pool','rain',9,round)
assert(note.id===0||note.id===1)
assert(!decide(p,note,1,now+240000))
p.daily.bag[note.item]=9
assert(!decide(p,note,1,now))
assert.equal(decide(p,note,0,now).points,2)
assert(!decide(p,note,1,now))
assert(!incident(p,'pool','sun',11,round))
const memory=remember(p,'pool')
assert(memory)
p.rhythm=readRhythm(JSON.parse(JSON.stringify(p.rhythm)))
assert.equal(remember(p,'pool'),memory)
const later=incident(p,'pool','rain',9,round+1)
assert.notEqual(later.id,note.id)
assert(decide(p,later,1,now+240000))
assert.equal(p.daily.bag[later.item],1)
assert.notEqual(remember(p,'pool'),memory)
const result={mode:'baton',ids:[2,3],result:{success:true,token:'win1',ms:14700}}
assert(!relayPay(p,result,1))
assert(relayPay(p,result,3))
p.rhythm=readRhythm(p.rhythm)
assert(!relayPay(p,result,3))
assert.equal(p.balance,38)
assert.equal(p.rhythm.best,14700)
console.log('OK · 4 × 1440 schedule samples, gestures, weather stories, storage, bag limit, relay receipts')
