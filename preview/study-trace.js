import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// The sketch has a floor but no measured heights. Keep the overlay separate from terrain and physics.
export function studyTrace(scene,plan,item){
 const level=plan.buildings[item.mid].heights[item.floor]
 const points=item.path.map(([x,z])=>new T.Vector3(x,level+.095,z))
 const parts=[]
 const bar=(a,b,r)=>{
   const d=b.clone().sub(a),len=d.length()
   if(len<.001)return
   const rod=new T.CylinderGeometry(r,r,len,8)
   rod.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()))
   parts.push(rod.translate((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2))
 }
 for(let i=0;i<points.length;i++){
   const p=points[i]
   if(i)bar(points[i-1],p,.045)
   const marker=new T.CylinderGeometry(i?.10:.22,i?.10:.22,.065,12)
   parts.push(marker.translate(p.x,p.y,p.z))
 }
 const start=points[0]
 bar(start,start.clone().setY(start.y+1),.022)
 parts.push(new T.OctahedronGeometry(.14).translate(start.x,start.y+1.08,start.z))
 if(points.length>1){
   const end=points.at(-1),prev=points.at(-2)
   const dir=end.clone().sub(prev)
   if(dir.length()>.32){
     dir.normalize()
     const base=end.clone().addScaledVector(dir,-.27)
     const normal=new T.Vector3(-dir.z,0,dir.x)
     for(const side of [-1,1])bar(end,base.clone().addScaledVector(normal,.16*side),.046)
   }
 }
 const geom=mergeGeometries(parts.map(g=>g.index?g.toNonIndexed():g))
 const mesh=new T.Mesh(geom,new T.MeshBasicMaterial({color:0xff6239,toneMapped:false}))
 mesh.name='Survey / local note';scene.add(mesh)
 return {title:'标注 · '+item.floor+'F',at:start,until:performance.now()+90000,remove(){
   mesh.removeFromParent();geom.dispose();mesh.material.dispose()
 }}
}
