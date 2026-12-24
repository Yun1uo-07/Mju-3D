import {materials} from './lobby.js'
import * as T from 'three'
import {readAsset} from './assets.js'

export async function quarters(outside,loader,collisions,handles,finish,meta){
 const [data,plates]=await Promise.all([readAsset('residence.glb'),readAsset('addresses.json',true)])
 const mesh=(await loader.parseAsync(data,'')).scene, rows=[], lit={value:0},seen=new Set()
 let panes
 outside.add(mesh)
 mesh.updateWorldMatrix(true,true)
 for(const obj of mesh.children){
  const meal=obj.name.endsWith('_market'), bay=obj.name.endsWith('_bay')
  const interior=/_(atrium|gates|office)$/.test(obj.name)
  if(interior)materials(obj,obj.name.slice(1,6),meta)
  obj.traverse(o=>{
   if(!o.isMesh)return
   if(interior||obj.name.endsWith('_portal'))o.layers.enable(4)
   o.castShadow=meal||!bay;o.receiveShadow=true
   if(meal||obj.name.endsWith('_portal')||interior)collisions.push(o)
   if(interior){o.castShadow=!o.material.transparent;return}
   if(meal&&o.material.name==='Courts_glass'){
    if(!panes){panes=o.material.clone();finish(panes,'canteen',lit)}
    o.material=panes;return
   }
   const m=o.material
   if(seen.has(m))return
   seen.add(m)
   if(m.name==='Courts_glass'){m.envMapIntensity=1.42;finish(m,'foyer',lit)}
   if(m.name==='Courts_masonry')finish(m,'stone',lit)
   if(m.name==='Courts_lighting'){m.emissive.setHex(0xffd8a3);handles.ceilingLightMats.push(m)}
  })
  if(meal){
   // Retain the structure at altitude, skip detailed storefronts beyond walking visibility.
   rows.push([obj,new T.Box3().setFromObject(obj),450]);
  }else rows.push([obj,new T.Box3().setFromObject(obj),interior?37:bay?76:156])
 }
 // Draw only labels and characters, not a photo of the facade.
 for(const {mid,text,xyz,u,size:[w,h],ink,vertical} of plates){
  if(['04017','04019','04020','04021'].includes(mid)&&text.endsWith('号楼'))continue
  if(mid==='04056'&&text.includes('⑤'))continue // retained entrance has its original ⑤ fascia
  const canvas=document.createElement('canvas')
  const small=w<2.1;canvas.width=vertical?128:small?448:768;canvas.height=vertical?768:small?96:128
  const ctx=canvas.getContext('2d'),W=canvas.width,H=canvas.height
  ctx.fillStyle=({copper:'#efa444',sign:'#173867',shadow:'#4a4038'})[ink]||'#fff7dc'
  ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.font='bold '+Math.floor(vertical?W*.81:H*.754)+'px "Microsoft YaHei",sans-serif'
  ctx.shadowColor='rgba(12,19,19,.84)';ctx.shadowBlur=4;ctx.shadowOffsetY=4
  if(vertical)Array.from(text).forEach((c,i)=>ctx.fillText(c,W/2,(i+.5)*H/text.length))
  else ctx.fillText(text,W/2,H*.55,W*.92)
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  const plate=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false}))
  plate.layers.enable(4)
  plate.name='楼牌_'+mid;plate.rotation.y=Math.atan2(u[1],u[0]);plate.position.set(...xyz)
  mesh.add(plate);rows.push([plate,new T.Box3().setFromObject(plate),small?25:97])
 }
 return (pos,quality,night)=>{
  lit.value=night?1:0
  for(const [obj,box,limit] of rows)obj.visible=box.distanceToPoint(pos)<(limit===450&&quality?Infinity:limit*(quality?1.75:1))
 }
}
