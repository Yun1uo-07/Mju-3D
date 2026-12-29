// One disposable room. No uploads, file listings, tracking, chat, or persistent records.
const http=require('node:http'), crypto=require('node:crypto'), fs=require('node:fs')
const os=require('node:os'),path=require('node:path')
const {createGames}=require('./friends.cjs')
function createRoom(lan=false,port=0,tls=null) {
  if(tls&&lan)throw Error('Choose a single transport')
  const scheme=tls?'https://':'http://'
  const pathRoot='/'+crypto.randomBytes(16).toString('hex')+'/'
  const root=path.join(__dirname,'dist','web')
  const html=path.join(root,'index.html.gz')
  const allowed=new Set(Object.values(JSON.parse(fs.readFileSync(path.join(__dirname,'dist','manifest.json'),'utf8'))))
  for(const file of allowed)if(!/^[a-f0-9]{24}\.bin$/.test(file))throw Error('非法资源名')
  function invitation(url){
    const QR=require('./runtime/QRCode')
    const qr=new QR(-1,0)
    qr.addData(url);qr.make()
    const n=qr.getModuleCount()
    let d=''
    for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(qr.isDark(y,x))d+='M'+x+' '+y+'h1v1h-1z'
    return '<svg xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" viewBox="-4 -4 '+(n+8)+' '+(n+8)+'"><rect x="-4" y="-4" width="100%" height="100%" fill="white"/><path d="'+d+'"/></svg>'
  }
  const world={seed:crypto.randomBytes(4).readUInt32LE(0),epoch:Date.now()}
  const games=createGames(),addresses=['127.0.0.1']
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
    if(req.method==='GET'&&req.url.startsWith(pathRoot)){
      const part=req.url.slice(pathRoot.length)
      // Guests can re-share only their own URL. Interface enumeration stays local.
      if(part==='invite'){
        const host=!tls&&requested===origin('127.0.0.1')&&req.socket.remoteAddress==='127.0.0.1'
        const links=host?urls().slice(1):[requested+pathRoot]
        res.writeHead(200,{'Content-Type':'application/json'})
        return res.end(JSON.stringify(links.map(url=>({url,svg:invitation(url)}))))
      }
      if(part&&!allowed.has(part))return error(404)
      if(downloads>=40)return error(429)
      const file=part?path.join(root,part):html
      const size=fs.statSync(file).size
      let start=0
      if(part){
        res.setHeader('Accept-Ranges','bytes')
        if(req.headers.range){
          const match=/^bytes=(\d+)-$/.exec(req.headers.range)
          if(!match||Number(match[1])>=size){
            res.setHeader('Content-Range','bytes */'+size)
            return error(416)
          }
          start=Number(match[1])
          res.setHeader('Content-Range','bytes '+start+'-'+(size-1)+'/'+size)
        }
      }
      downloads++;res.once('close',()=>downloads--)
      if(part)res.setHeader('Cache-Control','private, max-age=86400, immutable')
      else res.setHeader('Content-Encoding','gzip')
      res.writeHead(part&&req.headers.range?206:200,{'Content-Type':part?'application/octet-stream':'text/html; charset=utf-8','Content-Length':size-start})
      const stream=fs.createReadStream(file,{start})
      stream.on('error',()=>res.destroy());res.on('close',()=>stream.destroy());stream.pipe(res);return
    }
    if(req.method!=='POST'||req.url!==pathRoot+'sync')return error(404)
    if(req.headers.origin!==requested||req.headers['content-type']!=='application/json')return error(403)
    let raw=''
    req.on('data',b=>{raw+=b;if(raw.length>1024)req.destroy()})
    req.on('end',()=>{
      let s
      try{s=JSON.parse(raw)}catch{return error(400)}
      if(!s||typeof s.id!=='string'||typeof s.active!=='boolean'||!/^[0-9a-f]{32}$/.test(s.id)||![s.x,s.y,s.z,s.angle].every(n=>Number.isFinite(n)&&Math.abs(n)<1300)||s.y< -2||s.y>95)return error(400)
      const reply=games.sync(s,Date.now())
      if(!reply)return error(429)
      res.writeHead(200,{'Content-Type':'application/json'})
      reply.game.world=world
      res.end(JSON.stringify(reply))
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
  // A fresh invitation path still expires with this room. Prefer a stable
  // browser origin so regular visitors keep their local progress on restart.
  const lan=process.argv.includes('--lan')
  const preferred=51314
  const {server,urls}=createRoom(lan,lan?preferred:0)
  if(lan)server.once('error',function retry(err){
    if(!['EADDRINUSE','EACCES'].includes(err.code))throw err
    console.warn('常用端口不可用，改用临时端口。本次可能读不到之前的个人进度。')
    server.listen(0,'0.0.0.0')
  })
  server.once('listening',()=>{
    console.log('\n  闽大同游 0.22 我的校园  ·  6 人局域网房间\n  保持窗口开启，关闭后房间解散。进游戏后点「邀请好友」即可查看二维码。\n  仅与同一可信网络的朋友分享地址。\n')
    urls().forEach((url,i)=>console.log(i?'  邀请同学  '+url:'  本机进入  '+url))
    if(urls().length===1)console.log('  未检测到私有局域网地址，当前仅本机可玩。')
    if(process.argv.includes('--open')&&process.platform==='win32')require('node:child_process').spawn('rundll32.exe',['url.dll,FileProtocolHandler',urls()[0]+"#invite"],{stdio:'ignore',windowsHide:true}).unref()
  })
}
