import config from '../course.json'
import * as T from 'three';

export const cruiseSpeed=9.6, boostSpeed=13;
const approach=(x,target,amount)=>x+T.MathUtils.clamp(target-x,-amount,amount);
export function drive(state,dt,throttle,turn,boost,brake){
  const opposing=state.speed*throttle<0;
  const target=brake||opposing?0:throttle<0?throttle*2.35:throttle*(boost?boostSpeed:cruiseSpeed);
  const accel=brake?13:opposing?9:!throttle?3.2:4.6;
  state.speed=approach(state.speed,target,dt*accel);
  state.turn=approach(state.turn,-turn,dt*(turn?5.1:7));
  const ratio=state.speed/boostSpeed;
  const rate=state.turn*Math.sign(ratio)*Math.min(2.15,Math.abs(state.speed)*.73)/(1+1.1*Math.abs(ratio));
  state.lean=approach(state.lean,state.turn*ratio*ratio*.286,dt*1.34);
  return {rotation:rate*dt,braking:brake||opposing};
}

// The gates coincide with the four real crossings. Only the current target
// is drawn. No light rings, timing or score display outside this optional run.
export function createCourse(scene, tell){
  const gates=config.ride
  const marker=new T.Group();
  scene.add(marker);marker.visible=false;
  const paint=new T.MeshBasicMaterial({color:0x2bffd2,transparent:true,opacity:.82,depthWrite:false});
  const arc=new T.Mesh(new T.TorusGeometry(2.48,.056,8,56,Math.PI),paint);
  marker.add(arc);
  const clock=document.getElementById('course'), key='mju.ride.east.v1';
  let index=0, time=0,started=false;
  function point(){
    const [,x,z]=gates[index];
    marker.position.set(x,.17,z);
  }
  let notify=()=>{}
  function clear(finished=false){
    if(marker.visible&&started&&!finished)notify('park')
    marker.visible=false;clock.hidden=true;
  }
  function start(){
    marker.visible=true;clock.hidden=false;index=0;time=0;started=false;point();
    clock.textContent='穿过 4 道光门 · 起步计时';
  }
  function tick(dt,pos,distance){
    if(!marker.visible)return;
    if(distance&&!started){started=true;notify('ride')}
    if(!started)return;
    time+=dt;
    if(pos.z<=marker.position.z && pos.z>=marker.position.z-1 && Math.abs(pos.x-marker.position.x)<2.4){
      if(++index===gates.length){
        const result=notify('cross',Math.round(time*1000));clear(true);
        let record=Infinity;
        try{
          record=Number(localStorage.getItem(key))||Infinity;
          if(time<record)localStorage.setItem(key,String(time));
        }catch{} // file: storage can be disabled
        clock.hidden=false;
        clock.textContent='4 / 4  ·  '+time.toFixed(1)+' 秒  ·  '+(time<record?'个人最佳':'最佳 '+record.toFixed(1)+' 秒');
        tell(result?'山水杯 · '+result+'　R 重试':'东侧路挑战完成，继续骑行或按 R 重试',3800);
        return;
      }
      point();
    }
    const dx=marker.position.x-pos.x,dz=marker.position.z-pos.z;
    const range=Math.round(Math.hypot(dx,dz));
    clock.textContent=index+'/4  ·  '+gates[index][0]+'  '+range+' m  ·  '+time.toFixed(1)+' s'+(dz>1?'  需折返':'');
  }
  return {start,clear,tick,listen(fn){notify=fn}};
}
