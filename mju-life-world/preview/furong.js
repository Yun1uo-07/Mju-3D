// Furong, looking back towards the south entrance. Dimensioned relative to
// the canal polygon, its centre pool and crossings. The photos have no GPS.
import * as T from 'three'
import {surface,seededRandom} from './stone.js'

const tau=Math.PI*2, V=(...args)=>new T.Vector3(...args)
const rough=(color,opts={})=>new T.MeshStandardMaterial({color,roughness:.85,...opts})

function directory(){
 const lines=[
 ['福万楼','Fuwan Building'],['广成楼','Guangcheng Building'],['大成楼','Dacheng Building'],
 ['经成楼','Jingcheng Building'],['务成楼','Wucheng Building'],['致远田径场','Zhiyuan Track & Field'],
 ['工科大楼','Engineering Building'],['艺术楼','Arts Building'],['新华都商学院','New Huadu Business School'],
 ['图书馆','Library'],['融侨文体中心','Rongqiao Auditorium']]
 const map=surface(768,2048,c=>{
  const wash=c.createLinearGradient(0,0,720,2020)
  wash.addColorStop(0,'#2449a9');wash.addColorStop(.52,'#16469b');wash.addColorStop(1,'#123383')
  c.fillStyle=wash;c.fillRect(0,0,768,2048)
  c.fillStyle='#e99239';c.fillRect(0,0,768,164)
  c.fillStyle='#243b75';c.font='bold 39px Arial';c.fillText('MINJIANG',151,74);c.fillText('UNIVERSITY',151,119)
  c.strokeStyle='#263f85';c.lineWidth=6
  for(const r of [52,40]){c.beginPath();c.arc(82,82,r,0,tau);c.stroke()}
  c.fillStyle='#233d82';c.textAlign='center';c.font='bold 38px Arial';c.fillText('M',82,96);c.textAlign='left'
  c.fillStyle='#102659';c.fillRect(211,164,25,1884)
  c.strokeStyle='#f3f4ec';c.lineWidth=10;c.lineJoin='round'
  c.beginPath();c.moveTo(66,277);c.lineTo(105,235);c.lineTo(145,277);c.moveTo(105,235);c.lineTo(105,340);c.stroke()
  for(const [i,[cn,en]] of lines.entries()){
    const y=258+i*131
    c.fillStyle='#fff';c.font='bold 51px "Microsoft YaHei",sans-serif';c.fillText(cn,278,y,460)
    c.font='bold 24px Arial';c.fillText(en,280,y+39,450)
  }
  for(const [i,y] of [1645,1715,1870,1950].entries()){
   c.strokeStyle=['#5178bc','#3e65bb','#3161bb','#3369bd'][i];c.lineWidth=i<2?13:27
   c.beginPath();c.moveTo(0,y);c.bezierCurveTo(440,y-88,488,y+90,768,y+(i<2?75:-126));c.stroke()
  }
  for(let j=0;j<5;j++){
   c.strokeStyle='#efeff4';c.lineWidth=2;c.strokeRect(422+j*53,1774,39,39)
   c.font='bold 27px Arial';c.fillText(['P','i','+','↗','↑'][j],431+j*53,1804)
  }
 })
 map.wrapS=map.wrapT=T.ClampToEdgeWrapping
 return new T.MeshLambertMaterial({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.095})
}

function fixture(m,b,x,z,base){
 const {pole,put}=b
 pole(m.black,x,base,z,.051,.096,2.88,true)
 pole(m.black,x,base,z,.131,.15,.39)
 pole(m.black,x,base+2.73,z,.185,.067,.21)
 put(m.lamp,new T.CylinderGeometry(.273,.171,.363,6),x,base+3.095,z,false)
 for(let j=0;j<3;j++){
  const a=tau*j/3
  put(m.black,new T.BoxGeometry(.032,.41,.045).rotateZ(-.24),x+.218*Math.cos(a),base+3.1,z+.218*Math.sin(a),false,-a)
 }
 put(m.black,new T.CylinderGeometry(.071,.358,.129,6),x,base+3.33,z,false)
 pole(m.black,x,base+3.39,z,.045,.069,.065)
}

