// The shared timetable is a pure function of server time. Personal draws use
// a separate, persisted salt and are stable until a choice or a new shift.
export function draw(seed,...parts){
 let n=seed>>>0
 for(const part of parts){
  for(const ch of String(part)+'|')n=Math.imul(n^ch.charCodeAt(0),16777619)
 }
 n=Math.imul(n^(n>>>16),0x7feb352d)
 n=Math.imul(n^(n>>>15),0x846ca68b)
 return ((n^(n>>>16))>>>0)/4294967296
}
const happenings=[
 ['gate','迎新集合','小禾在南门分发路线卡','领路线卡'],
 ['furong','广场快闪','和阿榕一起排练开场的招手动作','加入排练'],
 ['gallery','檐下小展','梨子在连廊收集校园色彩','投一票'],
 ['clock','钟楼合影','余声还缺一个人站在画面左边','一起留影'],
 ['boxue','漂流书桌','知秋在新馆前交换书签','换枚书签'],
 ['boardwalk','水岸写生','青竹在栈道边分享线稿','领取线稿'],
 ['field','跑团集合','林野正在给队员们发号码布','加入跑团'],
 ['04047','食堂试吃','可可邀请你来给新菜打分','去试吃'],
 ['mingda','宿舍换物','程澈带来了几张明信片','换明信片']
]
export function publicEvent(seed,shift){
 const idx=(Math.floor(draw(seed,'venues')*9)+shift*[1,2,4,5,7,8][Math.floor(draw(seed,'step')*6)])%9
 const [to,title,line,action]=happenings[idx]
 return {to,title,line,action,token:seed+'-'+shift}
}
export function campusTime(seed,time){
 const seconds=Math.max(0,time),minutes=(480+Math.floor(seconds))%1440
 const hour=Math.floor(minutes/60),shift=Math.floor(seconds/240)
 const label=[hour,minutes%60].map(n=>String(n).padStart(2,'0')).join(':')
 const sky=hour>=19||hour<6?'night':hour>=17||hour<7?'sunset':'day'
 return {seed,seconds,shift,hour,label,sky}
}
export function stroll(person,clock){
 const {seed,seconds,hour}=clock
 const {key,total,speed}=person
 const inClass=hour>=8&&hour<12||hour>=14&&hour<17
 const offDuty=hour<6||hour>=23
 const speedNow=speed*(.85+draw(seed,key,'pace')*.36)
 const pause=1.4+draw(seed,key,'wait')*6
 const breakTime=3+draw(seed,key,'length')*5
 const stopAt=(.28+.44*draw(seed,key,'stop'))*total/speedNow
 const leg=total/speedNow+pause+breakTime
 const t=(Math.max(0,seconds-(person.delay||0))+draw(seed,key,'start')*2*leg)%(2*leg)
 const stage=t%leg
 const wait=Math.min(breakTime,Math.max(0,stage-stopAt))
 const step=Math.min(total,(stage-wait)*speedNow)
 const rests=stage>=leg-pause||stage>=stopAt&&stage<stopAt+breakTime
 const onBreak=(inClass&&['stairs','gallery','library'].includes(key)&&draw(seed,key,clock.shift)<.38)
 return {pos:t<leg?step:total-step,dir:t<leg?1:-1,rests,away:offDuty||onBreak,speed:speedNow}
}
// A decision changes the delivery, the recipient and the callback next time.
// Keep indices stable across releases. Only small numeric outcomes are saved.
const stories=[
 ['社团在赶招新，采访和布置都缺人手。',
  ['招新海报','帮忙布置摊位','海报赶上了，给你留个靠前的位置！','你送的海报刚贴出来，就有人来报名了。'],
  ['相机电池','支援摄影组','正好换电池，等大家站好就拍。','那天多亏了你的电池，最后一排的同学也拍到了。']],
 ['刚下课，桌上落下了两样东西。你顺路带哪一件？',
  ['借阅证','帮同学还证件','原来落在教室了，谢谢！','上次的借阅证找到主人了，书也借到了。'],
  ['速写本','把画送回去','还好没弄丢，最后一张是青芝河。','上次那本速写里的青芝河，已经画完了。']],
 ['校跑团今天试新路线，帮我照顾一下队友吧。',
  ['两瓶水','给领跑员送水','正好跑完这一段，歇会儿再出发。','那天领跑员收到水了，还特意说要谢谢你。'],
  ['号码布','接应晚到的新人','好险，差点没赶上集合。','你帮忙送号码布的那个新人已经跑完首圈了。']],
 ['社团今天有场旧物交换。还差最后两份礼物。',
  ['手绘书签','留给喜欢读书的朋友','画的是钟楼吧？我要把它夹进新书里。','上回你送的钟楼书签，换回来一本诗集。'],
  ['校园明信片','换一份远方的回信','就缺南门这张了，我去写回信。','你上次替我捎的明信片，今天收到回信了。']],
 ['两位同学刚下小白，把东西落在后排了。',
  ['折叠伞','送还靠窗同学的伞','这把伞是我室友的，还好你送回来了！','上次那把伞，今天又和主人一起坐小白了。'],
  ['耳机盒','归还蓝色耳机盒','对，背面还有我贴的小白贴纸！','上次找回耳机的同学给盒子加了挂绳。']],
 ['舞台排练要开始了，两边都在催道具。',
  ['台词本','给主持人送台词本','谢啦，先对一下开场词。','主持人说你送来的新版台词本帮了大忙。'],
  ['红色围巾','给演员送最后一件道具','围巾到了，可以试一遍谢幕了。','上次的红围巾非常上镜，成了全场的亮点。']]
]
export function offers(profile,clock,source,keys){
 const roll=tag=>draw(profile.salt,clock.seed,clock.shift,source,profile.turn,tag)
 const candidates=keys.filter(k=>k!==source).sort((a,b)=>roll(a)-roll(b))
 let index=Math.floor(roll('plot')*stories.length)
 if(Math.floor(profile.past?.[source]/2)===index)index=(index+1)%stories.length
 return candidates.slice(0,2).map((to,i)=>({source,to,item:2*index+i,reward:12+i*4,turn:profile.turn}))
}
export const cargo=i=>stories[i>>1]?.[1+i%2]
export const dilemma=i=>stories[i>>1][0]
export function greeting(profile,clock,p){
 const visits=profile.met[p.who]||0
 const opening=clock.hour<6?'这么晚还没睡呀？':clock.hour<11?'早呀！':clock.hour<17?'下午好。':'晚上好。'
 const again=visits>1?'又碰到你了。':visits?'上次谢谢你！':opening
 const lines=[p.line,clock.hour>=17?'天快黑了，我喜欢沿着路灯慢慢走。':'刚好有空，我想换一条路逛逛。',
  '下一班小白快到了，顺路的话可以搭一段。']
 return again+lines[Math.floor(draw(profile.salt,clock.seed,p.who,clock.shift,visits)*lines.length)]
}
