// Run with the Windows host's own Node runtime. No non-loopback sockets.
const assert=require('node:assert/strict')
const path=require('node:path')
const fs=require('node:fs')
const {createRoom}=require(path.join(process.cwd(),'room.cjs'))
async function check(){
  const {server,urls}=createRoom()
  try{
    await new Promise(r=>server.once('listening',r))
    assert.equal(server.address().address,'127.0.0.1')
    const url=urls()[0],origin=new URL(url).origin
    const get=await fetch(url)
    assert(get.ok&&(await get.text()).includes('campus-files'))
    const manifest=JSON.parse(fs.readFileSync('dist/manifest.json'))
    for(const file of Object.values(manifest)){
      const r=await fetch(url+file)
      assert.equal(r.status,200)
      assert.equal((await r.arrayBuffer()).byteLength,fs.statSync('dist/web/'+file).size)
    }
    const part=manifest['campus_exterior.glb']
    const data=fs.readFileSync('dist/web/'+part)
    const resume=start=>fetch(url+part,{headers:{Range:'bytes='+start+'-'}})
    const start=data.length-4096
    const tail=await resume(start)
    assert.equal(tail.status,206)
    assert.equal(tail.headers.get('content-range'),'bytes '+start+'-'+(data.length-1)+'/'+data.length)
    assert.deepEqual(Buffer.from(await tail.arrayBuffer()),data.subarray(start))
    const invalid=await resume(data.length)
    assert.equal(invalid.status,416)
    assert.equal(invalid.headers.get('content-range'),'bytes */'+data.length)
    const pose=(n,active=true)=>fetch(url+'sync',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({id:String(n).padStart(32,'0'),x:n,y:1,z:17,angle:.6,jump:.65,active,bike:n===1})})
    for(let n=1;n<=6;n++){
      const response=await pose(n)
      assert.equal(response.status,200)
      const entry=await response.json()
      assert.equal(entry.slot,n)
      assert.equal(entry.players.length,n-1)
      if(n>1){assert.equal(entry.players[0].b,true);assert.equal(entry.players[0].j,0)}
      if(n>2)assert.equal(entry.players[1].j,.65)
    }
    assert.equal((await pose(7)).status,429)
    assert.equal((await pose(3,false)).status,200)
    assert.equal((await (await pose(7)).json()).slot,3)
    console.log('Passed: local host kit, '+Object.keys(manifest).length+' assets, six active slots, seventh refused, released slot reused.')
  }finally{server.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1})
