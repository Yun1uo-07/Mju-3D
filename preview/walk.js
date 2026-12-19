import {collisionQueries} from './nearby.js';
import {Raycaster, Vector3, MathUtils} from 'three';
import {createStudent} from './student.js';
import {southViews,promenade} from './axis.js';

const v=(...xyz)=>new Vector3(...xyz);
const $=id=>document.getElementById(id);
const clamp=MathUtils.clamp;

export function createWalker({scene,camera,orbit,canvas,collisions,meta,views,wake,tell}) {
  const keys=new Set(),ray=new Raycaster(),down=v(0,-1,0);
  const eye=1.65, coarse=matchMedia('(pointer:coarse)').matches;
  const student=createStudent(scene);
  const queries=collisionQueries(collisions);
  const feet=v(),was=v(),focus=v(),move=v(),head=v(),back=v(),probe=v(),side=v();
  const button=$('btn-walk').querySelector('span'),mode=$('view-mode'),jog=$('run-mode');
  let active=false,drag,yaw,pitch,third=true,running=false,boom=5.35,actual=boom;
  let waitForGround=false,guideIndex=0,guiding=false;
  const guide=$('guide'),guideLabel=guide.querySelector('span');
  const direction=v();
  function setGuide(on){
    guiding=on;
    guide.classList.toggle('active',on);
    guideLabel.textContent=on?'暂停沿线漫游':guideIndex?'继续前往芙蓉广场':'沿中轴去芙蓉广场';
  }
  guide.onclick=()=>{
    if(!guiding && guideIndex===0)setRunning(true);
    setGuide(!guiding);
    tell(guiding?'沿林荫道前往芙蓉广场，移动或拖动可接管':'已暂停，可自由转动镜头',2700);
  };
  const nearby=range=>queries(feet,range);
  function hit(origin,direction,range,objects){
    ray.set(origin,direction);ray.far=range;
    return ray.intersectObjects(objects,false)[0];
  }
  function floor(pos,objects){
    probe.copy(pos);probe.y+=.43;
    return hit(probe,down,2.35,objects);
  }
  function enter(id) {
    guideIndex=0;setGuide(false);guide.hidden=id!=='gate';
    was.copy(camera.position);focus.copy(orbit.target);
    const entry=meta.indoor_buildings[id==='overview'?'04063':id]?.entrances[0];
    const landmark=views[id]?.spawn?views[id]:null;
    let target;
    if(landmark){
      feet.set(...landmark.spawn);target=v(...landmark.pin);
      // The front of the English letters faces the street. Spawn on the lawn
      // looking inland towards the Chinese name, even if the orbit target differs.
      if(southViews[id] && camera.aspect<.8 && id!=='tablet'){
        const normal=feet.clone().sub(target).setY(0).normalize();
        feet.addScaledVector(normal,(id==='gate'?8.2:3.35)*clamp(.46/camera.aspect,.8,1.8));
      }
    } else if(entry){
      const [nx,nz]=entry.outward||[0,1];
      feet.set(entry.pos[0]+nx*9,.16,entry.pos[2]+nz*9);
      target=v(...entry.pos);
    } else {
      const [x,z]=id==='river'?[46,424]:id==='field'?[454,207]:[focus.x,focus.z];
      const b=meta.buildings.find(b=>b.mapid===id);
      const road=meta.plan.roads.flat().reduce((best,p)=>
        Math.hypot(p[0]-x,p[1]-z)<Math.hypot(best[0]-x,best[1]-z)?p:best);
      feet.set(road[0],.13,road[1]);
      target=b?v(...b.center):focus;
    }
    const ground=floor(feet,nearby(3));
    if(ground)feet.y=ground.point.y;
    yaw=Math.atan2(feet.x-target.x,feet.z-target.z);
    student.root.rotation.y=yaw;
    pitch=id==='tablet'?-.045:-.145;
    third=true;boom=actual=5.35;waitForGround=false;
    active=true;orbit.enabled=false;document.body.classList.add('walking');
    button.textContent='退出漫游';setRunning(false);updateMode();
    tell(coarse?'左下方向键行走，拖动画面转向':'WASD 行走 · 拖动转向 · Shift 跑步 · V 切视角 · Esc 退出',4500);
    pose();
  }
  function leave(){
    setGuide(false);active=false;keys.clear();drag=null;orbit.enabled=true;
    student.root.visible=false;
    document.body.classList.remove('walking','third');button.textContent='第三人称漫游';
    camera.position.copy(was);orbit.target.copy(focus);orbit.update();tell('');wake();
  }
  function updateMode(){
    document.body.classList.toggle('third',third);
    mode.querySelector('span').textContent=third?'第一人称':'第三人称';
  }
  function toggle(){
    third=!third;updateMode();pitch=third?-.145:0;
    waitForGround=third;
    tell(third?'第三人称 · 滚轮调节跟随距离':'第一人称 · Q / E 升降',2300);
    pose();
  }
  function setRunning(value){
    running=value;jog.classList.toggle('active',value);jog.setAttribute('aria-pressed',String(value));
    jog.querySelector('span').textContent=running?'步行':'跑步';
  }
  mode.onclick=toggle;jog.onclick=()=>setRunning(!running);

  // The camera follows the stable foot position, not the animated hip joint.
  // Sweep the boom towards the desired eye, retract on contact and ease back out.
  function pose(dt=0){
    head.copy(feet);head.y+=eye;
    student.root.position.copy(feet);
    student.root.visible=third;
    camera.rotation.set(pitch,yaw,0,'YXZ');
    if(!third)camera.position.copy(head);
    else{
      head.y+=.19;
      side.set(Math.cos(yaw),0,-Math.sin(yaw));
      back.set(0,0,1).applyQuaternion(camera.quaternion);
      const offset=Math.min(.63,boom*.12)*(camera.aspect<.8?.11:1);
      const obstacles=nearby(boom+2);
      const desired=back.multiplyScalar(boom).addScaledVector(side,offset);
      if(desired.y+1.84<.26)desired.y=.26-1.84;
      let limit=desired.length();desired.normalize();
      const wall=hit(head,desired,limit+.27,obstacles);
      if(wall)limit=Math.max(.08,wall.distance-.24);
      actual=dt?Math.min(limit,MathUtils.lerp(actual,limit,1-Math.exp(-dt*6))):limit;
      camera.position.copy(head).addScaledVector(desired,actual);
      student.root.visible=actual>1.04;
      if(actual<limit-.01)waitForGround=true;
    }
    wake();
  }
  function look(dx,dy){
    if(guiding)setGuide(false);
    yaw-=dx*(coarse?.005:.0037);
    pitch=clamp(pitch-dy*.0037,third?-1.14:-1.48,third?Math.asin(1.52/boom):1.48);
    pose();
  }
  canvas.addEventListener('pointerdown',e=>{
    if(!active||drag)return;
    drag=e;canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('lostpointercapture',e=>{if(drag?.pointerId===e.pointerId)drag=null});
  canvas.addEventListener('pointermove',e=>{
    if(drag && drag.pointerId===e.pointerId){look(e.clientX-drag.clientX,e.clientY-drag.clientY);drag=e}
  });
  canvas.addEventListener('wheel',e=>{
    if(!active||!third)return;
    e.preventDefault();boom=clamp(boom*Math.exp(e.deltaY*.0011),2.9,8.8);
    pitch=Math.min(pitch,Math.asin(1.52/boom));pose();
  },{passive:false});
  window.addEventListener('keydown',e=>{
    if(!active||e.target.matches('input,select,textarea')||e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.code==='KeyV'&&!e.repeat)toggle();
    keys.add(e.code);
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  window.addEventListener('blur',()=>{keys.clear();drag=null});
  for(const b of document.querySelectorAll('#walk-keys button')){
    b.onpointerdown=e=>{keys.add(b.dataset.code);b.setPointerCapture(e.pointerId)};
    b.onlostpointercapture=()=>keys.delete(b.dataset.code);
  }

  function step(dt){
    const f=Number(keys.has('KeyW'))-Number(keys.has('KeyS'));
    const r=Number(keys.has('KeyD'))-Number(keys.has('KeyA'));
    const up=third?0:Number(keys.has('KeyE'))-Number(keys.has('KeyQ'));
    if(f||r||up){
      if(guiding)setGuide(false);
      guide.hidden=true;
    }
    if(guiding){
      do{
        direction.set(...promenade[guideIndex]).sub(feet).setY(0);
        const stopRadius=guideIndex===promenade.length-1 && camera.aspect<.8?4.25:.37;
        if(direction.length()>stopRadius)break;
        if(++guideIndex===promenade.length){
          setGuide(false);guide.hidden=true;setRunning(false);
          tell('已到芙蓉广场 · 可沿台阶走近办学理念石');
          break;
        }
      }while(guiding);
      if(guiding){
        const turn=Math.atan2(-direction.x,-direction.z)-yaw;
        yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-dt*6));
      }
    }
    const run=running||keys.has('ShiftLeft')||keys.has('ShiftRight');
    const speed=run?4.95:1.87;
    let distance=0;
    if(f||r||up||guiding||waitForGround) {
      const objects=nearby(3.5);
      waitForGround=false;
      if(f||r||guiding){
        if(guiding)move.copy(direction).normalize();
        else move.set(-Math.sin(yaw)*f+Math.cos(yaw)*r,0,-Math.cos(yaw)*f-Math.sin(yaw)*r).normalize();
        distance=speed*dt;
        for(const h of [.49,1.24]){
          probe.copy(feet);probe.y+=h;
          const wall=hit(probe,move,distance+.29,objects);
          if(wall)distance=Math.min(distance,Math.max(0,wall.distance-.29));
        }
        feet.addScaledVector(move,distance);
      }
      if(up)feet.y=Math.max(0,feet.y+up*dt*5.6);
      else {
        const ground=floor(feet,objects);
        if(ground?.object.material.name==='water' && distance>0){
          feet.addScaledVector(move,-distance);distance=0;
        } else {
          const h=ground?ground.point.y:Math.max(0,feet.y-10*dt);
          feet.y+=clamp(h-feet.y,-dt*6,dt*5);
          waitForGround=Math.abs(h-feet.y)>.002 || (!ground && feet.y>0);
        }
      }
      if(guiding && distance<=.0001 && dt>0){
        setGuide(false);tell('前方有遮挡，请手动绕行');
      }
      pose(dt);
    }
    if(student.animate(distance,dt,run,Math.atan2(-move.x,-move.z)))wake();
  }
  function updateShadow(light){
    let show=active && student.root.visible && light.daylight;
    if(show){
      probe.copy(feet);probe.y+=1.69;
      show=!hit(probe,light.dir,10,nearby(12));
    }
    student.shadePose(light.dir,show);
  }
  return {enter,leave,step,updateShadow,get active(){return active},get position(){return feet}};
}
