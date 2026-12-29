import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {surface} from './stone.js'

// pic302 looks along +X. The facade is from the original survey. The shop
// behind it is an imagined play space, aligned to the same door and slab.
export const frontX=383.32,frontZ=-52.73
export const inShop=p=>p.x>377.15&&p.x<386.29&&Math.abs(p.z-frontZ)<7.03&&p.y<3.43

// Cut the precise footprint out of the first storey, including the large
// facade triangles which span other businesses. Keep all interpolated UVs.
export function openShopWall(mesh){
 const g=mesh.geometry,pos=g.attributes.position,attrs=Object.entries(g.attributes)
 const planes=[['x',382.6,1],['x',383.77,-1],['z',frontZ-7.07,1],['z',frontZ+7.07,-1],['y',.17,1],['y',3.56,-1]]
 const vertices=[],extra=[],indices=[],idx=g.index?.array
 const sample=i=>vertices[i]??=new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld)
 function cross(i,j,r){
   const n=pos.count+extra.length
   extra.push([i,j,r]);vertices[n]=sample(i).clone().lerp(sample(j),r)
   return n
 }
 function keep(poly){
   for(let j=2;j<poly.length;j++)indices.push(poly[0],poly[j-1],poly[j])
 }
 for(let n=0;n<(idx?.length??pos.count);n+=3){
   let poly=[idx?.[n]??n,idx?.[n+1]??n+1,idx?.[n+2]??n+2]
   if(planes.some(([k,u,s])=>poly.every(i=>s*(sample(i)[k]-u)<0))){keep(poly);continue}
   for(const [k,u,s] of planes){
     const inside=[],out=[]
     for(let i=0;i<poly.length;i++){
       const a=poly[i],b=poly[(i+1)%poly.length],d=s*(sample(a)[k]-u),e=s*(sample(b)[k]-u)
       ;(d>=0?inside:out).push(a)
       if((d>=0)!==(e>=0)){
         const mid=cross(a,b,d/(d-e));inside.push(mid);out.push(mid)
       }
     }
     keep(out);poly=inside
     if(poly.length<3)break
   }
 }
 const next=new T.BufferGeometry()
 next.setIndex(indices)
 for(const [name,a] of attrs){
   if(!extra.length){next.setAttribute(name,a);continue}
   const b=new T.Float32BufferAttribute(new Float32Array((pos.count+extra.length)*a.itemSize),a.itemSize)
   for(let i=0;i<pos.count;i++)b.copyAt(i,a,i)
   extra.forEach(([x,y,t],i)=>{
     for(let c=0;c<a.itemSize;c++)b.setComponent(pos.count+i,c,T.MathUtils.lerp(b.getComponent(x,c),b.getComponent(y,c),t))
   })
   next.setAttribute(name,b)
 }
 mesh.geometry=next
}

// Move the existing stock, backing and uprights as a unit. ShopFrame and
// Ivory also include the outside windows, so move only the stock fixtures.
export function deepenDisplay(root){
 root.traverse(o=>{
   if(!o.isMesh)return
   const name=o.material.name
   if(/^(ShelfPack|ShopLining)/.test(name)){o.position.z-=6.62;return}
   if(!['ShopFrame','Ivory'].includes(name))return
   const g=o.geometry,p=g.attributes.position
   for(let i=0;i<p.count;i++){
     const z=p.getZ(i),y=p.getY(i)
     if(y<2.47&&y>.19&&z>.63&&z<1.25)p.setZ(i,z-6.62)
   }
   g.computeBoundingSphere();g.computeBoundingBox()
 })
 root.updateWorldMatrix(true,true)
}

