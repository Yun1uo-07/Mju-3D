import {southViews,world} from './axis.js';
import {Vector3} from 'three';
import svg from 'icons/createElement.js';
import searchIcon from 'icons/icons/search.js';
import routeIcon from 'icons/icons/route.js';
import xIcon from 'icons/icons/x.js';
import sunIcon from 'icons/icons/sun.js';
import sunsetIcon from 'icons/icons/sunset.js';
import moonIcon from 'icons/icons/moon.js';
import layersIcon from 'icons/icons/layers.js';
import cameraIcon from 'icons/icons/camera.js';
import fullscreenIcon from 'icons/icons/maximize.js';
import plusIcon from 'icons/icons/plus.js';
import minusIcon from 'icons/icons/minus.js';
import homeIcon from 'icons/icons/house.js';
import mapIcon from 'icons/icons/map.js';
import aerialIcon from 'icons/icons/scan.js';
import bookIcon from 'icons/icons/book-open.js';
import schoolIcon from 'icons/icons/school.js';
import musicIcon from 'icons/icons/music-2.js';
import waterIcon from 'icons/icons/waves.js';
import sportIcon from 'icons/icons/trophy.js';
import walkIcon from 'icons/icons/footprints.js';
import upIcon from 'icons/icons/chevron-up.js';
import downIcon from 'icons/icons/chevron-down.js';
import leftIcon from 'icons/icons/chevron-left.js';
import rightIcon from 'icons/icons/chevron-right.js';
import hallIcon from 'icons/icons/landmark.js';
import buildingIcon from 'icons/icons/building-2.js';
import treeIcon from 'icons/icons/trees.js';
import foodIcon from 'icons/icons/utensils.js';
const icons={search:searchIcon,route:routeIcon,x:xIcon,sun:sunIcon,sunset:sunsetIcon,moon:moonIcon,layers:layersIcon,camera:cameraIcon,fullscreen:fullscreenIcon,plus:plusIcon,minus:minusIcon,home:homeIcon,map:mapIcon,aerial:aerialIcon,book:bookIcon,school:schoolIcon,music:musicIcon,water:waterIcon,sport:sportIcon,walk:walkIcon,up:upIcon,down:downIcon,left:leftIcon,right:rightIcon,hall:hallIcon,building:buildingIcon,tree:treeIcon,food:foodIcon};
const icon=key=>svg(icons[key],{class:'lucide','aria-hidden':'true'});

export function mountIcons() {
  for(const el of document.querySelectorAll('[data-icon]')) {
    el.prepend(icon(el.dataset.icon));
    if (el.title) el.setAttribute('aria-label',el.title);
    if (el.dataset.code) el.setAttribute('aria-label',el.dataset.code);
  }
}

// Local facade coordinates, x east and z south, matching the geometry exporters.
const library=(u,y,v)=>[.829038*u-.559193*v,y,-.559193*u-.829038*v];
const hotel=(s,y,d)=>[455.2+.809017*d-.587785*s,y,826-.587785*d-.809017*s];

