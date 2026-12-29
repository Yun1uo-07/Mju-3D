import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {aggregate, stoneUV, surface} from './stone.js'

// Bake local coordinates into small batches. Only solid pieces enter the
// pedestrian spatial index. Frames, lettering and trim never block a doorway.
let granite
function workshop(root,collisions){
 const paint=new T.MeshStandardMaterial({name:'GalleryPaint',vertexColors:true,roughness:.68})
 const map=granite??=aggregate([234,232,227],.74)
 const stone=new T.MeshStandardMaterial({name:'GalleryStone',map,bumpMap:map,bumpScale:.026,roughness:.61,vertexColors:true})
 const batches=new Map()
 function put(g,color,solid=false,mat=paint){
   if(mat===stone)stoneUV(g,1.17)
   const rgb=new Float32Array(g.attributes.position.count*3),c=new T.Color(color)
   for(let i=0;i<rgb.length;i+=3)c.toArray(rgb,i)
   g.setAttribute('color',new T.BufferAttribute(rgb,3))
   const k=mat.name+(solid?'-solid':'')
   if(!batches.has(k))batches.set(k,{mat,solid,parts:[]})
   batches.get(k).parts.push(g)
 }
 function local(x,z,angle=0,base=0){
   const project=g=>g.rotateY(angle).translate(x,base,z)
   const box=(c,X,Y,Z,w,h,d,solid=false,mat=paint,tilt=0)=>{
     put(project(new T.BoxGeometry(w,h,d).rotateX(tilt).translate(X,Y,Z)),c,solid,mat)
   }
   const post=(c,X,Y,Z,r,h,solid=false,mat=paint)=>{
     put(project(new T.CylinderGeometry(r,r,h,14).translate(X,Y,Z)),c,solid,mat)
   }
   const oval=(c,X,Y,Z,w,h,d,solid=false,mat=paint)=>{
     put(project(new T.SphereGeometry(1,12,9).scale(w,h,d).translate(X,Y,Z)),c,solid,mat)
   }
   const print=(label,X,Y,Z,w,h,lines,background,ink,round=false)=>{
     const tex=surface(round?384:768,round?384:256,(g,W,H)=>{
       if(round){
         g.beginPath();g.arc(W/2,H/2,H/2-3,0,Math.PI*2);g.fillStyle=background;g.fill()
         g.strokeStyle='#e0dfce';g.lineWidth=3;g.stroke()
         g.beginPath();g.arc(W/2,H/2,H/2-13,0,Math.PI*2);g.stroke()
       }else{
         g.fillStyle=background;g.fillRect(0,0,W,H)
         g.strokeStyle=ink;g.lineWidth=3;g.strokeRect(9,9,W-18,H-18)
       }
       g.textAlign='center';g.textBaseline='middle';g.fillStyle=ink
       for(const [text,py,size] of lines){
         g.font='bold '+size+'px "Microsoft YaHei", sans-serif'
         g.fillText(text,W/2,H*py,W*(round?.79:.93))
       }
     })
     const m=new T.MeshStandardMaterial({map:tex,alphaTest:.45,roughness:.56,emissiveMap:tex,emissive:0xffffff,emissiveIntensity:.29})
     const mesh=new T.Mesh(project(new T.PlaneGeometry(w,h).translate(X,Y,Z)),m)
     mesh.name=label;root.add(mesh)
   }
   return {box,post,oval,print,project}
 }
 function finish(){
   for(const [key,{mat,solid,parts}] of batches){
     const geo=mergeGeometries(parts)
     const mesh=new T.Mesh(geo,mat)
     mesh.name=key;mesh.castShadow=mesh.receiveShadow=true
     root.add(mesh)
     if(solid)collisions.push(mesh)
   }
 }
 return {local,put,finish,stone}
}

