import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
const mode=process.argv[2]||'tour',lan=mode==='lan',mobile=mode==='mobile'
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
const log=[],errors=[],requests=[]
const save=(...msg)=>{console.log(...msg);log.push(msg)}
let server
async function load(url,phone=mobile){
  const context=await browser.newContext({offline:!lan,viewport:phone?(lan?{width:844,height:390}:{width:393,height:852}):{width:1280,height:720},hasTouch:phone,isMobile:phone,deviceScaleFactor:phone?2:1})
  const p=await context.newPage()
  if(lan)await p.addInitScript(()=>history.replaceState(null,'',location.pathname+'?qa=1'))
  p.setDefaultTimeout(30000)
  p.on('pageerror',e=>{console.log(String(e.stack).slice(0,380));errors.push(e.message)})
  p.on('request',r=>{if(/^(https?|wss?):/i.test(r.url())&&!lan)requests.push(r.url().slice(0,100))})
  p.on('console',m=>{if(m.type()==='error'||/shader|mergeGeometries/i.test(m.text())){errors.push(m.text().slice(0,260));console.log(errors.at(-1))}})
  await p.addInitScript(()=>document.addEventListener('webglcontextlost',()=>window.lostGL=true,true))
  p.on('requestfailed',r=>{if(lan)console.log('Request failed',r.url().split('/').at(-1).slice(0,48),r.failure()?.errorText)})
  const t=Date.now()
  await p.goto(url,{timeout:105000,waitUntil:'domcontentloaded'})
  await p.waitForFunction(()=>document.getElementById('loading').hidden||/失败/.test(document.getElementById('loading-text').textContent),null,{timeout:135000})
  save('loaded',Date.now()-t,await p.locator('#loading-text').innerText())
  await p.waitForTimeout(650)
  return p
}
const shot=(p,id)=>p.screenshot({path:'preview-pages/'+id+'.jpg',quality:91})
const file=pathToFileURL('dist/MJU-Life-World.html').href+'?qa=1'
try{
  if(lan){
    const {createRoom}=createRequire(import.meta.url)('../room.cjs')
    const svc=createRoom()
    server=svc.server;await new Promise(ok=>server.once('listening',ok))
    const url=svc.urls()[0]
    const a=await load(url),b=await load(url,true)
    await a.waitForFunction(()=>qa.life.peers===1)
    await a.keyboard.press('j')
    await a.locator('#invite-lite').click()
    await a.waitForSelector('#lite-back')
    await a.locator('#close-life').click()
    await b.keyboard.down('KeyA');await b.waitForTimeout(850);await b.keyboard.up('KeyA')
    await a.waitForFunction(()=>document.querySelector('#crowd').textContent.includes('2 人'))
    await a.waitForTimeout(350)
    const visiblePeers=()=>qa.scene.children.filter(o=>o.visible&&o.name==='奶娃 · 主角').length
    await a.waitForFunction(()=>qa.scene.children.filter(o=>o.visible&&o.name==='奶娃 · 主角').length===2)
    await b.keyboard.press('b')
    await a.waitForFunction(()=>qa.scene.children.filter(o=>o.visible&&o.name==='奶娃 · 主角').length===1)
    await b.keyboard.press('b')
    await a.waitForFunction(()=>qa.scene.children.filter(o=>o.visible&&o.name==='奶娃 · 主角').length===2)
    save('peer skin swap',await a.evaluate(visiblePeers))
    await b.locator('#jump-pad').tap()
    await a.waitForFunction(()=>qa.life.state().peers.some(p=>p.j>.1),null,{timeout:3000})
    save('peer jump',true)
    await a.waitForFunction(()=>qa.life.state().peers.some(p=>p.j===0),null,{timeout:3000})
    await b.keyboard.press('g');await a.waitForTimeout(350);await a.keyboard.press('g')
    for(const page of [a,b])await page.waitForFunction(()=>localStorage.getItem('mju-life.pair')==='1')
    save('dual gesture',true);await shot(a,'room')
    for(const page of [a,b])assert(await page.evaluate(()=>!window.lostGL&&!qa.renderer.getContext().isContextLost()))
    save('paired',await a.locator('#crowd').innerText(),await b.locator('#crowd').innerText())
    await b.close();await a.waitForFunction(()=>document.querySelector('#crowd').textContent.includes('1 人'));save('expired')
  }else{
    const p=await load(file)
    const tick=()=>p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))))
    await shot(p,mode+'-entry')
    save('scene',await p.evaluate(()=>{const q=qa,r=q.renderer;return [q.walker.position.toArray(),document.querySelector('#interact').textContent,r.info.render.calls,r.info.render.triangles,r.domElement.width,r.getContext().getParameter(r.getContext().RENDERER)]}))
    if(mode==='bench'){
      const read=async id=>{
        await p.waitForTimeout(2100)
        const stats=await p.evaluate(async()=>{
          let f=0,steps=[],r=qa.renderer,gl=r.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info')
          const start=performance.now()
          while(performance.now()-start<3700){await new Promise(ok=>requestAnimationFrame(ok));f++}
          return [+(1000*f/(performance.now()-start)).toFixed(1),r.domElement.width,r.info.render.calls,r.info.render.triangles,ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'unknown']
        })
        save(id,stats)
      }
      await read('gate')
      await p.keyboard.down('KeyW');await read('gate-walk');await p.keyboard.up('KeyW')
      for(const id of ['gallery','boardwalk','field','rideRoad']){
        await p.evaluate(id=>qa.life.travel(id),id);await read(id)
      }
    }else if(mode==='play'||mode==='touch'){
      if(mode==='touch')await p.setViewportSize({width:393,height:852})
      const press=k=>p.keyboard.press(k),click=id=>p.locator(id).click()
      let n=0
      for(const id of ['gate','furong','gallery','clock','boxue','boardwalk','field','04047','mingda']){
        await press('j');await click('[data-trip="'+id+'"]');await tick()
        await press('e');await p.waitForSelector('#accept')
        if(id==='gate')await shot(p,'chat')
        await click('#accept');await tick()
        if(id==='field'){
          await p.keyboard.down('Shift');await p.keyboard.down('w')
          await p.waitForFunction(()=>document.getElementById('collected').textContent.startsWith('7'),null,{timeout:48000})
          await p.keyboard.up('w');await p.keyboard.up('Shift')
        }else{
          await click('#interact');await tick()
          if(id==='boxue'){await shot(p,'dusk');await click('#interact');await tick()}
        }
        if(id==='clock')await shot(p,'clock')
        const score=await p.locator('#collected').innerText()
        save('mission',id,score)
        n++;assert.ok(n===9?score==='全收集':score.startsWith(String(n)))
      }
      await press('j');await click('#album');await shot(p,'album')
      await click('#backlife');await click('[data-sky="night"]');await tick();await shot(p,'night')
      await press('v');await tick();await press('v');await press('j');await click('#quality');await click('[data-sky="day"]')
      await p.evaluate(()=>qa.life.travel('rideRoad'));await tick();await press('f');await p.keyboard.down('w');await p.waitForTimeout(2000);await p.keyboard.up('w');await shot(p,'cycling')
      assert.ok(await p.evaluate(()=>qa.walker.riding&&qa.walker.position.z<331))
      await press('f');await press('Escape');await tick();await shot(p,'explore')
      await p.reload({waitUntil:'domcontentloaded',timeout:90000})
      await p.waitForSelector('#world-phone',{timeout:120000})
      assert.equal(await p.locator('#collected').innerText(),'全收集');save('persistent',true)
    }else if(mode==='perf'){
      const stats=await p.evaluate(()=>{
        const groups={}
        qa.scene.traverseVisible(o=>{
          if(!o.geometry||!o.isMesh||!new THREEHack().test(o))return
          const name=(o.material.name||o.parent.name||o.parent.parent?.name||o.type)+(o.isInstancedMesh?'_inst':'')
          const g=groups[name]??=[0,0]
          g[0]+=Math.round((o.count||1)*(o.geometry.index?.count||o.geometry.attributes.position.count)/3);g[1]++
        })
        function THREEHack(){this.test=o=>true}
        return Object.entries(groups).sort((a,b)=>b[1][0]-a[1][0]).slice(0,32)
      });save(stats)
      for(const [i,x,z] of [[0,355,371],[1,358,363],[2,342,352],[3,350,359],[4,380,367],[5,392,368],[6,401,354],[7,414,344]]){
        await p.evaluate(([x,z])=>{qa.views.clock.spawn=[x,.16,z];qa.life.travel('clock');qa.camera.rotation.x=.208;qa.camera.position.y=.85},[x,z])
        await tick();await shot(p,'tower'+i)
      }
    }else if(mode!=='fast'){
      await p.locator('#world-phone').click();await p.locator('#wx-footprint').click();await shot(p,mode+'-diary');await p.locator('#close-life').click()
      for(const id of ['gate','furong','gallery','clock','boxue','boardwalk','field','04047','mingda','zhiyuan','aien','road1b','libRoad','rideRoad']){
        await p.evaluate(id=>qa.life.travel(id),id);await tick();await p.waitForTimeout(240)
        save(id,await p.evaluate(id=>[qa.walker.position.toArray().map(n=>+n.toFixed(2)),qa.life.places.find(p=>p.id===id)?.at?.toArray().map(n=>+n.toFixed(2)),document.querySelector('#interact').innerText],id))
        await shot(p,mode+'-'+id)
        if(mobile&&id==='gallery')break
      }
      await p.keyboard.press('f');await tick();save('ride',await p.evaluate(()=>qa.walker.riding));await shot(p,mode+'-bike')
    }
    save('fps',await p.evaluate(async()=>{const start=performance.now();let n=0;while(performance.now()-start<3700){await new Promise(ok=>requestAnimationFrame(ok));n++}return (n*1000/(performance.now()-start)).toFixed(1)}))
  }
  assert.equal(errors.length+requests.length,0)
}finally{
  writeFileSync('check/'+mode+'.json',JSON.stringify({log,requests,errors},null,2))
  await browser.close();server?.close()
}
