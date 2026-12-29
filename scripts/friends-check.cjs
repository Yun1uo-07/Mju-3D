const test = require('node:test')
const assert = require('node:assert/strict')
const {createGames} = require('../friends.cjs')
const {places, start, gates} = require('../course.json')

// Same wire requests as the browser, with an explicit room clock.
function room(size = 2) {
  const game = createGames()
  let now = 1_000_000
  const pose = Array.from({length: 7}, (_, i) => ({
    id: (i + 1).toString().padStart(32, '0'), active: true, x: 0, y: 0, z: 0, angle: 0
  }))
  const seq = pose.map(() => 0)
  const ids = []
  const sync = (i, op) => {
    const data = game.sync({...pose[i], op: op && {by: ids[i], ...op}}, now)
    ids[i] = data?.game.me
    return data
  }
  const me = i => sync(i).game
  const advance = ms => now += ms
  function act(i, kind, data = {}, reject = false) {
    const n = ++seq[i]
    const reply = sync(i, {n, kind, ...data}).game
    assert.equal(reply.ack, n)
    assert.equal(Boolean(reply.error), reject, kind + ' ' + reply.error)
    return reply
  }
  function team(a = 0, b = 1) {
    const {id} = act(a, 'invite', {to: me(b).me}).invite
    return act(b, 'accept', {id}).team
  }
  function play(mode, a = 0, b = 1) {
    const {id} = act(a, 'offer', {id: me(a).team.id, mode}).invite
    return act(b, 'accept', {id}).activity
  }
  for (let i = 0; i < size; i++) {
    const data = sync(i)
    assert.equal(data.players.length, i)
    assert.equal(data.now, now)
    assert(!JSON.stringify(data).includes(pose[0].id))
  }
  return {pose, sync, me, advance, act, team, play}
}

test('six seats, crossed requests and duplicate operations, three isolated teams', () => {
  const {sync, me, act, team, play} = room(6)
  assert.equal(sync(6), null)
  const {id} = act(0, 'invite', {to: me(1).me}).invite
  assert.equal(sync(0, {n: 1, kind: 'withdraw', id}).game.invite.id, id)
  const rejected = act(1, 'invite', {to: me(0).me}, true)
  assert.equal(sync(1, {n: 1, kind: 'accept', id}).game.error, rejected.error)
  act(2, 'accept', {id}, true)
  act(0, 'accept', {id}, true)
  const t = act(1, 'accept', {id}).team
  assert.deepEqual(me(0).team, t)
  assert.deepEqual(t.members, [me(0).me, me(1).me])
  const other = team(2, 3)
  team(4, 5)
  const race = play('race')
  const hunt = play('hunt', 2, 3)
  act(4, 'cancel', {id: race.id}, true)
  act(0, 'leave', {id: other.id}, true)
  assert.equal(me(1).activity.id, race.id)
  act(1, 'leave', {id: t.id})
  assert.equal(me(0).team, null)
  assert.equal(me(0).activity, null)
  assert.deepEqual(me(3).activity, hunt)
})

test('decline, withdraw, expire after 30s and reject stale invitations', () => {
  const {act, me, advance} = room()
  const invite = () => act(0, 'invite', {to: me(1).me}).invite
  act(1, 'decline', {id: invite().id})
  assert.equal(me(0).invite, null)
  act(0, 'withdraw', {id: invite().id})
  assert.equal(me(1).invite, null)
  const {id, expires} = invite()
  for (let i = 0; i < 3; i++) { advance(9000); me(0); me(1) }
  assert.equal(advance(3000), expires)
  assert.equal(me(1).invite, null)
  const fresh = invite()
  act(1, 'accept', {id}, true)
  assert.deepEqual(me(0).invite, fresh)
})

test('ten second retention, active departure and independent admission identities', () => {
  const {sync, me, advance, pose, team, play} = room()
  const previous = sync(0)
  team()
  const {id} = play('race')
  advance(9999)
  assert.equal(me(0).activity.id, id)
  advance(2)
  assert.equal(me(0).team, null)
  const newcomer = sync(2)
  assert.equal(newcomer.slot, 2)
  assert.notEqual(newcomer.game.me, previous.players[0].member)
  team(0, 2)
  pose[0].active = false
  sync(0)
  assert.equal(me(2).team, null)
  pose[0].active = true
  assert.notEqual(me(0).me, previous.game.me)
})

