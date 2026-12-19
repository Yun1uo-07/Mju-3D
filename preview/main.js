import {createRiver} from './river.js';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {readAsset, standalone} from './assets.js';
import {buildCampusMaterialLibrary} from './pbr_materials.js';
import {createSatelliteBasemap} from './satellite_layer.js';
import {createCampusNavigator} from './nav_system.js';
import {mountIcons, views, createMap} from './map.js';
import {plantGarden, addSigns} from './garden.js';
import {lightCampus} from './light.js';
import {prepareSouth,southViews} from './axis.js';
import {addSouth} from './south.js';
import {createWalker} from './walk.js';

const $=id=>document.getElementById(id);
const vec=(...v)=>new T.Vector3(...v);
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const scene=new T.Scene(), camera=new T.PerspectiveCamera(49,innerWidth/innerHeight,0.12,4900);
const renderer=new T.WebGLRenderer({antialias:true,logarithmicDepthBuffer:true,powerPreference:'high-performance'});
renderer.toneMapping=T.ACESFilmicToneMapping;
const canvas=renderer.domElement;
$('canvas-wrap').append(canvas);
const orbit=new OrbitControls(camera,canvas);
Object.assign(orbit,{enableDamping:true,dampingFactor:0.12,minDistance:5,maxDistance:3900,maxPolarAngle:Math.PI*0.491});
const loader=new GLTFLoader();
let meta, south, river, outside, garden, signs, navigator, basemap, map, walker, light, library;
let floor='all', selectedRoom=null, floorBuilding=null, current='overview', flight=null, cruise=null, dirty=true;
let scale=1, lastActive=0, samples=0, elapsed=0, lastDraw=0, lastTime=0;
const rooms=[], indoor=[], collisions=[];
const selected=(group,attr,key)=>document.querySelectorAll(group+' button').forEach(b=>b.classList.toggle('active',b.dataset[attr]===key));
let noticeTimer;
function tell(text,ms=3400){
  clearTimeout(noticeTimer);
  $('hud-bottom').hidden=!text;
  $('hud-bottom').textContent=text;
  if(ms) noticeTimer=setTimeout(()=>{$('hud-bottom').hidden=true},ms);
}
function wake(){dirty=true}
function redrawShadows(){renderer.shadowMap.needsUpdate=true;wake()}
function resize(){
  const ceiling=Math.min(devicePixelRatio,1.55,Math.sqrt(2100000/(innerWidth*innerHeight)));
  renderer.setPixelRatio(ceiling*scale);
  renderer.setSize(innerWidth,innerHeight);
  camera.aspect=innerWidth/innerHeight;
  camera.updateProjectionMatrix();
  wake();
}
resize();
window.addEventListener('resize',resize);
orbit.addEventListener('change',wake);
function adapt(dt){
  if(dt>0.18||dt<=0){samples=elapsed=0;return}
  elapsed+=dt; samples++;
  if(elapsed<1.4) return;
  const fps=samples/elapsed, before=scale;
  if(fps<33) scale=Math.max(0.68,scale-0.14);
  if(fps>56) scale=Math.min(1,scale+0.045);
  if(before!==scale) resize();
  elapsed=samples=0;
}
function hidePanels(){
  $('finder-panel').hidden=$('settings').hidden=true;
  $('search-input').blur();
  $('nav-card').hidden=!navigator?.getPoints().length;
}
function stop(){
  flight=null;document.body.classList.remove('flying');
  if(cruise){cruise=null;tell('');$('btn-nav-cruise').textContent='沿路线自动巡航'}
  wake();
}
function fly(end,focus,instant=false){
  stop();
  if(instant || motion.matches){
    camera.position.copy(end);orbit.target.copy(focus);orbit.update();return;
  }
  document.body.classList.add('flying');
  flight={start:performance.now(),from:camera.position.clone(),at:orbit.target.clone(),end,focus,t:0};
}
function setFloor(mode,building=current,room=null){
  floor=mode;
  floorBuilding=building;
  selectedRoom=room;
  selected('#floor-bar','floor',mode);
  const pick=$('floor-building');
  pick.value=meta.indoor_buildings[building]?building:building==='clock'?'04001':'04063';
  const info=meta.indoor_buildings[pick.value];
  if(info){
    for(const button of document.querySelectorAll('[data-floor]')){
      const n=Number(button.dataset.floor);
      button.hidden=n>0&&!info.levels.includes(n);
    }
    $('tower-focus').hidden=!info.tower_levels.length;
    const area=info.footprint_m2[mode];
    $('floor-note').textContent=(area?'本层轮廓约 '+Math.round(area).toLocaleString()+' ㎡。':'')+
      (info.tower_levels.length?'主楼 6 层，7–9 层为钟楼。':'')+
      '按校内分层图绘制，层高与门窗为估算。';
  }
  redrawShadows();
}
function jump(key,instant=false) {
  if(navigator.getPoints().length)navigator.clear();
  hidePanels();
  if(walker.active) walker.leave();
  const b=meta.buildings.find(item=>item.mapid===key);
  const view=views[key];
  if(!b && !view) return;
  current=key; selected('nav','jump',key);
  setFloor('all');
  const focus=view?vec(...view.look):vec(...b.center);
  if(!view) focus.y*=0.37;
  const offset=view?vec(...view.eye).sub(focus):vec(64,67,88);
  if(southViews[key] && camera.aspect<.91) {
    // Keep all the lettering inside tall phone screens without moving off the central axis.
    const extra=(key==='gate'?1.55:key==='furong'?.72:1)/camera.aspect;
    const back=vec(...view.eye).sub(vec(...view.look)).setY(0).normalize();
    offset.addScaledVector(back,Math.max(0,extra-1)*(key==='gate'?18:key==='furong'?10:12));
  }
  // Street-level shots must stay in front of the tree line on phones.
  if(view?.portraitEye && camera.aspect<.85){
    fly(vec(...view.portraitEye),focus,instant);
    return;
  }
  const portrait=southViews[key]?1:Math.min(key==='overview'?1.52:1.85,Math.max(1,0.92/camera.aspect));
  fly(offset.multiplyScalar(portrait).add(focus),focus,instant);
}
// Project each campus boundary vertex onto the camera axes. Solve both edge
// constraints in perspective so neither tip is lost on a narrow display.
function fitCampus(){
  hidePanels();
  if(walker.active)walker.leave();
  if(navigator.getPoints().length){navigator.clear();hidePanels()}
  setFloor('all');
  current='campus';selected('nav','jump',current);
  const points=meta.plan.land.flat().map(([x,z])=>vec(x,0,z));
  const focus=new T.Box3().setFromPoints(points).getCenter(vec());
  const back=(camera.aspect>=1?vec(-0.64,1.25,0.44):vec(0.42,1.55,0.62)).normalize();
  const right=vec().crossVectors(camera.up,back).normalize();
  const up=vec().crossVectors(back,right);
  const tan=Math.tan(T.MathUtils.degToRad(camera.fov/2));
  let distance=0;
  for(const p of points) {
    p.sub(focus);
    distance=Math.max(distance,p.dot(back)+Math.max(
      Math.abs(p.dot(right))/(tan*camera.aspect*0.85),Math.abs(p.dot(up))/(tan*0.74)));
  }
  fly(focus.clone().addScaledVector(back,distance),focus);
}
function pan(x,z){
  const target=vec(x,0,z);
  fly(vec(90,190,164).add(target),target);
  hidePanels();
}
function filterModels(){
  const cut=floor!=='all';
  signs.children.forEach(sign=>sign.visible=!cut||sign.name!==floorBuilding);
  for(const {box,parts,mapid} of indoor) {
    const close=box.distanceToPoint(camera.position)<74;
    const here=mapid===floorBuilding;
    const hasFloor=here&&parts.some(p=>p.level===floor);
    for(const p of parts) {
      const shown= here&&floor==='noroof'? !p.roof && p.level!=='-1'
          :hasFloor?p.level===floor&&!p.envelope: (!p.internal||close) && p.level!=='-1';
      if(shown!==p.node.visible) {p.node.visible=shown;renderer.shadowMap.needsUpdate=true}
    }

  }
  const show=$('chk-labels').checked && (walker.active || cut) && camera.position.y<110;
  for(const room of rooms){
    const near=show && (walker.active || (floorBuilding===room.mapid && (floor==='noroof'||floor===String(room.level)))) &&
      camera.position.distanceToSquared(room.point)<(walker.active?450:5700);
    if(near && !room.sprite){
      const c=document.createElement('canvas');c.width=320;c.height=80;
      const ctx=c.getContext('2d');
      ctx.fillStyle='#12453ded';ctx.beginPath();ctx.roundRect(2,2,316,76,12);ctx.fill();
      ctx.fillStyle='white';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 39px sans-serif';
      ctx.fillText(room.no||room.name,160,41,298);
      const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
      room.sprite=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false,toneMapped:false}));
      room.sprite.position.copy(room.point);scene.add(room.sprite);
    }
    if(room.sprite){
      const picked=room.mapid===selectedRoom?.mapid && (room.door||room.pos)===selectedRoom.pos;
      const overlap=selectedRoom && !picked &&
        Math.hypot(room.point.x-selectedRoom.pos[0],room.point.z-selectedRoom.pos[2])<4.2;
      room.sprite.visible=near && !overlap;
      room.sprite.material.depthTest=walker.active;
      room.sprite.renderOrder=picked?24:23;
      room.sprite.material.color.setHex(picked?0xffd486:0xffffff);
      const w=walker.active?1.62:picked?4.6:3.2;
      room.sprite.scale.set(w,w/4,1);
    }
  }
}

