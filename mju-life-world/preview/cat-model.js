import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {surface} from './stone.js'

const coats=[
 [0xe4a358,0xb46233,0xffefd4,0x5d986e,0x378787],
 [0x374354,0x23262b,0xfaf4ea,0xe7af54,0xd26351],
 [0xfff4d9,0xb16a40,0xf9f3df,0x769a64,0x577ac6]
]
const patterns=new Map()
const fur=new T.MeshStandardMaterial({vertexColors:true,roughness:.94})
function part(parent,paint,x=0,y=0,z=0){
  const geo=[]
  function put(c,g,x,y,z,rz=0,rx=0,ry=0){
    g.rotateZ(rz);g.rotateX(rx);g.rotateY(ry);g.translate(x,y,z);g.deleteAttribute('uv')
    const color=new T.Color(c),values=new Float32Array(g.attributes.position.count*3)
    for(let i=0;i<values.length;i+=3)color.toArray(values,i)
    g.setAttribute('color',new T.BufferAttribute(values,3));geo.push(g)
  }
  paint((c,x,y,z,a,b,d,r=0,s=0,t=0)=>put(c,new T.SphereGeometry(1,12,9).scale(a,b,d),x,y,z,r,s,t),
   (c,x,y,z,w,h,d,r)=>put(c,new T.ConeGeometry(1,h,8).scale(w,1,d),x,y,z,r))
  const obj=new T.Mesh(mergeGeometries(geo),fur)
  obj.position.set(x,y,z);obj.receiveShadow=true;parent.add(obj);return obj
}
function base(id){
 const [coat,mark,white,iris,band]=coats[id],root=new T.Group()
 const body=part(root,(egg)=>{
   egg(coat,0,.01,.029,.119,.125,.219)
   egg(coat,0,.03,.159,.129,.141,.128)
   egg(white,0,-.055,-.055,.09,.064,.116)
   egg(white,0,.02,-.12,.083,.104,.071)
   egg(band,0,.102,-.153,.097,.027,.098)
   egg(0xffc963,0,.075,-.247,.022,.026,.019)
   if(id!==1)for(let i=0;i<3;i++){
     egg(id===2&&i===1?0x343231:mark,i===1?.012:-.032,.062,i*.091-.056,.093,.081,id===2?.068:.021,0,.17)
   }
 },0,.233,0)
 body.name='trunk'
 const head=part(body,(egg,ear)=>{
   egg(coat,0,0,0,.141,.123,.115)
   egg(white,0,-.036,-.041,.104,.079,.084)
   if(id===2)egg(0x2f302d,.061,.041,-.051,.068,.063,.054)
   if(id===0)for(let j=-1;j<=1;j++)egg(mark,j*.035,.096,-.057,.009,.032,.022,0,-.37)
   for(const s of [-1,1]){
     ear(id===2&&s>0?0x313134:mark,s*.09,.103,0,.062,.144,.057,-s*.31)
     ear(0xe29082,s*.092,.103,-.019,.041,.1,.047,-s*.31)
     egg(white,s*.032,-.042,-.108,.045,.041,.033)
     egg(0xfae7cb,s*.061,.023,-.092,.025,.03,.013)
     egg(iris,s*.061,.022,-.097,.023,.028,.014)
     egg(0x1e2324,s*.061,.022,-.108,.012,.024,.008)
     egg(0xffffff,s*.056,.034,-.115,.0056,.006,.003)
     for(let j=-1;j<2;j++)egg(0xeedec5,s*.135,-.041+j*.01,-.119,.073,.00145,.0011,s*j*.14,0,-s*.17)
   }
   egg(0x9f5550,0,-.023,-.142,.017,.012,.009)
 },0,.168,-.186)
 head.name='head'
 for(let i=0;i<4;i++){
   const leg=part(root,egg=>{
     egg(coat,0,-.064,.008,.045,.099,.047)
     egg(white,0,-.145,-.002,.035,.058,.034)
     egg(white,0,-.187,-.018,.041,.027,.055)
   },(i%2?1:-1)*.073,.214,i<2?-.118:.158)
   leg.name='leg'+i
 }
 let parent=body
 for(let j=0;j<4;j++){
   const tail=part(parent,egg=>egg(j===3?white:j===1?mark:coat,0,.057,0,.026,.09,.026),0,j?.104:.048,j?0:.246)
   tail.name='tail'+j;parent=tail
 }
 const shade=surface(64,64,c=>{
   const g=c.createRadialGradient(32,32,4,32,32,32);g.addColorStop(0,'#21180f84');g.addColorStop(1,'#21180f00');c.fillStyle=g;c.fillRect(0,0,64,64)
 })
 const shadow=new T.Mesh(new T.PlaneGeometry(.49,.84).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false}))
 shadow.position.y=.013;root.add(shadow)
 return root
}

export function catModel(scene,id){
 if(!patterns.has(id))patterns.set(id,base(id))
 const root=patterns.get(id).clone()
 root.name='校园猫 · '+id
 root.scale.setScalar(1.12);scene.add(root)
 const body=root.getObjectByName('trunk'),head=root.getObjectByName('head')
 const legs=[0,1,2,3].map(i=>root.getObjectByName('leg'+i))
 const tail=[0,1,2,3].map(i=>root.getObjectByName('tail'+i))
 let phase=0
 function pose(t,meters,pet,angle,nap){
   const a=t*2.35+id
   phase+=meters*9.4
   const stride=meters>.0003?Math.sin(phase)*.54:0
   body.position.y=.232+.006*Math.cos(a)+Math.abs(stride)*.022-(nap?.09:0)
   body.rotation.z=pet?.075*Math.sin(4*a):0
   head.rotation.z=pet?.26*Math.sin(2*a):.075*Math.sin(a*.63)
   head.rotation.y=T.MathUtils.clamp(angle,-.87,.87)
   head.position.y=nap?-.003:.168
   head.rotation.x=nap?-.49:pet?.4:.16+Math.sin(a)*.065
   legs.forEach((o,k)=>{o.rotation.x=(k===1||k===2?1:-1)*stride;o.visible=!nap})
   tail.forEach((o,k)=>{o.rotation.x=k===0?(nap?1.32:.86):-.38;o.rotation.z=(nap?.68:.26)*Math.sin(a*.9+k*.42)+(nap?.85:0)})
 }
 return {root,pose}
}
