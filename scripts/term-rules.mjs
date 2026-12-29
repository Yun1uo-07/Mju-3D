import assert from 'node:assert/strict'
import {readCommons,decor,unpack,score} from '../preview/commons-rules.js'
import {createRequire} from 'node:module'
import * as t from '../preview/term-rules.js'
const {publicStyle}=createRequire(import.meta.url)('../social.cjs')
const p={balance:50,commons:readCommons(),term:t.readTerm(),salt:42083,daily:{friends:{}},outings:{meals:{}}}
let now=Date.now()
const transact=(fn,title)=>{
 const before=p.balance;fn();t.account(p,before,title,now)
}
for(let i=0;i<2;i++){
 transact(()=>assert(t.decorate(p,i)),t.extras[i][0])
 transact(()=>assert(t.decorate(p,i)),t.extras[i][0])
 transact(()=>assert(t.decorate(p,i)),t.extras[i][0])
}
assert.equal(p.balance,0)
assert.equal(p.term.ledger.length,2)
assert.equal(p.term.cost,50)
assert.equal(p.commons.extra,3)
assert(!t.decorate(p,2))
assert(!t.decorate({...p,term:t.readTerm()},0))
for(let n=0;n<1024;n++){
 const visible=publicStyle({home:n,balance:50,term:p.term})
 if(n%256>=192)assert.deepEqual(visible,{})
 else {
   assert.deepEqual(visible,{home:n})
   assert.equal(decor(unpack(n)),n)
 }
}
assert.equal(t.readTerm({ledger:[[1,'<img>',2],[1,'零',Infinity]],date:{i:55,until:now}}).date,null)
assert.deepEqual(t.readTerm({ledger:[[1,'<img>',2],[1,'零',Infinity]]}).ledger,[])
for(let j=0;j<8;j++){
 for(let i=0;i<3;i++){
   const g=t.shift(p,i,now)
   assert.equal(g.level,j<2?0:j<6?1:2)
   assert.equal(t.earn(p,g,now),undefined)
   for(const seq of g.list){
     if(i===1){
       assert.equal(t.work(g,0),'start')
       assert.equal(t.work(g,seq*1000+350),'right')
     }else{
       const values=i===0?[...seq].sort((a,b)=>a-b).map(n=>seq.indexOf(n)):seq
       for(const v of values) t.work(g,v)
     }
   }
   assert.equal(g.hits,3)
   const price=16+3*g.level+(g.hot?4:0)
   transact(()=>assert.equal(t.earn(p,g,now),price),t.posts[i].name)
   assert.equal(t.earn(p,g,now),undefined)
   assert.equal(t.shift(p,i,now+89999),undefined)
 }
 now+=90000
}
const fail=t.shift(p,1,now)
for(let i=0;i<3;i++){t.work(fail,0);assert.equal(t.work(fail,100),'miss')}
assert.equal(t.earn(p,fail,now),0)
assert.equal(p.term.jobs[1].count,8)
assert.equal(p.term.ledger.length,24)
assert.equal(p.term.income,p.balance)
const places=Array.from({length:9},(_,i)=>({i,id:'l'+i}))
const d=t.propose(p,places,now)
assert.equal(t.propose(p,places,now),undefined)
const friend=places[d.i]
p.outings.pal=friend.id;d.mode=2
assert(!t.finishDate(p,friend,now))
d.distance=d.goal
assert(!t.finishDate(p,friend,d.until))
assert(t.finishDate(p,friend,now))
assert.equal(score(p,friend.id),4)
assert(!t.finishDate(p,friend,now))
assert(!t.propose(p,places,now))
assert.notEqual(t.propose(p,places,now+t.invitationWait).i,friend.i)
const win={mode:'lights',result:{token:'example',success:true},ids:[1,2]}
assert(!t.pairPay(p,win,3))
assert(t.pairPay(p,win,2))
p.term=t.readTerm(JSON.parse(JSON.stringify(p.term)))
assert(!t.pairPay(p,win,2))
assert.equal(p.term.together,1)
assert.equal(p.term.ledger.length,24)
assert.deepEqual(t.readTerm(p.term),p.term)
console.log('PASS ledger / migration / 768 decor codes / 24 shifts / promotions / expiry / duplicate payouts')
