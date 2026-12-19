import * as T from 'three';
const $=id=>document.getElementById(id), list=window.photos;
const scene=new T.Scene(), camera=new T.PerspectiveCamera(75,1,.01,8);
const renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(2,devicePixelRatio));
const cv=renderer.domElement; document.querySelector('main').append(cv);
const mat=new T.MeshBasicMaterial();
scene.add(new T.Mesh(new T.SphereGeometry(2,96,64).scale(-1,1,1),mat));
let yaw=0,pitch=0,index=0,ticket=0;
function render(){
  camera.rotation.set(pitch,yaw,0,'YXZ');camera.updateProjectionMatrix();
  if(mat.map)renderer.render(scene,camera);
}
function resize(){
  const {clientWidth:w,clientHeight:h}=cv.parentElement;
  renderer.setSize(w,h);camera.aspect=w/h; render();
}
function compare(active){
  const photo=list[index], still=$('model-'+photo.still);
  $('compare').hidden=!still;
  active=Boolean(active&&still);
  document.body.classList.toggle('compare',active);
  $('compare').setAttribute('aria-pressed',String(active));
  $('compare').textContent=active?'返回全景':'对照模型';
  if(active)$('model').src='data:image/jpeg;base64,'+still.textContent;
  resize();
}
$('compare').onclick=()=>compare(!document.body.classList.contains('compare'));
resize();window.onresize=resize;
function reset(){
  const current=list[index];
  const heading={'1780386153':1.00,'77843751':3.93,'77843754':2.89};
  yaw=heading[current.id]??Math.PI/2;
  pitch=current.group==='航拍'?-.56:-.06;
  camera.fov=76;
  render();
}
for(const name of new Set(list.map(s=>s.campus)))$('campus').add(new Option(name,name));
function show(i){
 index=(i+list.length)%list.length;
 const s=list[index],serial=++ticket;
 $('campus').value=s.campus;
 $('scene').replaceChildren();
 list.forEach((o,k)=>{if(o.campus===s.campus)$('scene').add(new Option((k+1)+' · '+o.title,k))});
 $('scene').value=index;$('status').textContent='正在打开全景…';
 const data='data:image/jpeg;base64,'+$('ph'+s.id).textContent;
 new T.TextureLoader().load(data,tex=>{
   if(ticket!==serial){tex.dispose();return}
   tex.colorSpace=T.SRGBColorSpace;tex.wrapS=T.RepeatWrapping;
   mat.map?.dispose();mat.map=tex;mat.needsUpdate=true;
   $('status').textContent='';$('save').href=data;$('save').download=s.file;
   document.querySelector('b').textContent=s.title;
   $('detail').textContent=[s.campus,s.group,(index+1)+' / '+list.length,s.width+' × '+s.height].join('　·　');
   compare(document.body.classList.contains('compare'));
   reset();
 },undefined,()=>{$('status').textContent='全景加载失败，请切换场景重试'});
}
$('scene').onchange=e=>show(+e.target.value);
$('campus').onchange=e=>show(list.findIndex(s=>s.campus===e.target.value));
$('prev').onclick=()=>show(index-1);$('next').onclick=()=>show(index+1);$('home').onclick=reset;
window.onkeydown=e=>{if(e.target.tagName==='SELECT')return;if(e.key==='ArrowLeft')show(index-1);if(e.key==='ArrowRight')show(index+1)};
const fingers=new Map();
const gap=()=>{const [a,b]=fingers.values();return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)};
function zoom(k){camera.fov=T.MathUtils.clamp(camera.fov*k,27,102);render()}
cv.onwheel=e=>{e.preventDefault();zoom(Math.exp(.001*e.deltaY))};
cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);fingers.set(e.pointerId,e)};
cv.onlostpointercapture=e=>fingers.delete(e.pointerId);
cv.onpointermove=e=>{
 const a=fingers.get(e.pointerId);if(!a)return;
 const d=fingers.size===2?gap():0;fingers.set(e.pointerId,e);
 if(d){zoom(d/Math.max(gap(),1));return}
 const speed=camera.fov*.01745/cv.clientHeight;
 yaw+=(e.clientX-a.clientX)*speed;pitch=T.MathUtils.clamp(pitch+(e.clientY-a.clientY)*speed,-1.56,1.56);render();
};
show(Math.max(0,list.findIndex(s=>s.id===location.hash.slice(1))));
