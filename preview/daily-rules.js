import {draw} from './encounters.js'

// A route and an anchor may share the same name (gallery, boardwalk,
// mingda). Their two characters must not share gifts or pending favours.
export const contactKey=person=>person.id||'walk'+person.key

export const goods=[
 {name:'冰柠茶',price:4,tip:'90 秒内自由奔跑提速 20%',use:'喝一杯'},
 {name:'红豆包',price:5,tip:'下次亲自送件 +9 币',use:'吃一个'},
 {name:'校园明信片',price:3,tip:'和同学聊天时可以送给对方',use:''}
]
export const shifts=[
 ['小满','早班','刚烤好的红豆包，带一个去上课吧。'],
 ['小舟','午班','从球场回来？冷柜里的柠檬茶刚补满。'],
 ['阿宁','晚班','给明天的自己留张明信片吧。']
]
export const duty=hour=>hour<6||hour>=22?2:hour<14?0:1
export const stories=[
 ['gate','迎新路标','路线卡','新生快到了，帮我拾回草坪上的三张路线卡吧。','赶上了！这下每个路口都有人带路了。'],
 ['furong','广场开场前','节目单','风把节目单吹散了，一起在广场找找吧。','拿到节目单了。等会儿给你留个好位置。'],
 ['gallery','廊下画展','画签','布展时有三张画签掉了，帮我找齐再挂画吧。','最后一幅画也有名字了，谢谢你。'],
 ['clock','红瓦的底片','照片','我的照片夹散开了，钟楼边有三张照片。','这张红屋顶拍得最好，送你留念！'],
 ['boxue','书里的秋天','书签','昨天压的叶子书签掉了三张，应该在馆前。','还好没有淋湿，夹在这本诗集里吧。'],
 ['boardwalk','水岸调色盘','色卡','画河水用的三张色卡找不着了，陪我找找吧。','对，就是这种绿。可以继续画了！'],
 ['field','最后一棒','号码布','接力队缺三块号码布，应该落在场边了。','队员都领到了，等会儿看我们跑最后一棒！'],
 ['04047','食堂限定','餐券','给室友留的三张餐券落在门口了。','刚好够换三份点心，下次一起吃吧。'],
 ['mingda','远方来信','邮票','今晚要寄信，能帮我捡回门口的邮票吗？','信封贴好了，等回信时来找我！']
]
export function readDaily(raw={}){
 const n=(x,max=1e9)=>Number.isSafeInteger(x)&&x>=0&&x<=max?x:0
 const src=raw||{}
 const valid=Number.isInteger(src.quest?.id)&&!!stories[src.quest.id]
 const people={}
 for(const [key,v] of Object.entries(src.friends||{})){
   if(!/^[a-z0-9]{1,25}$/i.test(key)||!n(v?.level))continue
   people[key]={level:n(v.level),stamp:n(v.stamp,1e14),gift:n(v.gift,2)}
 }
 return {bag:goods.map((_,i)=>n(src.bag?.[i],9)),sample:!!src.sample,
   bonus:!!src.bonus,boost:n(src.boost,1e14),friends:people,helped:n(src.helped),
   last:n(src.last,1e14),prev:Number.isInteger(src.prev)&&stories[src.prev]?src.prev:-1,
   quest:valid?{id:src.quest.id,bits:n(src.quest.bits,7)}:null}
}
export const contacts=d=>Object.keys(d.friends).length
export const price=(d,i)=>goods[i].price-Number(contacts(d)>=3)
export function buy(p,i,sample=false){
 const d=p.daily
 if(!Number.isInteger(i)||!goods[i]||d.bag[i]>=9||sample&&(d.sample||i!==1))return false
 const amount=sample?0:price(d,i)
 if(p.balance<amount)return false
 p.balance-=amount;d.bag[i]++
 if(sample)d.sample=true
 return true
}
export function consume(d,i,now){
 if(!d.bag[i]||i===0&&d.boost>now||i===1&&d.bonus)return false
 if(i===0)d.boost=now+90000
 else if(i===1)d.bonus=true
 else return false
 d.bag[i]--;return true
}
export function deliveryBonus(d,skipped){
 if(!d.bonus||skipped)return 0
 d.bonus=false;return 9
}
export const giftWait=(d,key,now)=>Math.max(0,(d.friends[key]?.stamp||0)+1440000-now)
export function give(d,key,i,now){
 if(!goods[i]||!d.bag[i]||giftWait(d,key,now)>0)return false
 d.bag[i]--;d.friends[key]={level:(d.friends[key]?.level||0)+1,stamp:now,gift:i}
 return true
}
export const cooldown=(d,now)=>Math.max(0,Math.ceil((d.last+240000-now)/1000))
export function offer(p,clock){
 const d=p.daily
 if(d.quest)return d.quest.id
 const id=Math.floor(draw(p.salt,clock.seed,'daily',clock.shift,d.helped)*stories.length)
 return d.prev===id?(id+1)%stories.length:id
}
export const questReward=d=>d.helped%3===2?24:12
export function finish(p,now){
 const d=p.daily
 if(d.quest?.bits!==7)return 0
 const amount=questReward(d)
 d.last=now;d.prev=d.quest.id;d.quest=null;d.helped++
 p.balance+=amount;return amount
}
