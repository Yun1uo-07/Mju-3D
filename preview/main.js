import {foodStops} from './outing-scene.js'
import {loadMascot} from './mascot.js'
import {entranceSystem} from './lobby.js';
let entrances;
import {visibility} from './visibility.js';
let cull;
import {quarters} from './quarters.js';
import {fieldSites} from './field.js'
import {prepareGalleryViews, splitGalleryDecks} from './gallery-route.js'
let updateGalleryDecks
let housing,field;
import {finishArchitecture,finish} from './architecture.js';
import {addDormRealism} from './dorm-detail.js';
import {addCampusUpgrades} from './campus-upgrade.js';
let architecture,dormDetail,campusUpgrades,shop;
import {createLandscape} from './landscape.js';
import {buildStore} from './market.js'
import {createLife} from './life.js';
import {createGameHud} from './game-hud.js';
let life,landscape,gameHud,high=false;
const extras=[];
function collectDetail(group) {
  group.updateWorldMatrix(true,true);
  group.traverse(o=>{
    if(!o.isMesh||o.isInstancedMesh||!o.visible||o.children.length||o.material?.transparent)return;
    const g=o.geometry;
    if(!g.boundingSphere)g.computeBoundingSphere();
    const sphere=g.boundingSphere.clone().applyMatrix4(o.matrixWorld);
    if(sphere.radius<11)extras.push([o,sphere.center,130+sphere.radius*26]);
    else if(/dorm_rail|rostrum_red|river_rail|seat_blue|seat_silver|parked_scooters/.test(o.material?.name)){
      const b=new T.Box3().setFromObject(o);
      extras.push([o,b,225]);
    }
  });
}
import {createRiver} from './river.js';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {readAsset, standalone, warmAssets, loadModel, yieldForPaint} from './assets.js';
import {buildCampusMaterialLibrary} from './pbr_materials.js';
import {createSatelliteBasemap} from './satellite_layer.js';
import {createCampusNavigator} from './nav_system.js';
import {mountIcons, views, createMap, registerRoutes} from './map.js';
import {plantGarden, addSigns} from './garden.js';
import {lightCampus} from './light.js';
import {prepareSouth,southViews} from './axis.js';
import {addSouth} from './south.js';
import {createWalker} from './walk.js';

const $=id=>document.getElementById(id);
const vec=(...v)=>new T.Vector3(...v);
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const scene=new T.Scene(), camera=new T.PerspectiveCamera(49,innerWidth/innerHeight,0.12,15600);
// Standard depth enables hardware early-Z behind teaching block walls.
 // Retain logarithmic precision on devices with a small depth buffer.
