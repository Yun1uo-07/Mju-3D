const {createSocial,publicStyle}=require('./social.cjs')
const {randomUUID}=require('node:crypto')
const baton=require('./baton.cjs')
const fast=mode=>mode==='sprint'||mode==='baton'
const sprint=require('./sprint.cjs')
const courts=require('./courts.cjs')
const {createDispatch,kinds,coachId}=require('./dispatch.cjs')
const docks=require('./runtime/docks.json')
const {places, gates, ride, start} = require('./course.json')

const retention = 10000
const finishMs = 50000 / 5.4
const slots = [1, 2, 3, 4, 5, 6]

function scoreRace(member, jumps) {
  // At most one jump in progress. Allow for rounding to whole milliseconds.
  if (!Array.isArray(jumps) || jumps.length > 13) return null
  let previous = -Infinity
  for (const ms of jumps) {
    if (!Number.isFinite(ms) || ms < 0 || ms > finishMs || ms - previous < 739) return null
    previous = ms
  }
  let hits = 0, score = 0
  for (const gate of gates) {
    const elapsed = gate / 5.4
    const jump = jumps.findLast(ms => ms <= elapsed * 1000)
    if (jump === undefined) continue
    const t = elapsed - jump / 1000
    const height = Math.max(0, 3.92 * t - 5.3 * t * t)
    if (height < .46) continue
    hits++
    const u = Math.min(1, (height - .46) / (.723 - .46))
    score += Math.round(100 + 100 * u * u * (3 - 2 * u))
  }
  return {member, hits, score}
}

function finishRace(team, member, jumps, now) {
  const race = team.activity
  if (!race.start || now - race.start < finishMs) return '还没到终点'
  if (team.scores.has(member)) return '已提交过成绩'
  const run = scoreRace(member, jumps)
  if (!run) return '起跳时间无效'
  team.scores.set(member, run)
  if (team.scores.size === 2) {
    const scores = team.members.map(id => team.scores.get(id))
    const [a, b] = scores
    const lead = a.hits - b.hits || a.score - b.score
    race.result = {scores, winner: lead > 0 ? a.member : lead < 0 ? b.member : 0}
  }
}

// The two partners get disjoint beacons. Use server time for both windows.
function expireLights(a, now) {
  if (a?.mode !== 'lights' || a.result) return
  if (now >= a.until) a.result = {success:false}
  else if (a.sync && now >= a.sync) { a.lit = []; a.sync = 0 }
}
function light(a, pose, op, now) {
  const i = a.ids.indexOf(pose.member)
  if (i < 0 || op.round !== a.round) return '已切换到下一组灯'
  const [x,y,z] = places[a.sites[a.round][i]]
  if (pose.b || pose.bus != null || !(Math.hypot(x-pose.x,y-pose.y,z-pose.z) <= 8)) return '步行至灯位 8 米内再点亮'
  if (a.lit.includes(pose.member)) return
  a.lit.push(pose.member)
  if (a.lit.length === 1) a.sync = Math.min(a.until,now+12000)
  else {
    a.sync = 0
    a.lit = []
    if (++a.round === a.sites.length) a.result = {success:true,token:randomUUID()}
  }
}

function checkPlace(hunt, pose, place) {
  if (!hunt.targets.includes(place)) return '这里不是本轮目标'
  const [x, y, z] = places[place]
  if (pose.b || Math.hypot(pose.x - x, pose.y - y, pose.z - z) > 8) return '请下车步行到目标附近打卡'
  const visitors = hunt.found[place] ??= []
  if (!visitors.includes(pose.member)) visitors.push(pose.member)
  if (hunt.targets.every(p => hunt.found[p]) && new Set(Object.values(hunt.found).flat()).size === 2)
    hunt.result = {}
}

