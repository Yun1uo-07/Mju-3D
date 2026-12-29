import * as T from 'three'
import {aggregate, seededRandom, stoneUV, surface} from './stone.js'

// Paths run from the northern building back to the southern building.
// On the 1B -> 2C walk a positive cross-track offset is on the right.
export const galleries=[
 {id:'04001',key:'pic115_0',spans:7,rise:.396,line:[[332,204.3],[333.6,216.4],[334.6,229.4],[334.5,241],[334.3,248.4]]},
 {id:'04002',key:'pic115_1',spans:6,rise:.462,line:[[281.5,106.7],[290.8,117],[299,127.6],[309.1,142.6]]}
].map(def=>{
 const path=new T.CurvePath()
 const points=def.line.map(([x,z])=>new T.Vector3(x,0,z))
 points.slice(1).forEach((p,i)=>path.add(new T.LineCurve3(points[i],p)))
 const length=path.getLength()
 function at(i){
   const t=(.66+(length-1.32)*i/def.spans)/length
   const p=path.getPoint(t)
   const u=Math.min(1,Math.min(t,1-t)*2.3)
   p.y=.264+def.rise*u*u*(3-2*u)
   return p
 }
 function within(x,z){
   for(const {v1:a,v2:b} of path.curves){
     const dx=b.x-a.x,dz=b.z-a.z,L=Math.hypot(dx,dz)
     const t=((x-a.x)*dx+(z-a.z)*dz)/L
     if(t>=-.08&&t<=L+.08&&Math.abs((x-a.x)*dz-(z-a.z)*dx)<3.68*L)return true
   }
   return false
 }
 // UVs in cross-track metres and continuous distance through the bends.
 function pavingUV(x,z){
   let best=Infinity,r=0,s=0,offset=0
   for(const {v1:a,v2:b} of path.curves){
     const dx=b.x-a.x,dz=b.z-a.z,L=Math.hypot(dx,dz)
     const t=T.MathUtils.clamp(((x-a.x)*dx+(z-a.z)*dz)/L,0,L)
     const distance=Math.hypot(x-a.x-dx*t/L,z-a.z-dz*t/L)
     if(distance<best){
       best=distance;r=((x-a.x)*dz-(z-a.z)*dx)/L
       s=offset+t
     }
     offset+=L
   }
   return [.5+r/6.24,(s-.66)*def.spans/(length-1.32)]
 }
 return {...def,at,within,pavingUV}
})

// The 1C gallery is now a real two-storey void in the source mesh.
// Retain the existing ground-view cutaway only on the unsurveyed 2–3 link.
export function splitGalleryDecks(indoor,collisions){
 const decks=[]
 for(const {id,within} of galleries){
   if(id!=='04002')continue
   const building=indoor.find(b=>b.mapid===id)
   if(!building)continue
   building.group.updateWorldMatrix(true,true)
   for(const {node} of building.parts){
     if(!/^B0400[12]_L2_(Slab|ExtWalls)$/.test(node.name))continue
     for(const mesh of [...node.children]){
       if(!mesh.isMesh||!['floor_slab','corridor_tile','cream_stone','handrail_metal'].includes(mesh.material.name))continue
       const g=mesh.geometry,p=g.attributes.position,idx=g.index?.array
       const fixed=[],span=[],q=new T.Vector3()
       for(let i=0;i<(idx?.length??p.count);i+=3){
         const a=idx?idx[i]:i,b=idx?idx[i+1]:i+1,c=idx?idx[i+2]:i+2
         q.set((p.getX(a)+p.getX(b)+p.getX(c))/3,0,(p.getZ(a)+p.getZ(b)+p.getZ(c))/3).applyMatrix4(mesh.matrixWorld)
         const part=within(q.x,q.z)?span:fixed
         part.push(a,b,c)
       }
       if(!span.length)continue
       const part=new T.BufferGeometry()
       for(const [key,attr] of Object.entries(g.attributes))part.setAttribute(key,attr)
       part.setIndex(span)
       // Shared position buffers span an entire storey. Use only the selected
       // indices for ray and frustum bounds.
       part.boundingBox=new T.Box3()
       for(const index of span)part.boundingBox.expandByPoint(q.fromBufferAttribute(p,index))
       part.boundingSphere=part.boundingBox.getBoundingSphere(new T.Sphere())
       const deck=new T.Mesh(part,mesh.material)
       deck.name='GalleryDeck_'+id+'_'+mesh.material.name
       deck.position.copy(mesh.position);deck.quaternion.copy(mesh.quaternion);deck.scale.copy(mesh.scale)
       deck.castShadow=mesh.castShadow;deck.receiveShadow=mesh.receiveShadow
       deck.layers.mask=mesh.layers.mask
       deck.userData.galleryDeck=true
       g.setIndex(fixed)
       node.add(deck);decks.push(deck)
       if(collisions.includes(mesh))collisions.push(deck)
     }
   }
 }
 // Use the walker's floor, not the height of a tilted chase camera.
 return (walker,camera,floor)=>{
   const show=floor!=='all'||(walker.active?walker.position.y>2.55:camera.position.y>3.25)
   for(const deck of decks)deck.visible=show
 }
}

