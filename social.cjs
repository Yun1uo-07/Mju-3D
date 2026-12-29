// Room-only games. Choices stay on the host until both players have picked.
// All ids are public membership numbers, never browser lookup keys.
const valid=(v,max)=>Number.isInteger(v)&&v>=0&&v<max
const validHouse=n=>valid(n,960)&&n%256<192
function publicStyle(packet){
 return {
   ...(valid(packet.suit,6)&&packet.suit?{suit:packet.suit}:{}),
   ...(validHouse(packet.home)?{home:packet.home}:{})
 }
}
function createSocial(members){
 let nonce=0
 function clear(p){
   if(!p.duel)return
   // Each participant can dismiss the result independently after reveal.
   if(p.duel.result){p.duel=null;return}
   for(const id of p.duel.ids){
     const m=members.get(id)
     if(m)m.duel=null
   }
 }
 function expire(p,now){
   if(p.duel?.end<=now)clear(p)
   if(p.note?.until<=now)p.note=null
 }
 function snapshot(p){
   if(!p)return {}
   const d=p.duel
   return {
     ...(p.note?{note:p.note}:{}),
     ...(d?{duel:{id:d.id,ids:d.ids,end:d.end,
       ...(d.result?{result:d.result,winner:d.winner}:{})}}:{})
   }
 }
 function action(p,op,now){
   const d=p.duel
   if(op.kind==='fold'||op.kind==='reply'){
     if(!d||d.id!==op.id)return '本轮已结束'
     if(op.kind==='fold'){clear(p);return}
     if(d.ids[1]!==p.member||d.result||!valid(op.hand,3))return '无法重复出拳'
     const lead=(d.first-op.hand+3)%3
     d.winner=lead===0?0:d.ids[lead===1?0:1]
     d.result=[d.first,op.hand];d.end=now+20000
     return
   }
   const peer=members.get(op.to)
   if(!peer||peer===p)return '好友已离开'
   if(op.kind==='hello'){
     if(!valid(op.text,5))return '没有这条招呼'
     if(p.nextHello>now)return '稍等一下再打招呼'
     if(op.text===4&&!validHouse(peer.pose.home))return '好友已关闭参观'
     p.nextHello=now+2500
     peer.note={id:++nonce,from:p.member,slot:p.slot,text:op.text,until:now+18000}
     return
   }
   if(!valid(op.hand,3))return '请选择手势'
   if(d&&!d.result||peer.duel&&!peer.duel.result||peer.ride||peer.team?.activity||p.team?.activity||p.ride)
     return '等对方空闲再来一局吧'
   if(p.nextDuel>now)return '等一会再发起'
   clear(p);clear(peer)
   p.nextDuel=now+2500
   p.duel=peer.duel={id:++nonce,first:op.hand,ids:[p.member,peer.member],end:now+25000}
 }
 return {clear,expire,action,snapshot}
}
module.exports={createSocial,publicStyle}