export const views={
  ...southViews,
  overview:{name:'校园全景',eye:[360,289,550],look:[112,1,161]},
  river:{name:'青芝河',eye:[49,26,395],look:[-6,4,307]},
  field:{name:'致强田径场',eye:[636,131,320],look:[510,0,202]},
  '04063':{name:'新图书馆',eye:[49,38,116],look:[-26,9,-25]},
  boxue:{name:'博学广场',alias:'新图书馆 中庭 书本雕塑 牢记嘱托展新篇',eye:library(-10.5,3.65,-49),look:library(-10.5,6.4,18),
    spawn:library(-10.5,.16,10),pin:library(-10.5,1.4,81)},
  libraryLobby:{name:'图书馆一层大厅',alias:'东区 服务台 博学广场 西区',portraitEye:library(-27,2.9,47.75),eye:library(-15,2.6,47.75),look:library(13,1.8,47.75),
    spawn:library(-39,.24,47.75),pin:library(33,1.5,47.75)},
  libRoad:{name:'图书馆外侧柏油路',alias:'新图书馆外侧 车道 架空连廊',portraitEye:library(-98,3.5,6.4),eye:library(-92,4.1,6.9),look:library(-47,3.6,10.5),
    spawn:library(-105,.13,7.6),pin:library(98,1.5,7.6)},
  gallery:{name:'教学楼风雨连廊',alias:'1C 2C 石板路 教学楼内侧 石头路',portraitEye:[244,45,217],eye:[288,16.7,218],look:[336,6.6,225],
    spawn:[316,.15,225],pin:[355,1.5,225]},
  gallery23:{name:'二三号楼风雨连廊',alias:'2C 3C 石材路 二教 三教',portraitEye:[224,42,175],eye:[259,16.4,152],look:[296,6.4,124],
    spawn:[274,.15,134],pin:[304,1.5,114]},
  road1b:{name:'1B 旁柏油路',alias:'1B旁柏油路 1B车道 车道',eye:[348,4.3,325],look:[378,4.8,325],
    spawn:[340,.14,325.2],pin:[420,1.5,325.2]},
  '04013':{name:'闽院酒店',alias:'福建闽院酒店 学术交流中心',path:hotel(0,.15,11),portraitEye:hotel(6.8,7.55,49),eye:hotel(2.8,3.65,46),look:hotel(1.6,7.9,1),
    spawn:hotel(0,.2,32),pin:hotel(0,1.6,0)},
  chime:{name:'晨磬广场',alias:'中央花园 晨磬广场 航拍',eye:[109,46,259],look:[183,2,202],
    spawn:[164,.2,220],pin:[218,1.6,184]},
  '04043':{name:'综合体育馆',alias:'多功能体育馆 篮球馆 风雨球场',eye:[-266,49,-345],look:[-254,5,-456],
    spawn:[-260,.16,-438],pin:[-261,1,-466]},
  '04051':{name:'新华都商学院',alias:'新华都商学院大楼 商学院综合楼 展厅',eye:[-256,20,247],look:[-256,7.8,172],
    spawn:[-244,.15,208],pin:[-255,1.3,182]},
  '04011':{name:'融侨文体中心',alias:'文体中心 蓝顶八角楼',eye:library(1,23,-95),look:library(-63,6,-55),
    spawn:library(-26,.16,-56),pin:library(-51,1,-56)},
  residence:{name:'学生公寓四区',alias:'宿舍 求实社区 明达社区',eye:[-93,88,-471],look:[-181,9,-655],
    spawn:[-211.15,.15,-485],pin:[-211,1.2,-620]},
  libraryCourt:{name:'图书馆前庭',alias:'图书馆广场 蓝顶楼',eye:library(-10.5,22,-129),look:library(-10.5,5,5),
    spawn:library(7.6,.15,-101),pin:library(7.6,1,-10)},
  '04061':{name:'音乐厅',eye:[102,52,224],look:[-21,8,166]},
  '04001':{name:'教学楼 1 号',alias:'1号楼 1号教学楼 一教 教学楼1号',eye:[284,77,400],look:[364,8,281]},
  '04002':{name:'教学楼 2 号',alias:'2号楼 2号教学楼 二教 教学楼2号',eye:[229,91,251],look:[354,8,157]},
  '04003':{name:'教学楼 3 号',alias:'3号楼 3号教学楼 三教 教学楼3号 文科教学楼',eye:[162,69,162],look:[274,7,66]},
  '04068':{name:'实验实训大楼',alias:'实验实训中心 科研楼',eye:[154,65,688],look:[47,16,608]},
  clock:{name:'1 号教学楼 · 钟楼',alias:'钟楼 1B701 1B801 1B901',eye:[351,19,369],look:[376.8,18,333.4],
    spawn:[368,.2,352],pin:[376.8,20,333.4]},
  bridges:{name:'南门侧 · 中轴桥群',alias:'南门桥 南门侧桥 西桥 东桥 步行桥',eye:world(-8,62,407),look:world(-.6,.2,382),
    spawn:world(6,.44,390),pin:world(6,1,374)},
  plazaBridge:{name:'芙蓉广场侧 · 中轴桥群',alias:'广场桥 侧桥 西桥 东桥 步行桥',eye:world(8,62,282),look:world(-.6,.2,257),
    spawn:world(5,.44,266),pin:world(5,1,247)},
  gardenBridge:{name:'中央花园 · 青芝河步桥',alias:'务成楼桥 花园桥',eye:[44,26,423],look:[70,.5,403],
    spawn:[64.8,.44,413.5],pin:[75,1,391]},
  adminBridge:{name:'行政楼西南 · 过水桥',alias:'行政楼桥 马江苑桥',eye:[443,29,561],look:[418,.5,542],
    spawn:[416.6,.44,550],pin:[419.5,1,532]},
};
const landmarks=[
  ['04063','新图书馆','book'],['04002','教学楼 2 号','school'],['04003','教学楼 3 号','school'],['04061','音乐厅','music'],
  ['04012','老图书馆','book'],['04010','马江苑','hall'],['04001','教学楼 1 号','school'],
  ['04051','新华都商学院','hall'],['04060','信息大楼','building'],['04066','美术学院','building'],
  ['04043','多功能体育馆','sport'],['04042','工科楼 A','building'],['04044','第一食堂','food'],
  ['04072','海峡教学楼','school'],['04085','北门门卫室','hall'],...Object.entries(southViews).map(([key,v])=>[key,v.name,key==='gate'?'hall':key==='tablet'?'book':'tree',v.pin]),
  ['04013','闽院酒店','building'],['04011','融侨文体中心','hall'],['04047','第四食堂','food'],['04075','致远田径场','sport'],
  ['river','青芝河','water',[-48,2,265]],['field','致强田径场','sport',[515,4,208]],
];