const touchLite=matchMedia('(pointer:coarse)').matches||Math.min(screen.width,screen.height)<600
const display=document.createElement('canvas')
const context=display.getContext('webgl2',{antialias:false,depth:true,alpha:true,powerPreference:'high-performance'})
const logDepth=!context||context.getParameter(context.DEPTH_BITS)<24
const renderer=new T.WebGLRenderer({canvas:display,context,antialias:false,logarithmicDepthBuffer:logDepth,powerPreference:'high-performance'});
renderer.toneMapping=T.ACESFilmicToneMapping;
// Direct ACES output. No half-float multisample targets or full-screen passes.
function renderScene(){renderer.render(scene,camera)}
import {roomPlates,roomTitle} from './room-plates.js'
const canvas=renderer.domElement;
$('canvas-wrap').append(canvas);
// Mobile browsers may reclaim WebGL resources while a tab is backgrounded.
// Pause movement and expose a retry path even if restoration never arrives.
let lostDisplay=false, warning
canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault()
  lostDisplay=true
  if(!warning){
    warning=document.createElement('dialog')
    warning.id='display-retry'
    warning.innerHTML='<b>校园画面恢复中…</b><p>如果等了一会儿仍然没有画面，请关闭其他游戏页面，再重新加载。</p><button>重新加载</button>'
    warning.querySelector('button').onclick=()=>location.reload()
    warning.oncancel=e=>e.preventDefault()
    document.body.append(warning)
  }
  if(!warning.open)warning.showModal()
  window.dispatchEvent(new Event('blur'))
})
canvas.addEventListener('webglcontextrestored',()=>{
  lostDisplay=false
  warning?.close()
  scale=.78;resize();redrawShadows()
  lastTime=performance.now()
})
const orbit=new OrbitControls(camera,canvas);
Object.assign(orbit,{enableDamping:true,dampingFactor:0.12,minDistance:5,maxDistance:3900,maxPolarAngle:Math.PI*0.491});
const loader=new GLTFLoader();
let meta, south, river, outside, garden, signs, navigator, basemap, map, walker, light, library;
let floor='all', selectedRoom=null, floorBuilding=null, current='overview', flight=null, cruise=null, dirty=true;
let scale=1, lastActive=0, samples=0, elapsed=0, lastDraw=0, lastTime=0;
const rooms=[], indoor=[], collisions=[];
const shopOrigin=new T.Vector3(383.32,0,-52.73);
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
let normalFov=49
function resize(){
  const budget=high?(touchLite?860000:1550000):(touchLite?495000:940000);
  const ceiling=Math.min(devicePixelRatio,touchLite?1.45:1.2,Math.sqrt(budget/(innerWidth*innerHeight)));
  renderer.setPixelRatio(ceiling*scale);
  renderer.setSize(innerWidth,innerHeight);

  camera.aspect=innerWidth/innerHeight;
  camera.fov=normalFov=T.MathUtils.clamp(49+(.78-camera.aspect)*45,49,70);
  camera.updateProjectionMatrix();
  wake();
}
resize();
window.addEventListener('resize',resize);
orbit.addEventListener('change',wake);
function adapt(dt){
  if(entrances?.here && entrances.here.s>-2){
    if(scale<.98){scale=1;resize()}
    samples=elapsed=0;return;
  }
  if(dt>0.6||dt<=0){samples=elapsed=0;return}
  elapsed+=dt; samples++;
  if(elapsed<1.4) return;
  const fps=samples/elapsed, before=scale;
  if(fps<32) scale=Math.max(0.68,scale-0.12);
  if(fps>48) scale=Math.min(1,scale+0.06);
  if(before!==scale) resize();
  elapsed=samples=0;
}
function expandTools(on){
  const mapOpen=Boolean(on);
  document.body.classList.toggle('map-tools',mapOpen);
  $('map-menu')?.setAttribute('aria-expanded',String(mapOpen));
}
function showLayers(){
  expandTools(true);
  $('settings').hidden=false;
  stats();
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
  setFloor('all',view?.building||key);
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
    fly(vec(...view.portraitEye),view.portraitLook?vec(...view.portraitLook):focus,instant);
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
  updateGalleryDecks?.(walker,camera,floor)
  const cut=floor!=='all';
  signs.children.forEach(sign=>sign.visible=(!cut||sign.name!==floorBuilding)&&
    (!walker.active||camera.position.distanceToSquared(sign.position)<(high?240:150)**2));
  for(const {box,parts,mapid} of indoor) {
    const close=box.distanceToPoint(camera.position)<74;
    const here=mapid===floorBuilding;
    const hasFloor=here&&parts.some(p=>p.level===floor);
    for(const p of parts) {
      // A street view cannot see desks through several stacked slabs.
      // Keep adjoining levels for stair transitions, full geometry for cutaways.
      const extra=p.node.visible?1.6:0
      const dy=p.internal?Math.max(p.box.min.y-camera.position.y,camera.position.y-p.box.max.y):0
      const inRange=!p.internal||(close&&(!walker.active||high||
        (dy<=(p.verticalRange??5)+extra&&p.box.distanceToPoint(camera.position)<p.range+extra)));
      const shown= here&&floor==='noroof'? !p.roof && p.level!=='-1'
          :hasFloor?p.level===floor&&!p.envelope: inRange && p.level!=='-1';
      if(shown!==p.node.visible) {p.node.visible=shown;if(!p.internal||!walker.active)renderer.shadowMap.needsUpdate=true}
    }

  }
  const show=$('chk-labels').checked && (walker.active || cut) && camera.position.y<110;
  for(const room of rooms){
    const near=show && !(walker.active && meta.indoor_buildings[room.mapid]?.door_axes) && (walker.active || (floorBuilding===room.mapid && (floor==='noroof'||floor===String(room.level)))) &&
      camera.position.distanceToSquared(room.point)<(walker.active?450:5700);
    if(near && !room.sprite){
      const c=document.createElement('canvas');c.width=320;c.height=80;
      const ctx=c.getContext('2d');
      ctx.fillStyle='#12453ded';ctx.beginPath();ctx.roundRect(2,2,316,76,12);ctx.fill();
      ctx.fillStyle='white';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 39px sans-serif';
      ctx.fillText(roomTitle(room),160,41,298);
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
      meta.crossings.filter(b=>b.estimated).length+' 幅桥面为推定'
    ].join(' ｜ ');
  }
}