export function buildStore(scene,collisions){
 const root=new T.Group()
 root.name='六意 · 店内';root.position.set(frontX,0,frontZ);root.rotation.y=Math.PI/2
 scene.add(root)
 const solid=[],stock=[],trim=[]
 function box(list,color,x,y,z,w,h,d){
   const g=new T.BoxGeometry(w,h,d).translate(x,y,z),a=g.attributes.position
   const tint=new T.Color(color),c=new Float32Array(a.count*3)
   for(let i=0;i<a.count;i++)tint.toArray(c,i*3)
   g.setAttribute('color',new T.BufferAttribute(c,3));list.push(g)
 }
 const put=(...args)=>box(solid,...args),prop=(...args)=>box(stock,...args),lit=(...args)=>box(trim,...args)
 const navy=0x133753,wood=0xc59867,cream=0xf6e8c9,teal=0x307069
 const colors=[0xf2b955,0xd75838,0xd9efdf,0x63a887,0x4d83b6,0xf4db83]
 function label(text,x,y,z,w,h,back=navy,angle=0){
   const tex=surface(512,96,(c,W,H)=>{
     c.fillStyle='#'+back.toString(16).padStart(6,'0');c.fillRect(0,0,W,H)
     c.fillStyle='#ffcf74';c.fillRect(0,0,10,H)
     c.fillStyle='#fff8e4';c.textAlign='center';c.textBaseline='middle'
     c.font='bold 53px "Microsoft YaHei",sans-serif';c.fillText(text,259,50,450)
   })
   const panel=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex}))
   panel.position.set(x,y,z);panel.rotation.y=angle;root.add(panel)
 }
 // Ceiling, warm side returns and tile joints.
 put(0xded7c9,0,.086,-2.981,14.38,.248,6.42)
 put(0xfff5df,0,3.676,-2.82,14.42,.292,6.77)
 for(let x=-7;x<=7;x++)prop(0xc8c0b1,x,.212,-2.92,.011,.004,6.2)
 for(let z=-6;z<=0;z++)prop(0xc8c0b1,0,.212,z,14.1,.004,.011)
 for(let i=-3;i<=3;i++)for(let j=0;j<3;j++){
   prop(0x9ca8ab,1.924*i,3.494,-.19-j*2.12,1.63,.066,.25)
   lit(0xfff5df,1.924*i,3.452,-.19-j*2.12,1.55,.034,.18)
 }
 for(const s of [-1,1]){
   put(0xede5d2,s*7.116,1.89,-2.86,.24,3.51,6.57)
   prop(navy,s*6.972,2.68,-2.85,.04,.36,6.35)
   // Refrigerated cabinets down the two sides.
   for(let j=0;j<4;j++){
     const z=-.52-j*1.24
     put(navy,s*6.53,1.34,z,.78,2.23,1.21)
     prop(0xb2d6d8,s*6.123,1.34,z,.054,1.8,1.14)
     for(let k=0;k<4;k++){
       prop(cream,s*5.99,.49+.403*k,z,.3,.034,1.12)
       for(let n=0;n<5;n++){
         prop(colors[(n+j+k)%6],s*5.998,.634+.403*k,z+.206*(n-2),.143,.256,.157)
         prop(cream,s*5.995,.779+.403*k,z+.206*(n-2),.095,.048,.095)
       }
     }
     lit(0xe1fffe,s*6.028,2.284,z,.21,.088,1.137)
   }
   // Two islands with low end caps leave the entrance axis unobstructed.
   const x=s*2.88
   put(wood,x,1,-1.41,1,1.6,3.67)
   for(let k=0;k<4;k++){
     const y=.472+k*.342
     prop(cream,x,y,-1.41,1.181,.045,3.7)
     for(let n=0;n<13;n++)for(const side of [-1,1]){
       const h=.205+.018*((jitter(n,k)+side+1)%4),X=x+.5*side,Z=-3.057+n*.274
       prop(colors[(k*3+Math.floor(n/3)+(s>0?1:0))%6],X,y+.026+h/2,Z,.173,h,.241)
       prop(cream,x+.593*side,y+.136,Z,.019,.042,.173)
     }
   }
   label(s<0?'冷 饮   /   TEA':'烘 焙   /   BREAD',x,1.66,.462,1.16,.274,s<0?teal:0x8b4d37)
   label(s<0?'现制饮品':'面包零食',s*4.667,2.86,-5.914,2.6,.54)
 }
 // Checkout, POS display, scanner, paper bags and service bell.
 put(wood,0,.68,-3.87,3.92,.94,.893)
 put(navy,0,1.184,-3.87,4.04,.103,.98)
 for(let n=-17;n<=17;n++)prop(0x936b45,n*.11,.681,-3.411,.027,.87,.028)
 label('六 意   LIUYI',0,.761,-3.373,2,.365)
 prop(0x243742,.99,1.38,-3.78,.12,.32,.17)
 prop(0x172c32,.99,1.55,-3.78,.63,.382,.084)
 lit(0x89dfcc,.99,1.56,-3.733,.544,.28,.009)
 prop(teal,-.196,1.29,-3.74,.256,.12,.264)
 for(let i=0;i<4;i++)prop(cream,-1.32,.04*i+1.25,-3.68,.58,.033,.43)
 for(const s of [-1,1])prop(navy,s*1.14,3.16,-3.67,.029,.753,.029)
 label('收银台   CHECKOUT',0,2.707,-3.65,3.12,.578,teal)
 label('出口   EXIT',0,2.992,2.799,1.92,.378,navy,Math.PI)
 for(const [items,name,material] of [
   [solid,'indoor_liuyi',new T.MeshLambertMaterial({vertexColors:true,emissive:0x282624})],
   [stock,'货架陈列',new T.MeshLambertMaterial({vertexColors:true,emissive:0x1f1e1b})],
   [trim,'店内灯带',new T.MeshBasicMaterial({vertexColors:true})]
 ]){
   const mesh=new T.Mesh(mergeGeometries(items),material)
   material.name=name;root.add(mesh)
   if(items===solid)collisions.push(mesh)
   for(const g of items)g.dispose()
 }
 root.updateWorldMatrix(true,true)
 return root
}
function jitter(n,k){return (n*17+k*7)%5}