function jets(b,x,z,top){
 const {put}=b
 // Two independent flows. Texture phase only, fixed geometry and draw calls.
 const rng=seededRandom(2508)
 const flow=surface(256,512,c=>{
  c.fillStyle='#80989f2d';c.fillRect(0,0,256,512)
  for(let i=0;i<950;i++){
   const x=rng()*256,y=rng()*512,len=3+72*rng()
   c.fillStyle=i%3?'#f2fcff59':'#6290a275'
   for(const j of [0,-512])c.fillRect(x,y+j,.46+rng()*1.4,len)
  }
 })
 const foam=surface(256,256,c=>{
  c.fillStyle='#c4e1e7cc';c.fillRect(0,0,256,256)
  for(let i=0;i<1600;i++){
   c.fillStyle=i%4?'#ffffffe8':'#6eabc887'
   c.beginPath();c.ellipse(256*rng(),256*rng(),.7+3*rng(),2+5*rng(),0,0,tau);c.fill()
  }
 })
 const veil=new T.MeshBasicMaterial({map:flow,transparent:true,depthWrite:false,opacity:.49,side:T.FrontSide})
 const spout=new T.MeshLambertMaterial({map:foam,transparent:true,opacity:.9,depthWrite:false,emissive:0x546672})
 const film=new T.CylinderGeometry(1.617,1.967,top-.43,64,16,true)
 const uv=film.attributes.uv
 for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*12)
 put(veil,film,x,(top+.43)/2,z,false)
 // Narrow, uneven curtains between the wet stone ledges.
 for(let i=0;i<86;i++){
  const theta=tau*(i+rng()*.96)/86
  const strip=new T.CylinderGeometry(1.595+.034*rng(),1.985+.016*rng(),top-.427,1,6,true,theta,.001+rng()*.011)
  put(veil,strip,x,(top+.427)*.5,z,false)
 }
 const rimFoam=new T.MeshBasicMaterial({map:foam,transparent:true,opacity:.34,depthWrite:false})
 put(rimFoam,new T.RingGeometry(1.96,2.155,72,1).rotateX(-Math.PI/2),x,.451,z,false)
 function burst(u,v,y,h,scale){
  const plank=new T.LatheGeometry([[.19,0],[.133,.35],[.095,.75],[.066,.91],[.01,1]].map(([r,s])=>new T.Vector2(r*scale,s*h)),15)
  put(spout,plank,u,y,v,false)
  for(let i=0;i<13;i++){
   const a=i*tau/13,r=(.12+.24*rng())*scale,H=h*(.51+.48*rng())
   const pts=Array.from({length:9},(_,j)=>{
    const t=j/8
    return V(Math.cos(a)*r*t,4*t*(1-t)*H,Math.sin(a)*r*t)
   })
   put(spout,new T.TubeGeometry(new T.CatmullRomCurve3(pts),10,.019+scale*.013*rng(),4),u,y,v,false)
  }
 }
 burst(x,z,top,1.15,1)
 for(const [v,h] of [[167,1.83],[205,2.14],[232,2.41]])burst(-.33,v,.055,h,1.17)
 return (seconds,night)=>{
  flow.offset.y=(seconds*1.67)%1
  foam.offset.y=(-seconds*1.94)%1
  spout.emissiveIntensity=night?.61:.82
  veil.opacity=night?.28:.53
 }
}