function stats(){
  if(!$('settings').hidden) {
    const p=camera.position, s=meta.landscape_stats;
    $('stats-box').textContent=[
      meta.buildings.length+' 栋建筑 · '+indoor.length+' 栋可进',
      (meta.planting.length+south.trees).toLocaleString()+' 棵树 · '+s.bridges+' 处桥面',
      meta.walk_stats.nodes.toLocaleString()+' 个路网节点',
      '机位 '+p.toArray().map(Math.round).join(' / ')+' m',
      canvas.width+' × '+canvas.height+' px · '+renderer.info.render.calls+' 次绘制',
      '另有 '+meta.crossings.filter(b=>b.kind==='pending').length+' 处过水通道待核实。实训楼高度参考 2023 年设计方案，室内路径为示意。'
    ].join(' ｜ ');
  }
}

function startRoute(h){
  const val=$('nav-start').value;
  const place=val==='north_gate'?'北门':'南门';
  const src=val==='current'?orbit.target.toArray():val==='south_gate'?southViews.gate.path:
    meta.indoor_buildings[val]?.entrances[0]?.pos ||
    meta.buildings.find(b=>b.mapid===val)?.center || meta.pois.find(p=>p.name===place)?.pos;
  stop();
  const res=src && navigator.route(src,h);
  hidePanels();
  if(!res) {tell('没有找到可用路线，请换一个起点或终点');return}
  setFloor(h.level?String(h.level):'all',h.mapid,h);
  if(h.level||southViews[h.mapid])current=h.mapid;
  $('nav-summary').textContent=h.title+' · '+res.distMeters+' 米';
  $('nav-note').textContent='步行约 '+res.minutes+' 分钟'+(h.level?'，室内段仅示意楼层和方向。':'');
  $('nav-card').hidden=false;
  const box=new T.Box3().setFromPoints(res.points);
  const mid=box.getCenter(vec()), size=box.getSize(vec());
  // Keep the full route clear of the control rail on narrow screens.
  const extent=Math.max(80,size.x/camera.aspect,size.z);
  const span=extent*(innerWidth<640?1.45:1.12);
  mid.x+=span*(innerWidth<640?0.047:0.0);
  fly(mid.clone().add(vec(0,1.12,0.66).multiplyScalar(span)),mid);
}
function choose(h){
  if(h.mapid && !h.level) {jump(h.mapid);return}
  hidePanels();
  const focus=vec(...h.pos);
  current=h.mapid||'';
  selected('nav','jump',current);
  setFloor(h.level?String(h.level):'all',h.mapid,h);
  fly(focus.clone().add(h.level?vec(3,31,14):vec(48,75,69)),focus);
}
function find(){
  const q=$('search-input').value.trim().toLowerCase();
  $('finder-panel').hidden=false;
  $('settings').hidden=$('nav-card').hidden=true;
  $('finder-title').textContent=q?'查找结果':'常用地点';
  const items=[];
  const all=meta.buildings.map(b=>({title:views[b.mapid]?.name||b.name,alias:b.name+' '+b.mapid+' '+(views[b.mapid]?.alias||''),tag:b.has_indoor?'可进入':'建筑',pos:views[b.mapid]?.path||b.center,mapid:b.mapid}));
  for(const [mapid,v] of Object.entries(southViews))if((v.title+' '+v.alias).toLowerCase().includes(q))
    items.push({title:v.title,tag:'取景点',mapid,pos:v.path});
  if(q)for(const [mapid,v] of Object.entries(views)){
    if(v.spawn && !southViews[mapid] && !all.some(h=>h.mapid===mapid) && (v.name+' '+v.alias).toLowerCase().includes(q))
      items.push({title:v.name,tag:'取景点',mapid,viewOnly:true});
  }
  if(!q) items.push(...['04063','04001','04002','04003','04013','04061','04010','04074','04012','04044'].map(id=>all.find(h=>h.mapid===id)).filter(Boolean));
  else {
    const matches=str=>str.toLowerCase().includes(q);
    items.push(...all.filter(h=>matches(h.title+' '+h.alias))
      .sort((a,b)=>a.title.length-b.title.length));
    for(const r of meta.indoor_rooms) if(r.level>0 && matches([r.no,r.name,r.dept].join(' ')))
      items.push({title:(r.no||r.name)+' · '+r.level+'F',tag:meta.indoor_buildings[r.mapid].name,pos:r.door||r.pos,mapid:r.mapid,level:r.level});
    for(const p of meta.pois) if(!['南门','芙蓉广场'].includes(p.name) && matches(p.name) && Math.hypot(p.pos[0],p.pos[2])<1400) items.push({title:p.name,tag:'地点',pos:p.pos});
  }
  if(q) {
    const rank=item=>item.title.toLowerCase()===q?0:item.title.toLowerCase().includes(q)?1:2;
    items.sort((a,b)=>rank(a)-rank(b));
  }
  const host=$('search-results'); host.replaceChildren();
  if(!items.length) host.textContent='没有匹配地点，可试试楼名或 3A101';
  for(const h of items.slice(0,30)){
    const line=document.createElement('div');line.className='res-item';
    const title=document.createElement('button');title.className='res-title';title.textContent=h.title;
    const tag=document.createElement('small');tag.textContent=h.tag;title.append(tag);
    title.onclick=()=>choose(h);
    const go=document.createElement('button');go.className='nav-go';go.textContent='导航';
    go.onclick=()=>startRoute(h);
    line.append(title);if(!h.viewOnly)line.append(go);host.append(line);
  }
}
function wire(){
  document.querySelectorAll('[data-close]').forEach(b=>b.onclick=hidePanels);
  document.querySelectorAll('[data-jump]').forEach(b=>b.onclick=()=>jump(b.dataset.jump));
  $('home').onclick=()=>jump('overview');
  $('fit').onclick=fitCampus;
  $('north').onclick=()=>fly(orbit.target.clone().add(vec(0,camera.position.y-orbit.target.y,Math.hypot(camera.position.x-orbit.target.x,camera.position.z-orbit.target.z))),orbit.target.clone());
  for(const [id,k] of [['plus',0.68],['minus',1.47]]) $(id).onclick=()=>fly(camera.position.clone().sub(orbit.target).multiplyScalar(k).add(orbit.target),orbit.target.clone());
  $('layers').onclick=()=>{
    const open=$('settings').hidden; hidePanels();$('settings').hidden=!open;stats();
  };
  $('fold').onclick=()=>$('minimap').classList.toggle('folded');
  $('minimap').classList.toggle('folded',innerWidth<620);
  $('route-toggle').onclick=()=>{
    if(walker.active)walker.leave();
    if(!$('finder-panel').hidden) hidePanels();
    else {find();$('search-input').focus()}
  };
  $('search-input').onfocus=$('search-input').oninput=()=>{if(walker.active)walker.leave();find()};
  $('search-input').onkeydown=e=>{if(e.key==='Enter' && !e.isComposing) document.querySelector('.res-title')?.click()};
  $('btn-demo-nav').onclick=()=>{
    const r=meta.indoor_rooms.find(r=>r.no==='3A101');
    if(!r) return tell('未导入 3A101 教室');
    $('nav-start').value='04063';
    startRoute({title:'3A101 教室',pos:r.door||r.pos,mapid:r.mapid,level:r.level});
  };
  $('btn-nav-clear').onclick=()=>{stop();navigator.clear();$('nav-card').hidden=true;setFloor('all')};
  $('btn-nav-cruise').onclick=()=>{
    if(cruise){stop();return}
    if(walker.active)walker.leave();
    stop();
    cruise={curve:new T.CatmullRomCurve3(navigator.getPoints()),t:0};
    $('btn-nav-cruise').textContent='停止巡航';
    tell('点画面或按 Esc 停止巡航');
  };
  $('chk-shadow').onchange=e=>{light.shadow(e.target.checked);wake()};
  $('chk-ext').onchange=e=>{outside.visible=garden.group.visible=south.root.visible=e.target.checked;redrawShadows()};
  $('chk-labels').onchange=wake;
  $('chk-bloom').onchange=e=>{garden.season(e.target.checked);wake()};
  $('basemap').hidden=standalone;
  for(const b of document.querySelectorAll('[data-base]')) b.onclick=()=>{
    const mode=b.dataset.base;
    selected('#basemap-bar','base',mode);
    $('credit').hidden=mode==='vector'; $('sat-status').textContent='';
    garden.groves.visible=mode==='vector';
    basemap.applyMode(mode,outside,(done,total,failures)=>{
      if(basemap.getMode()!=='vector') $('sat-status').textContent=done===total?(failures?'有部分影像未能加载':'影像已加载'):'正在加载影像 '+done+'/'+total;
      wake();
    });
    wake();
  };
  for(const b of document.querySelectorAll('[data-time]')) b.onclick=()=>{
    selected('#time-bar','time',b.dataset.time);light.set(b.dataset.time);garden.lighting(b.dataset.time);south.lighting(b.dataset.time);redrawShadows();
  };
  const floorPick=$('floor-building');
  for(const id of Object.keys(meta.indoor_buildings)){
    floorPick.add(new Option(views[id]?.name||meta.indoor_buildings[id].name,id));
  }
  floorPick.onchange=()=>{jump(floorPick.value);$('settings').hidden=false};
  for(const b of document.querySelectorAll('[data-floor]')) b.onclick=()=>{
    if(walker.active)walker.leave();
    const mode=b.dataset.floor;
    if(!meta.indoor_buildings[current] || (Number(mode)>0 && !meta.indoor_buildings[current].levels.includes(Number(mode)))) {
      const dest=floorPick.value;
      if(mode!=='all' && meta.indoor_buildings[dest]) {jump(dest);$('settings').hidden=false}
    }
    if(mode!=='all' && meta.indoor_buildings[current]){
      const box=indoor.find(b=>b.mapid===current).box;
      const focus=box.getCenter(vec()), size=box.getSize(vec());
      focus.y=meta.indoor_buildings[current].level_elevations[mode]||0;
      const tan=Math.tan(T.MathUtils.degToRad(camera.fov/2));
      const narrow=innerWidth<700, free=narrow?1:1-330/innerWidth;
      const height=Math.max(size.z/.72,size.x/(camera.aspect*free*.9))/(2*tan);
      if(narrow)hidePanels();
      else focus.x+=height*tan*camera.aspect*(1-free);
      fly(focus.clone().add(vec(0,height,height*.22)),focus);
    }
    if(mode==='all' && meta.indoor_buildings[current]){
      jump(current);$('settings').hidden=false;
    }else setFloor(mode);
  };
  $('btn-walk').onclick=()=>{
    if(walker.active) {walker.leave();return}
    hidePanels();stop();setFloor('all');walker.enter(current);
  };
  $('fullscreen').hidden=!document.fullscreenEnabled;
  $('fullscreen').onclick=()=> (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>tell('浏览器暂不支持全屏'));
  $('shot').onclick=()=>{
    renderer.render(scene,camera);
    canvas.toBlob(blob=>{
      if(!blob) {tell('未能保存照片');return}
      const link=document.createElement('a');link.href=URL.createObjectURL(blob);
      link.download='闽江大学-'+(views[current]?.name||'校园')+'.png';
      link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000);
    });
  };
  canvas.addEventListener('pointerdown',()=>{hidePanels();stop()});
  canvas.addEventListener('wheel',stop,{passive:true});
  window.addEventListener('keydown',e=>{
    if(e.code==='Escape'){stop();hidePanels();document.body.classList.remove('clean');if(walker.active)walker.leave()}
    if(e.target.matches('input,select,textarea'))return;
    if(e.code==='KeyH'&&!e.repeat)document.body.classList.toggle('clean');
  });
  document.addEventListener('visibilitychange',wake);
}

