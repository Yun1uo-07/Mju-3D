import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createRequire} from 'node:module'
const {createRoom}=createRequire(import.meta.url)('../room.cjs')
const network=process.argv.includes('--room')
// Model a LAN address for the QR endpoint but bind only to loopback.
import os from 'node:os'
import http from 'node:http'
function loopbackTestRoom(){
  const net=os.networkInterfaces,listen=http.Server.prototype.listen
  try{
    os.networkInterfaces=()=>({test:[{family:'IPv4',address:'192.168.99.42'}]})
    http.Server.prototype.listen=function(port){return listen.call(this,port,'127.0.0.1')}
    return createRoom(true)
  }finally{os.networkInterfaces=net;http.Server.prototype.listen=listen}
}
const service=network?loopbackTestRoom():null
if(service)await new Promise(r=>service.server.once('listening',r))
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
const log={errors:[],external:[],visits:[],downloads:[],buttons:[]}
try {
  const mobile=process.argv.includes('--mobile')
  const p=await browser.newPage({offline:!network,viewport:mobile?{width:390,height:844}:{width:1180,height:680},isMobile:mobile,deviceScaleFactor:mobile?2.5:1,hasTouch:mobile})
  const url=network?service.urls()[0]:pathToFileURL('dist/MJU-Life-World.html').href+'?qa=1'
  if(network)await p.addInitScript(auto=>history.replaceState(null,'',location.pathname+'?qa=1'+(auto?'#invite':'')),!mobile)
  p.on('pageerror',e=>{log.errors.push(e.stack.slice(0,350));console.log(log.errors.at(-1))})
  p.on('console',m=>{if(m.type()==='error'){log.errors.push(m.text().slice(0,220));console.log(log.errors.at(-1))}})
  p.on('request',r=>{
    if(!/^https?:/.test(r.url()))return
    if(!network||!r.url().startsWith(url))log.external.push('unexpected')
    else if(r.url().endsWith('.bin'))log.downloads.push(r.url().slice(url.length))
  })
  p.on('response',r=>{if(!r.ok()&&r.status()!==304)log.errors.push('status '+r.status())})
  await p.addInitScript(()=>document.addEventListener('webglcontextlost',()=>window.lostGL=true,true))
  const shot=name=>p.screenshot({path:'check/'+name+'.jpg',scale:'css',quality:93})
  await p.goto(url,{waitUntil:'domcontentloaded',timeout:80000})
  await p.waitForFunction(()=>window.qa&&document.querySelector('#loading').hidden,null,{timeout:90000})
  const wait=ms=>p.waitForTimeout(ms)
  const visit=async id=>{
    await p.evaluate(id=>qa.life.travel(id),id)
    await wait(650)
    await p.waitForFunction(()=>qa.indoor.every(b=>b.box.distanceToPoint(qa.camera.position)>=64||b.loaded))
    const data=await p.evaluate(()=>({pos:qa.walker.position.toArray(),draws:qa.renderer.info.render.calls}))
    assert(data.pos.every(Number.isFinite))
    log.visits.push({id,...data})
  }
  await wait(750)
  const manifest=JSON.parse(readFileSync('dist/manifest.json'))
  if(network&&!mobile){
    for(const [key,f] of Object.entries(manifest))
      assert.equal(log.downloads.includes(f),!key.startsWith('props-'),key)
    log.initialBytes=await p.evaluate(()=>performance.getEntriesByType('resource').reduce((sum,e)=>sum+e.transferSize,0))
    console.log('initial payload',log.initialBytes)
    assert.equal(service.server.address().address,'127.0.0.1')
    await p.waitForFunction(()=>document.querySelector('#lite-codes img')?.naturalWidth>0)
    assert.equal(await p.locator('#lite-codes input').inputValue(),service.urls()[1])
    await shot('host-invite')
    await p.locator('#lite-play').click()
    log.autoInvite=true
    await p.locator('#world-phone').click();await p.locator('#wx-footprint').click()
    await p.locator('#invite-lite').click()
    await p.waitForFunction(()=>document.querySelector('#lite-codes img')?.naturalWidth>0)
    assert.equal(await p.locator('#lite-codes input').inputValue(),service.urls()[1])
    log.invitation=true
    await p.locator('#lite-back').click()
    await p.locator('#close-life').click()
    const file=manifest['campus_meta.json']
    const cache=await p.evaluate(async file=>{
      const data=await (await fetch(file)).arrayBuffer()
      await new Promise(r=>setTimeout(r,100))
      const entries=performance.getEntriesByName(new URL(file,location.href).href)
      return {size:data.byteLength,transferred:entries.at(-1).transferSize}
    },file)
    log.cache=cache
    console.log('cache',cache)
    assert(cache.size>1000&&cache.transferred===0)
    for(const path of ['../','room.cjs','dist/manifest.json']){
      const res=await fetch(url+path)
      assert.equal(res.status,404)
    }
  }
  if(mobile){
    const tap=async id=>p.locator('#'+id).tap({timeout:5000})
    const client=await p.context().newCDPSession(p)
    const press=async ms=>{
      const {x,y,width,height}=await p.locator('#stick-base').boundingBox()
      const start=await p.evaluate(()=>qa.walker.position.toArray())
      await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x+width/2,y:y+height*.16}]})
      await wait(ms)
      await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      return p.evaluate(pos=>qa.walker.position.distanceTo(qa.walker.position.clone().fromArray(pos)),start)
    }
    for(const [width,height] of [[390,844],[844,390],[360,740],[915,412],[668,375],[740,360]]){
      await p.setViewportSize({width,height});await wait(330)
      const bad=await p.evaluate(()=>[...document.querySelectorAll('#walk-options button,#walk-keys,#jump-pad,#invite-friends,#world-phone,#social,#guide,#walk-menu')].filter(b=>{
        const {x,y,width:w,height:h}=b.getBoundingClientRect()
        return w>0&&(x<0||y<0||x+w>innerWidth+1||y+h>innerHeight+1||!b.contains(document.elementFromPoint(x+w/2,y+h/2)))
      }).map(b=>b.id||b.dataset.code))
      log.buttons.push({width,bad});console.log('touch',width,bad)
      await shot('touch-'+width)
    }
    await tap('invite-friends');await p.locator(network?'#lite-codes img':'.invite-steps').waitFor();await shot(network?'invite-lan':'invite-solo');await tap('lite-play');await tap('social');await tap('world-phone');await tap('wx-footprint');await tap('close-life');await tap('view-mode')
    assert(await p.evaluate(()=>qa.walker.first))
    await tap('view-mode')
    log.walk=await press(760)
    await tap('ride-mode');assert(await p.evaluate(()=>qa.walker.riding))
    log.ride=await press(1220)
    console.log('walk, ride',log.walk,log.ride)
    await shot('touch-ride');await tap('ride-mode')
    assert(log.walk>.35&&log.ride>.35)
    assert(log.buttons.every(b=>!b.bad.length))
  }else{
    for(const id of ['gate','pic301','pic201','pic117','pic121','pic123','pic221','libRoad','furong','boardwalk','field']){
      await visit(id)
      if(id==='pic117')assert(await p.evaluate(()=>qa.indoor.find(b=>b.mapid==='04001').loaded))
      if(id==='pic121')await p.evaluate(()=>qa.life.travel('pic121'))
      await wait(330);await shot('route-'+id)
      console.log(id)
    }
    await p.evaluate(()=>{qa.life.travel('gate');document.querySelector('[data-time="night"]').click()})
    await wait(450);await shot('route-night')
    await p.evaluate(()=>{document.querySelector('[data-time="day"]').click();qa.walker.leave();document.body.classList.add('clean')})
    const walls=JSON.parse(readFileSync('preview/wall-spans.json')).sort((a,b)=>(b.y1-b.y0)-(a.y1-a.y0))
    for(const mid of ['04015','04024','04039']){
      const wall=walls.find(w=>w.mid===mid)
      if(!wall)continue
      await p.evaluate(w=>{
        const [x,z]=w.a.map((n,i)=>(n+w.b[i])/2),[u,v]=w.N
        qa.orbit.target.set(x,9,z)
        qa.camera.position.set(x+u*10+v*2,7.5,z+v*10-u*2)
        qa.orbit.update()
      },wall)
      await wait(640);await shot('wall-'+mid)
    }
    log.wallStats=await p.evaluate(()=>qa.architecture.stats.endSpans)
    log.props=await p.evaluate(()=>qa.indoor.filter(b=>b.loaded).map(b=>b.mapid))
    if(network)assert(log.downloads.includes(manifest['props-indoor_04001.glb']))
  }
  assert(await p.evaluate(()=>!window.lostGL&&!qa.renderer.getContext().isContextLost()))
  assert.deepEqual(log.external,[])
  assert.deepEqual(log.errors,[])
}finally{
  writeFileSync('check/'+(network?'network':'local')+(process.argv.includes('--mobile')?'-touch':'-visit')+'.json',JSON.stringify(log,null,2))
  await browser.close()
  service?.server.close()
}