const white=0xf5f3ee,ink=0x253033,red=0xaa2333,blue='#103779'
function coveredWalk(kit,def){
 const {local,stone}=kit
 for(let j=0;j<def.spans;j++){
   const a=def.at(j),b=def.at(j+1),d=b.clone().sub(a)
   const len=Math.hypot(d.x,d.z),angle=Math.atan2(d.x,d.z)
   const {box,post,oval}=local((a.x+b.x)/2,(a.z+b.z)/2,angle,(a.y+b.y)/2)
   const slope=-Math.atan2(d.y,len)
   for(const sign of [-1,1]){
     const x=sign*2.99
     if(j===3){
       for(const z of [-1.92,1.92]){
         post(0xaaa79f,x,.235,z,.125,.5,true,stone)
         oval(0xbcb9b2,x,.48,z,.126,.126,.126,true,stone)
         post(0xe5e1d5,x,.375,z,.127,.045)
       }
       continue
     }
     // The north and south stairs both approach from the east.
     if(sign>0&&(j===0||j===6))continue
     const span=len-1.09
     box(0xc7c4bf,x,.456,0,.455,.15,span,true,stone,slope)
     box(0x837e75,x,.375,0,.37,.023,span-.05,false,stone,slope)
     for(let i=0;i<6;i++){
       const z=(i/5-.5)*(span-.55),y=d.y*z/len
       box(0xa4a098,x,y+.18,z,.353,.42,.147,true,stone)
       box(0x79776e,x,y+.02,z,.37,.045,.169,false,stone)
     }
   }
   if(j===3){
     // Level portion of the grade around the transverse path, F3332.
     for(let k=0;k<12;k++){
       const z=(k-5.5)*.309
       for(let i=-3;i<=3;i++){
         const X=i*.86+(k%2?.215:-.215)
         box([0xd7d3c9,0xccc9c2,0xd4d0ca][(k+i+3)%3],X,.006,z,.853,.009,.301,false,stone)
       }
     }
   }
 }
}

const stairAngle=Math.atan2(-12.1,1.6)
const stairX=332+4.31*Math.cos(stairAngle),stairZ=204.3-4.31*Math.sin(stairAngle)

// The survey GLB batches every flight by material. Match complete boxes
// in stair coordinates. If a newer survey replaces them, leave it intact.
export function surveyStair(root,collisions){
 const dx=Math.cos(stairAngle),dz=-Math.sin(stairAngle),p=new T.Vector3()
 const updates=[]
 root.traverse(o=>{
   if(!o.isMesh||!['Ivory','Rock','Seam','stair_Gallery'].includes(o.material.name))return
   const wall=o.material.name==='Ivory'
   const g=o.geometry,pos=g.attributes.position,idx=g.index?.array
   const keep=[],count=idx?.length??pos.count
   for(let i=0;i<count;i+=3){
     let remove=true
     for(let j=i;j<i+3&&remove;j++){
       p.fromBufferAttribute(pos,idx?idx[j]:j).applyMatrix4(o.matrixWorld)
       const u=(p.x-stairX)*dx+(p.z-stairZ)*dz,s=(p.x-stairX)*dz-(p.z-stairZ)*dx
       remove=wall?Math.abs(s-11.164)<.074&&Math.abs(u)<2.15&&Math.abs(Math.abs(p.y-2.011)-2.006)<.012
                  :u>.05&&u<2&&s>=6.155&&s<=9.2&&p.y<2.04
     }
     if(!remove)keep.push(idx?idx[i]:i,idx?idx[i+1]:i+1,idx?idx[i+2]:i+2)
   }
   if(count-keep.length===(wall?1:10)*36)updates.push({g,keep})
 })
 if(updates.length!==4)return
 for(const {g,keep} of updates)g.setIndex(keep)
 const surveyed=new T.Group()
 surveyed.name='2C · 右侧首跑与采光口'
 surveyed.applyMatrix4(root.matrixWorld.clone().invert())
 root.add(surveyed)
 const {local,stone,finish}=workshop(surveyed,collisions)
 const {box}=local(stairX,stairZ,stairAngle)
 box(white,0,1.3,-11.164,4.285,2.59,.132,true)
 box(white,0,3.97,-11.164,4.285,.98,.132,true)
 box(0xd6d3c7,0,2.628,-11.164,4.28,.067,.206)
 // F4436 shows about 13–14 leading edges. Hold both landing heights fixed.
 const run=3.02/13
 for(let i=0;i<13;i++){
   const z=-6.17-i*run,h=.411+1.6115*(i+1)/13
   box(0xb3aca0,1.025,h-.1225,z-run/2,1.923,.245,run,true,stone)
   box(0x5e5b59,1.025,h-.052,z+.001,1.919,.095,.008)
   box(0x6c675e,1.025,h+.002,z-.031,1.849,.005,.019)
 }
 finish()
 root.updateWorldMatrix(true,true)
}

