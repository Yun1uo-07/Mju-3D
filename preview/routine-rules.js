import {bond} from './commons-rules.js'
import {draw} from './encounters.js'

// Fictional timetables. Each stop refers to a surveyed pedestrian strip.
// The stretches between distant stops are simulated out of sight.
export const regulars=['pool','lotus','library','lane']
const sites={
  dorm:['立德二号楼旁','pic302'],mingda:['明达社区','mingda'],cafe:['第四食堂','04047'],
  gallery:['风雨连廊','gallery'],stairs:['教学楼侧道','gallery'],lane:['致强场边','field'],
  library:['图书馆前','boxue'],boardwalk:['群芳栈道','boardwalk'],garden:['林荫路','teachingWalk'],
  flag:['芙蓉广场','furong'],pool:['喷泉水渠旁','furong'],lotus:['芙蓉广场','furong']
}
const stories=[
 ['歇息','明天再约。'],
 ['出门','早呀，我正要出门。今天想早点到，坐个靠窗的位置。'],
 ['去上课','第一节课快开始了，带好笔记本了吗？'],
 ['课间','下课啦，出来透口气。'],
 ['去吃饭','要不要一起去吃点东西？人多的时候我习惯先找座位。'],
 ['散步','这一段很适合慢慢走，顺便聊聊刚才的课。'],
 ['去运动','我在热身，待会儿去操场跑两圈。'],
 ['晚自习','趁闭馆前，去把今天借的书看完。'],
 ['回宿舍','准备回去啦。明天早八，可不能再熬夜了。']
]
export function schedule(key,clock){
 const i=regulars.indexOf(key)
 if(i<0)return null
 const minute=(Math.floor(clock.seconds)+480)%1440
 const day=Math.floor((clock.seconds+480)/1440)
 const offset=[0,9,-12,20][i],home=i%2?'mingda':'dorm',study=i%2?'stairs':'gallery'
 const outing=['pool','lotus','boardwalk','garden'][i]
 const practice=draw(clock.seed,key,'sports',day)>.46||key==='lane'
 const slots=[
   [0,0,home],[398,1,home],[461,2,study],[550,3,outing],[584,2,i===2?'library':study],
   [681,4,i%2?'cafe':'dorm'],[750,5,outing],[818,2,i===0?'stairs':'gallery'],
   [954,3,'flag'],[996,practice?6:5,practice?'lane':outing],[1068,4,'cafe'],
   [1124,7,i===3?'gallery':'library'],[1242,5,outing],[1300,8,home],[1380,0,home]
 ]
 const index=slots.findLastIndex(([at])=>!at||minute>=at+offset)
 const [,kind,route]=slots[index],[title,to]=sites[route]
 const [action,line]=stories[kind]
 return {route,title,to,action,line,asleep:!kind,slot:index}
}
export function readRhythm(raw){
 const wins={},memories={}
 for(const k of regulars)if(Number.isSafeInteger(raw?.wins?.[k])&&raw.wins[k]>=0)wins[k]=raw.wins[k]
 for(const key of regulars){
   const m=raw?.memories?.[key]
   if(Number.isSafeInteger(m?.round)&&m.round>=0&&Number.isInteger(m.id)&&moments[m.id]&&[0,1].includes(m.choice))
     memories[key]={round:m.round,id:m.id,choice:m.choice}
 }
 return {wins,memories,completed:Number.isSafeInteger(raw?.completed)&&raw.completed>0?raw.completed:0,
   baton:typeof raw?.baton==='string'?raw.baton.slice(0,64):'',
   best:Number.isSafeInteger(raw?.best)&&raw.best>0&&raw.best<=60000?raw.best:0}
}
export const roundAt=now=>Math.floor(now/240000)
export function sequence(p,key,round){
 const first=Number(draw(p.salt,'imitate',key,round)<.5)
 const swap=draw(p.salt,'gesture',key,round)
 return swap<.33?[first,first,1-first]:swap<.67?[first,1-first,first]:[first,1-first,1-first]
}
export function collect(p,key,round){
 if(!regulars.includes(key)||!Number.isSafeInteger(round)||round<0||p.rhythm.wins[key]>=round)return false
 p.rhythm.wins[key]=round
 p.rhythm.completed++
 p.balance+=8
 return true
}
export function relayPay(p,a,me){
 const result=a?.result
 if(a?.mode!=='baton'||!result?.success||!a.ids.includes(me)||!result.token||p.rhythm.baton===result.token)return false
 p.rhythm.baton=result.token
 p.rhythm.best=Math.min(p.rhythm.best||Infinity,result.ms)
 p.balance+=18
 return true
}

// A choice is personal, even when two friends see the same weather.
const moments=[
 ['雨里的倒影','刚才拍的水洼，倒过来看是一整排红屋顶。','一起挑张照片',2,'还记得那张倒影吗？我把它设成了壁纸。','上次送你的明信片，背面也画了一片雨云。'],
 ['檐下等雨','赶早课买了两个面包，没想到在这躲了半天雨。','聊聊早八',1,'多亏你上次陪我等雨，那节课没迟到。','上回那个红豆包趁热吃最好了。'],
 ['绿荫下','刚刚有只小猫在树荫里打滚，差点把我逗笑出声。','听听猫的故事',0,'上次那只猫又跑来树下睡觉了。','下回遇上小猫，我再请你喝茶。'],
 ['晴天取景','今天的光特别好，我在给社团选校园明信片。','一起选风景',2,'你上回选的那张，大家都很喜欢。','那张晴天的明信片，你打算寄给谁？'],
 ['课间十分钟','今天轮到我做课前分享了，有点紧张。','陪练开场白',1,'上次陪我练的开场白，大家都笑了。','幸好我那天多带了点心。'],
 ['跑团新手','朋友约我第一次跑五公里，有点怕跟不上。','聊聊怎么配速',0,'听了你的建议，跑完还有力气去食堂。','上次运动后喝的柠檬茶，还记得吗？'],
 ['晚归路上','刚给家里写了几句，突然有点想念家附近的小吃了。','聊聊家乡菜',2,'上次聊完，我还真回去学了道家乡菜。','上回给你的明信片跟寄回家的那张是一对。']
]
export function incident(p,key,weather,hour,round){
 const old=p.rhythm.memories[key]
 if(!regulars.includes(key)||old?.round>=round)return null
 const pool=weather==='rain'?[0,1]:hour>=19?[5,6]:weather==='sun'?[2,3,4,5]:[2,4,5]
 const choices=pool.filter(i=>i!==old?.id)
 const id=choices[Math.floor(draw(p.salt,'happen',round,key)*choices.length)]
 const [title,line,reply,item]=moments[id]
 return {title,line,reply,item,id,round,key}
}
export function remember(p,key){
 const m=p.rhythm.memories[key]
 return m?moments[m.id][4+m.choice]:''
}
export function decide(p,event,choice,now=Date.now()){
 if(!event||![0,1].includes(choice))return
 const {key,round,id}=event
 if(!regulars.includes(key)||round!==roundAt(now)||!moments[id]||p.rhythm.memories[key]?.round>=round)return
 const item=moments[id][3]
 if(choice&&p.daily.bag[item]>=9)return
 p.rhythm.memories[key]={round,id,choice}
 if(choice)p.daily.bag[item]++
 return {item,points:choice?0:bond(p,'walk'+key,'listen')}
}