function startRoute(h){
  const val=$('nav-start').value;
  const place=val==='north_gate'?'北门':'南门';
  const src=val==='current'?orbit.target.toArray():val==='south_gate'?southViews.gate.path:
    views[val]?.path||meta.indoor_buildings[val]?.entrances[0]?.pos ||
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
  expandTools(false);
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
      items.push({title:v.name,tag:meta.tracks[mapid]?'跑道':'取景点',mapid,viewOnly:!v.path,pos:v.path});
  }
  if(!q) items.push(...['04063','04001','04002','04003','04013','04061','04010','04074','04012','04044'].map(id=>all.find(h=>h.mapid===id)).filter(Boolean));
  else {
    const matches=str=>str.toLowerCase().includes(q);
    items.push(...all.filter(h=>matches(h.title+' '+h.alias))
      .sort((a,b)=>a.title.length-b.title.length));
    for(const r of meta.indoor_rooms) if(r.level>0 && matches([r.no,r.name,r.dept].join(' ')))
      items.push({title:roomTitle(r)+' · '+r.level+'F',tag:meta.indoor_buildings[r.mapid].name+(r.closed?' · 门已关闭':''),pos:r.door||r.pos,mapid:r.mapid,level:r.level,viewOnly:r.closed});
    for(const p of meta.pois) if(!['南门','芙蓉广场','爱恩操场','致强田径场','致远田径场'].includes(p.name) && matches(p.name) && Math.hypot(p.pos[0],p.pos[2])<1400) items.push({title:p.name,tag:'地点',pos:p.pos});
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
function sky(value){
  selected('#time-bar','time',value);light.set(value);garden.lighting(value);south.lighting(value);redrawShadows()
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
    life?.world?.manualSky()
    sky(b.dataset.time);
  };
  const floorPick=$('floor-building');
  for(const id of Object.keys(meta.indoor_buildings)){
    floorPick.add(new Option(views[id]?.name||meta.indoor_buildings[id].name,id));
  }
  floorPick.onchange=()=>{jump(floorPick.value);showLayers()};
  for(const b of document.querySelectorAll('[data-floor]')) b.onclick=()=>{
    if(walker.active){walker.leave();showLayers()}
    const mode=b.dataset.floor;
    if(!meta.indoor_buildings[current] || (Number(mode)>0 && !meta.indoor_buildings[current].levels.includes(Number(mode)))) {
      const dest=floorPick.value;
      if(mode!=='all' && meta.indoor_buildings[dest]) {jump(dest);showLayers()}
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
      jump(current);showLayers();
    }else setFloor(mode);
  };
  $('btn-walk').onclick=()=>{
    if(walker.active) {walker.leave();return}
    hidePanels();stop();setFloor('all');walker.enter(current);
  };
  $('map-menu')?.addEventListener('click',()=>{
    const open=!document.body.classList.contains('map-tools');
    expandTools(open);
    if(!open)hidePanels();
  });
  $('walk-menu')?.addEventListener('click',()=>{
    const open=!document.body.classList.contains('walk-tools');
    if(open)walker.viewInput.release()
    document.body.classList.toggle('walk-tools',open);
    $('walk-menu').setAttribute('aria-expanded',String(open));
    if(!open)hidePanels();
  });
  $('places')?.addEventListener('click',()=>{
    const nav=document.querySelector('nav');
    const open=!nav.classList.contains('expanded');
    nav.classList.toggle('expanded',open);
    $('places').setAttribute('aria-expanded',String(open));
  });
  $('start-lap')?.addEventListener('click',()=>{
    hidePanels();stop();setFloor('all');
    const trackKey=meta.tracks[current]?current:'field';
    jump(trackKey,true);walker.enter(trackKey);
  });
  $('challenge')?.addEventListener('click',()=>{
    hidePanels();stop();setFloor('all');
    walker.startChallenge();
  });
  $('walk-shot')?.addEventListener('click',()=>$('shot')?.click());
  $('walk-skin')?.addEventListener('click',()=>life?.world.commons.characters());
  $('fullscreen').hidden=!document.fullscreenEnabled;
  $('fullscreen').onclick=()=> (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>tell('浏览器暂不支持全屏'));
  $('shot').onclick=()=>{
    renderScene();
    if(life.photo())return;
    // Capture the position at shutter time, even while riding. Keep the photo clean.
    const here=walker.active?walker.position:orbit.target;
    const filename='闽江大学-'+(views[current]?.name||'校园')+
      '-X'+here.x.toFixed(1)+'_Z'+here.z.toFixed(1)+'.png';
    canvas.toBlob(blob=>{
      if(!blob) {tell('未能保存照片');return}
      const link=document.createElement('a');link.href=URL.createObjectURL(blob);
      link.download=filename;
      link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000);
    });
  };
  canvas.addEventListener('pointerdown',()=>{hidePanels();stop()});
  canvas.addEventListener('wheel',stop,{passive:true});
  window.addEventListener('keydown',e=>{
    if(document.querySelector('dialog[open]'))return;
    if(e.code==='Escape'){if(walker.atHoop){life.world.court.leave();return}if(e.repeat||walker.viewInput.release())return;stop();hidePanels();document.body.classList.remove('clean');if(walker.active)walker.leave()}
    if(e.target.matches?.('input,select,textarea'))return;
    if(e.code==='KeyH'&&!e.repeat)document.body.classList.toggle('clean');
  });
  document.addEventListener('visibilitychange',wake);
}

