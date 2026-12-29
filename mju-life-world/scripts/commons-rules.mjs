import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import * as c from '../preview/commons-rules.js'
const {createGames}=createRequire(import.meta.url)('../friends.cjs')
const now=1798437100212
const p={salt:348,balance:12,daily:{friends:{gate:{level:1}}},outings:{meals:{gate:2}},commons:c.readCommons()}
assert.equal(c.score(p,'gate'),7)
assert(!c.acquire(p,'outfit',5))
assert.equal(c.bond(p,'gate','talk',now),1)
assert.equal(c.bond(p,'gate','talk',now+100),0)
assert.equal(c.bond(p,'gate','talk',now+c.socialDay),1)
assert.equal(c.rank(c.score(p,'gate')),2)
assert.equal(c.score(p,'walkgate'),0)
assert(c.acquire(p,'outfit',5,true))
assert(!c.acquire(p,'theme',3))
assert(!c.acquire(p,'outfit',-1))
assert(c.acquire(p,'outfit',2))
assert(c.acquire(p,'outfit',2))
assert.equal(p.balance,0)
assert(c.rest(p,now));assert(!c.rest(p,now+100000))
assert(c.rest(p,now+300000))
assert.deepEqual(c.readCommons(JSON.parse(JSON.stringify(p.commons))),p.commons)
assert.equal(c.readCommons({outfit:2,wear:[6]}).outfit,0)
for(let i=0;i<192;i++)assert.equal(c.decor(c.unpack(i)),i)
const places=new Set()
for(let n=0;n<120;n++){
 const stamp=now+n*c.period
 const e=c.popUp(p,stamp),g=c.round(p,e)
 places.add(e.place)
 assert.equal(e.done,false)
 assert.notEqual(e.kind,c.popUp(p,stamp+c.period).kind)
 assert.notEqual(e.place,c.popUp(p,stamp+c.period).place)
 assert.equal(c.collect(p,g,'gate',stamp),false)
 if(e.kind===0)for(let i=0;i<4;i++){
   c.play(g,g.items.indexOf(i));c.play(g,g.items.indexOf(i));c.play(g,g.items.lastIndexOf(i))
 }
 if(e.kind===1)for(let i=0;i<3;i++)c.play(g,c.shutter(700))
 if(e.kind===2)for(const v of g.items)c.play(g,c.waste[v][1])
 assert(g.win&&g.done)
 assert(!c.collect(p,g,'gate',e.until))
 assert(c.collect(p,g,'gate',stamp))
 assert(!c.collect(p,g,'gate',stamp))
 assert(c.popUp(p,stamp).done)
}
assert.equal(places.size,9)
assert.equal(p.balance,1440);assert.equal(c.score(p,'gate'),16)
for(const kind of [0,1,2]){
 const event={kind,id:98765430,until:now+1},g=c.round(p,event)
 for(let k=0;k<10;k++){
   if(kind===0){c.play(g,0);c.play(g,g.items.findIndex(i=>i!==g.items[0]))}
   if(kind===1)c.play(g,0)
   if(kind===2&&!g.done)c.play(g,(c.waste[g.items[g.attempts]][1]+1)%3)
 }
 assert(g.done&&!g.win&&!c.collect(p,g,'gate',now))
}
const games=createGames(),packets={}
let t=0,seq=0
const sync=(id,op,extra={})=>{
 const req={active:true,id,x:0,y:0,z:0,angle:1,op:op&&{by:packets[id]?.game.me,n:++seq,...op},...extra}
 return packets[id]=games.sync(req,t+=10)
}
const A=sync('A').game.me,B=sync('B').game.me
sync('A',null,{suit:6,home:192})
assert.equal(sync('B').players[0].suit,undefined)
assert.equal(sync('B').players[0].home,undefined)
sync('A',null,{suit:5,home:191})
assert.equal(sync('B').players[0].suit,5)
assert.equal(sync('B').players[0].home,191)
assert(!sync('B',{kind:'hello',to:A,text:4}).game.error)
assert.equal(sync('A').game.note.text,4)
assert(sync('B',{kind:'hello',to:A,text:0}).game.error)
t+=3000
assert(sync('B',{kind:'hello',to:A,text:4}).game.error)
for(let i=0;i<3;i++)for(let j=0;j<3;j++){
 const d=sync('A',{kind:'duel',to:B,hand:i}).game.duel
 assert.deepEqual(Object.keys(sync('B').game.duel).sort(),['end','id','ids'])
 assert(!sync('C').game.duel)
 assert(sync('C',{kind:'reply',id:d.id,hand:1}).game.error)
 assert(sync('A',{kind:'reply',id:d.id,hand:1}).game.error)
 const result=sync('B',{kind:'reply',id:d.id,hand:j}).game.duel
 assert.deepEqual(result.result,[i,j])
 assert.equal(result.winner,[0,A,B][(i-j+3)%3])
 assert.deepEqual(sync('A').game.duel,result)
 assert(sync('B',{kind:'reply',id:d.id,hand:1}).game.error)
 assert(!sync('B',{kind:'fold',id:d.id}).game.duel)
 assert.deepEqual(sync('A').game.duel,result)
 assert(!sync('A',{kind:'fold',id:d.id}).game.duel)
 t+=3000
}
sync('A',{kind:'duel',to:B,hand:1})
for(let i=0;i<5;i++){t+=5200;sync('A');sync('B')}
assert(!sync('B').game.duel)
assert(sync('A',{kind:'duel',to:B,hand:1}).game.duel)
sync('B',null,{active:false})
assert(!sync('A').game.duel)
console.log('PASS old save, cooldowns, 192 dorms, 120 events, 9 locations, all failures, 9 duel outcomes, hidden moves, privacy, timeout and departure')
