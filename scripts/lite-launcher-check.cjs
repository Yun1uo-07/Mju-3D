// Exercise actual cmd parsing and bundled Node. Override only the listener
// address and the OS browser hand-off inside this test subprocess.
const assert=require('node:assert/strict')
const os=require('node:os'),http=require('node:http'),cp=require('node:child_process')
const {pathToFileURL}=require('node:url')
if(require.main===module){
  for(const [name,busy] of [['Start-Room.cmd',false],['双击开房.cmd',false],['双击开房.cmd',true]]){
    const cmd=name==='Start-Room.cmd'?name:'chcp 65001 >nul && '+name
    const r=cp.spawnSync(process.env.ComSpec,['/d','/c',cmd],{
      windowsHide:true,timeout:18000,encoding:'utf8',env:{...process.env,TEST_PORT_BUSY:busy?'1':'0',NODE_OPTIONS:'--require="'+__filename.replaceAll('\\','/')+'"'}
    })
    if(!busy&&r.stderr)console.error(r.stderr.slice(0,400))
    assert.equal(r.status,0,r.stderr)
    assert(r.stdout.includes('HANDOFF_OK'),name+' did not open an invitation')
    assert(r.stdout.includes(require('../package.json').version.split('.').slice(0,2).join('.')))
    if(busy)assert(r.stderr.includes('临时端口'))
    console.log(name,busy?'port fallback OK':'preferred port OK')
  }
}else{
  os.networkInterfaces=()=>({mock:[{family:'IPv4',address:'192.168.99.42'}]})
  let server
  const listen=http.Server.prototype.listen
  http.Server.prototype.listen=function(port,host){
    assert.equal(host,'0.0.0.0')
    if(!server){
      assert.equal(port,51314)
      server=this
      if(process.env.TEST_PORT_BUSY==='1'){
        process.nextTick(()=>this.emit('error',Object.assign(new Error('port busy'),{code:'EADDRINUSE'})))
        return this
      }
    }else assert.equal(port,0)
    return listen.call(server,port,'127.0.0.1')
  }
  cp.spawn=(name,args)=>{
    assert.equal(name,'rundll32.exe')
    assert(args[1].endsWith('/#invite'))
    const u=new URL(args[1])
    assert.equal(u.hostname,'127.0.0.1')
    ;(async()=>{
      try{
        const html=await (await fetch(u)).text()
        assert(html.includes('id="invite-friends"')&&html.includes('stick-knob'))
        const codes=await (await fetch(new URL('invite',u))).json()
        assert.equal(codes.length,1)
        assert.equal(codes[0].url,u.href.split('#')[0].replace('127.0.0.1','192.168.99.42'))
        console.log('HANDOFF_OK')
      }finally{server.close()}
    })()
    return {unref(){}}
  }
}