test('three distinct places, on foot in range, both partners must contribute', () => {
  const {pose, act, team, play, me} = room()
  team()
  const {id, targets} = play('hunt')
  assert.equal(new Set(targets).size, 3)
  const check = (i, place, reject) => act(i, 'check', {id, place}, reject).activity
  check(0, 'unknown', true)
  pose[0].x = 1199
  check(0, targets[0], true)
  for (const place of targets) {
    const [x, y, z] = places[place]
    Object.assign(pose[0], {x, y, z, bike: true})
    check(0, place, true)
    pose[0].bike = false
    check(0, place)
    assert.deepEqual(check(0, place).found[place], [me(0).me])
  }
  assert(!me(1).activity.result)
  const [x, y, z] = places[targets[0]]
  Object.assign(pose[1], {x, y, z})
  assert(check(1, targets[0]).result)
  assert(me(0).activity.result)
  act(0, 'cancel', {id})
  assert.equal(me(1).activity, null)
})

function race() {
  const r = room()
  r.team()
  const {id} = r.play('race')
  assert.equal(r.act(0, 'ready', {id}).activity.start, 0)
  const start = r.act(1, 'ready', {id}).activity.start
  assert.equal(start, r.advance(0) + 3000)
  r.advance(5000)
  assert.equal(r.me(0).activity.start, start)
  r.me(1)
  return {...r, id}
}
const ideal = gates.map(d => Math.round(d / 5.4 * 1000 - 370))

test('race validation, delayed finish, score by cleared hurdles then points', () => {
  const {act, advance, me, id} = race()
  act(0, 'finish', {id, jumps: ideal}, true)
  advance(7300)
  for (const jumps of [[-1], [0, 1], [9400], [null], 'bad']) act(0, 'finish', {id, jumps}, true)
  const first = act(0, 'finish', {id, jumps: ideal}).activity
  assert(!first.result)
  act(0, 'finish', {id, jumps: []}, true)
  advance(2500)
  const result = act(1, 'finish', {id, jumps: ideal.map(t => t + 150)}).activity.result
  assert.equal(result.winner, me(0).me)
  assert.deepEqual(result.scores.map(s => s.hits), [5, 5])
  assert.equal(result.scores[0].score, 1000)
  assert.deepEqual(me(0).activity.result, result)
})

test('no tie for a single finish, timeout voids heat, equal finishes tie', () => {
  const {act, advance, me, id} = race()
  advance(7300)
  assert(!act(0, 'finish', {id, jumps: []}).activity.result)
  me(1)
  advance(6000)
  me(0); me(1)
  advance(5000)
  assert.equal(me(0).activity, null)
  const r = race()
  r.advance(7400)
  for (let i = 0; i < 2; i++) r.act(i, 'finish', {id: r.id, jumps: []})
  assert.equal(r.me(1).activity.result.winner, 0)
})

test('ride validation, crossing interpolation, per-member best and slot reuse', () => {
  const {act, pose, advance, sync, me} = room()
  const begin = i => {
    Object.assign(pose[i], {bike: true, x: start[0], z: start[1]})
    assert(act(i, 'ride').ride)
  }
  begin(0)
  pose[0].z -= 50
  advance(200)
  assert(!me(0).ride)
  begin(0)
  pose[0].bike = false
  assert(!me(0).ride)
  begin(0)
  assert(!act(0, 'park').ride)
  begin(0)
  for (let j = 1; j <= 8; j++) {
    advance(500)
    pose[0].z -= 4
    pose[0].x = 449
    me(0)
  }
  assert(!me(0).ride)
  assert.deepEqual(me(0).board, [])
  function ride(i, step) {
    begin(i)
    for (let j = 1; j <= 39; j++) {
      advance(step)
      pose[i].z -= 5
      me(1 - i)
      me(i)
    }
    assert(!me(i).ride)
    return me(i).board
  }
  const best = ride(0, 500)
  assert.equal(best[0].ms, 19000)
  assert.deepEqual(ride(0, 600), best)
  assert.deepEqual(ride(1, 480).map(s => s.ms), [18240, 19000])
  assert.deepEqual(ride(0, 450).map(s => s.ms), [17100, 18240])
  pose[0].active = false
  sync(0)
  const newcomer = sync(2)
  assert.equal(newcomer.slot, 1)
  assert(!newcomer.game.board.some(s => s.member === newcomer.game.me))
  assert.deepEqual(room().me(0).board, [])
})

