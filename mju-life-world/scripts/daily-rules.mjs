import assert from 'node:assert/strict'
import {contactKey,readDaily,price,buy,consume,deliveryBonus,contacts,give,finish,duty,offer,cooldown} from '../preview/daily-rules.js'
import {campusTime,stroll} from '../preview/encounters.js'
for(const key of ['gallery','mingda','boardwalk'])assert.notEqual(contactKey({key}),contactKey({id:key}))
const p={daily:readDaily(),salt:300,balance:0},d=p.daily,now=1770000000000
assert.deepEqual(readDaily({bag:[11,-2,NaN],quest:{id:10,bits:9}}).bag,[0,0,0])
assert.equal(readDaily({quest:{id:9,bits:7}}).quest,null)
assert(!buy(p,0))
assert(!buy(p,2,true))
assert(buy(p,1,true))
assert(!buy(p,1,true))
assert(consume(d,1,now))
assert.equal(deliveryBonus(d,true),0)
assert.equal(deliveryBonus(d,false),9)
assert.equal(deliveryBonus(d,false),0)
p.balance=500
assert(buy(p,0)&&buy(p,0))
assert(consume(d,0,now))
assert(!consume(d,0,now+89999))
assert(consume(d,0,now+90000))
assert.equal(d.boost,now+180000)
for(let j=0;j<9;j++)assert(buy(p,2))
assert(!buy(p,2))
for(const k of ['gate','cafe','mingda'])assert(give(d,k,2,now))
assert(!give(d,'gate',2,now+1439999))
assert(give(d,'gate',2,now+1440000))
assert.equal(contacts(d),3)
assert.equal(price(d,0),3)
assert.equal(price(d,1),4)
assert.equal(price(d,2),2)
assert.deepEqual(readDaily(JSON.parse(JSON.stringify(d))),d)
assert.deepEqual([0,5,6,13,14,21,22,23].map(duty),[2,2,0,0,1,1,2,2])
const seen=new Set()
for(let j=0;j<180;j++){
 const clock=campusTime(488,j*240),time=now+j*240000
 const id=offer(p,clock);seen.add(id)
 assert.equal(id,offer(p,clock))
 assert.notEqual(id,d.prev)
 d.quest={id,bits:1}
 assert.equal(offer(p,campusTime(456,0)),id)
 assert.equal(finish(p,time),0)
 d.quest.bits=7
 assert.equal(finish(p,time),j%3===2?24:12)
 assert.equal(finish(p,time),0)
 assert.equal(cooldown(d,time+239999),1)
 assert.equal(cooldown(d,time+240000),0)
}
assert.equal(seen.size,9)
const passer={key:'cafe',total:30,speed:1.24}
let prev,midway=false
for(let n=0;n<900;n++){
 const at=stroll(passer,campusTime(99,n*.1))
 assert(at.pos>=0&&at.pos<=30)
 if(prev)assert(Math.abs(at.pos-prev.pos)<.16)
 if(at.rests&&at.pos>0&&at.pos<30)midway=true
 prev=at
}
assert(midway)
console.log('PASS daily: shopping, food perks, cooldowns, friend memory, discount, save round trip, 3 shifts, walking pauses, 180 choices at 9 sites, no repeat payout.')
