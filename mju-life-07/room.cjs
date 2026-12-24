// One disposable room. No uploads, file listings, tracking, chat, or persistent records.
const http=require('node:http'), crypto=require('node:crypto'), fs=require('node:fs')
const os=require('node:os'),path=require('node:path')
function createRoom(lan=false,port=0,tls=null) {
  if(tls&&lan)throw Error('Choose a single transport')
  const scheme=tls?'https://':'http://'
  const pathRoot='/'+crypto.randomBytes(16).toString('hex')+'/'
  const html=path.join(__dirname,'dist',tls?'MJU-Life.html.gz':'MJU-Life.html'),size=fs.statSync(html).size
  const state=new Map(),addresses=['127.0.0.1']
  if(lan)for(const faces of Object.values(os.networkInterfaces()))for(const f of faces){
    if(f.family==='IPv4' && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(f.address))addresses.push(f.address)
  }
  function origin(host){return 'http://'+host+':'+server.address().port}
  function urls(){return tls?[tls.origin+pathRoot]:addresses.map(a=>origin(a)+pathRoot)}
  let downloads=0,windowStart=0,requests=0
  const handler=(req,res)=>{
    res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Cache-Control','no-store')
    res.setHeader('X-Content-Type-Options','nosniff')
    const error=n=>{res.writeHead(n);res.end()}
    const requested=scheme+req.headers.host
    if(tls?requested!==tls.origin:!addresses.some(a=>origin(a)===requested))return error(403)
    res.setHeader('X-Frame-Options','DENY')
    if(tls){
      if(Date.now()-windowStart>=1000){requests=0;windowStart=Date.now()}
      if(++requests>180)return error(429)
    }
    if(req.method==='GET'&&req.url===pathRoot){
      if(tls){
        if(downloads>=8)return error(429)
        downloads++;res.once('close',()=>downloads--)
        res.setHeader('Content-Encoding','gzip')
      }
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Length':size})
      const body=fs.createReadStream(html);body.on('error',()=>res.destroy());res.on('close',()=>body.destroy());body.pipe(res);return
    }
    if(req.method!=='POST'||req.url!==pathRoot+'sync')return error(404)
    if(req.headers.origin!==requested||req.headers['content-type']!=='application/json')return error(403)
    let raw=''
    req.on('data',b=>{raw+=b;if(raw.length>512)req.destroy()})
    req.on('end',()=>{
      let s
      try{s=JSON.parse(raw)}catch{return error(400)}
      if(!s||typeof s.id!=='string'||typeof s.active!=='boolean'||!/^[0-9a-f]{32}$/.test(s.id)||![s.x,s.y,s.z,s.angle].every(n=>Number.isFinite(n)&&Math.abs(n)<1300)||s.y< -2||s.y>95)return error(400)
      const now=Date.now()
      for(const [k,v] of state)if(now-v.last>4800)state.delete(k)
      if(!s.active)state.delete(s.id)
      if(state.size>=6&&!state.has(s.id)&&s.active)return error(429)
      const used=new Set([...state.values()].map(v=>v.pose.slot))
      const slot=state.get(s.id)?.pose.slot??[1,2,3,4,5,6].find(i=>!used.has(i))
      if(s.active)state.set(s.id,{last:now,pose:{slot,x:s.x,y:s.y,z:s.z,a:s.angle,m:!!s.mascot,w:!!s.wave,b:!!s.bike}})
      res.writeHead(200,{'Content-Type':'application/json'})
      res.end(JSON.stringify({slot,players:[...state.keys()].filter(k=>k!==s.id).map(k=>state.get(k).pose)}))
    })
  }
  const server=tls?require('node:https').createServer({key:tls.key,cert:tls.cert,minVersion:'TLSv1.2'},handler):http.createServer(handler)
  server.requestTimeout=10000
  server.headersTimeout=10000
  if(tls){server.maxConnections=64;server.setTimeout(45000)}
  server.listen(port,tls?tls.bind:lan?'0.0.0.0':'127.0.0.1')
  return {server,urls}
}
module.exports={createRoom}
if(require.main===module) {
  const {server,urls}=createRoom(process.argv.includes('--lan'))
  server.once('listening',()=>{
    console.log('\n  闽大同游  ·  6 人局域网房间\n  保持窗口开启，关闭后房间解散。\n  仅与同一可信网络的朋友分享地址。\n')
    urls().forEach((url,i)=>console.log(i?'  邀请同学  '+url:'  本机进入  '+url))
    if(urls().length===1)console.log('  未检测到私有局域网地址，当前仅本机可玩。')
    if(process.argv.includes('--open')&&process.platform==='win32')require('node:child_process').spawn('rundll32.exe',['url.dll,FileProtocolHandler',urls()[0]],{stdio:'ignore',windowsHide:true}).unref()
  })
}
