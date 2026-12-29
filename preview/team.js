import {tracks} from './league-rules.js'
const sprintName=a=>tracks.find(t=>t.id===a.track)?.title||''
const modes={baton:'双人接力',sprint:'连廊约赛',team:'组队',race:'双人跨栏',hunt:'合作寻宝',lights:'双人点灯'}
const descriptions={
  baton:'致强田径场 · 两棒各 25 米。邀请人跑第一棒，队友在交接区按 E 或点接棒，再向前冲线。60 秒内完成每人得 18 币。',
  sprint:'接受后两人组队并到达起点。倒数 3 秒后手动跑过四道门，限时 90 秒，房间计时。',
  team:'两人一队，可以约赛、点灯、寻宝或比跨栏。',
  lights:'150 秒内点亮三对灯。分头前往不同地标，相隔 12 秒内点亮各自的灯，每人得 24 币。',
  race:'致强田径场 · 50 米自动跑。按空格或点跳跃过 5 栏，先比过栏数，再比得分。',
  hunt:'分头寻找 3 处地标。步行到 8 米内打卡，每人至少一次。'
}
const clues={
  gate:'红色校名迎新生',furong:'旗杆下见',gallery:'沿廊柱躲雨',clock:'抬头听钟声',
  boxue:'玻璃映着晚霞',boardwalk:'循水光走木栈道',field:'直道上追风',
  '04047':'饭点排队的地方',mingda:'晚自习后的归处'
}
function node(tag,text='',cls=''){
  const el=document.createElement(tag)
  el.textContent=text
  if(cls)el.className=cls
  return el
}
function button(id,label,click,primary=false){
  const el=node('button',label,primary?'go':'')
  if(id)el.id='team-'+id
  el.onclick=click
  return el
}
function row(...children){
  const el=node('div','','team-row')
  el.append(...children)
  return el
}
function update(el,text){
  if(el.textContent!==text)el.textContent=text
}
function count(activity){
  return activity.targets.filter(id=>activity.found?.[id]?.length).length
}

