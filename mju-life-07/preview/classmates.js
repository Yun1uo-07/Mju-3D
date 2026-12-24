import {createMascot} from './mascot.js'
import * as T from 'three'
import {createStudent} from './student.js'

export function makeRoom(scene, walker, light) {
  const joined=(location.protocol==='http:'||location.protocol==='https:') && /^\/[0-9a-f]{32}\/$/.test(location.pathname)
  if(!joined)return null
  const id=Array.from(crypto.getRandomValues(new Uint8Array(16)),i=>i.toString(16).padStart(2,'0')).join('')
  const names=['','白鹭','榕树','木棉','芙蓉','青芝','山茶']
  const players=new Map()
  let online=false, last=0, busy=false, mine='', full=false,poses=[]
  async function send(now) {
    last=now;busy=true
    try{
      const {x,y,z}=walker.position
      const response=await fetch('sync',{method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(2500),
        body:JSON.stringify({id,x,y,z,active:walker.active,angle:walker.heading,mascot:walker.skin==="mascot",bike:walker.riding,wave:walker.greeting})})
      full=response.status===429
      if(!response.ok)throw Error()
      const data=await response.json()
      mine=names[data.slot];poses=data.players;online=true
    } catch { online=false;poses=[] }
    finally {busy=false}
  }
  function status(){
    return online?mine+' · '+(poses.length+1)+' 人':full?'房间已满':'连接中'
  }
  const goal=new T.Vector3()
  function tick(dt,now) {
    if(!busy&&now-last>(online&&walker.active?115:1300))send(now)
    for(const [slot,player] of players)if(!walker.active||!poses.some(p=>p.slot+(p.m?10:0)===slot)){
      player.root.visible=false;player.shadePose(light.dir,false)
    }
    if(!walker.active)return
    for(const p of poses){
      const key=p.slot+(p.m?10:0)
      let avatar=players.get(key)
      goal.set(p.x,p.y,p.z)
      const distance=goal.distanceTo(walker.position),close=distance<112&&distance>.53
      if(!avatar&&close){
        avatar=p.m?createMascot(scene):createStudent(scene,p.slot);players.set(key,avatar)
      }
      if(!avatar)continue
      const root=avatar.root
      if(!close){root.visible=false;avatar.shadePose(light.dir,false);continue}
      if(!root.visible||goal.distanceTo(root.position)>14){
        root.position.copy(goal);root.rotation.y=p.a
      }
      root.visible=true
      if(avatar.riding!==p.b){avatar.riding=p.b;avatar.mount(p.b)}
      const ease=1-Math.exp(-dt*12),d=goal.distanceTo(root.position)*ease
      root.position.lerp(goal,ease)
      const diff=p.a-root.rotation.y
      root.rotation.y+=Math.atan2(Math.sin(diff),Math.cos(diff))*ease
      if(p.b)avatar.ride(d,root.rotation.y,0,0,false)
      else{
        avatar.animate(d,dt,d>3*dt,p.a);avatar.wave(dt,now/1000,p.w)
      }
      avatar.shadePose(light.dir,light.daylight)
    }
  }
  return {tick,status,get poses(){return poses},names}
}

// Arc-length parameterisation keeps runners at a constant speed on both bends.
export function makeRunners(scene,meta,walker,light) {
  const laps=Object.values(meta.tracks).map(track=>{
    const line=track.loop.map(([x,z])=>new T.Vector3(x,.125,z))
    if(line[0].distanceTo(line.at(-1))>.001)line.push(line[0].clone())
    const distances=[0]
    for(let i=1;i<line.length;i++)distances.push(distances.at(-1)+line[i].distanceTo(line[i-1]))
    return {line,distances,center:new T.Box3().setFromPoints(line).getCenter(new T.Vector3())}
  })
  const athletes=[],p=new T.Vector3(),dir=new T.Vector3()
  let time=0
  return (dt,camera)=>{
    time+=dt
    const lap=laps.find(l=>camera.position.distanceTo(l.center)<183)
    for(let j=0;j<3;j++){
      let runner=athletes[j]
      if(lap){
        const {distances,line}=lap,speed=3.2+.47*j
        const d=(time*speed+j*19+7)%distances.at(-1),i=distances.findIndex(t=>t>d)
        dir.subVectors(line[i],line[i-1]).normalize()
        p.copy(line[i-1]).addScaledVector(dir,d-distances[i-1])
        if(camera.position.distanceTo(p)<76){
          if(!runner)runner=athletes[j]=createStudent(scene,2+j,true)
          const angle=Math.atan2(-dir.x,-dir.z)
          runner.root.visible=true;runner.root.rotation.y=angle
          runner.root.position.copy(p)
          runner.animate(dt*speed,dt,true,angle);runner.shadePose(light.dir,light.daylight)
          continue
        }
      }
      if(runner){runner.root.visible=false;runner.shadePose(light.dir,false)}
    }
  }
}
