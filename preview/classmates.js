import {repaint} from './scooter.js'
import {makeLink} from './room-link.js'
import {avatar as makeAvatar,peerSkin} from './characters.js'
import * as T from 'three'
import {createStudent} from './student.js'

export function makeRoom(scene, walker, light, tell) {
  const joined=(location.protocol==='http:'||location.protocol==='https:') && /^\/[0-9a-f]{32}\/$/.test(location.pathname)
  if(!joined||document.querySelector('meta[name="mju-solo"]'))return null
  const link=makeLink(walker,tell)
  let poses=[]
  const names=['','白鹭','榕树','木棉','芙蓉','青芝','山茶']
  const players=new Map()
  const poseKey=p=>p.slot+'-'+peerSkin(p)
  function status(){
    return link.status||names[link.current.slot]+' · '+(poses.length+1)+' 人'
  }
  const goal=new T.Vector3()
  function tick(dt,now) {
    link.tick(now)
    poses=link.current?.players??[]
    for(const [slot,player] of players)if(!walker.active||!poses.some(p=>poseKey(p)===slot)){
      player.root.visible=false;player.shadePose(light.dir,false)
    }
    if(!walker.active)return
    for(const p of poses){
      const key=poseKey(p)
      let avatar=players.get(key)
      goal.set(p.x,p.y,p.z)
      const distance=goal.distanceTo(walker.position),close=p.bus==null&&distance<112&&distance>.53
      if(!avatar&&close){
        avatar=makeAvatar(scene,peerSkin(p))
        avatar.root.userData.peer=p.slot
        players.set(key,avatar)
      }
      if(!avatar)continue
      avatar.dress(p.suit||0)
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
      if(p.b)repaint(root,p.paint||0)
      if(p.b)avatar.ride(d,root.rotation.y,0,0,false)
      else{
        avatar.air=T.MathUtils.damp(avatar.air||0,p.j||0,26,dt);if(avatar.air<.004)avatar.air=0;
        avatar.animate(d,dt,d>3*dt,p.a,avatar.air);avatar.wave(dt,now/1000,p.w)
      }
      avatar.shadePose(light.dir,light.daylight)
    }
  }
  return {tick,status,get poses(){return poses},names,act:link.act,now:link.now,
    get state(){
      const packet=link.current
      if(!packet?.game)return null
      packet.game.slot=packet.slot
      return packet.game
    }
  }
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
  return (dt,camera,training=false,clock)=>{
    time=clock?clock.seconds+clock.seed%97:time+dt
    const lap=!training&&(!clock||clock.hour>=6&&clock.hour<23)&&laps.find(l=>camera.position.distanceTo(l.center)<183)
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
