import {chromium} from 'playwright-core'
import {once} from 'node:events'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
const kit=process.argv.includes('--kit')
const room=createRequire(import.meta.url)(kit?'../check/kit022/room.cjs':'../room.cjs').createRoom()
await once(room.server,'listening')
const b=await chromium.launch({channel:'msedge',args:['--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
const errors=[]
async function join(phone){
 const p=await b.newPage({viewport:phone?{width:390,height:844}:{width:1120,height:690},hasTouch:phone,isMobile:phone})
 p.setDefaultTimeout(17000)
 p.on('pageerror',e=>{if(errors.length<4){errors.push(e.message);console.log(e.stack)}})
 await p.addInitScript(()=>history.replaceState(null,'',location.pathname+'?qa=1'))
 await p.goto(room.urls()[0],{waitUntil:'domcontentloaded',timeout:95000})
 await p.waitForFunction(()=>window.qa?.life?.game?.me&&document.querySelector('#loading').hidden,null,{timeout:120000})
 await p.evaluate(()=>{
   window.r=qa.walker
   window.peers=()=>qa.scene.children.filter(o=>o.userData.peer&&o.visible)
 })
 p.hit=id=>p.locator('#'+id)[phone?'tap':'click']()
 p.pick=async id=>{for(const item of ['world-phone','wx-characters','cc-cast-'+id,'cc-use'])await p.hit(item)}
 return p
}
const verify=(p,id,name)=>p.waitForFunction(([id,name])=>{
 const pose=qa.life.state().peers[0]
 return (pose?.skin||'mascot')===id&&peers().length===1&&peers()[0].name===name
},[id,name])
try{
 const a=await join(false),m=await join(true)
 await a.waitForFunction(()=>qa.life.peers===1)
 await a.pick('mascot');await m.pick('egg')
 await a.keyboard.down('d');await a.waitForTimeout(1070);await a.keyboard.up('d')
 await a.keyboard.down('w');await a.waitForTimeout(900);await a.keyboard.up('w')
 await verify(a,'egg','奶蛋')
 await verify(m,'mascot','奶娃 · 主角')
 assert.equal(await a.evaluate(()=>peers()[0].getObjectByName('校园电动车')===undefined),true)
 await a.hit('social')
 await m.waitForFunction(()=>qa.life.state().peers[0]?.w)
 await m.waitForTimeout(350)
 await m.screenshot({path:'check/cast-peer-wave.jpg',quality:92})
 await a.hit('ride-mode')
 await m.waitForFunction(()=>peers()[0]?.getObjectByName('校园电动车')?.visible)
 await a.pick('egg')
 await verify(m,'egg','奶蛋')
 await m.waitForFunction(()=>peers()[0]?.getObjectByName('校园电动车')?.visible)
 await a.hit('ride-mode')
 await m.waitForFunction(()=>!peers()[0]?.getObjectByName('校园电动车')?.visible)
 await m.pick('mascot')
 await verify(a,'mascot','奶娃 · 主角')
 await m.hit('world-phone');await m.hit('cc-shop');await m.hit('cc-color1');await m.hit('cc-apply');await m.hit('close-life')
 await a.waitForFunction(()=>qa.life.state().peers[0]?.suit===1)
 await m.hit('social')
 await a.waitForFunction(()=>qa.life.state().peers[0]?.w)
 await a.screenshot({path:'check/cast-peer.jpg',quality:92})
 await a.pick('mascot')
 await m.waitForFunction(()=>peers().length===1&&peers()[0].name.includes('奶娃'))
 assert.deepEqual(errors,[])
 console.log('PASS LAN × 2 • desktop and touch • all avatars, gestures, suit, mount / swap / dismount',kit?'kit':'workspace')
}finally{await b.close();room.server.close()}