function entrance({local}){
 // A separate lintel, windows and plaque above the existing 2C opening.
 const {box,print}=local(332.04,204.69,.1315)
 box(white,0,3.36,0,5.94,.29,.26)
 box(0xdec193,0,4.94,-.094,5.65,2.91,.16,true)
 for(let i=0;i<22;i++)box(0xc69d6f,0,3.57+i*.129,-.009,5.6,.009,.014)
 print('2号教学楼 C座',0,4.12,.055,.76,.76,[['2号教学楼',.397,54],['C座',.638,69]],blue,'#ffffff',true)
 for(const x of [-1.43,1.43]){
   box(0xf3eddd,x,5.43,.021,1.65,1.49,.098)
   box(0x334f48,x,5.43,.074,1.54,1.38,.045)
   box(0xc9d7ce,x,5.42,.104,.042,1.41,.04)
   box(white,x,5.8,.105,1.58,.04,.044)
   box(0xe8e2d4,x,4.695,.081,1.76,.064,.19)
   for(let j=0;j<7;j++)box(0x89978b,x-.714+j*.052,5.216,.101,.032,.99,.014)
 }
 // F4436 and F4617. Local +z is out of the stair, +x is the upward lane.
 const stair=local(stairX,stairZ,stairAngle)
 for(const side of [-1,1]){
   stair.box(white,side*2.134,3.35,-7.69,.15,6.29,6.57,true)
   stair.box(ink,side*2.045,.498,-7.61,.045,.18,6.4)
 }
 stair.box(white,0,3.35,-4.205,4.35,.32,.21)
 stair.box(0xe8be86,0,4.307,-4.133,4.34,1.57,.14)
 for(let j=0;j<12;j++)stair.box(0xbc8b61,0,3.59+j*.128,-4.051,4.31,.012,.026)
 stair.box(white,0,5.101,-4.11,4.36,.099,.215)
}

