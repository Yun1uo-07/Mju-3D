import assert from 'node:assert/strict'
import {advance,buy,calls,grade,period,readDuty,roles,sites,take,windowMs} from '../preview/duty-rules.js'

const player = () => ({salt:452,balance:0,duty:readDuty()})
const now = windowMs*654320+1
const cycle = period(now)
const p = player()
assert.deepEqual(readDuty({tools:8,jobs:[{n:-1,last:'1'}]}),p.duty)
assert.deepEqual(calls(p,now),calls(p,now+windowMs-2))
assert.notDeepEqual(calls(p,now),calls({...p,salt:13},now))
assert.equal(take(p,-1,cycle,now),null)
assert.equal(take(p,0,cycle-1,now),null)
const seen=new Set()
for(let k=0;k<120;k++){
  const jobs=calls(p,now+k*windowMs)
  assert.equal(jobs.filter(j=>j.urgent).length,1)
  assert.equal(new Set(jobs.map(j=>j.site)).size,3)
  for(const j of jobs)seen.add(j.site)
}
assert.deepEqual(seen,new Set(Object.keys(sites)))
assert(!buy(p,0))
p.balance=62
for(let i=0;i<3;i++){
  assert(buy(p,i))
  assert(!buy(p,i))
}
assert.equal(p.balance,0)
assert.equal(p.duty.tools,7)
assert(calls(p,now).every(j=>j.tool))
assert(calls(p,now)[1].wires.every(line=>line.length===2))

for(let k=0;k<6;k++){
  const ts=now+k*windowMs
  const j=take(p,0,period(ts),ts)
  assert.equal(grade(k),[0,0,1,1,1,2][k])
  assert.equal(j.reward,roles[0].pay+3*grade(k)+(j.urgent?5:0))
  const index=j.colors.indexOf(j.clue)
  assert.equal(advance(p,j,(index+1)%3),'wrong')
  assert.equal(advance(p,j,index),'found')
  assert.equal(advance(p,j,1),undefined)
  const stale={...j},b=p.balance
  assert.equal(advance(p,j,0),'paid')
  assert.equal(advance(p,j,0),undefined)
  assert.equal(advance(p,stale,0),undefined)
  assert.equal(p.balance,b+j.reward)
  p.duty=readDuty(JSON.parse(JSON.stringify(p.duty)))
  assert.equal(take(p,0,period(ts),ts),null)
  assert.equal(p.duty.jobs[0].n,k+1)
}
const lamp=take(p,1,cycle,now)
assert.equal(advance(p,lamp,1,lamp.wires[1][0]),undefined)
for(const [i,[first,second]] of lamp.wires.entries()){
  assert.equal(advance(p,lamp,i,first),'next')
  assert.equal(advance(p,lamp,i,first),'retry')
  assert.equal(advance(p,lamp,i,first),'next')
  assert.equal(advance(p,lamp,i,second),i?'paid':'lit')
}
for(const elapsed of [0,5,6,6.01,9]){
  const q=player(),cones=take(q,2,cycle,now)
  const pay=cones.reward
  Object.assign(cones,{running:true,elapsed})
  assert.equal(advance(q,cones,1),undefined)
  assert.equal(advance(q,cones,0),'placed')
  assert.equal(advance(q,cones,1),'placed')
  assert.equal(advance(q,cones,2),'paid')
  assert.equal(q.balance,pay+(elapsed>0 && elapsed<=6?3:0))
}
console.log('Duty rules OK · nine sites, rotation, stale calls, promotions, purchases, wiring, timing, repeat payouts')
