import {draw} from './encounters.js'

// Fictional snacks, prices and counter shifts. Each campus day is 24 real minutes.
export const dishes=[
 ['拌面','扁肉','豆浆'],['鸡排饭','卤蛋','酸梅汤'],
 ['鱼丸汤','芋饼','花生汤'],['炒粉','肉燕','茉莉茶']
]
export const halls=['04044','04045','04046','04047']
export const prices=[5,3,2]
export const timeBand=hour=>hour<6||hour>=21?'宵夜':hour<10?'早餐':hour<14?'午餐':hour<17?'下午茶':'晚餐'
export function weatherAt(clock){
 const part=Math.floor(clock.seconds/120)
 const cycle=Math.floor(part/6)
 const index=part%6
 const shower=1+Math.floor(draw(clock.seed,cycle,'squall')*4)
 return index===shower?'rain':Math.abs(index-shower)===1?'cloud':'sun'
}
export function lunchBreak(clock,n){
 const hour=clock.hour
 if(hour!==8&&hour!==11&&hour!==12&&hour!==17&&hour!==18)return -1
 const day=Math.floor((clock.seconds+480)/1440)
 const band=hour<10?0:hour<15?1:2
 const group=(day+band+clock.seed)%3
 // Rotate groups through different halls, leaving the other streets alive.
 const rank=(n+day)%14
 return rank<12&&rank%3===group?(rank+band+day)%4:-1
}
export function readOutings(source){
 const n=(v,max=1e9)=>Number.isSafeInteger(v)&&v>=0&&v<=max?v:0
 return {
   tastes:n(source?.tastes,15),shared:n(source?.shared),shifts:n(source?.shifts),
   best:n(source?.best,3),snacks:n(source?.snacks),last:n(source?.last,1e14),
   pal:typeof source?.pal==='string'?source.pal:'',
   meals:Object.fromEntries(Object.entries(source?.meals||{}).filter(([key,v])=>/^[a-z0-9]{1,25}$/.test(key)&&n(v)))
 }
}
export const favorite=(i,hall)=>(i+hall)%3
export const countHalls=mask=>halls.reduce((n,_,i)=>n+((mask>>i)&1),0)
export function eat(p,hall,item,guest=null){
 const state=p.outings
 if(!Number.isInteger(hall)||!Number.isInteger(item)||!dishes[hall]?.[item])return
 const cost=prices[item]*(guest?2:1)
 if(p.balance<cost)return
 const discovered=!(state.tastes&(1<<hall))
 const likes=!!guest&&favorite(guest.i,hall)===item
 let reward=0
 if(guest){
   state.meals[guest.key]=(state.meals[guest.key]||0)+1
   state.shared++
   if(likes)reward=prices[item] // A friend splits the bill for their favourite dish.
 }
 state.snacks++
 state.tastes|=1<<hall
 const complete=discovered&&state.tastes===15
 if(complete)reward+=18
 p.balance+=reward-cost
 return {cost,reward,likes,complete,discovered}
}

export function ticket(seed,hall,shift,round){
 return Array.from({length:round+2},(_,i)=>Math.floor(draw(seed,'cook',hall,shift,round,i)*3))
}
export const breakLeft=(s,now)=>Math.max(0,Math.ceil((s.last+60000-now)/1000))
export function begin(p,hall,now){
 const s=p.outings
 if(!Number.isInteger(hall)||!dishes[hall]||breakLeft(s,now))return
 return {hall,shift:s.shifts,round:0,good:0,assisted:0,step:0,review:false,done:false,phase:'show'}
}
export function turn(p,game,input,now){
 const s=p.outings
 if(!game||game.done||game.shift!==s.shifts||breakLeft(s,now))return
 if(game.phase==='show'){
   if(input!=='start')return
   game.phase='serve'
   return 'start'
 }
 if(input==='review'){
   game.review=true;game.phase='show'
   return 'review'
 }
 if(!Number.isInteger(input)||input<0||input>2)return
 const list=ticket(p.salt,game.hall,s.shifts,game.round)
 const hit=input===list[game.step]
 if(hit&&++game.step<list.length)return 'ok'
 if(hit){if(game.review)game.assisted++;else game.good++}
 game.step=0;game.review=false;game.phase='show'
 if(++game.round<3)return hit?'served':'miss'
 game.done=true
 s.shifts++;s.last=now;s.best=Math.max(s.best,game.good)
 game.pay=game.good*4+game.assisted*2+(game.good===3?6:0)
 p.balance+=game.pay
 return 'paid'
}
