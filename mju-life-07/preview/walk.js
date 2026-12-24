import {createMascot} from './mascot.js'
import {collisionQueries} from './nearby.js';
import {Raycaster, Vector3, MathUtils} from 'three';
import {createStudent} from './student.js';
import {drive,createCourse} from './ride.js';
import {southViews,promenade,eastDrive} from './axis.js';

const v=(...xyz)=>new Vector3(...xyz);
const $=id=>document.getElementById(id);
const clamp=MathUtils.clamp;

// Follow the stone promenade, then turn towards the arches of 1C.
const teachingPath=[[240,98],[258,111],[273,126],[287,144],[298,164],[306,183],
  [312,203],[315,222],[315,244],[312,265],[311,274],[320.7,277.15]].map(([x,z])=>[x,0,z]);
// Keep to the centre of the bridge, then take the western fork onto the diagonal.
const gardenPath=[[75.6,390.4],[78.5,383.4],[78.8,373.6],[75.2,360.1],[75.1,351.4],
  [75.9,346.9],[86.6,317.7],[73.9,306.4],[63.4,293.5],[90,275.5],[149,235.4],
  [163.59,219.84]].map(([x,z])=>[x,0,z]);
const tours={
  diningWalk:{path:[[-213,0,-722],[-212.5,0,-729.5],[-206,0,-731],[-174,0,-731],[-174,0,-754]],
    via:'社区路',end:'菊园餐厅',tip:'第四食堂'},
  gardenBridge:{path:gardenPath,via:'花园石径',end:'晨磬广场',tip:'沿红色铺装继续走可到教学楼内街'},
  gate:{path:promenade,via:'中轴',end:'芙蓉广场',tip:'可沿台阶走近办学理念石'},
  eastDrive:{path:eastDrive,via:'东车道',end:'芙蓉广场',tip:'可沿台阶走近办学理念石'},
  teachingWalk:{path:teachingPath,via:'石板路',end:'一号楼',tip:'可走入花园侧拱廊'},
};

