import {teachingMotion} from './teaching-motion.js'
import {inShop} from './market.js'
import {cameraInput} from './camera-input.js'
import {repaint} from './scooter.js'
import {movementStick} from './stick.js'
import {avatar,role} from './characters.js'
import {collisionQueries} from './nearby.js';
import {Raycaster, Vector3, MathUtils} from 'three';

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
// Brief views from the survey in the direction of travel. Z decreases all
// the way to 2C. Movement stays on the path when the camera turns sideways.
const galleryLooks=[
  // Z, half-length, horizontal and vertical angles
  [298.1,5.6,-1.49,.13], [269.33,3.4,-1.19,.073], [256.3,4.2,-1.28,-.102],
  [226.68,4.3,-1.49,-.074], [210.12,4.1,-1.385,.105], [201.58,3.74,-.94,.015]
]
const tours={
  walk1B:{photo:true,via:'风雨廊',end:'二教 C 座',tip:'回到廊口可看楼梯',
    path:[[329.48,290.1],[331.6,278],[334,264],[334.3,247.4],[334.5,241],[334.6,229.4],[333.6,216.4],[332.5,207.25],[331.6,201],[329.5,192],[328,185]].map(([x,z])=>[x,0,z])},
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
  let transit=null,lookAround=0,paint=0,travelHook,runScale=()=>1
  let suit=0,kind='mascot'
  try{
    kind=role(localStorage.getItem('mju-skin'))?.id||kind
    localStorage.setItem('mju-skin',kind)
    localStorage.removeItem('mju-skin-prev')
  }catch{}
  const otherSkin=()=>kind==='egg'?'mascot':'egg'
  function character(k){return actors[k]??=avatar(scene,k)}
  let student=character(kind)
  function switchSkin(next=otherSkin()){
    if(!role(next)||next===kind)return
    const model=character(next)
    student.shadePose(null,false);student.root.visible=false;student.headlight.visible=false
    kind=next
    try{localStorage.setItem('mju-skin',kind)}catch{}
    const angle=student.root.rotation.y
    student=model;student.dress(suit);repaint(student.root,paint)
    student.root.rotation.y=angle;student.mount(riding)
    if(riding)student.ride(0,rideYaw,motor.turn,motor.lean,braking,Math.round(Math.abs(motor.speed)*3.6))
    if(active)pose();else student.root.visible=false
    tell(role(kind).name)
  }
  const course=createCourse(scene,tell);
  const motor={speed:0,turn:0,lean:0};
  const rideButton=$('ride-mode'),speedometer=$('speed');
  let riding=false, originId, rideYaw=0, braking=false;
  const queries=collisionQueries(collisions), teaching=teachingMotion(meta);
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
  const jumpPad=$('jump-pad'), ceilingRay=v(0,1,0)
  let lift=0,vertical=0,onTrack=false,padBrake=null,heat=null
  let walkerSignal
  const gravity=10.6
  function resetAir(){
    lift=vertical=0;padBrake=null;onTrack=false;heat=null
    jumpPad.classList.remove('pressed')
  }
  function requestJump(){
    if(!active||courtView||transit||riding||vertical!==0||lift>0||(!heat&&waitForGround)||document.querySelector('dialog[open]'))return
    if(heat){heat.jump();wake();return}
    const here=floor(feet,nearby(3))
    if(!here||Math.abs(here.point.y-feet.y)>.18)return
    if(guiding)setGuide(false)
    vertical=3.92;wake();walkerSignal?.(1)
  }
  jumpPad.onpointerdown=e=>{
    if(e.button!==0||padBrake!==null)return
    e.preventDefault()
    jumpPad.setPointerCapture(e.pointerId)
    if(riding)padBrake=e.pointerId
    else requestJump()
    jumpPad.classList.add('pressed')
  }
  jumpPad.onclick=e=>{if(e.detail===0)requestJump()}
  function release(e){
    if(!e||e.pointerId===padBrake)padBrake=null
    jumpPad.classList.remove('pressed')
  }
  for(const event of ['pointerup','lostpointercapture','pointercancel'])jumpPad.addEventListener(event,release)
  window.addEventListener('blur',()=>release())
  let courtView=null
  let active=false,yaw,pitch,third=true,running=false,boom=5.35,actual=boom,walkKph=0;
  const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)')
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
    if(!guiding && guideIndex===0)setRunning(!tour?.stair&&!tour?.lobby&&!tour?.photo);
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
  function enter(id,disembarking=false) {
    aimCourt(null)
    viewInput.reset()
    if(!disembarking)travelHook?.()
    unseat()
    resetAir();entrances.reset();originId=id;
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
      const narrow=landmark.portraitSpawn??landmark.phoneCounter
      feet.set(...(narrow&&camera.aspect<.86?narrow:landmark.spawn));target=v(...landmark.pin);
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
    if(views[id]?.closeup)third=false
    if(landmark?.phoneCounter&&camera.aspect<.86)pitch=-.18
    entrances.update(0,feet,false);waitForGround=false;
    active=true;orbit.enabled=false;document.body.classList.add('walking');
    button.textContent='退出漫游';setRunning(false);updateMode();
    tell(!third?'':lap?'':coarse?'左摇杆移动 · 右侧拖动转向':'WASD 移动 · 空格跳跃 · F 骑车',1800);
    pose();
  }
  function leave(){
    aimCourt(null)
    viewInput.release()
    unseat()
    resetAir();entrances.reset();if(riding)setRide(false);
    setGuide(false);active=false;stick.reset();keys.clear();orbit.enabled=true;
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
    if(courtView)return
    if(transit){
      third=!third;lookAround=third&&!transit.driver?.21:0;pitch=transit.driver?(third?-.31:-.137):(third?-.245:-.048);updateMode();pose()
      return
    }
    lookAround=0;third=!third;updateMode();pitch=third?-.145:riding?-.205:0;
    waitForGround=third;
    tell(third?'第三人称':riding?'第一人称骑行':'第一人称 · 可跳跃',2300);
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
      if(inShop(feet)||(entrances.near(feet)?.s??-5)>-2.1||cannotRide(ground)||Math.abs(ground.point.y-feet.y)>.24){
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
    riding=value;release();lookAround=0
    const caption=riding?'刹车':'跳跃'
    jumpPad.querySelector('span').textContent=caption
    jumpPad.setAttribute('aria-label',caption)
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
      tell(coarse?'左摇杆骑行 · 按住刹车急停':'W 前进 · A / D 转向 · 空格急停',1800);
      if(challenge)course.start();
    }else{
      course.clear();boom=5.35;actual=boom;
      student.root.rotation.y=yaw;tell('已下车，可继续步行',1300);
    }
    pose();
  }
  function toggleRide(){if(!courtView&&!transit&&!onTrack&&!lift&&!vertical)setRide(!riding)}
  rideButton.onclick=toggleRide;
  function startChallenge(){
    if(active)leave();
    enter('rideRoad');setRide(true,true);
  }

  // The camera follows the stable foot position, not the animated hip joint.
  // Sweep the boom towards the desired eye, retract on contact and ease back out.
  function unseat(){
    if(!transit)return
    document.body.classList.remove("driving-six")
    transit=null;lookAround=0;keys.clear();stick.reset()
    document.body.classList.remove('on-shuttle')
  }
  function follow(bus){
    if(!active||riding||onTrack)return
    if(!transit){
      resetAir();setGuide(false);guide.hidden=true;keys.clear();stick.reset()
      third=true;updateMode();pitch=bus.driver?-.31:-.245;boom=bus.driver?9.7:8.6;lookAround=bus.driver?0:.21
      waveEnd=0;entrances.reset();document.body.classList.add('on-shuttle')
    }
    transit=bus;feet.copy(bus.at);walkKph=bus.speed*3.6
    student.root.visible=false;student.root.rotation.y=bus.yaw
    pose()
  }
  function aimCourt(h){
    if(h){
      if(!courtView)courtView={third,pitch,yaw}
      viewInput.release();stick.reset();keys.clear();setGuide(false)
      third=false
      yaw=Math.atan2(feet.x-h.x,feet.z-h.z)
      pitch=Math.atan2(h.y+.35-feet.y-eye,Math.hypot(h.x-feet.x,h.z-feet.z))
      student.root.rotation.y=yaw
    }else if(courtView){
      ;({third,pitch,yaw}=courtView)
      courtView=null;keys.clear();stick.reset()
    }else return
    updateMode();pose()
  }
  function pose(dt=0){
    if(transit){
      camera.rotation.set(pitch+transit.pitch,transit.yaw+lookAround,0,'YXZ')
      if(!third){
        // The front passenger seat is clear of the driver on the left.
        camera.position.copy(feet).add(back.set(transit.driver?-.34:.36,1.575,transit.driver?-.975:-1.32).applyAxisAngle(side.set(1,0,0),transit.pitch).applyAxisAngle(side.set(0,1,0),transit.yaw))
        wake();return
      }
      camera.position.copy(feet).addScaledVector(back.set(0,0,1).applyQuaternion(camera.quaternion),boom)
      camera.position.y=Math.max(camera.position.y+1.22,feet.y+1.35)
      wake();return
    }
    const eyeLevel=kind==='egg'&&!riding?(third?1.2:.816):eye-(kind==='mascot'&&!third&&!riding?.11:0)
    head.copy(feet);head.y+=lift*(third?.45:1)+eyeLevel;
    student.root.position.copy(feet);
    student.root.visible=third||riding;
    student.showRider(third);
    camera.rotation.set(pitch,yaw+(riding?lookAround:0),0,'YXZ');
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
      const weight=inShop(feet)?1:room?MathUtils.smoothstep(room.s,-4.6,-.25):0
      const stairFollow=(guiding&&tour?.stair)||(!riding&&teaching.near(feet,1.15))
      const reach=stairFollow?Math.min(boom,2.16):MathUtils.lerp(boom,Math.min(boom,2.65),weight)
      const offset=riding||stairFollow?0:Math.min(.48,boom*.12)*(camera.aspect<.8?.11:1);
      const obstacles=nearby(boom+2).filter(o=>!o.userData.galleryDeck||o.visible);
      const desired=back.multiplyScalar(reach).addScaledVector(side,offset);
      if(weight>.01)desired.y=MathUtils.lerp(desired.y,clamp(desired.y,-.17,.29),weight);
      if(desired.y+eyeLevel+.19<.26)desired.y=.07-eyeLevel;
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
  function rotate(dx,dy){
    if(transit||riding){
      // Looking sideways never changes the physical heading of a vehicle.
      lookAround=Math.atan2(Math.sin(lookAround-dx),Math.cos(lookAround-dx))
    }else{
      if(guiding)setGuide(false)
      yaw-=dx
    }
    pitch=transit?clamp(pitch-dy,third?-1.12:-1.02,third?-.035:.75)
      :clamp(pitch-dy,third?-1.14:-1.48,third?Math.asin(1.52/boom):1.48)
    pose()
  }
  function centre(){
    lookAround=0
    if(!riding&&!transit&&third)yaw=student.root.rotation.y
    pitch=transit?(transit.driver?(third?-.31:-.137):(third?-.245:-.048)):third?-.145:riding?-.205:0
    pose()
  }
  const viewInput=cameraInput({canvas,enabled:()=>active&&!onTrack&&!courtView,rotate,centre,tell,wake})
  function recenterVehicle(dt){
    if(!viewInput.recentre())return
    lookAround=MathUtils.damp(lookAround,0,3.4,dt)
    const base=transit?(third?-.31:-.137):(third?-.145:-.205)
    pitch=MathUtils.damp(pitch,base,2.5,dt)
  }
  canvas.addEventListener('wheel',e=>{
    if(!active||!third||transit)return;
    e.preventDefault();boom=clamp(boom*Math.exp(e.deltaY*.0011),2.9,8.8);
    pitch=Math.min(pitch,Math.asin(1.52/boom));pose();
  },{passive:false});
  window.addEventListener('keydown',e=>{
    if(!active||courtView||document.querySelector('dialog[open]')||e.target.matches?.('input,select,textarea')||e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.code==='KeyV'&&!e.repeat)toggle();
    if(transit){
      if(transit.driver){
        if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault()
        keys.add(e.code)
      }
      return
    }
    if(e.code==='KeyF'&&!e.repeat)toggleRide();
    if(e.code==='KeyK'&&!e.repeat)$('shot')?.click();
    if(e.code==='Space'){e.preventDefault();if(!e.repeat&&!riding)requestJump()}
    if(e.code==='KeyR'&&!e.repeat&&riding&&originId==='rideRoad')startChallenge();
    keys.add(e.code);
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  window.addEventListener('blur',()=>{keys.clear();viewInput.reset();motor.speed=0;speedometer.textContent='0';wake()});
  const stick=movementStick($('walk-keys'),wake)
  function rideStep(dt,f,r,run){
    const wasMoving=motor.speed||motor.turn||motor.lean||braking;
    const driveFrame=drive(motor,dt,f,r,run,padBrake!==null||keys.has('Space'));
    braking=driveFrame.braking;
    rideYaw+=driveFrame.rotation;
    yaw=rideYaw;
    if(Math.abs(motor.speed)>.25)recenterVehicle(dt)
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
      if(inShop(next)||[leading,ground].some(g=>cannotRide(g)||Math.abs(g.point.y-feet.y)>.21))clearance=0;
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
    if(this?.holdSprint?.())return
    if(transit||courtView)return
    if(document.querySelector('dialog[open]')){stick.reset();keys.clear();viewInput.reset();return}
    student.wave(dt,performance.now()/1000,!riding&&performance.now()<waveEnd)
    if(heat){
      // Run on a flat, surveyed straight, independent of the rendering frame rate.
      const frame=heat.sample()
      const distance=frame.distance-heat.last
      heat.last=frame.distance
      feet.copy(heat.start).addScaledVector(heat.dir,frame.distance)
      lift=frame.lift
      pose(dt)
      student.animate(distance,dt,true,yaw,lift)
      walkKph=distance>0?19.44:0
      return
    }
    const f=onTrack?1:clamp(Number(keys.has('KeyW'))-Number(keys.has('KeyS'))+stick.forward,-1,1);
    const r=onTrack?0:clamp(Number(keys.has('KeyD'))-Number(keys.has('KeyA'))+stick.right,-1,1);
    if(riding)return rideStep(dt,f,r,running||keys.has('ShiftLeft')||keys.has('ShiftRight'));
    entrances.update(dt,feet,riding);
    if(f||r){
      if(guiding)setGuide(false);
      guide.hidden=true;
    }
    if(guiding){
      const route=tour.path;
      do{
        direction.set(...route[guideIndex]).sub(feet).setY(0);
        const stopRadius=(tour.stair||tour.lobby||tour.photo) ? .115 :tour.lap ? .16 : guideIndex===route.length-1 && camera.aspect<.8 && route!==teachingPath?4.25:.37;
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
        let heading=Math.atan2(-direction.x,-direction.z)
        if(tour.photo&&!third&&!reduceMotion.matches){
          let elevation=.015
          for(const [z,r,pan,tilt] of galleryLooks){
            const t=1-MathUtils.smoothstep(Math.abs(feet.z-z),.54,r)
            if(!t)continue
            heading=MathUtils.lerp(heading,pan,t)
            elevation=MathUtils.lerp(elevation,tilt,t)
          }
          pitch=MathUtils.damp(pitch,elevation,5,dt)
        }
        const turn=heading-yaw;
        yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-dt*6));
      }
    }
    const run=running||keys.has('ShiftLeft')||keys.has('ShiftRight');
    const push=Math.min(1,Math.hypot(f,r))
    const stride=run?4.95*push:Math.min(1,push/.69)*1.87+3.08*MathUtils.smoothstep(Math.hypot(stick.forward,stick.right),.78,1)
    const boost=this?.racingFriend?.()||onTrack||guiding||tour?.lap||inShop(feet)?1:runScale()
    const speed=onTrack?5.4:guiding?(tour.stair?1.68:run?4.95:1.87):stride*(stride>1.88?boost:1);
    let distance=0;
    if(f||r||vertical||lift||guiding||waitForGround) {
      if(teaching.rescue(feet)){
        resetAir()
        tell('已回到楼梯口',1100)
      }
      const lastGround=feet.y
      const objects=nearby(3.5);
      waitForGround=false;
      let stairStep=false
      if(f||r||guiding){
        if(guiding)move.copy(direction).normalize();
        else move.set(-Math.sin(yaw)*f+Math.cos(yaw)*r,0,-Math.cos(yaw)*f-Math.sin(yaw)*r).normalize();
        distance=speed*dt
        const oldX=feet.x,oldZ=feet.z
        stairStep=!guiding&&teaching.advance(feet,move,distance)
        if(stairStep){
          distance=Math.hypot(feet.x-oldX,feet.z-oldZ)
        }else{
          const doorway=!guiding&&teaching.alignDoor(feet,move)
          const sweep=length=>{
            for(const h of (lift?[.49,1.24,1.68+lift]:[.49,1.24])){
              probe.copy(feet);probe.y+=h
              const wall=hit(probe,move,length+.29,objects)
              if(wall)length=Math.min(length,Math.max(0,wall.distance-.29))
            }
            return length
          }
          const wanted=distance
          distance=sweep(wanted)
          if(doorway&&distance<.001&&Math.abs(doorway.along)>.34){
            const {nx,nz,along}=doorway,sign=Math.sign(along)
            move.set(-nz*sign,0,nx*sign)
            distance=sweep(Math.min(wanted,Math.abs(along)-.25))
          }
          if(entrances.blocked(feet,move,distance))distance=0
          feet.addScaledVector(move,distance)
        }
        if(guiding && tour.lap){lapTime+=dt;lapDistance+=distance;showLap()}
      }
      if(!stairStep&&!teaching.near(feet,0)){
        const ground=floor(feet,objects);
        if(distance>0 && (/^(water|pool)$/.test(ground?.object.material.name)||(feet.y<.52 && nearTree(feet.x,feet.z))||Math.abs(feet.x)>1050||Math.abs(feet.z)>1050)){
          feet.addScaledVector(move,-distance);distance=0;
        } else {
          const h=ground?ground.point.y:Math.max(0,feet.y-10*dt);
          feet.y+=clamp(h-feet.y,-dt*6,dt*5);
          waitForGround=Math.abs(h-feet.y)>.002 || (!ground && feet.y>0);
        }
      }
      if(vertical||lift){
        // Ground stays separate for the shadow, stair contacts and network pose.
        const height=1.81
        probe.copy(feet);probe.y+=height-.06
        const ceiling=hit(probe,ceilingRay,1.3,objects)
        const limit=ceiling?Math.max(0,ceiling.distance-.085):1.2
        lift+=lastGround-feet.y+(vertical-.5*gravity*dt)*dt
        vertical-=gravity*dt
        if(lift>=limit){lift=limit;vertical=Math.min(0,vertical)}
        if(lift<=0){lift=0;vertical=0}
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
    if(student.animate(distance,dt,speed>3,Math.atan2(-move.x,-move.z),lift))wake();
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
  document.addEventListener('visibilitychange',()=>{keys.clear();stick.reset();viewInput.reset()})
  return {enter,leave,step,follow,toggle,viewInput,aimCourt,get atHoop(){return !!courtView},
    driverInput(disabled,dt){
      if(disabled){keys.clear();stick.reset()}
      const held=(a,b)=>Number(keys.has(a)||keys.has(b))
      const throttle=clamp(held('KeyW','ArrowUp')-held('KeyS','ArrowDown')+stick.forward,-1,1)
      const turn=clamp(held('KeyD','ArrowRight')-held('KeyA','ArrowLeft')+stick.right,-1,1)
      if(Math.abs(transit?.speed)>.25&&!disabled)recenterVehicle(dt)
      return {throttle,turn,brake:disabled||keys.has('Space')||this.driverBrake}
    },
    onTravel(fn){travelHook=fn},get bus(){return transit?.id},
    get paint(){return paint},repaint(id){paint=id;repaint(student.root,id)},
    set runScale(fn){runScale=fn},
    get suit(){return suit},dress(id){suit=id;student.dress(id);wake()},
    faceTrack(dx,dz){yaw=Math.atan2(-dx,-dz);student.root.rotation.y=yaw;pose()},
    get jumpReady(){return !vertical&&!lift&&!waitForGround},
    tryJump:requestJump,
    onSignal(fn){walkerSignal=fn},
    get skin(){return kind},get lastSkin(){return otherSkin()},switchSkin,wave(){if(third&&!riding)student.root.rotation.y=yaw+Math.PI;if(!riding)waveEnd=performance.now()+2100},
    get jumpHeight(){return lift},
    get inRace(){return onTrack},
    onCourse(fn){course.listen(fn)},
    trackRun(value,race=null){
      onTrack=value;setGuide(false);guide.hidden=true;if(value)viewInput.release();keys.clear();stick.reset()
      if(heat||race)lift=vertical=0
      heat=race
      if(heat){
        feet.copy(heat.start)
        yaw=Math.atan2(-heat.dir.x,-heat.dir.z)
        student.root.rotation.y=yaw
        pose()
      }
    },
    get greeting(){return performance.now()<waveEnd&&!riding},
    get heading(){return student.root.rotation.y},get origin(){return originId},
    // Build-time pedestrian route checks use the same floor and wall tests as walking.
    sheltered(point=feet){
      // Probe from above so a one-sided roof also counts.
      const top=probe.copy(point);top.y+=16
      return !!hit(top,down,14.1,queries(point,3))
    },
    inspectPath(x,y,z,dx,dz,walkStep=null){
      const p=v(x,y,z),objects=queries(p,3),g=floor(p,objects)
      if(!g)return [null,'gap',true]
      p.y=g.point.y
      const dir=v(dx,0,dz).normalize()
      // A long cycling ray may hit the third riser when testing a footstep.
      const range=walkStep==null?.68:walkStep+.29
      const heights=walkStep==null?[.45,1.28]:[.49,1.24]
      const blocked=nearTree(x,z)||heights.some(h=>hit(probe.copy(p).setY(p.y+h),dir,range,objects))||
        (walkStep!=null&&entrances.blocked(p,dir,walkStep))
      return [Number(p.y.toFixed(3)),g.object.material.name,blocked]
    },
    groundAt(p){return floor(p,queries(p,3))?.point.y??p.y},
    updateShadow,toggleRide,startChallenge,
    get first(){return !third},get room(){return entrances.here},get active(){return active},get position(){return feet},get riding(){return riding},
    get sprinting(){return running||keys.has('ShiftLeft')||keys.has('ShiftRight')},
    get speedKph(){return riding?Math.abs(motor.speed)*3.6:walkKph}};
}