test('more hurdles beat a higher score, cancelled runs cannot affect a rematch', () => {
  const {act, advance, me, play, id} = race()
  advance(7500)
  act(0, 'finish', {id, jumps: ideal.slice(0, 4)})
  const {winner, scores} = act(1, 'finish', {id, jumps: ideal.map(t => t + 220)}).activity.result
  assert(scores[0].score > scores[1].score)
  assert.equal(winner, me(1).me)
  act(1, 'cancel', {id})
  const rematch = play('race')
  act(0, 'ready', {id}, true)
  assert.deepEqual(me(1).activity.ready, [])
  act(0, 'cancel', {id: rematch.id})
  assert.equal(me(1).activity, null)
})

test('room over loopback accepts full precision input, only exposes public seat data', async () => {
  const {createRoom} = require('../room.cjs')
  const {server, urls} = createRoom()
  try {
    await new Promise(resolve => server.once('listening', resolve))
    assert.equal(server.address().address, '127.0.0.1')
    const url = urls()[0]
    async function send(i, op) {
      const body = JSON.stringify({
        id: String(i).padStart(32, '0'), x: 415.5678912345634, y: .14328270942345067, z: 334.8756190934232,
        angle: 1.3176978361877235, jump: .3245574473274579, active: true, bike: false, mascot: false, wave: false, op
      })
      const response = await fetch(url + 'sync', {method: 'POST', body, headers: {
        Origin: new URL(url).origin, 'Content-Type': 'application/json'
      }})
      assert.equal(response.status, 200)
      const packet = await response.json()
      assert(!JSON.stringify(packet).includes('0'.repeat(30)))
      return packet
    }
    const a = await send(1)
    const peer = await send(2)
    const b = await send(2, {by: peer.game.me, n: 1, kind: 'invite', to: a.game.me})
    assert.equal(b.players[0].busy, true)
    assert.equal((await send(3)).game.invite, null)
    const {id} = b.game.invite
    const closed = await send(1, {by: a.game.me, n: 1, kind: 'decline', id})
    assert.equal(closed.players[0].busy, false)
    const jumps = Array.from({length: 13}, (_, j) => j * 740 + .1234567890123456)
    const invalid = await send(1, {by: a.game.me, n: 2, kind: 'finish', id: 123456789, jumps})
    assert.equal(invalid.game.ack, 2)
    assert(invalid.game.error)
  } finally {
    server.close()
  }
})

test('expired retries cannot create a new invitation, riding excludes pending invitations', () => {
  const {act, sync, me, advance, pose} = room()
  const by = me(0).me, to = me(1).me
  act(0, 'invite', {to})
  advance(9000)
  me(1)
  advance(1001)
  const next = sync(0, {n: 1, by, kind: 'invite', to}).game
  assert.notEqual(next.me, by)
  assert.equal(me(1).invite, null)
  act(0, 'invite', {to})
  Object.assign(pose[1], {bike: true, x: start[0], z: start[1]})
  assert(act(1, 'ride').ride)
  assert.equal(me(0).invite, null)
  act(0, 'invite', {to}, true)
  act(1, 'invite', {to: next.me}, true)
})

test('partner can recover final score after a missed poll', () => {
  const {act, advance, me, id} = race()
  advance(7400)
  act(0, 'finish', {id, jumps: ideal})
  const result = act(1, 'finish', {id, jumps: []}).activity.result
  act(1, 'cancel', {id})
  advance(3500)
  assert.deepEqual(me(0).receipt.result, result)
})

test('three concurrent races reserve six separate lanes and released lanes can be reused', () => {
  const {team, play, act} = room(6)
  const heats = [0, 2, 4].map(i => {
    team(i, i + 1)
    return play('race', i, i + 1)
  })
  const lanes = heats.flatMap(h => [h.lane, h.lane + 1])
  assert.deepEqual(lanes.sort((a,b) => a - b), [-2,-1,0,1,2,3])
  act(2, 'cancel', {id: heats[1].id})
  assert.equal(play('race', 2, 3).lane, heats[1].lane)
})

test('last pose at finish is validated before a rider can dismount', () => {
  const {pose, me, act, advance} = room()
  Object.assign(pose[0], {x: start[0], z: start[1], bike: true})
  act(0, 'ride')
  for (let j = 1; j < 38; j++) {
    advance(500)
    pose[0].z -= 5
    me(0); me(1)
  }
  advance(500)
  pose[0].z -= 5
  act(0, 'cross')
  pose[0].bike = false
  assert.equal(me(0).board[0].ms, 19000)
  act(0, 'cross', {}, true)
})

