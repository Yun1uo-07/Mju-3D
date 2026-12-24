// Single invitation-only session. No public room listing, no proxy headers.
// The game and the synchronization endpoint share the same HTTPS origin.
const fs=require('node:fs')
const {createRoom}=require('./room.cjs')
function start(env){
 if(!env.ROOM_ORIGIN||!env.ROOM_KEY||!env.ROOM_CERT)throw Error('请配置 ROOM_ORIGIN、ROOM_CERT、ROOM_KEY')
 const site=new URL(env.ROOM_ORIGIN)
 if(site.protocol!=='https:'||site.pathname!=='/'||site.search||site.hash||site.username||site.password)
   throw Error('ROOM_ORIGIN 只填写 https://域名:端口')
 const bind=env.ROOM_BIND||'127.0.0.1'
 if(!['127.0.0.1','0.0.0.0'].includes(bind))throw Error('ROOM_BIND 须为 127.0.0.1 或 0.0.0.0')
 const room=createRoom(false,Number(site.port||443),{origin:site.origin,bind,
   key:fs.readFileSync(env.ROOM_KEY),cert:fs.readFileSync(env.ROOM_CERT)})
 const timer=setTimeout(()=>{
  room.server.close()
  room.server.closeAllConnections()
 },2*60*60*1000)
 timer.unref()
 room.server.once('close',()=>clearTimeout(timer))
 return room
}
module.exports={start}
if(require.main===module){
 try{
  const room=start(process.env)
  room.server.on('error',err=>{console.error('开房失败',err.code);process.exitCode=1})
  room.server.once('listening',()=>{
    console.log('6 人邀请测试，最多开放 2 小时。按 Ctrl+C 关房。')
    if(room.server.address().address==='127.0.0.1')console.log('仅本机监听。')
    console.log('仅私发给受邀玩家，链接包含入场凭据。\n'+room.urls()[0])
  })
 }catch(err){console.error('房间启动失败',err.code||err.message);process.exitCode=1}
}
