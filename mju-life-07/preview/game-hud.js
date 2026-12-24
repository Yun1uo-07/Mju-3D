import * as T from 'three';

const $=id=>document.getElementById(id);
const TAU=Math.PI*2;
const wrapAngle=a=>((a+Math.PI)%TAU+TAU)%TAU-Math.PI;

const CARDINALS=[
  [0,'北',true],[45,'东北',false],[90,'东',true],[135,'东南',false],
  [180,'南',true],[225,'西南',false],[270,'西',true],[315,'西北',false]
];

const ZONE_DEFS=[
  ['gate','南门 · 闽江大学','SOUTH GATE · MINJIANG UNIVERSITY',82],
  ['furong','芙蓉广场','FURONG PLAZA',74],
  ['04063','新图书馆 · 博学广场','NEW LIBRARY & BOXUE PLAZA',86],
  ['04060','师生综合服务中心','STUDENT SERVICE CENTER',58],
  ['04001','第一教学楼 · 钟楼','TEACHING BLDG 1 · CLOCK TOWER',72],
  ['04002','第二教学楼','TEACHING BLDG 2',68],
  ['04003','第三教学楼 · 风雨连廊','TEACHING BLDG 3 · GALLERY',74],
  ['field','致强田径场','ZHIQIANG TRACK & FIELD',98],
  ['boardwalk','青芝河 · 群芳栈道','QINGZHI RIVER · BOARDWALK',74],
  ['mingda','明达社区','MINGDA RESIDENCE',92],
  ['04047','第四食堂 · 菊园','DINING HALL 4',58],
  ['zhiyuan','致远田径场','ZHIYUAN TRACK & FIELD',96],
  ['aien','爱恩田径场','AIEN TRACK & FIELD',96],
  ['04061','音乐厅','CONCERT HALL',64],
  ['04013','闽院酒店','MINYUAN HOTEL',60],
  ['04043','综合体育馆','CAMPUS GYMNASIUM',76]
];

