import {strict as assert} from 'node:assert'
import rules from '../dispatch.cjs'
import {createMotor,docks,gap} from '../preview/driver-road.js'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
const {createGames}=require('../friends.cjs')
assert.deepEqual(docks,require('../runtime/docks.json'))
let legs=0
for(const mode of ['express','local']){
 for(const hz of [9,60]){
  const m=createMotor(()=>{throw Error('Unexpected terrain query')})
  const host=rules.createDispatch(docks,()=>.2)
  let t=0
  const op=(kind,data={},who=1)=>host.act(who,who,{kind,id:host.view()?.id,trip:host.view()?.trip,...data},t)
  assert.equal(op('shift',{stop:0,mode}),undefined)
  assert(op('shift',{stop:0},2))
  assert(op('depart',{},2))
  assert.equal(op('board6',{stop:0},2),undefined)
  assert.equal(op('board6',{stop:0},3),undefined)
  let earned=0
  do{
   const r=host.view()
   assert.equal(r.next,(r.stop+(mode==='express'?2:1))%8)
   m.reset(r.stop)
   assert.equal(op('depart'),undefined)
   assert(op('dock'))
   if(!r.trip)assert.equal(op('request6',{},3),undefined)
   assert(op('board6',{stop:r.stop},4))
   host.feed(1,{...docks[r.next],id:r.id,trip:r.trip,v:0,d:1},t)
   assert.equal(host.view().car.x,docks[r.stop].x)
   for(let i=0;i<hz*120;i++){
    const step=1/hz
    t+=step*1000
    let dt=step
    while(dt>.00001){
      const h=Math.min(.035,dt)
      m.step(h,{throttle:1,turn:.06*Math.sin(i/10),brake:false},r.next)
      dt-=h
    }
    if(i%Math.ceil(hz/8)===0||m.car.v===0)host.feed(1,{...m.car,id:r.id,trip:r.trip},t)
    assert(m.car.v<=13.5&&Number.isFinite(m.car.y))
    if(m.left<.01&&m.car.v===0)break
   }
   assert(gap(m.car,docks[r.next])<.02)
   assert.equal(op('dock'),undefined)
   const next=host.view()
   assert.equal(next.stop,r.next)
   assert(!host.aboard(3)&&host.aboard(2))
   assert(op('dock',{trip:r.trip}))
   earned+=r.order.count*r.order.fare+6+(next.trip%3===0?10:0)
   assert.equal(next.earned,earned)
   legs++
  }while(host.view().stop!==0)
  assert.equal(op('depart'),undefined)
  assert.equal(op('recover6'),undefined)
  assert.equal(host.view().chain,0)
  assert.equal(host.view().earned,earned)
  host.drop(1);assert.equal(host.view(),null)
 }
}
const server=createGames()
const sync=(id,time,op={},active=true)=>server.sync({id,active,x:0,y:0,z:0,angle:0,op},time).game
const owner=sync('a',0).me,peer=sync('b',1).me
const s=sync('a',2,{kind:'shift',stop:2,by:owner,n:1})
assert.equal(s.service.owner,owner)
assert(sync('b',3,{kind:'shift',stop:0,by:peer,n:1}).error)
const join={kind:'board6',stop:2,by:peer,n:2,id:s.service.id,trip:0}
assert.equal(sync('b',4,join).service.seats.length,1)
assert.equal(sync('b',5,join).service.seats.length,1)
assert.equal(sync('b',9000).service.seats.length,1)
assert.equal(sync('b',10003).service,null)
assert.equal(sync('b',10004,{kind:'shift',stop:4,by:peer,n:3}).service.owner,peer)
sync('b',10005,{},false)
assert.equal(sync('c',10006).service,null)
console.log('PASS',legs,'legs, express/local, two frame rates, stop validation, seat/driver exclusivity, payout, recovery, expiry and handoff')