function tick(now){
  requestAnimationFrame(tick);
  const dt=Math.min((now-lastTime)/1000,0.064);
  lastTime=now;
  if(flight) {
    flight.t=T.MathUtils.clamp((now-flight.start)/780,0,1);
    const {from,at,end,focus,t}=flight, f=t*t*(3-2*t);
    camera.position.lerpVectors(from,end,f);orbit.target.lerpVectors(at,focus,f);
    if(t===1) {flight=null;document.body.classList.remove('flying')}
    orbit.update();wake();
  } else if (cruise) {
    cruise.t=Math.min(1,cruise.t+dt*22/Math.max(navigator.getDist(),30));
    const p=cruise.curve.getPointAt(cruise.t);
    const dir=cruise.curve.getTangentAt(cruise.t);
    camera.position.copy(p).addScaledVector(dir,-17);camera.position.y=p.y+15;
    orbit.target.copy(p);orbit.update();wake();
    if(cruise.t===1){stop();tell('已抵达终点')}
  } else if(walker.active) walker.step(dt);
  else orbit.update();
  const navigating=navigator.getPoints().length>0 && !motion.matches;
  if(dirty) lastActive=now;
  if(!dirty && now-lastActive>330 && (!navigating || now-lastDraw<66))return;
  if(dirty)adapt((now-lastDraw)/1000);
  dirty=false;
  const interval=Math.min(0.09,(now-lastDraw)/1000);
  lastDraw=now;
  const bump=library.dynamicHandles.waterBump;
  if(!motion.matches){bump.offset.x+=interval*0.012;bump.offset.y+=interval*0.009}
  navigator.update(interval,now/1000);
  const focus=walker.active?walker.position:orbit.target;
  library.dynamicHandles.glassMats.forEach(m=>{m.opacity=walker.active?0.42:0.81});
  const near=T.MathUtils.clamp(camera.position.y*0.003,0.065,4);
  if(camera.near!==near){camera.near=near;camera.updateProjectionMatrix()}
  light.update(camera,focus,walker.active);
  walker.updateShadow(light);
  garden.detail(camera.position);
  south.detail(camera.position);
  filterModels();
  river(camera,motion.matches?0:now);
  renderer.render(scene,camera);
  map(camera,focus,$('chk-labels').checked&&!walker.active&&floor==='all'&&!cruise,current);
  stats();
}