export function createMap(meta, jump, pan) {
  const plan=document.querySelector('#plan'), ctx=plan.getContext('2d');
  const base=document.createElement('canvas');
  base.width=plan.width; base.height=plan.height;
  const g=base.getContext('2d'), scale=0.148;
  const px=x=>174+x*scale, py=z=>152+z*scale;
  function plot(collection,fill,stroke,width=1) {
    for(const line of collection) {
      g.beginPath();
      line.forEach(([x,z],i)=>g[i?'lineTo':'moveTo'](px(x),py(z)));
      if(fill) {g.closePath();g.fillStyle=fill;g.fill()}
      if(stroke) {g.lineWidth=width;g.strokeStyle=stroke;g.stroke()}
    }
  }
  g.fillStyle='#e6eeea';g.fillRect(0,0,348,304);
  plot(meta.plan.land,'#a5cf92','#8abb87',2);
  plot(meta.plan.water,'#68bacb','#68bacb');
  plot(meta.plan.roads,null,'#fff',1.65);
  plot(meta.crossings.filter(b=>b.kind!=='pending').map(b=>b.axisXZ),null,'#fdf4d7',1.8);
  plot(meta.plan.buildings,'#e69971','#c38768',0.9);
  plan.onclick=e=>{
    const rect=plan.getBoundingClientRect();
    const x=((e.clientX-rect.left)/rect.width*348-174)/scale;
    const z=((e.clientY-rect.top)/rect.height*304-152)/scale;
    pan(x,z);
  };
  const host=document.querySelector('#labels'), compass=document.querySelector('#north');
  const pins=landmarks.map(([key,text,glyph,loc])=>{
    const b=meta.buildings.find(b=>b.mapid===key);
    if(!b && !loc) return null;
    const el=document.createElement('button');
    el.className='pin'; el.append(icon(glyph),text);
    el.onclick=()=>jump(key);
    el.hidden=true;
    host.append(el);
    return {key,el,at:new Vector3(...(loc||b.center)).add(new Vector3(0,4,0))};
  }).filter(Boolean);
  const v=new Vector3();
  return function renderMap(camera,focus,show,selected) {
    camera.getWorldDirection(v);
    const angle=Math.atan2(v.x,-v.z);
    compass.style.transform='rotate('+(-angle)+'rad)';
    ctx.drawImage(base,0,0);
    ctx.save();
    ctx.translate(px(focus.x),py(focus.z)); ctx.rotate(angle);
    ctx.fillStyle='#00665fff';ctx.strokeStyle='#fff';ctx.lineWidth=3.2;
    ctx.beginPath();ctx.moveTo(0,-17);ctx.lineTo(10,10);ctx.lineTo(0,6);ctx.lineTo(-10,10);ctx.closePath();
    ctx.stroke();ctx.fill();ctx.restore();
    host.hidden=!show;
    if(!show) return;
    const placed=[], small=innerWidth<640;
    for(const {el,key,at} of pins) {
      v.copy(at).project(camera);
      const x=(v.x+1)*innerWidth/2, y=(1-v.y)*innerHeight/2;
      const ok=!(views[selected]?.spawn && camera.position.y<68) && v.z>0 && v.z<1 && x>65 && x<innerWidth-80 && y>(small?163:131) && y<innerHeight-98
        && (camera.position.y>62 || (key!==selected && camera.position.distanceTo(at)<125))
        && !(x<180 && y>innerHeight-172)
        && placed.length<(small?4:8)
        && !placed.some(([a,b])=>Math.abs(a-x)<135 && Math.abs(b-y)<68);
      el.hidden=!ok;
      if(ok) {
        placed.push([x,y]);
        el.style.transform='translate('+Math.round(x)+'px,'+Math.round(y-49)+'px) translateX(-50%)';
      }
    }
  };
}
