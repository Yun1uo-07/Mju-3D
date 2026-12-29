import {draw} from './encounters.js'

// Personal keepsakes use the existing save, including pre-0.14 gifts and meals.
export const outfits=[
 ['原装',0,0xb4bdbe,0x24363a,0x353d48],
 ['海风蓝',0,0x408bb4,0xf6ddab,0x233c56],
 ['橘子汽水',12,0xf17940,0x344458,0x51444b],
 ['青芝绿',22,0x238269,0xe6ba70,0x243c40],
 ['芙蓉紫',32,0x9766c1,0xffcccc,0x372f4c],
 ['星夜限定',0,0x283b68,0xffcf56,0x222336]
]
export const palettes=[
 ['春日青芝',0,0x70b3a2,0x214f57,0xd8e5d8],
 ['杏子黄昏',14,0xe99368,0x8f4543,0xf7dcc1],
 ['林间夜读',24,0x6e92bd,0x253659,0xa5bdcc],
 ['芙蓉花季',36,0xd48fa3,0x724062,0xefd4d6]
]
export const keepsakes=['琴叶榕','小白车模','阅读角']
export const ranks=['初识','熟人','好友','挚友']
const thresholds=[0,3,8,16]
export const rank=points=>thresholds.findLastIndex(t=>points>=t)
export const score=(p,key)=>Math.min(16,(p.daily.friends[key]?.level||0)*3+(p.outings.meals[key]||0)*2+(p.commons.bonds[key]?.points||0))
export const socialDay=1440000
export const breakTime=300000
export const canChat=(p,key,now)=>now>=(p.commons.bonds[key]?.next||0)
export function bond(p,key,why,now=Date.now()){
 const points={talk:1,listen:2,errand:3,date:4,club:4,find:3}[why]
 if(!points||why==='talk'&&!canChat(p,key,now))return 0
 const record=p.commons.bonds[key]??={points:0,next:0}
 if(why==='talk')record.next=now+socialDay
 const n=score(p,key)
 record.points=Math.min(16,record.points+points)
 return score(p,key)-n
}
export function readCommons(o){
 const int=(v,max=1e14)=>Number.isSafeInteger(v)&&v>=0&&v<=max?v:0
 const owned=(items,v)=>items.map((_,i)=>i).filter(i=>i===0||Array.isArray(v)&&v.includes(i))
 const themes=owned(palettes,o?.themes),wear=owned(outfits,o?.wear)
 const bonds={}
 for(const [key,v] of Object.entries(o?.bonds||{})){
   if(/^[a-z0-9]{1,25}$/.test(key))bonds[key]={points:int(v?.points,16),next:int(v?.next)}
 }
 return {themes,wear,theme:themes.includes(o?.theme)?o.theme:0,outfit:wear.includes(o?.outfit)?o.outfit:0,
   extra:int(o?.extra,3),lamp:o?.lamp!==false,ornament:int(o?.ornament,2),rest:int(o?.rest),bonds,
   win:int(o?.win),stickers:int(o?.stickers,7),last:int(o?.last)}
}
export function acquire(p,type,id,friend=false){
 const s=p.commons,cloth=type==='outfit'
 const list=cloth?outfits:palettes,owned=cloth?s.wear:s.themes
 if(!['theme','outfit'].includes(type)||!Number.isInteger(id)||!list[id])return false
 if(!owned.includes(id)){
   const cost=list[id][1]
   if(p.balance<cost||cloth&&id===5&&!friend)return false
   p.balance-=cost
   owned.push(id);owned.sort((a,b)=>a-b)
 }
 s[type]=id
 return true
}
export function rest(p,now){
 if(p.commons.rest>now||p.daily.boost>now)return false
 p.daily.boost=now+90000
 p.commons.rest=now+breakTime
 return true
}
// A public snapshot contains decor IDs only. Guests cannot read the local profile.
export const decor=s=>s.theme+4*s.ornament+12*Number(s.lamp)+24*s.stickers+256*(s.extra||0)
export const unpack=n=>({theme:n%4,ornament:Math.floor(n%256/4)%3,lamp:!!(Math.floor(n%256/12)%2),stickers:Math.floor(n%256/24),extra:Math.floor(n/256)})
export const scenes=[
 ['旧书漂流','四对书签混在了一起，翻出相同的一对。','漂流书签'],
 ['镜头里的闽大','光点滑到金色区域时按快门，拍到三张。','摄影奖章'],
 ['今天不丢错','把六件物品放进对应的桶，分对五件就过关。','绿叶徽章']
]
export const waste=[['旧报纸',0],['空易拉罐',0],['玻璃瓶',0],['果皮',1],['剩饭',1],['菜叶',1],['过期药片',2],['废荧光灯管',2],['废纽扣电池',2]]
export const bins=['可回收','厨余','有害']
export const period=180000
// Paired with the personal seed so refreshing cannot reroll a reward.
// Choose from disjoint neighbouring groups, with a random order per player.
export function popUp(p,now){
 const id=Math.floor(now/period)
 const perm=(n,k)=>Array.from({length:n},(_,i)=>i).sort((a,b)=>draw(p.salt,k,a)-draw(p.salt,k,b))
 const kind=perm(3,'fair')[id%3]
 const place=perm(9,'spot')[id%3*3+Math.floor(draw(p.salt,'event',id)*3)]
 return {id,kind,place,until:(id+1)*period,done:p.commons.last>=id}
}
export function round(p,event){
 const size=event.kind===0?8:9
 const pick=i=>draw(p.salt,event.id,'play',i)
 const list=Array.from({length:size},(_,i)=>i).sort((a,b)=>pick(a)-pick(b))
 return {event,items:event.kind===0?list.map(n=>n%4):list.slice(0,6),
   opened:[],pairs:[],attempts:0,hits:0,done:false,win:false}
}
export function shutter(t){return .5-.5*Math.cos(Math.max(0,t)*Math.PI/1400)}
export function play(g,v){
 if(g.done)return
 if(g.event.kind===0){
   if(!Number.isInteger(v)||v<0||v>7||g.pairs.includes(v))return
   if(g.opened.length===2)g.opened=[]
   if(g.opened.includes(v))return
   g.opened.push(v)
   if(g.opened.length!==2)return
   g.attempts++
   if(g.items[g.opened[0]]===g.items[v]){
     g.pairs.push(...g.opened);g.opened=[];g.hits++
   }
   g.done=g.attempts>=10||g.hits===4
   g.win=g.hits===4
 }else if(g.event.kind===1){
   if(!Number.isFinite(v)||v<0||v>1)return
   if(Math.abs(v-.5)<=.17)g.hits++
   g.done=++g.attempts===6||g.hits===3
   g.win=g.hits===3
 }else{
   if(!Number.isInteger(v)||!bins[v])return
   if(waste[g.items[g.attempts]][1]===v)g.hits++
   g.done=++g.attempts===6;g.win=g.done&&g.hits>=5
 }
}
export function collect(p,g,key,now){
 const e=g.event
 if(!g.done||!g.win||p.commons.last>=e.id||now>=e.until)return false
 p.commons.last=e.id;p.commons.win++
 p.commons.stickers|=1<<e.kind
 p.balance+=12
 return {added:bond(p,key,'club',now)}
}