export function prepareGalleryViews(views,meta){
 // Keep existing bookmarks. Give the photo route a direct first-person start.
 for(const [key,name,spawn,pin,pitch] of [
   ['walk1B','1B 到二教 · 实拍路线',[327.95,.24,298.1],[331.06,2.28,297.85],.13],
   ['walk1W','一教 · 洗手间与饮水点',[333.5,.24,256.08],[340.76,1.77,255.76],-.063],
   ['walk2C','二教 C 座 · 风雨廊',[334.42,.35,242.3],[332.45,2.63,211],.023],
   ['walk3C','二教到三教 · 风雨廊',[305.25,.36,137],[285.4,2.68,111],.036]
 ]){
   const eye=[spawn[0],spawn[1]+1.55,spawn[2]]
   views[key]={name,spawn,pin,eye,look:pin,path:spawn,portraitEye:eye,closeup:true,photoRoute:true,pitch,alias:'实拍 教学楼 连廊 '+key.slice(4)}
 }
 // The portrait frame needs the full width of the corridor to include
 // the wall sign and the separate recessed water station.
 views.walk1W.portraitSpawn=[329.64,.24,256.08]
 // Existing tree and trunk-collision batches use the same placement data.
 meta.planting.push(...[
   [325.7,212,1.03,5],[326.3,218.2,1.15,5],[327.2,232.8,1.12,5],[327.6,240.8,1.22,5],
   [347.3,206.85,.94,5],[341.7,217.4,.79,5],[342.8,232.3,.91,5],[341.35,242.2,.67,5],
   [325.8,266.7,.95,5],[321.4,282.8,1.04,5]
 ])
}

function clayTexture(){
 return surface(512,512,(ctx,w,h)=>{
   const rand=seededRandom(103)
   ctx.fillStyle='#92725c';ctx.fillRect(0,0,w,h)
   for(let i=0;i<16;i++)for(let j=0;j<6;j++){
     const k=Math.round(rand()*11)
     ctx.fillStyle='rgb('+(246-k)+','+(201-k)+','+(143-k)+')'
     ctx.fillRect(i*32,j*h/6,30.7,h/6-1.4)
     ctx.fillStyle='#ffe8be88';ctx.fillRect(i*32,j*h/6,1,h/6-1.4)
   }
 })
}

function foundation(){
 const map=aggregate([213,209,202],1.16),ctx=map.image.getContext('2d')
 const rand=seededRandom(416)
 for(let y=0;y<512;y+=128)for(let x=(y%256?-128:0);x<512;x+=256){
   ctx.fillStyle='rgba(65,56,44,'+rand()*.125+')'
   ctx.fillRect(x,y,256,128)
   ctx.strokeStyle='#443f388c';ctx.lineWidth=4;ctx.strokeRect(x,y,256,128)
   ctx.strokeStyle='#fffbeca6';ctx.lineWidth=2;ctx.strokeRect(x+4,y+4,248,120)
 }
 return map
}

function paving(){
 const map=aggregate([211,195,183],.32)
 const ctx=map.image.getContext('2d'),rand=seededRandom(613)
 for(let y=0;y<512;y+=64)for(let x=0;x<512;x+=64){
   ctx.fillStyle='rgba(92,78,71,'+rand()*.083+')';ctx.fillRect(x,y,64,64)
   ctx.strokeStyle='#5c514445';ctx.strokeRect(x,y,64,64)
   ctx.strokeStyle='#fffbf059';ctx.strokeRect(x+1,y+1,62,62)
 }
 // Soft light through the open sides, with contact shade at the foot of
 // each column. One repeated bay follows the actual spacing of each walk.
 for(const x of [0,512]){
   const light=ctx.createRadialGradient(x,256,0,x,256,276)
   light.addColorStop(0,'#fffbedad');light.addColorStop(1,'#fffbed00')
   ctx.fillStyle=light;ctx.fillRect(0,0,512,512)
   for(const y of [0,512]){
     const shade=ctx.createRadialGradient(x,y,43,x,y,169)
     shade.addColorStop(0,'#33282085');shade.addColorStop(1,'#33282000')
     ctx.fillStyle=shade;ctx.fillRect(0,0,512,512)
   }
 }
 const edge=ctx.createLinearGradient(0,0,512,0)
 for(const [t,v] of [[0,.59],[.1,0],[.9,0],[1,.59]])edge.addColorStop(t,'rgba(46,37,31,'+v+')')
 ctx.fillStyle=edge;ctx.fillRect(0,0,512,512)
 return map
}

