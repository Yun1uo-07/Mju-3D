import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {outfits} from './commons-rules.js'

// These pieces are attached to the articulated head and spine. Each player
// owns their fabric colours, while the mascot's original skin stays shared.
export function wardrobe(head,chest,cloth){
 const mango=!cloth
 const base=cloth&&cloth.map(m=>m.color.clone())
 let selected=0,hat,scarf,coat,trim,ball,brim
 function build(){
   hat=new T.Group();scarf=new T.Group()
   head.add(hat);chest.add(scarf)
   coat=new T.MeshStandardMaterial({roughness:.91})
   trim=new T.MeshStandardMaterial({roughness:.74})
   function piece(parent,g,m,x,y,z){
     const o=new T.Mesh(g,m)
     o.position.set(x,y,z);o.layers.enable(4);parent.add(o);return o
   }
   function dome(parent,m,x,y,z,w,h,d){
     return piece(parent,new T.SphereGeometry(1,24,14).scale(w,h,d),m,x,y,z)
   }
   const r=mango?.159:.143
   hat.position.set(0,mango?.347:.139,mango?-.062:.004)
   dome(hat,coat,0,.022,0,r,r*.75,r)
   piece(hat,new T.CylinderGeometry(r*.98,r*1.04,.048,30),coat,0,0,0)
   piece(hat,new T.CylinderGeometry(r*1.045,r*1.04,.013,30),trim,0,-.016,0)
   brim=dome(hat,coat,0,-.009,-r*.87,r*.94,.013,r*.68)
   ball=dome(hat,trim,0,r*.93,0,.042,.043,.042)
   const patch=piece(hat,new RoundedBoxGeometry(.072,.046,.018,2,.009),trim,0,.023,-r)
   patch.rotation.x=-.08
   for(const side of [-1,1])piece(hat,new T.BoxGeometry(.01,.025,.007),coat,side*.007,.023,-r-.01).rotation.z=side*.45
   if(mango){
     scarf.position.set(0,.665,.015)
     for(const [r,y,m] of [[.207,0,coat],[.227,-.052,coat],[.217,-.029,trim]]){
       const ring=piece(scarf,new T.TorusGeometry(r,m===trim?.027:.041,10,36),m,0,y,0)
       ring.rotation.x=Math.PI/2;ring.scale.y=.96
     }
     for(const side of [-1,1]){
       const tab=piece(scarf,new RoundedBoxGeometry(.100,.255,.04,2,.017),coat,side*.068,-.148,.235)
       tab.rotation.set(-.085,0,side*.135)
       for(const y of [-.09,-.064])piece(tab,new T.BoxGeometry(.1,.012,.041),trim,0,y,0)
     }
   }
 }
 return id=>{
   if(!outfits[id]||selected===id)return
   selected=id
   if(!hat)build()
   const [, ,main,accent,pants]=outfits[id]
   hat.visible=!!id
   scarf.visible=mango&&!!id
   ball.visible=id===3||id===4
   brim.visible=!ball.visible
   coat.color.set(main);trim.color.set(accent)
   if(cloth)cloth.forEach((m,i)=>id?m.color.set([main,accent,pants,pants,accent][i]):m.color.copy(base[i]))
 }
}
