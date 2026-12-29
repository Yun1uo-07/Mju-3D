import assert from 'node:assert/strict'
import {campusTime,publicEvent,offers,cargo,stroll} from '../preview/encounters.js'
import {platforms,arrivals,period,vehicle,fleetSize,dwell} from '../preview/shuttle-line.js'
import {readFileSync} from 'node:fs'
const keys=[...Object.keys(JSON.parse(readFileSync('course.json')).places),'pic302']
const person={speed:1.28,total:24,key:'pool'}
const clock=campusTime(72836,234)
const seen=new Set()
for(let s=0;s<400;s++){
 const p={salt:s,turn:0,past:{}}
 const choices=offers(p,clock,'gate',keys)
 assert.deepEqual(choices,offers(p,clock,'gate',keys))
 assert(choices.every(q=>cargo(q.item)&&q.to!=='gate'))
 assert.notEqual(choices[0].to,choices[1].to)
 for(const q of choices)seen.add(q.item)
 p.past.gate=choices[1].item
 p.turn++
 assert.notEqual(offers(p,clock,'gate',keys)[0].item>>1,choices[0].item>>1)
}
assert.equal(seen.size,12)
for(const seed of [1,1024,0xFFFFFFFF]){
 assert.equal(new Set(Array.from({length:9},(_,i)=>publicEvent(seed,i).to)).size,9)
 for(let t=0;t<1440;t++){
  const a=campusTime(seed,t)
  const b=stroll(person,a)
  assert.deepEqual(b,stroll(person,a))
  assert(b.pos>=0&&b.pos<=person.total)
 }
}
assert.equal(clock.sky,'day')
assert.equal(campusTime(1,600).sky,'sunset')
assert.equal(campusTime(1,720).sky,'night')
assert.equal(campusTime(1,1440).label,'08:00')
for(let t=0;t<period*2;t+=.25){
 const fleet=Array.from({length:fleetSize},(_,id)=>vehicle(id,t))
 for(const s of platforms){
  const {id,eta}=arrivals(t,s)
  if(eta<-.0001)assert.equal(fleet[id].stop,s)
  else if(eta>0)assert.equal(vehicle(id,t+eta+dwell*.5).stop,s)
 }
 for(const b of fleet){
  assert(b.speed<=9.16&&b.speed>=0)
  const next=vehicle(b.id,t+.25)
  assert(b.at.distanceTo(next.at)<2.31)
  assert(b.at.distanceTo(vehicle(b.id,t+period).at)<.00001)
 }
}
console.log('PASS: 400 personal draws, repeat suppression, time and schedules, five shuttles through two cycles.')