function exhibit(kit,x,z,angle,width,title){
 const {box,print}=kit.local(x,z,angle,.24)
 box(red,0,1.46,0,width,2.92,.294,true)
 box(ink,0,.067,0,width+.017,.134,.322)
 box(0xf0c18f,0,2.55,.153,width-.42,.018,.011)
 print(title,0,1.955,.155,width-.56,.93,[[title,.52,75]],'#aa2636','#ffe1a6')
 for(let i=-2;i<=2;i++){
   const w=(width-.52)/5,u=i*w
   box(0xefd9bc,u,.903,.154,w-.115,.86,.01)
   for(let k=0;k<5;k++)box(0xb17058,u,.665+.113*k,.162,w*(k===0?.42:.63),.022,.014)
 }
 box(ink,0,2.965,.55,width-.23,.052,.061)
 for(let i=-1;i<=1;i++)box(ink,i*width*.307,2.85,.55,.112,.217,.13,false,undefined,.48)
}
function halls(kit,cores){
 const {local,stone}=kit
 // The fire doors belong to the two surveyed stair mouths, not a separate
 // partition in the middle of the hall. The left lane is the open flight.
 for(const c of cores.filter(c=>c.label==='1C南'||c.label==='1C北')){
   const door=local(c.x,c.z,Math.atan2(-c.dx,-c.dz),.24)
   const w=c.width/2,name=c.label==='1C南'?'1#B · C':'1#A · C'
   door.print(name,0,2.67,.106,.92,.26,[[name,.52,128]],blue,'white')
   door.box(0x737e80,w/2,1.173,.103,w-.13,2.346,.068,true)
   door.box(0x33424a,.152,1.04,.19,.037,.294,.088)
   // The other leaf is folded back along the outside of the jamb.
   door.box(0x849092,-w-.016,1.176,.509,.078,2.352,.899,true)
   door.box(0x38454e,-w+.05,1.051,.839,.096,.287,.041)
 }
 // The red panel is freestanding, with a passable aisle behind it.
 exhibit(kit,335.83,281,-1.38,6.23,'闽江大学')
 const glass=local(329.95,265.95,1.72,.24)
 glass.box(0xa4c4bc,0,1.51,0,4.1,2.94,.091,true)
 for(let i=-2;i<=2;i++)glass.box(white,i,1.52,.062,.067,3.04,.087)
 for(const y of [.49,.77,2.78])glass.box(white,0,y,.095,4.08,.05,.066)
 // Simplified seated figure and plinth. Keep the central 1C path clear.
 const statue=local(330.85,266.26,1.72,.24)
 statue.box(0xbfb3a2,0,.125,0,2.28,.25,1.31,true,stone)
 statue.box(0xe1d6bd,0,.604,0,1.14,.73,1.03,true,stone)
 statue.box(0xf0e5cd,0,1.03,0,1.25,.12,1.09,true,stone)
 const porcelain=0xe4dace
 statue.box(0xa69b88,0,1.227,-.21,.43,.267,.36)
 statue.oval(porcelain,0,1.574,-.125,.227,.355,.166)
 statue.oval(porcelain,0,2.021,-.025,.143,.18,.142)
 for(const side of [-1,1]){
   statue.oval(porcelain,side*.125,1.402,.083,.135,.109,.274)
   statue.box(porcelain,side*.136,1.252,.293,.144,.31,.137,false,undefined,.22)
   statue.oval(porcelain,side*.13,1.134,.391,.094,.059,.159)
   statue.box(porcelain,side*.229,1.598,.027,.099,.376,.12,false,undefined,-.67)
 }
 const wall=local(336.13,264,-1.43,.24)
 wall.box(red,0,1.224,.106,.102,2.49,.101)
 wall.box(0xbe3330,.376,.72,.14,.571,.963,.218,true)
 wall.box(white,.376,.74,.254,.521,.79,.026)
 wall.print('消防箱',.376,.817,.276,.425,.159,[['消火栓',.55,146]],'#ffffff','#b22932')
 // F2138: the three taps are inside 1K101, across the pier from
 // the washroom passage. Keep the shallow back wall and doorway clear.
 const taps=local(338.47,257.15,-1.465,.24)
 taps.box(0x939c9c,0,.518,0,1.16,.92,.38,true)
 taps.box(0xc6ccc9,0,1.139,-.13,1.19,.43,.11)
 taps.box(0x737978,0,.991,0,1.202,.038,.402)
 for(const x of [-.376,0,.376]){
   taps.box(ink,x,1.226,-.021,.051,.055,.26)
   taps.post(ink,x,1.185,.102,.027,.104)
 }
 for(let i=0;i<5;i++)taps.box(0x464948,0,.21+i*.139,.191,1.115,.061,.015)
 taps.box(0xe93a21,.435,.873,.194,.118,.046,.023)
 const wc=local(337.52,253.847,-1.481,.24)
 wc.print('洗手间',0,1.84,.048,.51,.265,[['洗手间',.515,148]],blue,'white')
 // The timber screen seen through the near doorway in F2138 is
 // recessed along the side, leaving a full aisle by the entrance.
 const screen=local(339.95,252.44,-1.484,.24)
 screen.box(0x655950,0,.137,0,2.32,.26,.11,true)
 screen.box(0xbd9161,0,1.153,0,2.32,1.774,.055,true)
 screen.box(0xbcb8a7,0,2.055,0,2.35,.052,.076)
 for(const x of [-1.135,0,1.135]){
   screen.box(0x89643f,x,1.149,.031,.046,1.78,.027)
   for(const y of [.49,1.75])screen.box(0xd0ccc2,x,y,.056,.064,.098,.028)
 }
 // F2229: through the far opening the counter faces the visitor.
 const basin=local(343.98,255.34,-1.48,.24)
 basin.box(0xe2dac2,0,.829,0,2.12,.13,.61,true,stone)
 basin.box(0x707f80,0,1.508,-.292,2.13,1.02,.048)
 basin.box(0xbdcccc,0,1.508,-.26,2.065,.95,.022)
 for(const x of [-.53,.53]){
   basin.oval(white,x,.888,.037,.311,.029,.192)
   basin.oval(0xaeb9b8,x,.903,.037,.255,.022,.146)
   basin.post(0x768488,x,.988,-.174,.027,.205)
   basin.box(0x899694,x,1.082,-.102,.05,.048,.18)
   basin.post(0xb1aaa0,x,.407,.02,.05,.73)
 }
 const b=local(334.15,199.7,-1.373,.24)
 b.box(0xf6f5eb,0,1.746,.22,4.52,1.01,.087)
 b.print('国际数字经济学院',0,1.746,.275,4.44,.944,[['闽江大学国际数字经济学院',.36,56],['International Digital Economy College of Minjiang University',.736,25]],'#f6f3ea','#152f52')
 b.box(red,-1.64,.315,.344,.474,.63,.246,true)
 exhibit(kit,326.7,196.15,1.79,3.65,'校园生活')
 const cooler=local(333.72,190.92,-1.32,.24)
 cooler.box(0x27778a,0,.966,0,1.05,1.932,.74,true)
 cooler.box(0x233e46,0,1.04,.378,.922,1.52,.024)
 for(let i=0;i<5;i++){
   cooler.box(white,0,.432+i*.265,.401,.88,.026,.037)
   for(let j=0;j<6;j++)cooler.post([0x86c1ce,0xf7d981,red][(j+i)%3],.14*(j-2.5),.54+i*.265,.414,.047,.16)
 }
}