export function makeTeam({room,walker,places,panel,body,modal,invite:shareRoom,journal,travel,tell,relayBest}){
  const hint=button('hint','',open)
  hint.hidden=true
  document.body.append(hint)
  let page,main,board,previous,shownResult,mainKey,boardKey,refresh
  const ownsPanel=()=>modal.open&&page&&body.contains(page)
  const name=member=>member===room.state.me?'我':room.names[room.poses.find(p=>p.member===member)?.slot]||'同伴'
  const distance=p=>Math.hypot(p.x-walker.position.x,p.y-walker.position.y,p.z-walker.position.z)
  const command=(kind,id)=>()=>room.act(kind,{id})

  let recovered=null
  function readGame(){
    const g=room.state
    if(!g||g.invite||g.activity||!g.receipt)recovered=null
    else if(g.receipt.id!==shownResult)recovered=g.receipt
    return recovered?{...g,activity:recovered}:g
  }
  function open(){
    panel('<section id="team-page"><small></small><div id="team-main"></div><section id="team-board"></section></section>')
    page=body.querySelector('#team-page')
    main=page.querySelector('#team-main')
    board=page.querySelector('#team-board')
    page.append(button('back','返回足迹',journal))
    mainKey=boardKey=null
    render(readGame())
  }

  function showInvitation({me,invite,receipt}){
    if(receipt&&shownResult!==receipt.id){
      const {winner,scores}=receipt.result
      const message=receipt.mode==='baton'?(receipt.result.success?'接力成功':receipt.result.reason):receipt.mode==='sprint'?sprintName(receipt):scores? (winner?name(winner)+'获胜':'平局')+' · '+
        scores.map(s=>name(s.member)+' '+s.hits+' 栏 '+s.score+' 分').join('，'):receipt.mode==='lights'?(receipt.result.success?'点灯成功':'时间到'):'寻宝成功'
      main.append(node('p','上轮'+modes[receipt.mode]+'　'+message))
    }
    const {id,to,from,mode,expires}=invite
    const incoming=to===me
    const heading=node('h2',incoming?name(from)+'邀你'+modes[mode]:'已邀请'+name(to)+modes[mode])
    const timer=node('em')
    heading.append(timer)
    refresh.push(()=>update(timer,Math.min(30,Math.max(0,Math.ceil((expires-room.now())/1000)))+' 秒'))
    main.append(heading,node('p',(mode==='sprint'?sprintName(invite)+' · ':'')+descriptions[mode]),incoming?
      row(button('decline','拒绝',command('decline',id)),button('accept','接受',command('accept',id),true)):
      button('withdraw','撤回邀请',command('withdraw',id)))
  }

  function chooseTrack(member){
    main.replaceChildren(node('h2','约 '+name(member)+' 跑一场'),node('p',descriptions.sprint))
    refresh=[]
    for(const t of tracks)main.append(button('track-'+t.id,t.title+'　'+t.tag+'　'+Math.abs(t.end-t.z)+' m',()=>{
      const team=room.state?.team
      if(team&&!team.members.includes(member))return open()
      room.act(team?'offer':'invite',{id:team?.id,to:member,mode:'sprint',track:t.id})
      open()
    },true))
    main.append(button('baton','致强 · 双人接力　'+(relayBest()?'最佳 '+(relayBest()/1000).toFixed(2)+' 秒':'2 × 25 m'),()=>{
      const team=room.state?.team
      if(team&&!team.members.includes(member))return open()
      room.act(team?'offer':'invite',{id:team?.id,to:member,mode:'baton'})
      open()
    }),button('tracks-back','返回',open))
  }
  function showBaton({activity:a}){
    const result=a.result
    main.append(node('h2',result?(result.success?'接力成功':result.reason):'致强 · 双人接力'))
    main.append(row(node('b','第一棒 · '+name(a.ids[0])),node('span',a.split?(a.split/1000).toFixed(2)+' 秒':'25 m')),
      row(node('b','第二棒 · '+name(a.ids[1])),node('span',result?.success?((result.ms-a.split)/1000).toFixed(2)+' 秒（含交接）':'25 m')))
    if(result?.success)main.append(node('h3','合计 '+(result.ms/1000).toFixed(2)+' 秒　·　每人 +18 币'))
    else if(!result)main.append(node('p',descriptions.baton),button('baton-resume','返回跑道',()=>modal.close(),true))
  }
  function showSprint({activity:a}){
    const result=a.result
    const title=!result?'连廊约赛':result.winner?name(result.winner)+'获胜':result.tie?'平局':'双方未完赛'
    main.append(node('h2',title),node('p',sprintName(a)+' · 房间计时 · 50 毫秒内平局'))
    for(const r of a.runners){
      const info=r.reason|| (r.ms?(r.ms/1000).toFixed(3)+' 秒':!a.start?'等待就位':r.gate+' / 4')
      main.append(row(node('b',name(r.member)),node('strong',info)))
    }
    if(!result)main.append(node('p','关掉面板继续跑，房间计时不会暂停。'))
  }
  function showRoster(){
    main.append(node('h2','好友同游'))
    if(!room.poses.length)main.append(node('p','暂时只有你在房间。请同学扫码加入吧。'),button('share','邀请好友',shareRoom,true))
    for(const {member,slot,busy} of room.poses){
      const invite=button('','邀请组队',()=>room.act('invite',{to:member}))
      if(busy){invite.disabled=true;invite.textContent='忙碌中'}
      invite.dataset.invite=slot
      const meters=node('span')
      refresh.push(()=>{
        const peer=room.poses.find(p=>p.member===member)
        if(peer)update(meters,Math.round(distance(peer))+' 米')
      })
      const sprint=button('sprint-'+slot,'约赛',()=>chooseTrack(member),true)
      sprint.disabled=busy
      main.append(row(node('b',room.names[slot]),meters,sprint,invite))
    }
  }

  function showHunt({activity:a,me}){
    const n=count(a),full=n===a.targets.length
    const contributed=a.targets.some(id=>a.found?.[id]?.includes(me))
    const heading=node('h2',a.result?'寻宝成功':'合作寻宝')
    heading.append(node('em',n+' / '+a.targets.length))
    main.append(heading)
    if(!a.result)main.append(node('p',!full?descriptions.hunt:
      contributed?'已找齐，等同伴在任一处补签。':'已找齐，请在任一处补签。'))
    for(const id of a.targets){
      const place=places.find(p=>p.id===id)
      if(!place)continue
      const found=a.found?.[id]||[]
      const info=node('div','','team-place')
      info.append(node('b',place.title),node('span',found.length?'✓ '+found.map(name).join('、')+'已打卡':clues[id]))
      const item=row(info)
      if(!a.result&&(!found.length||full&&!contributed)){
        const go=button('','前往',()=>travel(id))
        go.dataset.travel=id
        const check=button('',found.length?'补签':'打卡',()=>room.act('check',{id:a.id,place:id}),true)
        check.dataset.check=id
        item.append(go,check)
        refresh.push(()=>{
          const d=distance(place.start)
          go.hidden=d<=8
          check.disabled=d>8||walker.riding
          update(check,d>8?Math.ceil(d)+' 米':walker.riding?'请下车':found.length?'补签':'打卡')
        })
      }
      main.append(item)
    }
  }

  function showLights({activity:a,me}){
    if(a.result){
      main.append(node('h2',a.result.success?'六盏灯都亮了':'点灯时间到'),node('p',
        a.result.success?'并肩点亮三对灯，每人 +24 校园币。':'点亮 '+a.round+' / 3 对，和同伴再试一次吧。'))
      return
    }
    const top=node('h2','双人点灯 · '+(a.round+1)+' / 3'),timer=node('em')
    top.append(timer)
    main.append(top,node('p','两人分头去各自的灯位。第一盏亮起后，另一人有 12 秒点灯。'))
    const i=a.ids.indexOf(me)
    const mine=places.find(v=>v.id===a.sites[a.round][i])
    for(const k of [i,1-i]){
      const info=node('div','','team-place'),done=a.lit.includes(a.ids[k])
      info.append(node('b',name(a.ids[k])+' · '+places.find(v=>v.id===a.sites[a.round][k]).title),
        node('span',done?'● 已点亮':'○ 等待点亮'))
      main.append(row(info))
    }
    const msg=node('p'),go=button('go','前往灯位',()=>travel(mine.id))
    const light=button('light','点亮',()=>room.act('light',{id:a.id,round:a.round}),true)
    main.append(msg,row(go,light))
    refresh.push(()=>{
      const now=room.now(),d=distance(mine.start),lit=a.lit.includes(me)
      update(timer,Math.max(0,Math.ceil((a.until-now)/1000))+' 秒')
      update(msg,a.sync?(lit?'等队友点灯':'轮到你了')+' · '+Math.max(0,(a.sync-now)/1000).toFixed(1)+' 秒':'三对全亮 · 每人 +24 币')
      go.hidden=d<=8||lit
      light.disabled=lit||d>8||walker.riding||walker.bus!=null||now>=a.until
      update(light,lit?'已点亮':d>8?Math.ceil(d)+' 米':walker.riding||walker.bus!=null?'请下车':'点亮')
    })
  }

  function showMain(game){
    main.replaceChildren()
    refresh=[]
    if(!game){main.append(node('h2','好友同游'),node('p','进入房间后可以邀请同学，最多 6 人一起玩。'));return}
    const {me,team,invite,activity:a}=game
    if(invite)return showInvitation(game)
    if(!team)return showRoster()
    if(!a){
      const mate=team.members.find(m=>m!==me)
      main.append(node('h2',room.names[game.slot]+' 与 '+name(mate)),
        node('p','选择活动，等同伴接受后一起出发。'),
        button('baton','致强 · 双人接力　'+(relayBest()?'最佳 '+(relayBest()/1000).toFixed(2)+' 秒':'+18 币'),()=>room.act('offer',{id:team.id,mode:'baton'}),true),
        button('sprint','连廊约赛 · 选赛道',()=>chooseTrack(mate),true),
        row(...['hunt','race'].map(mode=>button(mode,modes[mode],()=>room.act('offer',{id:team.id,mode})))),
        button('lights','双人点灯 · 每人 24 币',()=>room.act('offer',{id:team.id,mode:'lights'}),true),
        button('leave','离开队伍',command('leave',team.id)))
      return
    }
    if(a.mode==='baton')showBaton(game)
    else if(a.mode==='sprint')showSprint(game)
    else if(a.mode==='lights')showLights(game)
    else if(a.mode==='hunt')showHunt(game)
    else if(a.result){
      const {winner,scores}=a.result
      main.append(node('h2','双人跨栏 · '+(winner?name(winner)+'获胜':'平局')))
      for(const s of scores)main.append(row(node('b',name(s.member)),node('span',s.hits+' / 5 栏'),node('strong',s.score+' 分')))
    }else return
    if(a.result){
      shownResult=a.id
      main.firstChild.id='team-result'
    }
    main.append(button('cancel',a.result?'返回队伍':a.mode==='baton'?'取消接力':a.mode==='sprint'?'取消约赛':a.mode==='lights'?'结束点灯':'取消寻宝',recovered?()=>{recovered=null;render(room.state)}:command('cancel',a.id),!!a.result))
  }

  function render(game){
    update(page.firstChild,'好友同游　/　'+room.status())
    // Only replace controls when the available actions change. Position updates
    // and the invitation clock must not interrupt a tap or keyboard focus.
    const key=game&&JSON.stringify([game.me,game.team,game.invite,game.activity,room.poses.map(p=>[p.member,p.busy])])
    if(mainKey!==key||!refresh){mainKey=key;showMain(game)}
    for(const fn of refresh)fn()
    board.hidden=!game
    if(!game)return
    const rank=JSON.stringify([game.me,game.board,room.poses.map(p=>p.member)])
    if(rank===boardKey)return
    boardKey=rank
    board.replaceChildren(node('h3','房间骑行榜'))
    game.board.forEach(({member,slot,ms},i)=>{
      const label=room.names[slot]+(member===game.me?' · 我':room.poses.some(p=>p.member===member)?'':' · 已离开')
      board.append(row(node('span',String(i+1).padStart(2,'0')),node('b',label),node('strong',(ms/1000).toFixed(3)+' 秒')))
    })
    board.append(node('p',game.board.length?'本房间每人只记最快一次。':'从手机的「足迹」进入「骑行计时」，依次骑过 4 道光门即可上榜。'))
  }

  function tick(){
    const game=readGame(),a=game?.activity,invite=game?.invite
    if(game&&previous&&game.me===previous.me){
      if(previous.team&&!game.team)tell('队伍已解散')
      else if(previous.activity&&!a&&!previous.activity.result)tell(modes[previous.activity.mode]+'已取消')
      else if(previous.invite&&!invite&&!a&&!!previous.team===!!game.team)
        tell(room.now()>=previous.invite.expires?'邀请已过期':'邀请已结束')
    }
    const changed=game!==previous
    previous=game
    if(a?.result&&shownResult!==a.id&&walker.active&&!document.querySelector('dialog[open]')&&
      !document.body.matches('.clean,.hurdling,.walk-tools'))open()
    if(ownsPanel()){
      if(changed)render(game)
      else {update(page.firstChild,'好友同游　/　'+room.status());for(const fn of refresh)fn()}
    }
    const incoming=invite?.to===game?.me&&invite
    const progress=a?.mode==='lights'&&!a.result?(a.lit.includes(game.me)?'等同伴 · '+Math.max(0,Math.ceil((a.sync-room.now())/1000))+' 秒':places.find(o=>o.id===a.sites[a.round][a.ids.indexOf(game.me)])?.title+' · '+(a.round+1)+'/3'):''
    let baton=''
    if(a?.mode==='baton'&&!a.result){
      const t=room.now(),first=a.ids[0]===game.me
      const phase=a.phase==='first'?(first?'第一棒':'等队友'):a.phase==='handoff'?(first?'等待交接':'请接棒'):(first?'冲刺中':'第二棒')
      baton=!a.start?'等队友就位':a.start>t?'准备　'+Math.ceil((a.start-t)/1000):
        phase+' '+a.metres+'/50 m · '+Math.max(0,Math.ceil((a.until-t)/1000))+' 秒'
    }
    const label=incoming?modes[invite.mode]+'邀请':a?.result?'查看结果':baton?baton:a?.mode==='lights'?progress:a?.mode==='hunt'?'寻宝 '+count(a)+'/3':''
    const hide=!label||modal.open||!walker.active
    if(hint.hidden!==hide)hint.hidden=hide
    if(!hide)update(hint,label+'　›')
  }
  return {open,tick}
}
