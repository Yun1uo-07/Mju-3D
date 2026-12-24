import {createRequire} from 'node:module'
import {once} from 'node:events'
import {createServer} from 'node:net'
import {createHash} from 'node:crypto'
import {writeFileSync,readFileSync} from 'node:fs'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const {start}=createRequire(import.meta.url)('../check/invite075/invite.cjs')
const dir=process.argv[2]
const probe=createServer()
probe.listen(0,'127.0.0.1');await once(probe,'listening')
const origin='https://127.0.0.1:'+probe.address().port
await new Promise(r=>probe.close(r))
const env={ROOM_ORIGIN:origin,ROOM_KEY:dir+'/test.key',ROOM_CERT:dir+'/test.crt'}
const {server,urls}=start(env)
const log={errors:[],sync:0,other:0}
let b
try{
 await once(server,'listening')
 assert.equal(server.address().address,'127.0.0.1')
 const u=urls()[0]
 assert.equal((await fetch(origin+'/')).status,404)
 const post=(n,active=true,source=origin)=>fetch(u+'sync',{method:'POST',headers:{Origin:source,'Content-Type':'application/json'},
  body:JSON.stringify({id:String(n).padStart(32,'0'),x:n,y:.16,z:44,angle:1,active,mascot:true,bike:n===1,wave:n===2})})
 assert.equal((await post(1,true,'https://example.com')).status,403)
 for(let n=1;n<=6;n++){
   const data=await (await post(n)).json()
   assert.equal(data.players.length,n-1)
   if(n>1)assert.equal(data.players[0].b,true)
   if(n>2)assert.equal(data.players[1].w,true)
 }
 assert.equal((await post(7)).status,429)
 await post(1,false)
 assert.equal((await (await post(7)).json()).slot,1)
 for(let n=2;n<=7;n++)await post(n,false)
 log.seats=6
 const response=await fetch(u)
 assert.equal(response.headers.get('content-encoding'),'gzip')
 log.sha=createHash('sha256').update(new Uint8Array(await response.arrayBuffer())).digest('hex')
 assert.equal(log.sha,readFileSync('check/tested.txt','utf8').trim().toLowerCase())
 console.log('TLS delivery, room isolation, 6 slots and replacement passed')
 b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist']})
 // Only this temporary localhost test context uses an untrusted certificate.
 const p=await b.newPage({ignoreHTTPSErrors:true,viewport:{width:1000,height:628}})
 await p.route('**/*',r=>{if(!r.request().url().startsWith(origin+'/')){log.other++;return r.abort()}return r.continue()})
 p.on('pageerror',e=>log.errors.push(e.message))
 p.on('response',r=>{if(r.url()===u+'sync'&&r.ok())log.sync++})
 await p.goto(u,{timeout:100000,waitUntil:'domcontentloaded'})
 await p.waitForFunction(()=>document.querySelector('#crowd').textContent.includes('1 人'),null,{timeout:145000})
 await post(4)
 await p.waitForFunction(()=>document.querySelector('#crowd').textContent.includes('2 人'),null,{timeout:4400})
 log.pair=true
 await post(4,false)
 await p.waitForFunction(()=>document.querySelector('#crowd').textContent.includes('1 人'))
 assert.ok(log.sync>1&&!log.errors.length&&!log.other)
 console.log('local HTTPS browser, sync and leave passed')
}finally{
 if(b)await b.close()
 server.close();server.closeAllConnections()
 writeFileSync('check/https075.json',JSON.stringify(log,null,2))
}
