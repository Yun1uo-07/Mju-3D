import * as T from 'three'

// Cull spatial runs of indices, not whole material batches spanning the university.
// Ray casts keep the complete original mesh. The visible clone shares vertex data.
export function visibility(exterior,indoor,south,scene,...details) {
 const terrain=scene.getObjectByName('福州盆地 · 校外高程')
 const jobs=[],fixed=[],frame=new T.Frustum(),vp=new T.Matrix4()
 const last=new T.Vector3(Infinity,0,0), rot=new T.Quaternion(), p=new T.Vector3()
 let previous,aspect
 function slice(o,room=false) {
   // Ground-view cutaways keep their own visibility and collision mesh.
   if(o.userData.galleryDeck)return
   const g=o.geometry, pos=g.attributes.position, idx=g.index?.array
   const n=idx?idx.length:pos.count
   const source=o.material?.name||''
   if(/water|pool/.test(source)||n<(room?460:2900)||!pos||o.userData.hiddenSource||o.isInstancedMesh||!o.visible)return
   if(!g.boundingBox)g.computeBoundingBox()
   const box=g.boundingBox.clone().applyMatrix4(o.matrixWorld)
   if(box.getSize(p).length()<(room?11:140))return
   const cells=new Map(), grid=room?13:o===terrain?990:o.parent?.name==='进校林荫道与引水渠'?24:65
   for(let j=0;j<n;j+=3) {
     const a=idx?idx[j]:j,b=idx?idx[j+1]:j+1,c=idx?idx[j+2]:j+2
     const id=Math.floor(pos.getX(a)/grid)*10000+Math.floor(pos.getZ(a)/grid)
     let cell=cells.get(id)
     if(!cell){cell={list:[],box:new T.Box3()};cells.set(id,cell)}
     cell.list.push(a,b,c)
     cell.box.expandByPoint(p.fromBufferAttribute(pos,a))
     cell.box.expandByPoint(p.fromBufferAttribute(pos,b))
     cell.box.expandByPoint(p.fromBufferAttribute(pos,c))
   }
   if(cells.size<(room?2:3))return
   const copy=new T.BufferGeometry(), draw=pos.count>65535?new Uint32Array(n):new Uint16Array(n)
   for(const key in g.attributes)copy.setAttribute(key,g.attributes[key])
   copy.setIndex(new T.BufferAttribute(draw,1).setUsage(T.DynamicDrawUsage))
   const tile=new T.Mesh(copy,o.material)
   tile.name='View_'+source;tile.frustumCulled=false
   tile.position.copy(o.position);tile.quaternion.copy(o.quaternion);tile.scale.copy(o.scale)
   tile.renderOrder=o.renderOrder;tile.receiveShadow=o.receiveShadow;tile.castShadow=o.castShadow
   const ranges=[...cells.values()]
   for(const c of ranges){
     c.box.applyMatrix4(o.matrixWorld)
     c.list=new draw.constructor(c.list)
   }
   let limit=/lamp|marking|rail|kerb|court_line|aluminium|bollard|fence|bench|picket|yellow_line/.test(source)?220:
      /hall_|pier_|frame|trim|bridge|slab|parapet|cream_stone/.test(source)?380:Infinity
   if(o.parent?.name==='进校林荫道与引水渠'){
     if(o.material.alphaTest)limit=72
     else if(o.material.isMeshLambertMaterial)limit=158
     else if(o.material.normalMap)limit=141
   }
   if(/^(up_|dorm_)/.test(source))limit=260
   if(!room&&o!==terrain&&!/ground_base|green_lawn|water|park_path|road_asphalt/.test(source)){
      limit=Math.min(limit,/rail|seat_|fence|picket|bench|_trim|kerb|lamp|court_line|TrackPickets|_joint|marking|bollard/i.test(source)?130:365)
   }
   if(room){
     const wall=o.name+' '+o.parent.name
     limit= /baseboard|furniture_|class_|ceiling_light/.test(source)?24:
       /_IntWalls|_Furniture|_Lights/.test(wall)?29:/_Stairs/.test(wall)?62:
       /door_|dark_rib|handle|trim/.test(source)?87:Infinity
   }
   jobs.push({o,tile,copy,ranges,draw,limit,terrain:o===terrain,room})
 }
 for(const root of [exterior,south.root,terrain,...details]){
   root.updateWorldMatrix(true,true)
   root.traverseVisible(o=>{
     if(!o.isMesh||o.isInstancedMesh||o.userData.hiddenSource||o.material.transparent||o.name.startsWith('D04'))return
     slice(o)
   })
 }
 // Keep the full mesh available to collisionQueries. A one-material floor
 // needs a parent, since the layer picker toggles the entire floor object.
 for(const {parts,group} of indoor){
   for(const part of parts){
     let node=part.node
     if(node.isMesh){
       const parent=new T.Group()
       parent.name=node.name+'_layer'
       group.add(parent);parent.add(node);part.node=parent;node=parent
     }
     node.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh)slice(o,true)})
   }
 }
 for(const j of jobs){
  j.o.parent.add(j.tile)
  j.o.visible=false;j.o.userData.hiddenSource=true
 }
 for(const {group,box} of indoor)fixed.push([group,box,355])
 for(const obj of exterior.children){
   if(/^(B04|Zhishan_|Sports_|Teaching_|Garden_|Qingzhi|Campus_Street|Lakeside|Landmark_)/.test(obj.name)){
     fixed.push([obj,new T.Box3().setFromObject(obj),obj.name.startsWith('B04')?354:260])
   }
 }
 const southBox=new T.Box3().setFromObject(south.root)
 return (cam,walking,high,showOutside)=>{
   const close=walking&&!high,clip=walking&&cam.position.y<90
   const mode=[clip,high,showOutside,cam.fov].join()
   if(last.distanceToSquared(cam.position)<3.24 && rot.angleTo(cam.quaternion)<.05 && previous===mode && aspect===cam.aspect)return
   previous=mode;aspect=cam.aspect;last.copy(cam.position);rot.copy(cam.quaternion)
   cam.updateMatrixWorld()
   frame.setFromProjectionMatrix(vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
   for(const [obj,box,dist] of fixed)obj.visible=!close||box.distanceToPoint(last)<dist
   south.root.visible=showOutside&&(!close||southBox.distanceToPoint(last)<265)
   for(const j of jobs) {
     let total=0,changed=false
     for(const cell of j.ranges){
       let enabled=true
       if(clip){
         const d=cell.box.distanceToPoint(last)
         if(d>(j.room?7:36)){
           const margin=(j.terrain?110:j.room?3:11)+d*.076
           const cutoff=high&&j.room?j.limit*2:j.limit
           enabled=(!(close||j.room)||d<cutoff)&&frame.planes.every(p=>{
             const a=cell.box.max,b=cell.box.min,v=p.normal
             return v.x*(v.x>0?a.x:b.x)+v.y*(v.y>0?a.y:b.y)+v.z*(v.z>0?a.z:b.z)+p.constant>-margin
           })
         }
       }
       if(cell.enabled!==enabled){cell.enabled=enabled;changed=true}
       if(enabled){if(changed)j.draw.set(cell.list,total);total+=cell.list.length}
     }
     if(changed){if(total){j.copy.index.clearUpdateRanges();j.copy.index.addUpdateRange(0,total);j.copy.index.needsUpdate=true}j.copy.setDrawRange(0,total)}
     j.tile.visible=total>0
   }
 }
}