function tick(now){
  requestAnimationFrame(tick);
  if(document.hidden||lostDisplay){lastTime=now;return}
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
  } else if(walker.active){
    walker.viewInput.flush()
    if(walker.inRace||!field.waiting?.(walker.position))walker.step(dt)
  }
  else orbit.update();
  life.tick(dt,now);
  if(life.world.study.editing)return
  if(life.world.commons.inside){life.world.commons.render(renderer);return}
  landscape.update(now/1000,camera,light.night,light.sunset);
  gameHud?.update(dt,now);
  if(walker.active&&!document.hidden)wake();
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
  // Keep nearby handrails when the boom retracts. In street and aerial views
  // move the near plane outward to protect small gaps on distant geometry.
  const near=logDepth?T.MathUtils.clamp(camera.position.y*.003,.065,4):
    walker.active?(walker.first?.138:T.MathUtils.clamp(camera.position.distanceTo(focus)*.072,.156,.334)):
      T.MathUtils.clamp(camera.position.distanceTo(focus)*.006,.142,12);
  const room=walker.active&&entrances.here;
  const fov=room?T.MathUtils.lerp(normalFov,Math.max(normalFov,walker.first?72:61),T.MathUtils.smoothstep(room.s,-4.45,-1.1)):normalFov;
  if(camera.near!==near||camera.fov!==fov){camera.fov=fov;camera.near=near;camera.updateProjectionMatrix()}
  light.update(camera,focus,walker.active);
  walker.updateShadow(light);
  camera.userData.full=high||!walker.active;
  garden.detail(camera.position,camera);
  south.detail(camera.position,camera);
  streamProps();
  filterModels();
  entrances.show(camera.position);
  field(camera.position,high,light.night)
  if(!shop&&camera.position.distanceToSquared(shopOrigin)<88*88)shop=buildStore(scene,collisions)
  if(shop)shop.visible=shop.position.distanceToSquared(camera.position)<65*65
  housing(camera.position,high||!walker.active,light.night);
  dormDetail?.update(camera.position,walker.active,high);
  campusUpgrades?.update(light.night,camera.position,walker.active);
  architecture.update(camera,walker.active,high,floor,floorBuilding,light.night);
  for(const [o,b,r] of extras)o.visible=!o.userData.hiddenSource&&(high||!walker.active||(b.isVector3?b.distanceToSquared(camera.position)<r*r:b.distanceToPoint(camera.position)<r));
  cull(camera,walker.active,high,outside.visible);
  const enclosed=walker.active&&outside.visible&&entrances.enclosed(camera);
  camera.layers.set(enclosed?4:0);
  life.world.commons.render(renderer);
  if(!enclosed)river(camera,motion.matches?0:now,light,high);
  renderScene();
  map(camera,focus,$('chk-labels').checked&&!walker.active&&floor==='all'&&!cruise,current);
  stats();
}