export function createGameHud({meta,views,walker,camera,life,tell}){
  const compassTape=$('compass-tape');
  const compassPins=$('compass-pins');
  const compassTarget=$('compass-target');
  const zoneBanner=$('hud-zone');
  const zoneZh=$('zone-zh');
  const zoneEn=$('zone-en');
  const radarCanvas=$('radar-canvas');
  const radarWrap=$('hud-radar');
  const radarZone=$('radar-zone');
  const radarZoomBtn=$('radar-zoom');
  const questCard=$('hud-quest');
  const questCount=$('quest-count');
  const questFill=$('quest-fill');
  const questTitle=$('quest-title');
  const questSub=$('quest-sub');
  const sprintWrap=$('hud-sprint');
  const sprintLabel=$('sprint-label');
  const sprintFill=$('sprint-fill');
  const sprintVal=$('sprint-val');

  // 1. Build scrolling compass tape (-360..+720 deg so wrap is seamless at any width)
  const PX_PER_DEG=2.45;
  if(compassTape){
    const frag=document.createDocumentFragment();
    for(let cycle=-1;cycle<=1;cycle++){
      for(let deg=0;deg<360;deg+=15){
        const entry=CARDINALS.find(([d])=>d===deg);
        const tick=document.createElement('span');
        tick.className=entry?(entry[2]?'c-cardinal':'c-inter'):'c-tick';
        tick.style.left=((cycle*360+deg)*PX_PER_DEG)+'px';
        if(entry)tick.textContent=entry[1];
        frag.append(tick);
      }
    }
    compassTape.append(frag);
  }

  // Pool of 3 compass beacon markers
  const beaconEls=[];
  if(compassPins){
    for(let i=0;i<3;i++){
      const el=document.createElement('span');
      el.className='c-pin';
      el.hidden=true;
      compassPins.append(el);
      beaconEls.push(el);
    }
  }

  // 2. Resolve campus zones from views & building centers
  const zones=[];
  for(const [id,zh,en,radius] of ZONE_DEFS){
    const b=meta.buildings.find(item=>item.mapid===id);
    const v=views[id];
    const p=v?.spawn||v?.pin||v?.look||b?.center;
    if(p)zones.push({id,zh,en,x:p[0],z:p[2],r:radius});
  }

  // 3. Build offscreen high-resolution emerald-gold radar basemap (1024x1024 covers -1050..+1050m)
  const MAP_SIZE=1024, WORLD_SPAN=2100, MAP_SCALE=MAP_SIZE/WORLD_SPAN, MAP_HALF=MAP_SIZE/2;
  const off=document.createElement('canvas');
  off.width=off.height=MAP_SIZE;
  const og=off.getContext('2d');
  const mx=x=>MAP_HALF+x*MAP_SCALE, mz=z=>MAP_HALF+z*MAP_SCALE;
  function plot(collection,fill,stroke,width=1){
    if(!collection)return;
    for(const line of collection){
      og.beginPath();
      line.forEach(([x,z],i)=>og[i?'lineTo':'moveTo'](mx(x),mz(z)));
      if(fill){og.closePath();og.fillStyle=fill;og.fill()}
      if(stroke){og.lineWidth=width;og.strokeStyle=stroke;og.stroke()}
    }
  }
  og.fillStyle='#081c1c';
  og.fillRect(0,0,MAP_SIZE,MAP_SIZE);
  plot(meta.plan.land,'#153731','#275d4f',2.2);
  plot(meta.plan.water,'#1b686b','#3aa29d',1.5);
  plot(meta.plan.paths,'', '#7d755c',1.4);
  plot(meta.plan.roads,'', '#c9bc95',2.8);
  if(meta.plan.promenade)plot([meta.plan.promenade],null,'#c6ae7d',2.2);
  if(meta.plan.boardwalk)plot([meta.plan.boardwalk],null,'#de984b',2.6);
  plot(Object.values(meta.tracks).map(t=>t.loop),'#255740','#c96c50',2.6);
  plot(meta.crossings.filter(b=>b.kind!=='pending').map(b=>b.axisXZ),null,'#f6e2b3',3.2);
  plot(meta.plan.buildings,'#b99262','#6f5335',1.3);

  const rCtx=radarCanvas?.getContext('2d');
  let radarZoom=1.0; // 1.0 = ~165m diameter, 0.58 = ~285m diameter
  let wasWalking=false;
  let activeZone=null;
  let bannerUntil=0;
  let lastZoneShown=new Map();
  let lastDomUpdate=0;
  let sprintHideAt=0;

  if(radarWrap){
    radarWrap.addEventListener('click',e=>{
      if(e.target.closest('#radar-zoom'))return;
      radarZoom=radarZoom>.8?0.58:1.0;
      tell?.(radarZoom>.8?'雷达视野：近景':'雷达视野：广域',1100);
    });
  }
  if(radarZoomBtn){
    radarZoomBtn.onclick=e=>{
      e.stopPropagation();
      $('btn-walk')?.click();
    };
  }
  if(questCard){
    questCard.onclick=()=>life?.journal();
  }

  const fwd=new T.Vector3();

  function showZoneBanner(zone,now){
    if(!zoneBanner||!zone)return;
    const prev=lastZoneShown.get(zone.id)||0;
    if(now-prev<38000)return;
    lastZoneShown.set(zone.id,now);
    if(zoneZh)zoneZh.textContent=zone.zh;
    if(zoneEn)zoneEn.textContent=zone.en;
    zoneBanner.classList.add('show');
    bannerUntil=now+2900;
  }

  function pickZone(px,pz){
    let best=null,bestScore=Infinity;
    for(const z of zones){
      const d=Math.hypot(px-z.x,pz-z.z);
      if(d<z.r && d/z.r<bestScore){best=z;bestScore=d/z.r}
    }
    return best;
  }

  function updateRadar(px,pz,yawRad,state,now){
    if(!rCtx||!radarCanvas)return;
    const size=radarCanvas.width, half=size/2;
    const viewMeters=170/radarZoom; // radius in meters = viewMeters / 2
    const pxPerMeter=size/viewMeters;

    rCtx.save();
    rCtx.clearRect(0,0,size,size);
    // Circular clip
    rCtx.beginPath();
    rCtx.arc(half,half,half-2,0,TAU);
    rCtx.clip();

    // Draw cached campus basemap centered on player (North-up)
    const srcSpan=viewMeters*MAP_SCALE;
    const sx=mx(px)-srcSpan/2;
    const sz=mz(pz)-srcSpan/2;
    rCtx.fillStyle='#081c1c';
    rCtx.fillRect(0,0,size,size);
    rCtx.drawImage(off,sx,sz,srcSpan,srcSpan,0,0,size,size);

    // Subtle distance rings
    rCtx.strokeStyle='rgba(217,185,120,0.16)';
    rCtx.lineWidth=1;
    rCtx.beginPath();
    rCtx.arc(half,half,half*0.48,0,TAU);
    rCtx.stroke();

    // Draw campus stamp / companion markers
    const pulse=0.5+0.5*Math.sin(now*0.005);
    if(state?.places){
      for(const p of state.places){
        const dx=(p.at.x-px)*pxPerMeter;
        const dz=(p.at.z-pz)*pxPerMeter;
        const distPx=Math.hypot(dx,dz);
        const clamped=distPx>half-12;
        const rx=clamped?half+(dx/distPx)*(half-12):half+dx;
        const ry=clamped?half+(dz/distPx)*(half-12):half+dz;
        const isTask=state.task?.id===p.id;
        const stamped=!!state.album[p.id];
        if(clamped && !isTask && stamped)continue;

        rCtx.save();
        rCtx.translate(rx,ry);
        if(isTask){
          rCtx.strokeStyle=`rgba(246,226,179,${0.45+0.45*pulse})`;
          rCtx.lineWidth=2;
          rCtx.beginPath();
          rCtx.arc(0,0,7+pulse*3,0,TAU);
          rCtx.stroke();
          rCtx.fillStyle='#f6e2b3';
          rCtx.rotate(Math.PI/4);
          rCtx.fillRect(-4,-4,8,8);
        }else if(!stamped){
          rCtx.fillStyle=clamped?'rgba(232,200,130,0.72)':'#e8c882';
          rCtx.strokeStyle='#071b1a';
          rCtx.lineWidth=1.4;
          rCtx.rotate(Math.PI/4);
          rCtx.fillRect(-3.6,-3.6,7.2,7.2);
          rCtx.strokeRect(-3.6,-3.6,7.2,7.2);
        }else{
          rCtx.fillStyle='rgba(110,231,200,0.72)';
          rCtx.beginPath();
          rCtx.arc(0,0,3.2,0,TAU);
          rCtx.fill();
        }
        rCtx.restore();
      }
    }

    // Multiplayer peers
    if(state?.peers?.length){
      for(const peer of state.peers){
        const rx=half+(peer.x-px)*pxPerMeter;
        const ry=half+(peer.z-pz)*pxPerMeter;
        if(Math.hypot(rx-half,ry-half)>half-10)continue;
        rCtx.fillStyle='#6ee7c8';
        rCtx.strokeStyle='#061b1a';
        rCtx.lineWidth=1.5;
        rCtx.beginPath();
        rCtx.arc(rx,ry,4.2,0,TAU);
        rCtx.fill();
        rCtx.stroke();
      }
    }

    // Player camera FOV cone & directional arrow
    rCtx.save();
    rCtx.translate(half,half);
    rCtx.rotate(yawRad);
    const cone=rCtx.createRadialGradient(0,0,3,0,0,half*0.56);
    cone.addColorStop(0,'rgba(246,226,179,0.44)');
    cone.addColorStop(1,'rgba(110,231,200,0.0)');
    rCtx.fillStyle=cone;
    rCtx.beginPath();
    rCtx.moveTo(0,0);
    rCtx.arc(0,0,half*0.56,-Math.PI/2-0.46,-Math.PI/2+0.46);
    rCtx.closePath();
    rCtx.fill();

    // Player arrow
    rCtx.fillStyle='#f8e3a8';
    rCtx.strokeStyle='#071918';
    rCtx.lineWidth=2.4;
    rCtx.beginPath();
    rCtx.moveTo(0,-10);
    rCtx.lineTo(7,7);
    rCtx.lineTo(0,3.5);
    rCtx.lineTo(-7,7);
    rCtx.closePath();
    rCtx.stroke();
    rCtx.fill();
    rCtx.restore();

    // Edge vignette inside radar
    const vig=rCtx.createRadialGradient(half,half,half*0.64,half,half,half);
    vig.addColorStop(0,'rgba(0,0,0,0)');
    vig.addColorStop(1,'rgba(4,16,16,0.52)');
    rCtx.fillStyle=vig;
    rCtx.fillRect(0,0,size,size);
    rCtx.restore();
  }

  function update(dt,now){
    const walking=walker.active;
    if(!walking){
      if(wasWalking){
        wasWalking=false;
        activeZone=null;
        zoneBanner?.classList.remove('show');
        sprintWrap?.classList.remove('active');
      }
      return;
    }

    const pos=walker.position;
    camera.getWorldDirection(fwd);
    // 0 = North (-Z), +PI/2 = East (+X), PI = South (+Z), -PI/2 = West (-X)
    const yawRad=Math.atan2(fwd.x,-fwd.z);
    const yawDeg=((yawRad*180/Math.PI)%360+360)%360;
    const state=life?.state();

    // First entry into walking mode -> show welcome banner after brief settle
    if(!wasWalking){
      wasWalking=true;
      const z=pickZone(pos.x,pos.z);
      if(z){
        activeZone=z;
        if(radarZone)radarZone.textContent=z.zh.split(' · ')[0];
        lastZoneShown.delete(z.id);
        showZoneBanner(z,now);
      }
    }

    // 1. Compass scrolling tape
    if(compassTape){
      const halfW=compassTape.parentElement?.clientWidth*0.5||170;
      compassTape.style.transform=`translate3d(${(halfW-yawDeg*PX_PER_DEG).toFixed(1)}px,0,0)`;
    }

    // Compass beacons: prioritize active task, then nearest uncollected stops
    let primaryTarget=null;
    if(state?.places){
      const list=[];
      if(state.task)list.push({p:state.task,kind:'task',d:state.task.at.distanceTo(pos)});
      const uncollected=state.places
        .filter(p=>!state.album[p.id]&&p.id!==state.task?.id)
        .map(p=>({p,kind:'stop',d:p.at.distanceTo(pos)}))
        .sort((a,b)=>a.d-b.d);
      for(const item of uncollected.slice(0,3-list.length))list.push(item);
      if(!list.length){
        const nearest=state.places
          .map(p=>({p,kind:'done',d:p.at.distanceTo(pos)}))
          .sort((a,b)=>a.d-b.d)[0];
        if(nearest)list.push(nearest);
      }
      primaryTarget=list[0]||null;

      const halfW=compassPins?.clientWidth*0.5||170;
      for(let i=0;i<beaconEls.length;i++){
        const el=beaconEls[i], item=list[i];
        if(!item){el.hidden=true;continue}
        const bearing=Math.atan2(item.p.at.x-pos.x,-(item.p.at.z-pos.z));
        const deltaDeg=wrapAngle(bearing-yawRad)*180/Math.PI;
        const clamped=T.MathUtils.clamp(deltaDeg,-74,74);
        const x=halfW+clamped*PX_PER_DEG;
        el.hidden=false;
        el.dataset.kind=item.kind;
        el.classList.toggle('edge',Math.abs(deltaDeg)>72);
        el.style.transform=`translate3d(${x.toFixed(1)}px,0,0)`;
      }
    }

    // 2. Radar minimap redraw
    updateRadar(pos.x,pos.z,yawRad,state,now);

    // 3. Dynamic sprint / speed bar
    if(sprintWrap){
      const kph=walker.speedKph||0;
      const riding=walker.riding;
      const showNow=riding||(walker.sprinting&&kph>2.5);
      if(showNow)sprintHideAt=now+850;
      const visible=now<sprintHideAt;
      sprintWrap.classList.toggle('active',visible);
      sprintWrap.classList.toggle('boost',riding?kph>22:walker.sprinting);
      if(visible){
        const maxKph=riding?32:18;
        const ratio=T.MathUtils.clamp(kph/maxKph,0,1);
        if(sprintFill)sprintFill.style.transform=`scaleX(${ratio.toFixed(3)})`;
        if(sprintVal)sprintVal.textContent=String(Math.round(kph));
        if(sprintLabel)sprintLabel.textContent=riding?(kph>22?'电助力冲刺':'校园骑行'):'疾跑';
      }
    }

    // 4. Banner auto-fade
    if(bannerUntil&&now>bannerUntil){
      bannerUntil=0;
      zoneBanner?.classList.remove('show');
    }

    // 5. Throttled DOM text updates (~6Hz) for Zone & Quest Tracker
    if(now-lastDomUpdate>160){
      lastDomUpdate=now;
      const z=pickZone(pos.x,pos.z);
      if(z && z.id!==activeZone?.id){
        activeZone=z;
        if(radarZone)radarZone.textContent=z.zh.split(' · ')[0];
        showZoneBanner(z,now);
      }else if(!z && radarZone && radarZone.textContent!=='闽江大学'){
        radarZone.textContent='闽江大学';
      }

      if(compassTarget){
        if(primaryTarget){
          const meters=Math.round(primaryTarget.d);
          const tag=primaryTarget.kind==='task'?'★ ':'◆ ';
          const text=`${tag}${primaryTarget.p.title} · ${meters}m`;
          if(compassTarget.textContent!==text)compassTarget.textContent=text;
        }else if(compassTarget.textContent){
          compassTarget.textContent='';
        }
      }

      if(state && questCard){
        const countTxt=`${state.collected} / ${state.total}`;
        if(questCount&&questCount.textContent!==countTxt)questCount.textContent=countTxt;
        if(questFill)questFill.style.width=`${(state.collected/state.total*100).toFixed(1)}%`;

        let titleTxt='', subTxt='';
        if(state.task){
          const t=state.task;
          titleTxt=`委托 · ${t.who}（${t.title}）`;
          if(t.kind==='run')subTxt=`直道冲刺 ${Math.max(0,Math.floor(state.progress||0))} / 30 m`;
          else if(t.kind==='wave')subTxt=`靠近后按 G 挥手打招呼`;
          else if(t.kind==='dusk')subTxt=`切换黄昏并按 K 拍下${t.title}`;
          else subTxt=`对准景物按 K 拍下留影`;
          questCard.classList.add('has-task');
        }else if(primaryTarget && primaryTarget.kind==='stop'){
          titleTxt=`探索下一站 · ${primaryTarget.p.title}`;
          subTxt=`${primaryTarget.p.who}在前方 ${Math.round(primaryTarget.d)}m · 点此传送`;
          questCard.classList.remove('has-task');
        }else{
          titleTxt='山水闽大 · 足迹满册';
          subTxt=activeZone?`当前：${activeZone.zh.split(' · ')[0]}`:'自由漫游校园或打开相册';
          questCard.classList.remove('has-task');
        }
        if(questTitle&&questTitle.textContent!==titleTxt)questTitle.textContent=titleTxt;
        if(questSub&&questSub.textContent!==subTxt)questSub.textContent=subTxt;
      }
    }
  }

  return {update};
}