test('lights require two assigned places on foot, sync after a miss, no early replays',()=>{
 const {team,play,act,pose,advance,me}=room()
 team()
 const a=play('lights'),id=a.id
 assert.equal(new Set(a.sites.flat()).size,6)
 const visit=(i,k)=>{
   const [x,y,z]=places[a.sites[k][i]]
   Object.assign(pose[i],{x,y,z})
 }
 const on=(i,round,reject=false)=>act(i,'light',{id,round},reject).activity
 on(1,0,true)
 visit(0,0);visit(1,0)
 pose[0].bike=true;on(0,0,true);pose[0].bike=false
 pose[1].bus=1;on(1,0,true);delete pose[1].bus
 const first=on(0,0).sync
 advance(6000)
 assert.equal(on(0,0).sync,first)
 assert.equal(me(1).activity.lit.length,1)
 advance(6000)
 assert.deepEqual(on(1,0).lit,[a.ids[1]])
 assert.equal(on(0,0).round,1)
 on(0,0,true)
 for(let k=1;k<3;k++){
   visit(0,k);visit(1,k)
   assert.equal(on(1,k).lit.length,1)
   assert.equal(on(0,k).round,k+1)
 }
 const token=me(1).activity.result.token
 assert.ok(token)
 on(0,2,true)
 act(0,'cancel',{id})
 assert.equal(me(1).receipt.result.token,token)
})
test('lights expire without payout, a rematch clears stale results, departure clears the game',()=>{
 const {team,play,act,advance,me,sync,pose}=room()
 team()
 const a=play('lights')
 for(let i=0;i<25;i++){advance(6000);sync(0);sync(1)}
 assert.deepEqual(me(1).activity.result,{success:false})
 act(0,'cancel',{id:a.id})
 const next=play('lights')
 assert.ok(next.id!==a.id)
 assert.equal(me(0).receipt,null)
 act(1,'light',{round:0,id:a.id},true)
 pose[1].active=false;sync(1)
 assert.equal(me(0).team,null)
 assert.equal(me(0).activity,null)
})

function sprintRoom(track='one') {
  const state=room()
  const {pose,me,act}=state
  const invite=act(0,'invite',{to:me(1).me,mode:'sprint',track}).invite
  assert.equal(me(1).activity,null)
  const a=act(1,'accept',{id:invite.id}).activity
  assert.equal(a.track,track)
  const t=require('../sprint.cjs').course(track)
  for (const i of [0,1]) {
    act(i,'ready',{id:a.id},true)
    Object.assign(pose[i],{x:t.x,y:3.54,z:t.z})
    act(i,'ready',{id:a.id})
  }
  assert.equal(a.start,1003000)
  return {...state,a,t}
}

test('sprint invitation needs a real course and two free players, including at acceptance',()=>{
  const {act,me,pose}=room()
  const challenge={mode:'sprint',to:me(1).me,track:'one'}
  act(0,'invite',{...challenge,track:'bogus'},true)
  pose[0].occupied=true
  act(0,'invite',challenge,true)
  pose[0].occupied=false
  const {id}=act(0,'invite',challenge).invite
  pose[1].bike=true
  act(1,'accept',{id},true)
  assert(!me(0).team&&!me(1).invite)
})

test('all three courses use host crossings in travel order, including reverse Z and ties',()=>{
  for(const id of ['one','two','three']){
    const {pose,me,advance,t,a}=sprintRoom(id)
    advance(3000)
    const length=Math.abs(t.end-t.z),dir=Math.sign(t.end-t.z)
    for(let k=1;k<=length+3;k++){
      advance(200)
      for(const i of [0,1]){
        pose[i].z=t.z+dir*Math.min(length,k*(i && id!=='two' ? .96 : 1))
        me(i)
      }
    }
    assert.equal(a.runners[0].ms,length*200)
    assert.equal(a.runners[1].gate,4)
    assert.equal(a.result.tie,id==='two')
    assert.equal(a.result.winner,id==='two'?0:me(0).me)
    assert.deepEqual(me(0).activity.result,me(1).activity.result)
  }
})

test('sprint rejects a false start and a discontinuous jump',()=>{
  const {pose,me,advance,a}=sprintRoom()
  pose[0].z+=1
  me(0)
  advance(3000)
  pose[1].z+=13
  me(1)
  assert.deepEqual(a.runners.map(r=>r.reason),['抢跑','路线中断'])
  assert.equal(a.result.winner,0)
})