// The first landing is level. Keep the circular opening clear down to the
// water instead of covering the original pool with a transparent decal.
function cascade(m,b){
 const {box,pole,put}=b,x=.12,z=129.2
 const rng=seededRandom(901)
 const wet=m.basalt.clone()
 wet.color.setHex(0x66615e);wet.roughness=.29
 const edging=rough(0x77756e),black=rough(0x343434)
 const level=.615
 for(let i=0;i<3;i++){
  const peak=.245+i*.123
  const row=121.42+.406*i
  box(m.ash,x,(peak+.066)/2,row+.224,19.5-.69*i,peak-.066,.465)
  box(edging,x,peak-.043,row-.011,19.5-.69*i,.013,.017,false)
  for(let j=-8;j<=8;j++)box(edging,x+j*1.08,peak-.063,row-.009,.011,.102,.009,false)
 }
 const shape=new T.Shape()
 shape.moveTo(-8.76,-6.55);shape.lineTo(8.76,-6.55)
 shape.lineTo(8.76,5.27);shape.lineTo(-8.76,5.27);shape.closePath()
 const cut=new T.Path()
 cut.absarc(0,0,3.215,0,tau,true)
 shape.holes.push(cut)
 const deck=new T.ExtrudeGeometry(shape,{depth:.552,bevelEnabled:false,curveSegments:48})
 deck.rotateX(-Math.PI/2).rotateY(Math.PI)
 put(m.paving,deck,x,level-.552,z)
 // Fine joint around the recessed basin and water-darkened step edges.
 const rim=(mat,ri,ro,y)=>put(mat,new T.RingGeometry(ri,ro,96).rotateX(-Math.PI/2),x,y,z,false)
 rim(edging,3.218,3.384,level+.008)
 rim(m.ash,3.398,3.539,level+.007)
 const pool=rough(0x24454b,{roughness:.24,metalness:.16})
 pool.name='pool'
 put(pool,new T.CylinderGeometry(3.216,3.216,.092,96),x,.389,z,true)
 for(let j=0;j<4;j++)rim(j%2?pool:wet,2.01+.225*j,2.046+.225*j,.444+j*.004)
 for(let i=0;i<15;i++){
  const y=.394+.122*i,r=1.946-.024*i
  put(wet,new T.CylinderGeometry(r-.008,r,.116,64,1,true),x,y+.058,z,true)
  put(black,new T.CylinderGeometry(r+.011,r+.017,.03,64),x,y+.122,z,false)
 }
 const top=.394+.122*15
 pole(pool,x,top,z,1.586,1.586,.021)
 for(const side of [-1,1]){
  const X=x+side*7.67
  for(const v of [123.15,133.63])fixture(m,b,X,v,level)
  box(edging,X,level+.004,128.39,.082,.011,11.41,false)
  // Incline back to existing paths, leaving the narrow open channel visible.
  const length=6.4,offset=.435
  const ramp=new T.BoxGeometry(5.22,.235,length+.05)
  const p=ramp.attributes.position
  for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)-offset*p.getZ(i)/length)
  ramp.computeVertexNormals()
  put(m.paving,ramp,-.6+side*6.64,level-.1175-offset/2,134.47+length/2)
  for(let j=0;j<3;j++){
    const w=8.18-.38*j,h=.23+.124*j
    box(m.ash,x+side*(9.78-.401*j),(h+.068)/2,126.3,.482,h-.068,w)
  }
  // Broad edge coping and small marker lights punctuate the long pool.
  for(let j=0;j<11;j++){
    const v=143.2+j*8.75
    pole(m.steel,-.36+side*3.68,.39,v,.058,.079,.355)
    pole(m.lamp,-.36+side*3.68,.745,v,.064,.061,.13)
    pole(m.black,-.36+side*3.68,.875,v,.083,.08,.034)
  }
  // Two rows of sculptural, closely pruned trees. Preserve a through lane
  // down the centre of each path, in particular the existing guided walk.
  const bark=rough(side<0?0x8c7662:0x477477)
  function branch(A,B,r){
    const delta=B.clone().sub(A),mid=A.clone().lerp(B,.5)
    const g=new T.CylinderGeometry(r*.66,r,delta.length()+r*.25,5,1,true)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),delta.normalize()))
    put(bark,g,...mid.toArray(),false)
  }
  for(let i=0;i<11;i++){
    const u=-.6+side*8.55,v=144.6+i*8.96
    box(edging,u,.226,v,1.09,.167,2.44)
    box(m.umber,u,.309,v,.914,.032,2.28,false)
    const crotch=V(u+.12*rng(),1.26+.37*rng(),v+.1)
    branch(V(u,.29,v),crotch,.142)
    for(let j=0;j<6;j++){
     const a=j*2.4+rng(),h=rng()*.54
     const dx=Math.cos(a),dz=Math.sin(a)
     const stem=crotch.clone().add(V(.71*dx,.4+h,.79*dz))
     branch(crotch,stem,.077)
     for(let k=0;k<3;k++){
      const sub=a+(k-1)*.87
      const tip=stem.clone().add(V(Math.cos(sub)*.69,.42+rng()*.46,Math.sin(sub)*.86))
      branch(stem,tip,.044)
      for(let n=0;n<2;n++){
       const dir=sub+(n-.5)*1.51
       branch(tip,tip.clone().add(V(Math.cos(dir)*.34,.31+rng()*.39,Math.sin(dir)*.43)),.024)
      }
     }
    }
  }
 }
 const time=jets(b,x,z,top+.022)
 b.flush()
 return time
}

