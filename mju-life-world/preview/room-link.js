// The same HTTP polling loop carries poses and ordered, retryable game actions.
// Each browser clock is monotonic. Fast round trips estimate the room offset.
export function makeLink(walker, tell) {
  const id=Array.from(crypto.getRandomValues(new Uint8Array(16)),i=>i.toString(16).padStart(2,'0')).join('')
  const headers={'Content-Type':'application/json'}
  const queue=[]
  let serial=0, last=-Infinity, lastGood=-Infinity, busy=false, failed=false, full=false
  let snapshot=null,offset=null,bestRtt=Infinity, lastError=0, previousActive=false
  const now=()=>performance.now()+(offset??(Date.now()-performance.now()))
  function act(kind,data={}){
    if(!walker.active||!snapshot||queue.length>=16)return false
    const key=JSON.stringify({kind,...data})
    if(queue.some(entry=>entry.key===key))return false
    const op={kind,...data,by:snapshot.game.me,n:++serial}
    // Do not lose a crossing when the user immediately retries or dismounts.
    const frozen=kind==='cross'||kind==='ride'||kind==='shoot'?body(true,op):null
    queue.push({key,op,frozen})
    last=-Infinity
    return true
  }
  function body(active,op){
    const {x,y,z}=walker.position
    return JSON.stringify({id,x,y,z,active,angle:walker.heading,jump:walker.jumpHeight,
      occupied:!!walker.occupied?.(),skin:walker.skin,mascot:walker.skin==='mascot',suit:walker.suit,home:walker.openHouse,bike:walker.riding,bus:walker.bus,coach:walker.coach,paint:walker.paint,wave:walker.greeting,op})
  }
  function reset(){snapshot=null;queue.length=0;lastGood=-Infinity;offset=null;bestRtt=Infinity}
  async function send(at){
    last=at;busy=true
    const began=performance.now(), active=walker.active, entry=active?queue[0]:null, op=entry?.op
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),2500)
    try{
      const response=await fetch('sync',{method:'POST',headers,signal:controller.signal,body:entry?.frozen??body(active,op)})
      full=response.status===429
      if(!response.ok)throw Error('room unavailable')
      const data=await response.json(),end=performance.now()
      if(!active||!walker.active){reset();return}
      const sample=data.now-(began+end)*.5
      if(Number.isFinite(sample)){
        // The first reply can sit behind shader compilation for seconds.
        // Replace that estimate on a faster poll before either runner starts.
        const rtt=end-began
        if(offset===null||(rtt<bestRtt&&bestRtt>90)||(!snapshot?.game?.activity?.start&&rtt<bestRtt))
          offset=sample
        else if(rtt<Math.min(280,bestRtt+65))offset+=Math.max(-4,Math.min(4,(sample-offset)*.16))
        bestRtt=Math.min(bestRtt,rtt)
      }
      if(snapshot?.game&&data.game?.me!==snapshot.game.me){
        queue.length=0;tell('已重新入房，请重新组队',2400)
      }
      snapshot=data;lastGood=end;failed=false
      if(op&&data.game?.ack>=op.n){
        if(queue[0]?.op===op)queue.shift()
        if(data.game.error&&op.n!==lastError){lastError=op.n;tell(data.game.error,2400)}
        if(queue.length)last=-Infinity
      }
    }catch{
      failed=true
      if(full)reset()
    }finally{clearTimeout(timer);busy=false}
  }
  function tick(at){
    if(previousActive!==walker.active){
      previousActive=walker.active;last=-Infinity
      if(!walker.active)reset()
    }
    if(snapshot&&performance.now()-lastGood>10000)reset()
    const delay=full||!snapshot?1250:failed?350:snapshot.game?.service?80:115
    if(!busy && (walker.active||last===-Infinity) && at-last>=delay)send(at)
  }
  window.addEventListener('pagehide',()=>{
    if(!walker.active)return
    fetch('sync',{method:'POST',headers,body:body(false),keepalive:true}).catch(()=>{})
  })
  return {act,now,tick,
    get current(){return snapshot},
    get status(){return full?'房间已满':!snapshot?'连接中':performance.now()-lastGood>1500?'重连中':''}
  }
}