function roomParts(group){
  return group.children.map(node=>({
      node,box:new T.Box3().setFromObject(node),verticalRange:/_Stairs/.test(node.name)?Infinity:/_Furniture|_Lights/.test(node.name)?4.7:9,
      range:/_Furniture/.test(node.name)?22:/_Stairs/.test(node.name)?54:40,level:node.name.match(/_L(-?\d+)_/)?.[1],
      roof:/_Roof|_Arcade/.test(node.name),
      envelope:node.name.endsWith('_HallEnvelope'),
      internal:/_Furniture|_IntWalls|_Lights|_Stairs/.test(node.name),
    }));
}
// Interior furnishings are never needed to support a walker. The shell, all
// partitions, signs, doors and stair collision geometry are available at spawn.
let propsBusy=false
function streamProps(){
  if(propsBusy||!standalone)return
  // Start with the closest hall instead of loading in map-id order.
  let block,best=64
  for(const b of indoor){
    if(b.loaded||b.retry>performance.now())continue
    const dist=floor!=='all'&&floorBuilding===b.mapid?-1:b.box.distanceToPoint(camera.position)
    if(dist<best){block=b;best=dist}
  }
  if(!block)return
  propsBusy=true
  const info=meta.indoor_buildings[block.mapid]
  async function attach(){
    const group=await loadModel(loader,'props-'+info.glb_file)
    library.applyToObject(group);landscape.finish(group)
    if(info.glb_file==='indoor_04001.glb'){
      // Use the photographer's desk and chair finishes only in the 1B101 specimen.
      group.getObjectByName('B04001_L1_Furniture')?.traverse(o=>{
        if(!o.isMesh)return
        const m=o.material
        if(m.name==='class_floor'){o.material=m.clone();o.material.color.setHex(0x777473)}
        if(!/^class_(white|lime|blue)$/.test(m.name))return
        const g=o.geometry,p=g.attributes.position,v=new T.Color(),rgb=[]
        for(let i=0;i<p.count;i++){
          const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
          v.copy(m.color)
          if(x>339&&x<347&&z>310&&z<318&&y<1.43){
            if(y>.972&&y<1.044)v.setHex(0xd8b88e)
            else if(m.name!=='class_white')v.setHex(y>.8?0x666362:0x524e4a)
          }
          rgb.push(v.r,v.g,v.b)
        }
        g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));o.material=m.clone()
        o.material.color.set(0xffffff);o.material.vertexColors=true
      })
    }
    const parts=roomParts(group)
    group.traverse(o=>{if(o.isMesh&&!/furniture|ceiling_light/.test(o.material.name))collisions.push(o)})
    packAttributes(group)
    block.group.add(group)
    block.parts.push(...parts)
    block.loaded=true
    filterModels();wake()
  }
  attach().catch(e=>{
    console.warn('室内陈设稍后重试',e);block.retry=performance.now()+15000
    tell('室内陈设暂未载入，稍后重试')
  }).finally(()=>{propsBusy=false})
}
// Keep positions (including collision surfaces) and tiling UVs at full precision.
// Limit compression to immutable attributes in their representable ranges.
function packAttributes(root){
  const seen=new Map()
  root.traverse(o=>{
    if(!o.isMesh||o.isSkinnedMesh)return
    const g=o.geometry
    for(const key of ['normal','uv','color']){
      const a=g?.attributes[key]
      if(!a||a.count<512||a.isInterleavedBufferAttribute||a.usage!==T.StaticDrawUsage||
         !(a.array instanceof Float32Array)||a.array.byteLength!==a.array.buffer.byteLength)continue
      if(!seen.has(a)){
        const src=a.array,signed=key==='normal'
        if(!signed&&src.some(n=>n<0||n>1)){seen.set(a,a);continue}
        const dst=signed?new Int16Array(src.length):new Uint16Array(src.length)
        const scale=signed?32767:65535
        for(let i=0;i<src.length;i++)dst[i]=Math.round(Math.min(1,Math.max(-1,src[i]))*scale)
        seen.set(a,new T.BufferAttribute(dst,a.itemSize,true))
      }
      g.setAttribute(key,seen.get(a))
    }
  })
}
async function init() {
  performance.mark('lite-start');warmAssets();mountIcons();
  meta=await readAsset('campus_meta.json',true);
  registerRoutes(meta);
  prepareGalleryViews(views,meta)
  views.boxue.spawn=[...views.boxue.eye];views.boxue.spawn[1]=.16;views.boxue.pin=views.boxue.look;
  ;[landscape,library]=await Promise.all([createLandscape(scene),buildCampusMaterialLibrary(renderer)]);
  performance.mark('lite-surfaces');
  scene.environment=library.environment;
  light=lightCampus(scene,renderer,library.dynamicHandles,meta);
  async function load(name) {
    const group=await loadModel(loader,name);
    if(name===meta.exterior_glb)prepareSouth(meta,group);
    library.applyToObject(group);landscape.finish(group);scene.add(group);
    group.traverse(o=>{
      if(o.isMesh && !/tree_|lamp_|furniture|ceiling_light|court_line|road_marking/.test(o.material.name)) collisions.push(o);
    });
    return group;
  }
  $('loading-text').textContent='正在载入校园外景…'
  await yieldForPaint()
  outside=await load(meta.exterior_glb);
  outside.getObjectByName('Campus_Trees')?.removeFromParent();
  warmAssets([...Object.values(meta.indoor_buildings).map(b=>b.glb_file),meta.walk_graph,
    'facades.glb','relief.glb','services.glb','residence.glb','addresses.json','mascot.glb'])
  $('loading-text').textContent='正在绘制南门与河岸…'
  await yieldForPaint()
  south=addSouth(scene,collisions,library);
  await yieldForPaint()
  garden=plantGarden(scene,meta.planting,meta.outer_groves,meta.street_lamps,library.bark,meta.plan.boardwalk);
  garden.lighting("day");
  await yieldForPaint()
  river=createRiver(renderer,scene,outside,meta,library.dynamicHandles);
  signs=addSigns(scene,meta);
  for(const group of [outside,south.root])collectDetail(group);
  performance.mark('lite-south');
  for(const info of Object.values(meta.indoor_buildings)){
    $('loading-text').textContent='正在布置'+info.name+'…';
    await yieldForPaint()
    const group=await load(info.glb_file);
    const parts=roomParts(group)
    indoor.push({group,parts,mapid:info.mapid,box:new T.Box3().setFromObject(group)});
  }
  for(const r of meta.indoor_rooms) if(r.level>0) rooms.push({...r,point:vec(...(r.door||r.pos)).add(vec(0,r.door?2.55:0.6,0))});
  performance.mark('lite-structure');
  $('loading-text').textContent='正在布置宿舍和运动场…'
  navigator=createCampusNavigator(scene,meta);await navigator.init();
  if(!standalone) basemap=createSatelliteBasemap(scene,renderer,meta);
  architecture=await finishArchitecture(scene,loader,outside,indoor,library.dynamicHandles);
  housing=await quarters(outside,loader,collisions,library.dynamicHandles,finish,meta);
  dormDetail=addDormRealism(scene,meta);
  campusUpgrades=addCampusUpgrades(scene,meta,library.dynamicHandles);
  scene.traverse(obj=>{if(obj.isLight)obj.layers.enable(4)});
  entrances=entranceSystem(outside,meta);
  performance.mark('lite-dorms');
  field=await fieldSites(views,meta,outside,loader,collisions,{packAttributes,redrawShadows,tell})
  updateGalleryDecks=splitGalleryDecks(indoor,collisions)
  await loadMascot(loader)
  const counters=foodStops(meta,scene,views,collisions)
  walker=createWalker({entrances,scene,camera,orbit,canvas,collisions,meta,views,wake,tell});
  roomPlates(indoor,meta);
  performance.mark('lite-field');
  for(const root of [outside,south.root,...indoor.map(b=>b.group)])packAttributes(root)
  cull=visibility(outside,indoor,south,scene,campusUpgrades.root,dormDetail.root);
  map=createMap(meta,jump,pan);
  light.set('day');
  wire();
  life=createLife({counters,scene,camera,walker,light,meta,views,canvas,tell,sky,siteReady:field.has,
    go(id,race=false){jump(id,true);if(race)walker.startChallenge();else walker.enter(id)},
    quality(on){high=on;scale=1;resize();redrawShadows()}});
  gameHud=createGameHud({meta,views,walker,camera,life,tell});
  // Do not compile far-away shaders on the critical path.
  $('loading-text').textContent='正在准备校园光影…'
  $('loading-progress').hidden=true
  $('loading-detail').textContent='首次进入需要准备显示效果'
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
  performance.mark('lite-ready')
  if(new URLSearchParams(location.search).has('qa'))window.qa={indoor,field,filterModels,cull,south,garden,entrances,architecture,dormDetail,life,walker,views,orbit,renderer,render:renderScene,camera,meta,scene,light};
  const bookmark=location.hash.slice(1);
  if(bookmark&&bookmark!=='invite'){
    const id=Object.hasOwn(views,bookmark)?bookmark:'overview'
    jump(id,true)
    if(views[id].photoRoute)walker.enter(id)
  }
  else {jump('gate',true);walker.enter('gate');tell(matchMedia('(pointer:fine)').matches?'点击画面或按 L 跟随鼠标 · Esc 释放':'左手轮盘移动 · 右手滑动环顾',2800)}
  performance.mark('lite-enter');tick(performance.now());
  performance.mark('lite-frame');
  $('loading').hidden=true;
  if(bookmark==='invite'){
    history.replaceState(null,'',location.pathname+location.search)
    life.invite()
  }
}
init().catch(err=>{
  document.querySelector('.spinner').hidden=true
  $('loading-retry').hidden=false
  $('loading-detail').textContent='手机可尝试用系统浏览器打开原链接'
  $('loading-text').textContent='校园加载失败，'+err.message;
  console.error(err);
});