function junction(m,b){
 const {box,put,pole}=b
 const orange=rough(0xd67f31),indigo=rough(0x173470)
 const x=-27.47,z=102.82,yaw=1.37
 const face=directory()
 box(m.basalt,x,.167,z,1.28,.105,.28,true,yaw)
 box(orange,x,1.739,z,1.206,3.064,.174,true,yaw)
 box(indigo,x,1.624,z,1.208,2.834,.178,false,yaw)
 put(face,new T.PlaneGeometry(1.189,3.052),x+.094*Math.sin(yaw),1.74,z+.094*Math.cos(yaw),false,yaw)
 // Two red brick sidewalks follow the surveyed bends, with a corner
 // return and a tactile branch running behind the directory.
 const tactile=rough(0xcfab69),rib=rough(0xe1bd76), edge=rough(0xb1aa9d)
 const roadPaint={polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}
 const yellow=rough(0xe0af60,roadPaint), white=rough(0xdeddd7,roadPaint)
 const red=m.rose.clone();red.userData.meters=.88;red.color.setHex(0xf7eeee)
 function strip(mat,a,c,w,h,y,solid=false){
  const dx=c[0]-a[0],dz=c[1]-a[1]
  box(mat,(a[0]+c[0])/2,y,(a[1]+c[1])/2,w,h,Math.hypot(dx,dz),solid,Math.atan2(dx,dz))
 }
 function pavement(points,side){
  const nx=(a,c)=>{const d=V(c[0]-a[0],0,c[1]-a[1]).normalize();return V(-d.z,0,d.x).multiplyScalar(side)}
  const along=points.map(([x,z],i)=>{
   const n1=i?nx(points[i-1],points[i]):nx(points[i],points[i+1])
   const n2=i===points.length-1?n1:nx(points[i],points[i+1])
   const m=n1.clone().add(n2).normalize()
   return offset=>{const r=offset/m.dot(n1);return [x+m.x*r,z+m.z*r]}
  })
  for(let j=1;j<along.length;j++){
   const a=along[j-1],c=along[j]
   // Miter across the corner so adjacent walking faces share an exact edge.
   const corners=[a(0),a(2.32),c(2.32),c(0)]
   const pos=[],uv=[]
   for(const i of (side<0?[0,2,1,0,3,2]:[0,1,2,0,2,3])){
    const [u,v]=corners[i]
    pos.push(u,.166,v);uv.push(u,v)
   }
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
   g.computeVertexNormals()
   put(red,g,0,0,0,true)
   strip(edge,a(.066),c(.066),.132,.116,.115)
   strip(edge,a(2.28),c(2.28),.10,.137,.104)
   strip(tactile,a(1.56),c(1.56),.327,.013,.174)
   for(let k=-2;k<=2;k++)strip(rib,a(1.56+k*.064),c(1.56+k*.064),.019,.012,.184)
   strip(white,a(-.183),c(-.183),.081,.009,.135)
  }
 }
 pavement([[-26.79,93.4],[-26.81,104.57],[-33.37,103.22],[-50.02,93.99],[-65.5,82.47]],1)
 pavement([[-26.94,120],[-26.90,109.97],[-35.21,108.31],[-52.81,98.52],[-61.03,92.82]],-1)
 // Markings stop at the mouth of the side road and both zebra crossings.
 for(const [a,c] of [[[-29,106.84],[-32,106.23]],[[-34.8,105.48],[-37.45,104]], [[-40.7,102.2],[-43.38,100.7]],[[-46.4,99.04],[-49,97.63]]]){
  strip(yellow,a,c,.092,.01,.137)
 }
 for(let i=-3;i<=3;i++){
  const x=6.6*i
  strip(yellow,[x-1.9,107.2],[x+1.9,107.2],.085,.009,.136)
  for(const z of [101.7,113.6])strip(white,[x-1.65,z],[x+1.65,z],.117,.008,.137)
 }
 // Lantern opposite the sign and a slim white monitoring mast by the crossing.
 pole(m.pearl,-14.56,.116,122.88,.055,.084,5.38,true)
 box(edge,-14.56,1.31,122.88,.27,.39,.18,false)
 box(m.pearl,-14.31,5.12,122.88,.59,.064,.076,false)
 box(m.pearl,-14.1,5.026,122.88,.24,.132,.157,false)
 box(m.black,-14.1,5.024,122.795,.133,.08,.027,false)
 const cloth=surface(128,256,c=>{
  c.fillStyle='#941827';c.fillRect(0,0,128,256)
  for(let j=0;j<6;j++){
   c.strokeStyle=j<3?'#c78348':'#e5b360';c.lineWidth=2
   c.beginPath();c.moveTo(0,216+4*j);c.bezierCurveTo(55,246,98,191+j*4,128,208+j*5);c.stroke()
  }
  for(let j=0;j<5;j++){c.fillStyle='#e9c395';c.fillRect(17+j*4,61+21*j,94-8*j,3)}
 })
 const banner=new T.MeshLambertMaterial({map:cloth,side:T.DoubleSide})
 for(const [x,z] of [[-31.65,109.71],[-46.6,103.24],[-43.8,96.7]]){
  pole(m.black,x,.137,z,.117,.142,.54,true)
  pole(m.black,x,.671,z,.041,.066,5.29,true)
  const rot=1.03
  for(const side of [-1,1])put(banner,new T.PlaneGeometry(.57,1.63),x+.36*side*Math.cos(rot),3.61,z-.36*side*Math.sin(rot),false,rot)
  for(const y of [2.79,4.425])box(m.black,x,y,z,1.39,.03,.032,false,rot)
  box(m.black,x,5.97,z,.7,.071,.14,false,rot)
  box(m.lamp,x,5.925,z,.6,.019,.114,false,rot)
 }
 b.flush()
}

export function furong(root,m,collisions,masonry){
 const water=cascade(m,masonry(root,'芙蓉 · 叠水池与林荫步道',collisions))
 junction(m,masonry(root,'芙蓉 · 西侧岔口与导向牌',collisions))
 return water
}
