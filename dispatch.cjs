// Shared single-player and LAN rules. Clients send motion, never fares, seats or totals.
const coachId = 5
const capacity = 6
const kinds = ['shift','board6','exit6','depart','dock','recover6','request6']
const dist = (a,b) => Math.hypot(a.x-b.x,a.z-b.z)

function createDispatch(stops, random=Math.random) {
  let run=null, serial=0
  function drop(member) {
    if (!run) return
    if (member===run.owner) { run=null;return }
    run.seats=run.seats.filter(p=>p.member!==member)
  }
  function aboard(member) {
    return !!run && (run.owner===member || run.seats.some(p=>p.member===member))
  }
  function load(now) {
    const r=run
    r.open=true
    r.car={...stops[r.stop],v:0,d:0,h:0}
    r.since=now
    r.motionAt=now
    r.credit=2
    r.distance=0
    // Campus line stops at each platform. Express skips the next stop
    // only where both stops are on the same leg, never a terminus.
    const hop=r.mode==='express' && r.stop%4!==3?2:1
    r.next=(r.stop+hop)%stops.length
    const distance=dist(stops[r.stop],stops[r.next])
    const rush=random()<.36
    r.order={kind:rush?3:Math.floor(random()*3),count:1+Math.floor(random()*3),
      fare:Math.ceil(distance/65)+3,seconds:rush?Math.ceil(distance/9)+11:0}
    r.seats=r.seats.filter(s=>!s.off)
  }
  function feed(member,car,now) {
    const r=run
    if (!r||r.owner!==member||r.open||!car||car.id!==r.id||car.trip!==r.trip) return
    const {x,y,z,a,v,d,h}=car
    if (![x,y,z,a,v,d,h].every(Number.isFinite)||Math.abs(x)>1250||Math.abs(z)>1250||
        Math.abs(a)>100||y<-.5||y>3||Math.abs(v)>14.1||Math.abs(h)>.6||Math.abs(d)>1e6) return
    const delta=dist(r.car,car)
    const credit=Math.min(36,r.credit+Math.max(0,now-r.motionAt)*.015)
    if (delta>credit+.001) return
    r.credit=credit-delta;r.motionAt=now;r.distance+=delta
    r.car={x,y,z,a,v,d,h}
  }
  function act(member,slot,op,now) {
    const r=run
    if (op.kind==='shift') {
      if (r) return '6 号车已有司机，等停靠时可搭车'
      if (!Number.isInteger(op.stop)||!stops[op.stop]) return '请重新选择站点'
      run={id:++serial,owner:member,slot,stop:op.stop,seats:[],earned:0,served:0,
        style:[0,1,2].includes(op.style)?op.style:0,mode:op.mode==='express'?'express':'local',trip:0,chain:0,last:null}
      load(now)
      return
    }
    if (!r||op.id!==r.id) return '本班已结束'
    if (op.kind==='exit6') {drop(member);return}
    if (op.kind==='request6') {
      const seat=r.seats.find(s=>s.member===member)
      if (!seat||r.open) return '请在行车时预约'
      seat.off=!seat.off
      return
    }
    if (op.trip!==r.trip) return '班次已更新'
    if (op.kind==='board6') {
      if (!r.open||op.stop!==r.stop) return '已发车，等下一站'
      if (aboard(member)) return '你已在车上'
      if (r.seats.length+r.order.count>=capacity) return '满座了，下一站再试'
      r.seats.push({member,slot,off:false})
      return
    }
    if (r.owner!==member) return '只有司机可以操作'
    if (op.kind==='depart') {
      if (!r.open) return '已经发车'
      r.open=false;r.since=now;r.motionAt=now
      // Reserve enough physical seats for friends who stayed on board.
      r.order.count=Math.min(r.order.count,capacity-r.seats.length)
      return
    }
    if (op.kind==='recover6') {
      if (r.open) return
      r.chain=0;r.open=true;r.car={...stops[r.stop],v:0,d:0,h:0}
      r.distance=0;r.credit=2;r.motionAt=now;r.since=now
      return
    }
    if (op.kind==='dock') {
      const goal=stops[r.next]
      if (r.open||dist(r.car,goal)>8.5||Math.abs(r.car.v)>.65) return '请在站点内停稳'
      if (r.distance<dist(stops[r.stop],goal)-9||now-r.since<r.distance/15*1000-200)
        return '行程未完成，请稍候或返回上站'
      const {count,fare,seconds}=r.order
      const timely=!!seconds&&now-r.since<=seconds*1000
      r.trip++;r.chain++;r.served+=count
      const bonus=(timely?6:0)+(r.chain%3===0?10:0)
      const coins=count*fare+bonus
      r.earned+=coins;r.last={count,bonus,coins}
      r.stop=r.next
      load(now)
      r.order.count=Math.min(r.order.count,capacity-r.seats.length)
      return
    }
    return '未知班车操作'
  }
  function view() {
    if(!run)return null
    const {credit,motionAt,distance,...data}=run
    return {...data,seats:data.seats.map(s=>({...s})),order:{...data.order}}
  }
  return {view,feed,act,drop,aboard}
}
module.exports={createDispatch,coachId,kinds}
