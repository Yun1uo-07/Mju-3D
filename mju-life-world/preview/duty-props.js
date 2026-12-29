import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// One mesh per prop, shared between jobs. No run-time shadow maps or point lights.
const indigo=0x163645,ivory=0xfff4d0,brass=0xf6bc51
const colors=[0xec4a37,0x3584e6,0xffc635]
function build(fn,lit=false){
 const pieces=[]
 function part(g,x,y,z,color,rot=0){
   if(g.index)g=g.toNonIndexed()
   g.rotateX(rot).translate(x,y,z)
   const c=new T.Color(color),a=new Float32Array(g.attributes.position.count*3)
   for(let i=0;i<a.length;i+=3)c.toArray(a,i)
   g.setAttribute('color',new T.BufferAttribute(a,3));pieces.push(g)
 }
 const box=(w,h,d,x,y,z,c,r=.015)=>part(new RoundedBoxGeometry(w,h,d,1,r),x,y,z,c)
 const cyl=(top,base,h,y,c)=>part(new T.CylinderGeometry(top,base,h,14),0,y,0,c)
 fn(part,box,cyl)
 const geometry=mergeGeometries(pieces)
 const material=lit?new T.MeshBasicMaterial({vertexColors:true}):new T.MeshStandardMaterial({vertexColors:true,roughness:.78})
 return new T.Mesh(geometry,material)
}
function schoolBag(color){
 return build((part,box)=>{
   box(.2,.13,.05,0,.66,0,indigo,.024)
   box(.53,.64,.3,0,.34,0,color,.095)
   box(.43,.25,.14,0,.185,.163,indigo,.045)
   box(.36,.017,.012,0,.25,.236,brass)
   box(.1,.07,.02,0,.48,.155,ivory)
   for(const s of [-1,1])box(.066,.46,.084,s*.15,.35,-.145,indigo,.026)
 })
}
function lamp(on){
 return build((part,box,cyl)=>{
   cyl(.21,.28,.12,.06,indigo)
   cyl(.05,.085,1.22,.7,indigo)
   cyl(.22,.13,.085,1.25,brass)
   cyl(.25,.18,.39,1.48,on?0xffdd85:0x577080)
   cyl(.07,.33,.16,1.75,indigo)
   cyl(.05,.05,.09,1.85,brass)
   box(.18,.26,.13,0,.66,.07,indigo)
   box(.085,.045,.02,0,.69,.139,on?0x38ca98:0xff7e46)
 },on)
}
function cone(){
 return build((part,box,cyl)=>{
   box(.6,.09,.6,0,.05,0,indigo,.025)
   cyl(.06,.24,.72,.45,0xff5b15)
   cyl(.117,.147,.12,.53,ivory)
   cyl(.183,.208,.1,.277,ivory)
 })
}
export function dutyProps(scene){
 const root=new T.Group()
 root.name='校园值班 · 临时道具';scene.add(root)
 const bags=colors.map(schoolBag),cones=[cone()],lamps=[lamp(false),lamp(true)]
 const tip=build((part,box,cyl)=>{cyl(.16,0,.18,0,brass);cyl(.16,.16,.08,.13,ivory)},true)
 cones.push(cones[0].clone(),cones[0].clone())
 const poles=lamps.map(m=>[m,m.clone()])
 function clear(){root.clear()}
 function update(j,stops,angle){
   clear()
   for(let i=0;i<stops.length;i++){
     if(j.i===0&&j.step)break
     const m=j.i===0?bags[j.colors[i]]:j.i===1?poles[Number(i<j.step)][i]:cones[i]
     m.position.copy(stops[i]);m.rotation.y=angle
     if(j.i===2&&i>=j.step)continue
     root.add(m)
   }
   if(j.paid||j.i===0&&(j.step||!j.tool))return
   const k=j.i===0?j.colors.indexOf(j.clue):j.step
   tip.position.copy(stops[k]);tip.userData.y=stops[k].y;root.add(tip);tick(0,j.i)
 }
 function tick(t,i){
   if(tip.parent)tip.position.y=tip.userData.y+(i===1?2.16:i===0?.99:.73)+Math.sin(t*.004)*.075
 }
 return {update,tick,clear}
}
