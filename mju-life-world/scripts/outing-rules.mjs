import assert from 'node:assert/strict'
import {begin,turn,breakLeft,eat,ticket,readOutings,weatherAt,lunchBreak,timeBand} from '../preview/outings-rules.js'
import {campusTime} from '../preview/encounters.js'
const p={balance:0,salt:31,outings:readOutings()},s=p.outings,now=1780000000000
assert.deepEqual(readOutings({meals:{east:0,other:'1'},best:4,tastes:-1}),s)
assert(!eat(p,0,0))
assert(!eat(p,-1,1))
const a=begin(p,1,now),repeat=begin(p,0,now)
const input=k=>turn(p,a,k,now)
for(let n=0;n<3;n++){
 const list=ticket(p.salt,1,0,n)
 assert.equal(list.length,n+2)
 assert(!input(list[0]))
 assert.equal(input('start'),'start')
 if(n===0)assert.equal(input((list[0]+1)%3),'miss')
 else{
   if(n===1){
     assert.equal(input('review'),'review')
     assert.equal(input('start'),'start')
   }
   for(const value of list)assert(input(value))
 }
}
assert(a.done&&a.good===1&&a.assisted===1&&a.pay===6)
assert.equal(p.balance,6)
assert(!turn(p,repeat,'start',now+180000))
assert(!turn(p,a,1,now))
assert(!begin(p,1,now+59999))
assert.equal(breakLeft(s,now+59999),1)
assert(begin(p,2,now+60000))
const guest={key:'gate',i:0}
assert(!eat(p,0,0,guest))
assert.equal(eat(p,1,1,guest).reward,3)
assert.equal(p.balance,3)
p.balance=100
for(const i of [0,2,3]){
 assert.equal(eat(p,i,2).complete,i===3)
}
assert.equal(p.balance,112)
assert.equal(eat(p,3,2).reward,0)
assert.equal(eat(p,0,2,guest).reward,0)
assert.equal(s.meals.gate,2)
assert.deepEqual(readOutings(JSON.parse(JSON.stringify(s))),s)
assert.deepEqual([5,8,11,15,17,22].map(timeBand),['宵夜','早餐','午餐','下午茶','晚餐','宵夜'])
for(let seed=0;seed<30;seed++){
 const weather=new Set()
 for(let sec=0;sec<1440;sec+=60){
   const clock=campusTime(seed,sec),sky=weatherAt(clock)
   assert.equal(sky,weatherAt({...clock}))
   weather.add(sky)
   const guests=Array.from({length:14},(_,i)=>lunchBreak(clock,i)).filter(n=>n>=0)
   if([8,11,12,17,18].includes(clock.hour))assert.deepEqual(guests.sort(),[0,1,2,3])
   else assert.equal(guests.length,0)
 }
 assert.equal(weather.size,3)
}
console.log('PASS: 30 shared schedules, 4 halls, memory tickets, partial credit, mistakes, replay, cooldown, sharing and old saves.')