// The photo overlay adds a second set of panels over the #35 landing.
// Cut exactly the opening in recess.upper23 before the collision index is built.
// Splitting crossing triangles preserves the adjoining bays and the lintel.
function openLanding(mesh){
 const g=mesh.geometry,{position,normal,uv}=g.attributes,p=new T.Vector3()
 const len=Math.hypot(.84,.52),nx=.84/len,nz=-.52/len
 const vertex=i=>{
   const j=g.index?g.index.getX(i):i
   p.fromBufferAttribute(position,j)
   const data=[p.x,p.y,p.z,normal.getX(j),normal.getY(j),normal.getZ(j),uv.getX(j),uv.getY(j)]
   p.applyMatrix4(mesh.matrixWorld)
   const x=p.x-311.89,z=p.z-135.58
   return [...data,-nz*x+nx*z,nx*x+nz*z,p.y]
 }
 const points=[],normals=[],tex=[]
 function emit(poly){
   for(let i=2;i<poly.length;i++)for(const v of [poly[0],poly[i-1],poly[i]]){
     points.push(v[0],v[1],v[2]);normals.push(v[3],v[4],v[5]);tex.push(v[6],v[7])
   }
 }
 const planes=[[8,-1.13,1],[8,1.13,-1],[9,-2.83,1],[9,-1.76,-1],[10,6.848,1],[10,9.23,-1]]
 for(let i=0;i<(g.index?.count??position.count);i+=3){
   let poly=[vertex(i),vertex(i+1),vertex(i+2)]
   for(const [axis,edge,side] of planes){
     const inside=[],outside=[]
     let a=poly.at(-1),da=(a[axis]-edge)*side
     for(const b of poly){
       const db=(b[axis]-edge)*side
       if((da<0)!==(db<0)){
         const t=da/(da-db),v=a.map((n,k)=>n+(b[k]-n)*t)
         inside.push(v);outside.push(v)
       }
       ;(db<0?outside:inside).push(b)
       a=b;da=db
     }
     emit(outside)
     if(inside.length<3)break
     poly=inside
   }
 }
 const next=new T.BufferGeometry()
 next.setAttribute('position',new T.Float32BufferAttribute(points,3))
 next.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
 next.setAttribute('uv',new T.Float32BufferAttribute(tex,2))
 mesh.geometry=next
}

// The field GLB shares materials with unrelated buildings. Refinish copies only.
let textures
export function finishGallery(root,def){
 const {clay,rock,floor}=textures??={clay:clayTexture(),rock:foundation(),floor:paving()}
 root.traverse(o=>{
   if(!o.isMesh)return
   if(def.key==='pic115_1'&&['Clay','Ivory','Mirror'].includes(o.material.name))openLanding(o)
   const m=o.material=o.material.clone(),g=o.geometry
   if(m.name==='Clay'||m.name==='Rock'){
     const base=m.name==='Rock'
     m.map=base?rock:clay;m.color.setHex(0xffffff)
     m.bumpMap=m.map;m.bumpScale=base?.054:.012
     m.emissive.setHex(base?0x393630:0x281706)
     stoneUV(g,base?1.22:1.55)
   }else if(m.name==='Ivory'){
     m.emissive.setHex(0x534f48)
   }else if(m.name==='Stripe'){
     // The red bands and the long floor inlays share this draw call.
     const p=g.attributes.position,colors=new Float32Array(p.count*3)
     const rust=new T.Color(0xa75340),edge=new T.Color(0xe5d6c8)
     for(let i=0;i<p.count;i++)(p.getY(i)<1?edge:rust).toArray(colors,3*i)
     g.setAttribute('color',new T.BufferAttribute(colors,3))
     m.vertexColors=true;m.color.setHex(0xffffff)
   }else if(m.name.startsWith('corridor_tile_slope')){
     m.map=floor;m.color.setHex(0xffffff);m.roughness=.35;m.envMapIntensity=.71
     m.emissive.setHex(0x211c19)
     const {position:p,uv}=g.attributes
     const point=new T.Vector3()
     for(let i=0;i<p.count;i++){
       point.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld)
       uv.setXY(i,...def.pavingUV(point.x,point.z))
     }
   }
 })
}
