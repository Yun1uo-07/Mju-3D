import assert from 'node:assert/strict'
import {once} from 'node:events'
import {mkdirSync,writeFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {chromium} from 'playwright-core'

const require=createRequire(import.meta.url)
const {createRoom}=require('../room.cjs')
const {gates}=require('../course.json')
const pages=[],log={steps:[],errors:[]}
let browser,room
mkdirSync('check',{recursive:true})

function step(name,data){
  log.steps.push({name,data})
  console.log(name,data??'')
}
async function load(phone=false){
  const p=await browser.newPage({
    viewport:phone?{width:844,height:390}:{width:1280,height:720},
    isMobile:phone,hasTouch:phone,deviceScaleFactor:phone?2:1
  })
  pages.push(p)
  const label=phone?'phone':'desktop'
  p.setDefaultTimeout(12000)
  p.on('pageerror',e=>log.errors.push([label,e.stack||e.message]))
  p.on('console',msg=>{
    if(msg.type()==='error'||/shader|mergeGeometries/i.test(msg.text()))
      log.errors.push([label,msg.text().slice(0,300)])
  })
  await p.addInitScript(()=>{
    history.replaceState(null,'',location.pathname+'?qa=1')
    const request=window.fetch
    window.fetch=(path,options)=>path==='sync'&&window.dropSync?
      Promise.reject(new TypeError('simulated room outage')):request(path,options)
    document.addEventListener('webglcontextlost',()=>window.lostGL=true,true)
  })
  await p.goto(room.urls()[0],{waitUntil:'domcontentloaded',timeout:105000})
  await p.waitForFunction(()=>window.qa?.life?.game?.me&&document.querySelector('#loading').hidden,null,{timeout:135000})
  step(label,await p.evaluate(()=>qa.life.game.me))
  return p
}
const both=fn=>Promise.all(pages.map(fn))
const waitBoth=(fn,arg,timeout=12000)=>both(p=>p.waitForFunction(fn,arg,{timeout}))
const game=p=>p.evaluate(()=>qa.life.game)
const shot=(p,id)=>p.screenshot({path:'check/friends-'+id+'.jpg',quality:91,scale:'css'})
const click=(p,selector)=>p===pages[1]?p.locator(selector).tap():p.locator(selector).click()
async function closePanel(p){
  if(await p.locator('#diary[open]').isVisible())await click(p,'#close-life')
}
async function openTeam(p){
  if(await p.locator('#diary[open] #team-page').isVisible())return
  await closePanel(p)
  await click(p,'#world-phone');await click(p,'#wx-footprint')
  if(p===pages[0]&&!log.journal){await shot(p,'journal');log.journal=true}
  await click(p,'#team-open')
}
async function accept(mode){
  const [,b]=pages
  await b.waitForFunction(mode=>qa.life.game?.invite?.mode===mode,mode)
  if(!await b.locator('#diary[open] #team-page').isVisible()){
    await closePanel(b)
    await click(b,'#team-hint')
  }
  await b.locator('#team-accept').waitFor()
  if(mode==='team')await shot(b,'invite')
  await click(b,'#team-accept')
}
async function cancel(){
  await click(pages[0],'#team-cancel')
  await waitBoth(()=>qa.life.game?.team&&!qa.life.game.activity)
  await both(p=>p.locator('#team-race').waitFor())
}

async function race(tie){
  const [a,b]=pages
  step(tie?'race draw':'race jumps')
  await click(a,'#team-race')
  await accept('race')
  await waitBoth(()=>qa.life.game?.activity?.start>0&&qa.life.hurdles.active)
  const lanes=await both(p=>p.evaluate(()=>({
    start:qa.life.game.activity.start,ready:qa.life.game.activity.ready,
    remaining:qa.life.game.activity.start-Date.now(),
    position:qa.walker.position.toArray(),distance:qa.life.hurdles.distance
  })))
  step('countdown',lanes)
  assert.equal(lanes[0].start,lanes[1].start)
  assert(lanes.every(lane=>lane.ready.length===2&&lane.distance<=.01&&lane.remaining>0&&lane.remaining<=3000))
  assert(Math.hypot(...lanes[0].position.map((v,i)=>v-lanes[1].position[i]))>.5)
  await shot(tie?b:a,tie?'lanes-phone':'lanes')
  if(!tie){
    for(const gate of gates){
      await a.waitForFunction(gate=>{
        const h=qa.life.hurdles
        return h.active&&h.distance>=gate-2.3
      },gate)
      await a.keyboard.press('Space')
    }
  }
  await waitBoth(()=>!!qa.life.game?.activity?.result,null,24000)
  await both(p=>p.locator('#team-result').waitFor())
  const [left,right]=await both(game)
  const result=left.activity.result
  step('scores',result)
  assert.deepEqual(right.activity.result,result)
  assert.equal(result.winner,tie?0:left.me)
  assert.equal(result.scores.length,2)
  for(const s of result.scores){
    const expected=!tie&&s.member===left.me?5:0
    assert.equal(s.hits,expected)
    assert(s.score>=100*expected&&s.score<=200*expected)
  }
  for(const p of pages){
    const title=await p.locator('#team-result').innerText()
    assert.match(title,tie?/平局/:p===a?/我获胜/:/获胜/)
    assert.deepEqual(await p.locator('#team-main strong').allTextContents(),result.scores.map(s=>s.score+' 分'))
  }
  await shot(tie?b:a,tie?'draw':'scores')
  await cancel()
}

async function hunt(){
  const [a,b]=pages
  await click(a,'#team-hunt')
  await accept('hunt')
  await waitBoth(()=>qa.life.game?.activity?.mode==='hunt')
  const {targets}=(await game(a)).activity
  assert.equal(new Set(targets).size,3)
  assert.deepEqual((await game(b)).activity.targets,targets)
  step('hunt',targets)
  await b.locator('#team-page [data-check]').first().waitFor()
  await shot(b,'hunt-phone')
  for(const [i,id] of targets.entries()){
    const p=pages[i%2],member=(await game(p)).me
    const go='#team-page [data-travel="'+id+'"]',check='#team-page [data-check="'+id+'"]'
    await p.locator(check).waitFor()
    if(await p.locator(go).isVisible()){
      await click(p,go)
      await click(p,'#team-hint')
    }
    await click(p,check)
    await waitBoth(({id,member})=>qa.life.game?.activity?.found[id]?.includes(member),{id,member})
    step('check',{id,member})
  }
  await waitBoth(()=>!!qa.life.game?.activity?.result)
  const [left,right]=await both(game)
  assert.deepEqual(left.activity,right.activity)
  for(const p of pages)assert.match(await p.locator('#team-result').innerText(),/寻宝成功/)
  await shot(a,'hunt-complete')
  await cancel()
}

async function ride(){
  const [a,b]=pages
  step('east road')
  await closePanel(a)
  await click(a,'#world-phone');await click(a,'#wx-footprint')
  await click(a,'#race')
  await a.waitForFunction(()=>qa.walker.riding)
  // Dismount as soon as the local timer shows completion, before the next poll.
  await a.evaluate(()=>{
    const clock=document.querySelector('#course')
    const onFinish=new MutationObserver(()=>{
      if(!clock.textContent.startsWith('4 / 4'))return
      onFinish.disconnect()
      window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyF'}))
      window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyF'}))
    })
    onFinish.observe(clock,{childList:true})
  })
  await a.keyboard.down('Shift')
  await a.keyboard.down('KeyW')
  try{
    await a.waitForFunction(()=>qa.life.game?.ride)
    await a.waitForFunction(()=>qa.life.game&&!qa.life.game.ride,null,{timeout:60000})
    assert(await a.evaluate(()=>!qa.walker.riding),'Finish-line dismount failed')
    assert.equal((await game(a)).board.length,1,'Ride ended without a leaderboard entry')
  }finally{
    await a.keyboard.up('KeyW')
    await a.keyboard.up('Shift')
  }
  await waitBoth(()=>qa.life.game?.board.length===1)
  const [left,right]=await both(game)
  step('board',left.board)
  assert.deepEqual(left.board,right.board)
  assert.equal(left.board[0].member,left.me)
  assert(left.board[0].ms>0)
  await openTeam(a)
  for(const p of pages){
    const time=await p.locator('#team-board strong').innerText()
    assert.equal(time,(left.board[0].ms/1000).toFixed(3)+' 秒')
  }
  await shot(a,'board')
  await b.locator('#team-board strong').scrollIntoViewIfNeeded()
  await shot(b,'board-phone')
}

async function checkRecovery(){
  const [a,b]=pages
  const initial=await game(b)
  await b.setViewportSize({width:390,height:844})
  await click(a,'#team-hunt')
  await accept('hunt')
  await waitBoth(()=>qa.life.game?.activity?.mode==='hunt')
  await shot(b,'hunt-portrait')
  await b.evaluate(()=>window.dropSync=true)
  await b.waitForFunction(()=>document.getElementById('crowd').textContent==='重连中')
  await click(a,'#team-cancel')
  await a.waitForFunction(()=>!qa.life.game?.activity)
  assert((await game(b)).activity)
  await b.evaluate(()=>window.dropSync=false)
  await waitBoth(()=>qa.life.game?.team&&!qa.life.game?.activity)
  const after=await game(b)
  assert.deepEqual(after.team,initial.team)
  assert.equal(after.me,initial.me)
  step('short interruption and partner cancellation',after.me)
  await click(a,'#team-hunt')
  await accept('hunt')
  await waitBoth(()=>qa.life.game?.activity?.mode==='hunt')
  await b.evaluate(()=>window.dropSync=true)
  await a.waitForFunction(()=>qa.life.peers===0&&qa.life.game&&!qa.life.game.team&&!qa.life.game.activity,null,{timeout:18000})
  await b.evaluate(()=>window.dropSync=false)
  await waitBoth(()=>qa.life.game&&!qa.life.game.team&&qa.life.peers===1)
  const rejoined=await game(b)
  assert.notEqual(rejoined.me,initial.me)
  assert.deepEqual(rejoined.board,initial.board)
  step('ten second expiry and rejoin',rejoined.me)
}

try{
  room=createRoom()
  await once(room.server,'listening')
  browser=await chromium.launch({channel:'msedge',headless:true,args:[
    '--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding'
  ]})
  const a=await load(),b=await load(true)
  await waitBoth(()=>qa.life.peers===1)
  await openTeam(a)
  await click(a,'#team-page [data-invite]')
  await accept('team')
  await waitBoth(()=>!!qa.life.game?.team)
  const [left,right]=await both(game)
  assert.deepEqual(left.team,right.team)
  assert.deepEqual(left.team.members,[left.me,right.me])
  step('team',left.team)
  await race(false)
  await race(true)
  await hunt()
  await ride()
  await checkRecovery()
  for(const p of [a,b])assert(await p.evaluate(()=>!window.lostGL&&!qa.renderer.getContext().isContextLost()))
  assert.deepEqual(log.errors,[])
  step('passed')
}catch(e){
  log.failure=e.stack||String(e)
  log.diagnosis=await both(async(p,i)=>{
    const state=await p.evaluate(()=>({
      ui:document.body?.innerText.slice(-650),game:window.qa?.life?.game,
      position:window.qa?.walker?.position?.toArray(),distance:window.qa?.life?.hurdles?.distance,
      lostGL:window.lostGL
    })).catch(err=>String(err))
    await shot(p,'failure-'+(i?'phone':'desktop')).catch(()=>{})
    return state
  })
  console.error(JSON.stringify(log,null,2))
  throw e
}finally{
  writeFileSync('check/friends-play.json',JSON.stringify(log,null,2))
  await browser?.close()
  room?.server.close()
}