export function createWalker({entrances,scene,camera,orbit,canvas,collisions,meta,views,wake,tell}) {
  const keys=new Set(),ray=new Raycaster(),down=v(0,-1,0);
  const eye=1.65, coarse=matchMedia('(pointer:coarse)').matches;
  const actors={}
  let kind='mascot'
  try{if(localStorage.getItem('mju-skin')==='student')kind='student'}catch{}
  function character(k){return actors[k]??=(k==='mascot'?createMascot(scene):createStudent(scene))}
  let student=character(kind)
  function switchSkin(){
    student.shadePose(null,false);student.root.visible=false;student.headlight.visible=false
    kind=kind==='mascot'?'student':'mascot'
    try{localStorage.setItem('mju-skin',kind)}catch{}
    const angle=student.root.rotation.y
    student=character(kind)
    student.root.rotation.y=angle;student.mount(riding)
    if(riding)student.ride(0,rideYaw,motor.turn,motor.lean,braking,Math.round(Math.abs(motor.speed)*3.6))
    if(active)pose();else student.root.visible=false
    tell(kind==='mascot'?'小黄':'同学')
  }
  const course=createCourse(scene,tell);
  const motor={speed:0,turn:0,lean:0};
  const rideButton=$('ride-mode'),speedometer=$('speed');
  let riding=false, originId, rideYaw=0, braking=false;
  const queries=collisionQueries(collisions);
  // The trees are rendered in batches, so keep just their trunk disks here.
  const trunks=new Map();
  for(const [x,z,k] of meta.planting){
    const key=Math.floor(x/8)+','+Math.floor(z/8);
    if(!trunks.has(key))trunks.set(key,[]);
    trunks.get(key).push([x,z,.24*k+.29]);
  }
  function nearTree(x,z){
    for(let i=Math.floor((x-1)/8);i<=Math.floor((x+1)/8);i++){
      for(let j=Math.floor((z-1)/8);j<=Math.floor((z+1)/8);j++){
        const row=trunks.get(i+','+j);
        if(row?.some(([u,v,r])=>(u-x)**2+(v-z)**2<r*r))return true;
      }
    }
    return false;
  }
  const feet=v(),was=v(),focus=v(),move=v(),head=v(),back=v(),probe=v(),side=v();
  const button=$('btn-walk').querySelector('span'),mode=$('view-mode'),jog=$('run-mode');
  let active=false,drag,yaw,pitch,third=true,running=false,boom=5.35,actual=boom,walkKph=0;
  let waitForGround=false,guideIndex=0,guiding=false;
  let tour;
  const guide=$('guide'),guideLabel=guide.querySelector('span');
  const direction=v();
  let lapTime=0,lapDistance=0;
  function showLap(){
    const text=guiding?Math.min(99,Math.floor(100*lapDistance/tour.lap.length))+'% · 暂停':
      guideIndex?'继续跑':'跑一圈';
    if(guideLabel.textContent!==text)guideLabel.textContent=text;
  }
  function setGuide(on){
    guiding=on;
    guide.classList.toggle('active',on);
    if(tour?.lap){showLap();return}
    if(tour?.lobby){guideLabel.textContent=on?'暂停':'走回一区二';return}
    if(tour?.stair){guideLabel.textContent=on?'暂停':(tour.back?'沿楼梯下楼':'沿楼梯上楼');return}
    if(tour)guideLabel.textContent=on?'暂停沿线漫游':guideIndex?'继续前往'+tour.end:
      '沿'+tour.via+'去'+tour.end;
  }
  guide.onclick=()=>{
    if(!guiding && guideIndex===0)setRunning(!tour?.stair&&!tour?.lobby);
    setGuide(!guiding);
    if(tour.lap){tell('');return}
    tell(guiding?tour.end:'已暂停',1200);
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
    entrances.reset();originId=id;
    const lap=meta.tracks[id];
    tour=lap?{lap,path:lap.loop.map(([x,z])=>[x,0,z])}:tours[id];
    if(views[id]?.stairPath)tour={stair:true,path:views[id].stairPath,via:'折返楼梯',end:'风雨廊上层',tip:'可沿上层走廊继续走'};
    if(id==='pic302'){
      const [x,y,u,v]=meta.quarters['04015'].door
      const approach=d=>[x+v*d,0,-y+u*d]
      tour={lobby:true,path:[approach(8.84),approach(3.8),approach(-1.17)],end:'一区二门厅',tip:'步行靠近闸机可通行'}
    }
    if(id==='boardwalk')tour={path:meta.plan.boardwalk.slice(1).map(([x,z])=>[x,0,z]),
      via:'栈道',end:'东岸',tip:'已到钟楼东南侧岸边'};
    if(id==='riverEast')tour={path:meta.plan.boardwalk.slice(meta.plan.boardwalkEast+1).map(([x,z])=>[x,0,z]),via:'岸边木道',end:'东端出口',tip:'前方接校园路'};
    if(id==='riverBank')tour={path:meta.plan.promenade.slice(1).map(([x,z])=>[x,0,z]),via:'石路',end:'花园北桥',tip:'向北前往晨磬广场'};
    if(id==='zhishan')tour={path:meta.crossings.find(b=>b.id===id).axisXZ.slice(1).map(([x,z])=>[x,0,z]),
      via:'至善桥',end:'北桥头',tip:'前方是三创方向路口'};
    lapTime=lapDistance=0;
    guideIndex=0;setGuide(false);guide.hidden=!tour;
    was.copy(camera.position);focus.copy(orbit.target);
    const entry=meta.indoor_buildings[id==='overview'?'04063':id]?.entrances[0];
    const landmark=views[id]?.spawn?views[id]:null;
    let target;
    if(landmark){
      feet.set(...landmark.spawn);target=v(...landmark.pin);
      // The front of the English letters faces the street. Spawn on the lawn
      // looking inland towards the Chinese name, even if the orbit target differs.
      if(id!=='gate' && id!=='furong' && southViews[id] && camera.aspect<.8 && id!=='tablet'){
        const normal=feet.clone().sub(target).setY(0).normalize();
        feet.addScaledVector(normal,(3.35)*clamp(.46/camera.aspect,.8,1.8));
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
    pitch=views[id]?.pitch??(id==='04056'?-.03:meta.quarters[id]&&id!=='04047'?.092:id==='clock'?.224:id==='tablet'?-.045:-.145);
    third=!id.startsWith('lobby')&&id!=='pic117';if(!third)pitch=id==='pic117'?.046:-.092;boom=actual=id.startsWith('pic')?4.39:id==='04056'?4.21:5.35;
    entrances.update(0,feet,false);waitForGround=false;
    active=true;orbit.enabled=false;document.body.classList.add('walking');
    button.textContent='退出漫游';setRunning(false);updateMode();
    tell(!third?'':lap?'':coarse?'拖动转向':'WASD 移动 · F 骑车 · V 视角',1800);
    pose();
  }
  function leave(){
    entrances.reset();if(riding)setRide(false);
    setGuide(false);active=false;keys.clear();drag=null;orbit.enabled=true;
    student.root.visible=false;
    document.body.classList.remove('walking','third','walk-tools');
    $('walk-menu').setAttribute('aria-expanded','false');button.textContent='第三人称漫游';
    camera.position.copy(was);orbit.target.copy(focus);orbit.update();tell('');wake();
  }
  function updateMode(){
    document.body.classList.toggle('third',third);
    mode.querySelector('span').textContent=third?'第一人称':'第三人称';
  }
  function toggle(){
    third=!third;updateMode();pitch=third?-.145:riding?-.205:0;
    waitForGround=third;
    tell(third?'第三人称 · 滚轮调节跟随距离':riding?'第一人称骑行':'第一人称 · Q / E 升降',2300);
    pose();
  }
  function setRunning(value){
    running=value;jog.classList.toggle('active',value);jog.setAttribute('aria-pressed',String(value));
    jog.querySelector('span').textContent=riding?(running?'巡航':'加速'):(running?'步行':'跑步');
  }
  mode.onclick=toggle;jog.onclick=()=>setRunning(!running);

  const cannotRide=g=>!g||/water|pool|class_floor|corridor_tile|floor_|stair|indoor/.test(g.object.material.name);
  function setRide(value,challenge=false){
    if(value){
      const objects=nearby(3),ground=floor(feet,objects);
      if((entrances.near(feet)?.s??-5)>-2.1||cannotRide(ground)||Math.abs(ground.point.y-feet.y)>.24){
        tell('请先到室外平地再骑车');return;
      }
      probe.copy(feet);probe.y+=.6;
      move.set(-Math.sin(yaw),0,-Math.cos(yaw));
      if(hit(probe,move,.92,objects)||hit(probe,move.negate(),.92,objects)||
        [-.65,0,.65].some(t=>nearTree(feet.x+t*move.x,feet.z+t*move.z))){
        tell('前后空间不足，换个开阔位置上车');return;
      }
      setGuide(false);guide.hidden=true;
    }
    riding=value;
    rideYaw=yaw;braking=false;motor.speed=motor.turn=motor.lean=0;
    speedometer.textContent='0';
    rideButton.setAttribute('aria-pressed',String(riding));
    rideButton.querySelector('span').textContent=riding?'下车':'骑车';
    document.body.classList.toggle('riding',riding);
    student.mount(riding);setRunning(false);
    if(!third)pitch=riding?-.205:0;
    if(riding){
      boom=6.12;actual=boom;
      student.ride(0,yaw,0,0,false);
      tell(coarse?'↓ 刹车':'W 前进 · A / D 转向 · 空格急停',1800);
      if(challenge)course.start();
    }else{
      course.clear();boom=5.35;actual=boom;
      student.root.rotation.y=yaw;tell('已下车，可继续步行',1300);
    }
    pose();
  }
  function toggleRide(){setRide(!riding)}
  rideButton.onclick=toggleRide;
  function startChallenge(){
    if(active)leave();
    enter('rideRoad');setRide(true,true);
  }

  // The camera follows the stable foot position, not the animated hip joint.
  // Sweep the boom towards the desired eye, retract on contact and ease back out.
  function pose(dt=0){
    head.copy(feet);head.y+=eye-(kind==='mascot'&&!third&&!riding?.11:0);
    student.root.position.copy(feet);
    student.root.visible=third||riding;
    student.showRider(third);
    camera.rotation.set(pitch,yaw,0,'YXZ');
    if(!third){
      camera.position.copy(head);
      if(riding){
        camera.position.y-=.13;
        camera.position.x+=Math.sin(yaw)*.068;
        camera.position.z+=Math.cos(yaw)*.068;
      }
    }
    else{
      head.y+=.19;
      side.set(Math.cos(yaw),0,-Math.sin(yaw));
      back.set(0,0,1).applyQuaternion(camera.quaternion);
      const room=entrances.here
      const weight=room?MathUtils.smoothstep(room.s,-4.6,-.25):0
      const stairFollow=guiding&&tour?.stair
      const reach=stairFollow?Math.min(boom,2.16):MathUtils.lerp(boom,Math.min(boom,2.65),weight)
      const offset=riding||stairFollow?0:Math.min(.48,boom*.12)*(camera.aspect<.8?.11:1);
      const obstacles=nearby(boom+2);
      const desired=back.multiplyScalar(reach).addScaledVector(side,offset);
      if(weight>.01)desired.y=MathUtils.lerp(desired.y,clamp(desired.y,-.17,.29),weight);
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
    if(riding)rideYaw=yaw;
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
    if(!active||document.querySelector('dialog[open]')||e.target.matches?.('input,select,textarea')||e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.code==='KeyV'&&!e.repeat)toggle();
    if(e.code==='KeyF'&&!e.repeat)toggleRide();
    if(e.code==='KeyK'&&!e.repeat)$('shot')?.click();
    if(e.code==='Space' && riding)e.preventDefault();
    if(e.code==='KeyR'&&!e.repeat&&riding&&originId==='rideRoad')startChallenge();
    keys.add(e.code);
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  window.addEventListener('blur',()=>{keys.clear();drag=null;motor.speed=0;speedometer.textContent='0';wake()});
  for(const b of document.querySelectorAll('#walk-keys button')){
    b.onpointerdown=e=>{keys.add(b.dataset.code);b.setPointerCapture(e.pointerId)};
    b.onlostpointercapture=()=>keys.delete(b.dataset.code);
  }

  function rideStep(dt,f,r,run){
    const wasMoving=motor.speed||motor.turn||motor.lean||braking;
    const driveFrame=drive(motor,dt,f,r,run,keys.has('Space'));
    braking=driveFrame.braking;
    rideYaw+=driveFrame.rotation;
    yaw=rideYaw;
    let meters=motor.speed*dt;
    if(meters){
      const objects=nearby(3.5);
      move.set(-Math.sin(yaw),0,-Math.cos(yaw)).multiplyScalar(Math.sign(meters));
      side.set(Math.cos(yaw),0,-Math.sin(yaw));
      // Sweep both sides of the handlebars as well as the wheel line.
      let clearance=Math.abs(meters);
      for(const [width,height] of [[0,.36],[-.32,1.03],[.32,1.03],[0,1.48]]){
        probe.copy(feet).addScaledVector(side,width);probe.y+=height;
        const wall=hit(probe,move,clearance+.92,objects);
        if(wall)clearance=Math.min(clearance,Math.max(0,wall.distance-.92));
      }
      // The front wheel must have support before the centre advances.
      const next=head.copy(feet).addScaledVector(move,clearance+.63);
      const leading=floor(next,objects);
      if(nearTree(next.x,next.z)||(entrances.near(next)?.s??-5)>-2.6)clearance=0;
      next.copy(feet).addScaledVector(move,clearance);
      const ground=floor(next,objects);
      if([leading,ground].some(g=>cannotRide(g)||Math.abs(g.point.y-feet.y)>.21))clearance=0;
      if(clearance<Math.abs(meters)){motor.speed=0;braking=true}
      meters=Math.sign(meters)*clearance;
      if(meters)feet.copy(next).setY(ground.point.y);
    }
    course.tick(dt,feet,meters);
    const kph=String(Math.round(Math.abs(motor.speed)*3.6));
    if(speedometer.textContent!==kph)speedometer.textContent=kph;
    student.ride(meters,rideYaw,motor.turn,motor.lean,braking,Number(kph));
    if(wasMoving||meters||f||r||motor.turn||motor.lean||braking||waitForGround){
      waitForGround=false;pose(dt);
    }
  }
  function step(dt){
    if(document.querySelector('dialog[open]')){keys.clear();drag=null;return}
    student.wave(dt,performance.now()/1000,!riding&&performance.now()<waveEnd)
    const f=Number(keys.has('KeyW'))-Number(keys.has('KeyS'));
    const r=Number(keys.has('KeyD'))-Number(keys.has('KeyA'));
    if(riding)return rideStep(dt,f,r,running||keys.has('ShiftLeft')||keys.has('ShiftRight'));
    entrances.update(dt,feet,riding);
    const up=third||entrances.here?0:Number(keys.has('Space'))-Number(keys.has('KeyQ'));
    if(f||r||up){
      if(guiding)setGuide(false);
      guide.hidden=true;
    }
    if(guiding){
      const route=tour.path;
      do{
        direction.set(...route[guideIndex]).sub(feet).setY(0);
        const stopRadius=(tour.stair||tour.lobby) ? .115 :tour.lap ? .16 : guideIndex===route.length-1 && camera.aspect<.8 && route!==teachingPath?4.25:.37;
        if(direction.length()>stopRadius)break;
        if(++guideIndex===route.length){
          if(tour.lap){
            tell('完成一圈 · '+lapTime.toFixed(1)+' 秒',3500);
            guideIndex=0;lapDistance=lapTime=0;setGuide(false);setRunning(false);
            guideLabel.textContent='再跑一圈';break;
          }
          setGuide(false);guide.hidden=true;setRunning(false);
          tell('已到'+tour.end+' · '+tour.tip);
          if(tour.stair){
            pitch=third?-.13:0
            const back=!tour.back
            tour={stair:true,back,via:'折返楼梯',end:back?'风雨廊下层':'风雨廊上层',tip:back?'已抵达地面':'已抵达上层走廊',
              path:back?[...views[originId].stairPath.slice(0,-1)].reverse().concat([views[originId].spawn]):views[originId].stairPath}
            guideIndex=0;guide.hidden=false;setGuide(false)
          }
          break;
        }
      }while(guiding);
      if(guiding){
        if(tour.stair)pitch=MathUtils.damp(pitch,tour.back?-.31:.085,4.8,dt)
        const turn=Math.atan2(-direction.x,-direction.z)-yaw;
        yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-dt*6));
      }
    }
    const run=running||keys.has('ShiftLeft')||keys.has('ShiftRight');
    const speed=guiding&&tour.stair?1.68:run?4.95:1.87;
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
        if(entrances.blocked(feet,move,distance))distance=0;
        feet.addScaledVector(move,distance);
        if(guiding && tour.lap){lapTime+=dt;lapDistance+=distance;showLap()}
      }
      if(up)feet.y=Math.max(0,feet.y+up*dt*5.6);
      else {
        const ground=floor(feet,objects);
        if(distance>0 && (/^(water|pool)$/.test(ground?.object.material.name)||(!up && feet.y<.52 && nearTree(feet.x,feet.z))||Math.abs(feet.x)>1050||Math.abs(feet.z)>1050)){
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
    if(kind==='mascot'){
      const room=entrances.near(feet)
      const t=room?1-MathUtils.smoothstep(Math.abs(room.s-room.h.gate),.84,1.65):0
      student.body.scale.x=1-.186*t
    }
    if(student.animate(distance,dt,run,Math.atan2(-move.x,-move.z)))wake();
    const targetKph=dt>0&&distance>0.0005?(distance/dt)*3.6:0;
    walkKph=MathUtils.lerp(walkKph,targetKph,dt?1-Math.exp(-dt*10):1);
  }
  function updateShadow(light){
    student.headlight.visible=riding&&light.night;
    let show=active && student.root.visible && light.daylight;
    if(show){
      probe.copy(feet);probe.y+=1.69;
      show=!hit(probe,light.dir,10,nearby(12));
    }
    student.shadePose(light.dir,show);
  }
  let waveEnd=0;
  return {enter,leave,step,get skin(){return kind},switchSkin,wave(){if(third&&!riding)student.root.rotation.y=yaw+Math.PI;if(!riding)waveEnd=performance.now()+2100},
    get greeting(){return performance.now()<waveEnd&&!riding},
    get heading(){return student.root.rotation.y},get origin(){return originId},
    groundAt(p){return floor(p,queries(p,3))?.point.y??p.y},
    updateShadow,toggleRide,startChallenge,
    get first(){return !third},get room(){return entrances.here},get active(){return active},get position(){return feet},get riding(){return riding},
    get sprinting(){return running||keys.has('ShiftLeft')||keys.has('ShiftRight')},
    get speedKph(){return riding?Math.abs(motor.speed)*3.6:walkKph}};
}