test('a missed gate is not credited by a later crossing, and the heat times out',()=>{
  const {pose,me,advance,a}=sprintRoom()
  advance(3000)
  pose[1].y=.24
  me(1)
  for(let i=1;i<=43;i++){
    advance(200)
    pose[0].x=376.5+(i>=9&&i<=13?1.42:0)
    pose[0].z+=1
    me(0);me(1)
  }
  assert.equal(a.runners[0].gate,0)
  for(let i=0;i<17;i++){advance(5000);me(0);me(1)}
  assert.deepEqual(a.runners.map(r=>r.reason),['超时','离开赛道'])
  assert.equal(a.result.winner,0)
})

test('cancel while running releases both, a rematch starts clean and a dropped peer frees the team',()=>{
  const {me,act,advance,a,pose}=sprintRoom()
  advance(3400)
  pose[0].z+=1
  act(0,'cancel',{id:a.id})
  assert(!me(1).activity&&!me(0).receipt)
  const invite=act(1,'offer',{id:me(1).team.id,mode:'sprint',track:'two'}).invite
  const b=act(0,'accept',{id:invite.id}).activity
  assert.notEqual(b.id,a.id)
  assert.equal(b.start,0)
  assert.deepEqual(b.ready,[])
  for(let k=0;k<4;k++){advance(4000);me(0)}
  assert(!me(0).team&&!me(0).activity)
})

function batonRoom() {
  const r=room()
  const {pose,act,me}=r
  const {dx,dz,offset,leg}=require('../course.json').baton
  const set=(i,s)=>{
    const u=i?offset:-offset
    Object.assign(pose[i],{x:places.field[0]+dx*s+dz*u,y:.17,z:places.field[2]+dz*s-dx*u})
  }
  const invite=act(0,'invite',{mode:'baton',to:me(1).me}).invite
  const a=act(1,'accept',{id:invite.id}).activity
  for(const i of [0,1]){
    act(i,'ready',{id:a.id},true)
    set(i,leg*i)
    act(i,'ready',{id:a.id})
  }
  const run=i=>{
    for(let k=1;k<=leg;k++){
      r.advance(200)
      set(i,leg*i+k+.06)
      me(i);me(1-i)
    }
  }
  return {...r,a,set,run}
}
test('baton: host enforces the order, both legs, exchange player and one result receipt',()=>{
  const {a,advance,me,act,run}=batonRoom()
  const id=a.id
  assert.equal(a.start,1003000)
  advance(3000)
  act(1,'handoff',{id},true)
  run(0)
  assert.equal(a.phase,'handoff')
  act(0,'handoff',{id},true)
  act(1,'handoff',{id:id+1},true)
  advance(600)
  act(1,'handoff',{id})
  act(1,'handoff',{id},true)
  assert(!a.result)
  run(1)
  assert(a.result.success&&a.result.token)
  assert(a.result.ms>10500&&a.result.ms<10601)
  act(0,'cancel',{id})
  assert.equal(me(1).receipt.result.token,a.result.token)
})
test('baton: both runners must stay on foot and the second must not leave early',()=>{
  for(const step of ['early','bike','jump','track','tooFar']){
    const {a,pose,set,advance,me,run}=batonRoom()
    advance(3300)
    if(step==='early'){set(1,26);me(1)}
    if(step==='bike'){pose[0].bike=true;me(0)}
    if(step==='jump'){set(0,25);me(0)}
    if(step==='track'){pose[0].x+=5;me(0)}
    if(step==='tooFar'){run(0);advance(400);set(0,27);me(0)}
    assert.equal(a.result.success,false,step)
    assert(!a.result.token)
  }
})
test('baton: expiry and cancellation release the lane',()=>{
  const {a,advance,act,me}=batonRoom()
  for(let n=0;n<13;n++){advance(5000);me(0);me(1)}
  assert.equal(a.result.reason,'接力超时')
  act(0,'cancel',{id:a.id})
  const invite=act(1,'offer',{mode:'baton',id:me(1).team.id}).invite
  const b=act(0,'accept',{id:invite.id}).activity
  assert.equal(b.ids[0],me(1).me)
  act(1,'cancel',{id:b.id})
  assert.equal(me(0).activity,null)
})

test('new characters are allowlisted, old poses keep their original shape',()=>{
  const {pose,sync}=room()
  for(const id of ['egg','mascot','student',null,{},['egg'],'constructor','<invalid>']){
    pose[0].skin=id;sync(0)
    const p=sync(1).players[0]
    assert.equal(p.m,id!=='egg')
    if(id==='egg')assert.equal(p.skin,id)
    else assert.equal(Object.hasOwn(p,'skin'),false)
  }
})
