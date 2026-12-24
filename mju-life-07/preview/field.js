import * as T from 'three'
import {readAsset} from './assets.js'
import stations from './stations.json'
export async function fieldSites(views,meta,outside,loader,collisions){
 Object.assign(views,stations)
 const glb=(await loader.parseAsync(await readAsset('field.glb'),'')).scene
 outside.add(glb);glb.updateWorldMatrix(true,true)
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
 for(const key of [...Object.keys(stations),'trackGate','infoLink']){
  const root=glb.getObjectByName(key)
  if(!root)throw Error('缺少照片机位 '+key)
  const box=new T.Box3().setFromObject(root)
  sites.push({root,box})
  root.traverse(o=>{
   if(!o.isMesh)return
   const m=o.material
   if(m.map)m.map.anisotropy=8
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
 }
 return (point,quality,night)=>{
  late.value=night?1:0
  for(const {box,root}of sites)root.visible=(root.name==='pic221'||root.name==='infoLink')?true:box.distanceToPoint(point)<(quality?240:125)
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
}
