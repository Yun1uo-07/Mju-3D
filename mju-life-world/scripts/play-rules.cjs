const assert=require('node:assert/strict')
const {hoops,nearest,flight,ideal,margin}=require('../courts.cjs')
const {createGames}=require('../friends.cjs')
assert.equal(hoops.length,38)
const spot=(h,d)=>({x:h.x,y:h.zone?.162:.138,z:h.z+d*h.s})
let sampled=0
for(const h of hoops){
 for(const d of [2.4,4.8,7.4,9.8]){
  const p=spot(h,d)
  assert.equal(nearest(p),h)
  for(const factor of [-.99,0,.99]){
    const shot=flight(p,h,ideal(d)+factor*margin(d))
    assert.equal(shot.points,d>6.75?3:2)
    assert(shot.made&&shot.made<shot.duration)
    assert(shot.path.flat().every(Number.isFinite))
    sampled++
  }
  assert.equal(flight(p,h,.01).points,0)
 }
}
const g=createGames()
const h=hoops[1]
let n=0,t=1000
function packet(id,extra={}){
 return g.sync({id,active:true,...spot(h,7.4),angle:0,...extra},t).game
}
const me=packet('a').me
const shoot=(power,extra={})=>packet('a',{op:{kind:'shoot',by:me,n:++n,power,hoop:h.id},...extra})
for(const v of [NaN,-1,1.2,undefined])assert(shoot(v).error)
for(const v of [{x:-10},{bike:true},{bus:0},{jump:.18}])assert(shoot(.67,v).error)
const first=shoot(ideal(7.4))
assert.equal(first.hoops.tries,1)
assert.equal(shoot(.6).hoops.tries,1)
assert.equal(packet('b').hoopBoard.length,0)
for(let i=0;i<4;i++){
 t+=2550
 const game=shoot(i===0?.01:ideal(7.4))
 assert.equal(game.hoops.tries,i+2)
 n--
 assert.equal(shoot(ideal(7.4)).hoops.tries,i+2)
}
assert.equal(packet('b').hoopBoard[0].best,12)
for(let i=0;i<5;i++){t+=2400;shoot(.01)}
assert.equal(packet('b').hoopBoard[0].best,12)
g.sync({id:'a',active:false},t)
assert.deepEqual(packet('b').hoopBoard,[])
console.log('Verified',hoops.length,'hoops,',sampled,'green-zone shots, misses, invalid attempts, duplicates, cooldown, room ranking and departure.')