function createGames() {
  // Private lookup keys never enter poses, invitations, results or the board.
  const clients = new Map()
  const dispatch=createDispatch(docks)
  const members = new Map()
  const social=createSocial(members)
  const records = new Map()
  let serial = 0

  function clearInvite(invite) {
    members.get(invite.from).invite = members.get(invite.to).invite = null
  }

  function leave(player) {
    if (player.invite) clearInvite(player.invite)
    if (player.team) for (const id of player.team.members) members.get(id).team = null
  }

  function remove(key, player) {
    social.clear(player)
    dispatch.drop(player.member)
    leave(player)
    clients.delete(key)
    members.delete(player.member)
  }

  function expire(now) {
    for (const [key, player] of clients) {
      if (now - player.last > retention) {
        remove(key, player)
        continue
      }
      social.expire(player,now)
      if (player.invite && now >= player.invite.expires) clearInvite(player.invite)
      const activity = player.team?.activity
      expireLights(activity,now)
      sprint.expire(activity,now)
      baton.expire(activity,now)
      if (activity?.mode === 'race' && activity.start && !activity.result &&
          now - activity.start > finishMs + retention) player.team.activity = null
    }
  }

  function respond(player, op, now) {
    const invite = player.invite
    if (!invite || invite.id !== op.id ||
        player.member !== (op.kind === 'withdraw' ? invite.from : invite.to)) return '邀请已失效'
    clearInvite(invite)
    if (op.kind !== 'accept') return
    const {from, to, mode} = invite
    if (fast(mode) && [from,to].some(m=>{
      const p=members.get(m)
      return p.pose.b||p.pose.bus!=null||p.occupied||p.ride||dispatch.aboard(m)
    })) return '双方空闲步行时才能约赛'
    if (mode === 'team'||(fast(mode)&&!player.team)) {
      player.team = members.get(from).team = {id: ++serial, members: [from, to], activity: null}
      if(mode==='team')return
    }
    const activity = {id: ++serial, mode, ready: [], start: 0}
    if(mode==='sprint')sprint.begin(player.team,activity,invite.track,now)
    else if(mode==='baton')baton.begin(player.team,activity,from,to,now)
    else if (mode === 'lights') {
      const pool = Object.keys(places)
      const pick = () => pool.splice(Math.floor(Math.random()*pool.length),1)[0]
      Object.assign(activity, {start:now,until:now+150000,ids:player.team.members.slice(),
        sites:Array.from({length:3},()=>[pick(),pick()]),round:0,lit:[],sync:0})
    } else if (mode === 'hunt') {
      const pool = Object.keys(places)
      activity.targets = Array.from({length: 3}, () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0])
      activity.found = {}
      activity.start = now
    } else {
      // Relative lane indices on the straight. No more than three pairs per room.
      const used = new Set([...members.values()].map(p => p.team?.activity)
        .filter(a => a?.mode === 'race' && !a.result).map(a => a.lane))
      activity.lane = [0, -2, 2].find(lane => !used.has(lane))
      player.team.scores = new Map()
    }
    player.team.receipt = null
    player.team.activity = activity
  }

  function operate(player, op, now, crossed) {
    const {team, member, pose} = player
    const {kind, id} = op
    if (['hello','duel','reply','fold'].includes(kind))return social.action(player,op,now)
    if (kinds.includes(kind)) {
      if ((kind==='shift'||kind==='board6')&&(player.ride||player.invite||team?.activity||pose.b||pose.bus!=null))
        return '请先下车，结束比赛或处理邀请'
      return dispatch.act(member,player.slot,op,now)
    }
    if (dispatch.aboard(member)&&!['leave','decline','withdraw'].includes(kind)) return '请先结束乘车'
    if (kind === 'shoot') {
      if (player.ride||team?.activity) return '请先结束当前挑战'
      return courts.play(player,op,now)
    }
    if (kind === 'ride') {
      player.ride = null
      if (!pose.b || Math.abs(pose.y) > 2 || Math.hypot(pose.x - start[0], pose.z - start[1]) > 5)
        return '请骑车从东侧路起点出发'
      if (team?.activity?.mode === 'baton') return '请先结束双人接力'
      if (team?.activity?.mode === 'sprint') return '请先结束连廊约赛'
      if (team?.activity?.mode === 'race') return '请先结束跨栏'
      if (team?.activity?.mode === 'lights') return '请先结束点灯'
      if (player.invite) clearInvite(player.invite)
      player.ride = {start: now, gate: 0, slack: 2.5}
      return
    }
    if (kind === 'cross') return crossed ? '' : '房间未核对到完整路线，仅保留本机成绩'
    if (kind === 'park') {
      player.ride = null
      return
    }
    if (kind === 'accept' || kind === 'decline' || kind === 'withdraw') return respond(player, op, now)
    if (kind === 'invite' || kind === 'offer') {
      if (player.invite) return '请先处理已有邀请'
      let other, mode
      if (kind === 'invite') {
        other = members.get(op.to)
        if (team || !other || player === other || other.team || other.invite) return '双方都空闲时才能组队'
        mode = fast(op.mode)?op.mode:'team'
      } else {
        if (!team || team.id !== id || team.activity) return '请先结束当前活动或重新组队'
        mode = op.mode
        if (!['hunt','race','lights','sprint','baton'].includes(mode)) return '未知活动'
        other = members.get(team.members.find(m => m !== member))
      }
      if(fast(mode)){
        if(mode==='sprint'&&!sprint.course(op.track))return '赛道不存在'
        if([player,other].some(p=>p.occupied||p.pose.b||p.pose.bus!=null))return '双方空闲步行时才能约赛'
      }
      if (dispatch.aboard(other.member)) return '同学正在车上'
      if (player.ride || other.ride) return '骑行计时结束后再邀请'
      player.invite = other.invite = {id: ++serial, from: member, to: other.member, mode, ...(mode==='sprint'?{track:op.track}:{}), expires: now + 30000}
      return
    }
    if (kind === 'leave' && team && team.id === id) return leave(player)
    const activity = team?.activity
    if (!activity || activity.id !== id) return '队伍或活动已变更'
    if (kind === 'cancel') {
      // A teammate who missed the final poll can still read the last score.
      if (activity.result) team.receipt = activity
      team.activity = null
      return
    }
    if (activity.result) return '本轮活动已结束'
    if (activity.mode==='baton'&&kind==='ready')return baton.ready(team,pose,now)
    if (activity.mode==='baton'&&kind==='handoff')return baton.pass(team,pose,now)
    if (activity.mode === 'sprint' && kind === 'ready')return sprint.ready(team,pose,now)
    if (activity.mode === 'lights' && kind === 'light') return light(activity,pose,op,now)
    if (activity.mode === 'hunt' && kind === 'check') return checkPlace(activity, pose, op.place)
    if (activity.mode === 'race') {
      if (kind === 'ready') {
        if (!activity.ready.includes(member)) activity.ready.push(member)
        if (!activity.start && activity.ready.length === 2) activity.start = now + 3000
        return
      }
      if (kind === 'finish') return finishRace(team, member, op.jumps, now)
    }
    return '当前活动不支持此操作'
  }

  function progress(player, pose, now) {
    const run = player.ride, prev = player.pose, dt = now - player.last
    const distance = Math.hypot(pose.x - prev.x, pose.y - prev.y, pose.z - prev.z)
    // Share jitter allowance across packets so repeated short steps cannot outrun boost.
    run.slack = Math.min(2.5, run.slack + dt * .013 - distance)
    if (!pose.b || dt < 0 || distance > 24 || run.slack < 0 || Math.abs(pose.y) > 2 ||
        Math.abs(pose.x - start[0]) > 9 || pose.z > start[1] + 6) {
      player.ride = null
      return
    }
    const [, x, z] = ride[run.gate]
    if (prev.z <= z || pose.z > z) return
    const fraction = (prev.z - z) / (prev.z - pose.z)
    const crossing = prev.x + (pose.x - prev.x) * fraction
    if (Math.abs(crossing - x) >= 2.4) {
      player.ride = null
      return
    }
    if (++run.gate < ride.length) return
    player.ride = null
    const ms = Math.round(player.last + dt * fraction - run.start)
    const {member, slot} = player
    if (!records.has(member) || records.get(member).ms > ms) records.set(member, {member, slot, ms})
    return true
  }

  function sync(s, now = Date.now()) {
    expire(now)
    let player = clients.get(s.id)
    if (!s.active) {
      if (player) remove(s.id, player)
      player = null
    } else {
      if (!player) {
        const used = new Set([...members.values()].map(p => p.slot))
        const slot = slots.find(s => !used.has(s))
        if (!slot) return null
        player = {slot, member: ++serial, ack: 0, error: '', team: null, invite: null, ride: null}
        clients.set(s.id, player)
        members.set(player.member, player)
      }
      const pose = {
        slot: player.slot, member: player.member, x: s.x, y: s.y, z: s.z, a: s.angle,
        j: !s.bike && Number.isFinite(s.jump) ? Math.min(1.2, Math.max(0, s.jump)) : 0,
        ...(Number.isInteger(s.bus)&&s.bus>=0&&s.bus<5?{bus:s.bus}:{}),
        ...(s.bike&&Number.isInteger(s.paint)&&s.paint>0&&s.paint<5?{paint:s.paint}:{}),
        ...(s.skin==='egg'?{skin:'egg'}:{}),
        ...publicStyle(s),m: s.skin!=='egg', w: !!s.wave, b: !!s.bike
      }
      dispatch.feed(player.member,s.coach,now)
      const op = s.op
      const fresh = op?.by === player.member && Number.isSafeInteger(op?.n) && op.n > player.ack
      const crossed = player.ride && !(fresh && (op.kind === 'park' || op.kind === 'ride')) &&
        progress(player, pose, now)
      player.occupied=!!s.occupied
      sprint.sample(player.team,pose,now)
      baton.sample(player.team,pose,now)
      player.pose = pose
      player.last = now
      if (fresh) {
        player.ack = op.n
        player.error = operate(player, op, now, crossed) || ''
      }
    }
    const service=dispatch.view()
    const players = [...members.values()].filter(p => p !== player).map(p => {
      const on=dispatch.aboard(p.member)
      return {...p.pose,...(p.shot&&now-p.shot.at<3000?{shot:p.shot}:{}),...(on?{bus:coachId,x:service.car.x,y:service.car.y,z:service.car.z,b:false}:{}),
        busy: !!(on || p.team || p.invite || p.ride)}
    })
    const team = player?.team
    const game = {
      ...social.snapshot(player),service,
      ...(player?.shot?{shot:player.shot,hoops:player.hoops}:{}),
      hoopBoard:[...members.values()].filter(m=>m.hoops?.games).map(m=>({slot:m.slot,best:m.hoops.best})).sort((a,b)=>b.best-a.best),
      me: player?.member ?? 0, ack: player?.ack ?? 0, error: player?.error ?? '',
      team: team ? {id: team.id, members: team.members} : null,
      invite: player?.invite ?? null, receipt: team?.receipt ?? null, activity: team?.activity ?? null,
      board: [...records.values()].sort((a, b) => a.ms - b.ms), ride: !!player?.ride
    }
    return {slot: player?.slot ?? 0, players, now, game}
  }
  return {sync}
}

module.exports = {createGames}