function roadside(kit){
 const {local,stone,put}=kit
 const edge=local(0,0)
 for(const side of [-1,1]){
   const z=226.15+side*3.04
   edge.box(0xadaaa3,346.64,.224,z,11.49,.18,.205,true,stone)
   edge.box(0x81975c,346.48,.246,z+side*1.72,11.11,.075,3.21)
   const postZ=226.15+side*2.16
   edge.post(0xbab6ab,351.3,.245,postZ,.341,.18,true,stone)
   edge.oval(0xd3d0c9,351.3,.598,postZ,.33,.33,.33,true,stone)
 }
 // Low-detail parked cars interleaved with the planting. The cross aisle
 // stays open past the stone balls. No copies of registration plates.
 for(const [x,z,angle,body] of [
   [347.1,215.46,-.35,0xe1e2df],[350,215.1,-.35,0x616974],
   [349.6,235.29,2.88,0xd9d8d2],[353,235.14,2.87,0x444d56],
   [358.4,220.2,-1.61,0x424c50],[358.5,223.25,-1.54,0xdcdcd7],
   [358.3,229.6,-1.64,0x8f999c],[358.6,232.59,-1.55,0xefe5d9]
 ]){
   const {box,project}=local(x,z,angle,.146)
   box(ink,0,.39,0,1.77,.296,4.15)
   box(body,0,.703,0,1.85,.606,4.32,true)
   const glass=new T.BoxGeometry(1.76,.588,3.35)
   const p=glass.attributes.position
   for(let i=0;i<p.count;i++)if(p.getY(i)>0)p.setXYZ(i,p.getX(i)*.85,p.getY(i),p.getZ(i)*.665-.14)
   put(project(glass.translate(0,1.27,-.219)),0x344853)
   box(body,0,1.576,-.369,1.545,.086,2.298)
   for(const side of [-1,1]){
     box(0xfff5d2,.638*side,.801,2.166,.436,.152,.05)
     box(red,.644*side,.817,-2.169,.429,.193,.041)
     box(ink,.984*side,1.105,.794,.245,.142,.127)
     box(ink,.817*side,1.292,-.14,.109,.603,.105)
     for(const d of [-1.38,1.38]){
       for(const [r,w,c] of [[.339,.215,0x242427],[.204,.226,0xafb5b8]]){
         put(project(new T.CylinderGeometry(r,r,w,14).rotateZ(Math.PI/2).translate(.854*side,.334,d)),c)
       }
     }
   }
 }
}

export function addPhotoDetails(parent,sites,collisions,def,cores){
 const area=(name,build)=>{
   const root=new T.Group();root.name=name
   const kit=workshop(root,collisions)
   build(kit);kit.finish()
   parent.add(root)
   sites.push({root,box:new T.Box3().setFromObject(root)})
 }
 area('1–2 · 柱间石凳与横穿口',kit=>coveredWalk(kit,def))
 area('2C · 门楣与梯间',entrance)
 area('一二教 · 展墙与门厅',kit=>halls(kit,cores))
 area('一二教 · 停车支路',roadside)
}
