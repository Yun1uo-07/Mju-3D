import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {outfits} from './commons-rules.js'
import {surface} from './stone.js'

export function group(parent,name,x=0,y=0,z=0){
 const o=new T.Group()
 o.name=name;o.position.set(x,y,z);parent.add(o)
 return o
}
// Negative indices are dye channels. Shared joints keep their original colours
// and get a cached colour buffer only for outfits actually tried on.
export const BLUE=-1, WHITE=-2
const dyes=[0x184187,0xf2f4ff]
const matte=new T.MeshStandardMaterial({vertexColors:true,roughness:.78})
const forms=new Map(),variants=new WeakMap()
function piece(p,color,g,x=0,y=0,z=0){
 const o=new T.Mesh(g,matte)
 o.position.set(x,y,z);p.add(o)
 o.userData.tint=color
 return o
}
export function oval(p,c,x,y,z,w,h,d,n=14){
 return piece(p,c,new T.SphereGeometry(1,n,Math.max(7,Math.ceil(n*.62))).scale(w,h,d),x,y,z)
}
export function line(p,c,pts,r,n=12){
 const curve=new T.CatmullRomCurve3(pts.map(v=>new T.Vector3(...v)))
 return piece(p,c,new T.TubeGeometry(curve,n,r,6,false))
}
// Ring profile [height, half-width, half-depth, centre z, centre x].
// Duplicated UV seam on the back with averaged normals, including dyed fabric.
export function shell(p,c,rows,n=24,steps=2,sculpt){
 const path=new T.CatmullRomCurve3(rows.map(([y,w,d])=>new T.Vector3(w,y,d)))
 const pos=[],uv=[],index=[],m=(rows.length-1)*steps
 for(let j=0;j<=m;j++){
   const t=j/steps,b=Math.floor(t),a=rows[b],d=rows[b+1]||a
   const shift=k=>T.MathUtils.lerp(a[k]||0,d[k]||0,t-b)
   const {x:w,y,z:r}=path.getPoint(j/m)
   for(let i=0;i<=n;i++){
     const phi=Math.PI*(2*i/n-1)
     const v=new T.Vector3(Math.max(.00001,w)*Math.sin(phi)+shift(4),y,-Math.max(.00001,r)*Math.cos(phi)+shift(3))
     sculpt?.(v,phi,j/m)
     pos.push(v.x,v.y,v.z);uv.push(i/n,(y-rows[0][0])/(rows.at(-1)[0]-rows[0][0]))
     if(j<m&&i<n){
       const k=j*(n+1)+i
       index.push(k,k+n+1,k+1,k+1,k+n+1,k+n+2)
     }
   }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(index);g.computeVertexNormals()
 const norm=g.attributes.normal,v=new T.Vector3(),u=v.clone()
 for(let k=0;k<norm.count;k+=n+1){
   v.fromBufferAttribute(norm,k).add(u.fromBufferAttribute(norm,k+n)).normalize()
   for(const i of [k,k+n])norm.setXYZ(i,v.x,v.y,v.z)
 }
 return piece(p,c,g)
}
export function form(key,build){
 if(!forms.has(key)){
   const root=new T.Group()
   build(root)
   root.traverse(o=>{
     if(o.isMesh){o.receiveShadow=true;return}
     const parts=o.children.filter(x=>x.isMesh&&x.material===matte)
     if(!parts.length)return
     const spans=[]
     let offset=0
     const geos=parts.map(a=>{
       a.updateMatrix()
       const g=a.geometry.applyMatrix4(a.matrix)
       g.deleteAttribute('uv')
       const l=g.attributes.position.count,buf=new Float32Array(l*3),c=a.userData.tint
       const tint=new T.Color(c<0?dyes[-c-1]:c)
       for(let i=0;i<l;i++)tint.toArray(buf,i*3)
       g.setAttribute('color',new T.BufferAttribute(buf,3))
       if(c<0)spans.push([offset,offset+l,-c-1])
       offset+=l
       return g
     })
     const g=mergeGeometries(geos)
     if(spans.length)g.userData.spans=spans
     o.remove(...parts)
     const mesh=new T.Mesh(g,matte);mesh.receiveShadow=true;o.add(mesh)
   })
   forms.set(key,root)
 }
 return forms.get(key).clone()
}
export function dye(root){
 const pieces=[]
 root.traverse(o=>{if(o.geometry?.userData.spans)pieces.push([o,o.geometry])})
 let last=0
 return id=>{
   if(id===last||!outfits[id])return
   last=id
   for(const [obj,g] of pieces){
     if(!id){obj.geometry=g;continue}
     let cache=variants.get(g)
     if(!cache){cache=[];variants.set(g,cache)}
     if(!cache[id]){
       const cloth=new T.BufferGeometry()
       cloth.setIndex(g.index)
       for(const k of ['position','normal'])cloth.setAttribute(k,g.attributes[k])
       const rgb=g.attributes.color.clone()
       for(const [start,end,ch] of g.userData.spans){
         const color=new T.Color(outfits[id][2+ch])
         for(let j=start;j<end;j++)color.toArray(rgb.array,3*j)
       }
       cloth.setAttribute('color',rgb)
       cache[id]=cloth
     }
     obj.geometry=cache[id]
   }
 }
}
let shadowMap
export function contact(parent){
 shadowMap??=surface(64,64,c=>{
   const g=c.createRadialGradient(32,32,0,32,32,32)
   g.addColorStop(0,'#0c1315ee');g.addColorStop(.6,'#19231869');g.addColorStop(1,'#16191200')
   c.fillStyle=g;c.fillRect(0,0,64,64)
 })
 const o=new T.Mesh(new T.PlaneGeometry(1.28,1.12).rotateX(-Math.PI/2),
   new T.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false,opacity:.71}))
 o.position.y=.021;parent.add(o)
 return o
}
