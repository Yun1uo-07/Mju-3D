import {deepenDisplay} from './market.js'
import * as T from 'three'
import {mobileRoom,standalone,zones,loadModel} from './assets.js'
import stations from './stations.json'
import {galleries,finishGallery} from './gallery-route.js'
import {addPhotoDetails,surveyStair} from './gallery-details.js'
export async function fieldSites(views,meta,outside,loader,collisions,{packAttributes,redrawShadows,tell}){
 Object.assign(views,stations)
 const images=new Map()
 const attached=new Set()
 const sites=[],lights=new Set(),panes=new Set(),late={value:0}
 function glazing(m){
  if(panes.has(m))return
  panes.add(m);m.color.setHex(0x465955)
  m.roughness=.16;m.metalness=.19
  m.onBeforeCompile=s=>{
   s.uniforms.late=late
   s.vertexShader='varying vec3 surfacePos;\n'+s.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nsurfacePos=(modelMatrix*vec4(transformed,1.)).xyz;')
   s.fragmentShader='varying vec3 surfacePos;uniform float late;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 N=inverseTransformDirection(normal,viewMatrix);
    vec3 D=reflect(normalize(surfacePos-cameraPosition),N);
    float x=atan(D.x,D.z);
    float horizon=.152+.019*cos(14.*x)+.019*sin(44.*x)+.012*cos(105.*x)+.006*sin(282.*x);
    float sky=smoothstep(horizon-.04,horizon+.026,D.y);
    float tint=.41+.32*sin(2.*floor(surfacePos.x*.81+surfacePos.z*.6));
    vec3 reflected=mix(vec3(.019,.035,.024),mix(vec3(.056,.093,.106),vec3(.13,.174,.195),tint),sky);
    float edge=1.-smoothstep(.04,.77,fract((surfacePos.y-.82)/2.98));
    outgoingLight+=mix(reflected*(.77+.17*edge),vec3(.23,.181,.127)*(.26+tint),late);
    #include <opaque_fragment>`)
  }
 }
 async function attach(file,keys){
 const glb=await loadModel(loader,file)
 glb.updateWorldMatrix(true,true)
 if(mobileRoom)packAttributes(glb)
 for(const key of keys){
  const root=glb.getObjectByName(key)
  if(!root)throw Error('缺少照片机位 '+key)
  if(key==='pic302')deepenDisplay(root)
  // The two 1B clock bridge end panels in the survey GLB extend 10 cm
  // above the paving. Finish them flush with the third-floor landing.
  if(key==='pic204')root.traverse(o=>{
   if(!o.isMesh||o.material.name!=='Clay')return
   const pos=o.geometry.attributes.position
   for(let i=0;i<pos.count;i++){
     if(Math.abs(pos.getY(i)-6.9715)<.002)pos.setY(i,6.86)
   }
  })
  const box=new T.Box3().setFromObject(root)
  sites.push({root,box})
  root.traverse(o=>{
   if(!o.isMesh)return
   const m=o.material
   if(m.map){
    const id=m.map.name
    if(id?.startsWith('station-')){
     if(!images.has(id))images.set(id,m.map)
     m.map=images.get(id)
    }
    m.map.anisotropy=8
   }
   if(m.name.startsWith('CourtNet'))m.alphaToCoverage=true
   if(m.transparent){m.depthWrite=false;m.side=T.FrontSide}
   if(/^Library|^Led|^Amber|^Glow|^ShelfPack|^ShopBlue/.test(m.name)){
    if(m.map)m.emissiveMap=m.map
    lights.add(m)
   }
   m.envMapIntensity=m.name==='Mirror'?1.27:.42
   o.castShadow=!m.transparent&&!m.name.startsWith('CourtNet');o.receiveShadow=true
   if(m.name==='Mirror')glazing(m)
   if(m.name==='College')m.emissive.setHex(0x705423)
   if(m.name==='Rongqiao'){m.emissiveMap=m.map;m.emissive.setHex(0x6a80ab)}
   if(!m.transparent&&!/Glow|Amber|Lattice|Green|Hedge|Spring/.test(m.name)&&key!=='pic117')collisions.push(o)
  })
  const gallery=galleries.find(g=>g.key===key)
  if(gallery)finishGallery(root,gallery)
  if(key==='pic301')surveyStair(root,collisions)
  if(key==='pic115_0')addPhotoDetails(glb,sites,collisions,gallery,meta.indoor_buildings['04001'].stair_cores)
 }
 outside.add(glb)
 for(const key of keys)attached.add(key)
 if(mobileRoom)redrawShadows()
 }
 const areas=Object.entries(zones).map(([file,records])=>({
  file,keys:Object.keys(records),loading:false,loaded:false,retry:0,
  bounds:Object.entries(records).map(([key,b])=>({
   box:new T.Box3(new T.Vector3().fromArray(b),new T.Vector3().fromArray(b,3)).expandByScalar(1),
   large:key==='pic221'||key==='infoLink'
  }))
 }))
 if(!standalone)await attach('field.glb',[...Object.keys(stations),'trackGate','infoLink'])
 else if(!mobileRoom)for(const area of areas)await attach(area.file,area.keys)
 let busy=false,next=0,lastHint=-Infinity
 function stream(point,quality){
  if(busy||performance.now()<next)return
  next=performance.now()+140
  let near=null,best=Infinity
  for(const area of areas){
   if(area.loaded||area.retry>performance.now())continue
   for(const {box,large} of area.bounds){
    const d=box.distanceToPoint(point)
    const range=large?(quality?560:410):(quality?270:168)
    if(d<best&&(d<range||(large&&point.y>80))){near=area;best=d}
   }
  }
  if(!near)return
  near.loading=busy=true
  attach(near.file,near.keys).then(()=>{near.loaded=true}).catch(()=>{
   near.retry=performance.now()+10000
   tell('附近细节未载入，稍后自动重试',2400)
  }).finally(()=>{busy=near.loading=false;next=0})
 }
 function update(point,quality,night){
  if(mobileRoom)stream(point,quality)
  late.value=night?1:0
  for(const {box,root}of sites)root.visible=(root.name==='pic221'||root.name==='infoLink')?(point.y>80||box.distanceToPoint(point)<(quality?520:355)):box.distanceToPoint(point)<(quality?220:94)
  for(const m of lights){
   if(m.name.startsWith('ShelfPack')){
    m.emissive.copy(m.color);m.emissiveIntensity=night?.56:.18;continue
   }
   if(m.name==='ShopBlue'){m.emissive.setHex(0xffffff);m.emissiveIntensity=night?.65:.12;continue}
   const sign=m.name.startsWith('Glow')
   if(sign&&!m.map)m.emissive.copy(m.color)
   else m.emissive.setHex(sign?0xfff5e3:m.name==='Led'?0xee6351:0xffe4ac)
   m.emissiveIntensity=sign?(night?1.48:.16):night?(m.name==='Amber'?1.8:2.1):m.name==='Amber'?.21:.056
  }
 }
 // A teleport can outrun the prefetch distance. Wait for the local stairs
 // and walls before moving; other districts never block the walker.
 if(mobileRoom)update.waiting=point=>{
  const blocked=areas.some(a=>!a.loaded&&a.retry<=performance.now()&&a.bounds.some(b=>b.box.distanceToPoint(point)<4))
  if(blocked&&performance.now()-lastHint>1200){
   lastHint=performance.now();next=0
   tell('正在载入脚下的场地…',1300)
  }
  return blocked
 }
 update.has=key=>attached.has(key)
 update.areas=areas
 return update
}