async function init() {
  mountIcons();
  meta=await readAsset('campus_meta.json',true);
  library=await buildCampusMaterialLibrary(renderer);
  scene.environment=library.environment;
  light=lightCampus(scene,renderer,library.dynamicHandles);
  async function load(name) {
    const group=(await loader.parseAsync(await readAsset(name),'')).scene;
    if(name===meta.exterior_glb)prepareSouth(meta,group);
    library.applyToObject(group);scene.add(group);
    group.traverse(o=>{
      if(o.isMesh && !/tree_|lamp_|furniture|ceiling_light|court_line|road_marking/.test(o.material.name)) collisions.push(o);
    });
    return group;
  }
  $('loading-text').textContent='正在绘制河岸和校园建筑…';
  outside=await load(meta.exterior_glb);
  if(meta.planting.length)outside.getObjectByName('Campus_Trees').visible=false;
  south=addSouth(scene,collisions);
  garden=plantGarden(scene,meta.planting,meta.outer_groves,meta.street_lamps,library.bark);
  garden.lighting("day");
  river=createRiver(renderer,scene,outside,meta,library.dynamicHandles);
  signs=addSigns(scene,meta);
  for(const info of Object.values(meta.indoor_buildings)){
    $('loading-text').textContent='正在布置'+info.name+'…';
    const group=await load(info.glb_file);
    const parts=group.children.map(node=>({
      node,level:node.name.match(/_L(-?\d+)_/)?.[1],
      roof:/_Roof|_Arcade/.test(node.name),
      envelope:node.name.endsWith('_HallEnvelope'),
      internal:/_Furniture|_IntWalls|_Lights|_Stairs/.test(node.name),
    }));
    indoor.push({group,parts,mapid:info.mapid,box:new T.Box3().setFromObject(group)});
  }
  for(const r of meta.indoor_rooms) if(r.level>0) rooms.push({...r,point:vec(...(r.door||r.pos)).add(vec(0,r.door?2.55:0.6,0))});
  navigator=createCampusNavigator(scene,meta);await navigator.init();
  if(!standalone) basemap=createSatelliteBasemap(scene,renderer,meta);
  walker=createWalker({scene,camera,orbit,canvas,collisions,meta,views,wake,tell});
  map=createMap(meta,jump,pan);
  light.set('day');
  wire();
  const bookmark=location.hash.slice(1);
  jump(Object.hasOwn(views,bookmark)?bookmark:'overview',true);
  tick(performance.now());
  $('loading').hidden=true;
}
init().catch(err=>{
  $('loading-text').textContent='校园加载失败，'+err.message;
  console.error(err);
});
