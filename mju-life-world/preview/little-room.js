import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {avatar} from './characters.js'
import {groupPhoto,printCard} from './souvenir.js'
import {palettes} from './commons-rules.js'

// A cutaway studio, intentionally separate from the surveyed dormitory shells.
function studio(scene,inside=false){
 const wood=0xae7045,oak=0xe0ac75,ivory=0xfff3d7,ink=0x293548
 const ceramic=0xd76449,green=0x44865a
 const materials=new Map()
 function mat(m){
   if(m.isMaterial)return m
   if(!materials.has(m))materials.set(m,new T.MeshStandardMaterial({color:m,roughness:.82}))
   return materials.get(m)
 }
 const paint=()=>new T.MeshStandardMaterial({roughness:.89})
 const quilt=paint(),frame=paint(),wall=paint(),bulb=paint(),sky=paint(),screen=paint()
 const group=(parent,x,y,z)=>{
   const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g
 }
 const base=group(scene,0,0,0)
 function part(g,m,geo,x,y,z){
   const o=new T.Mesh(geo,mat(m));o.position.set(x,y,z);g.add(o);return o
 }
 const box=(g,m,x,y,z,w,h,d,r=0)=>part(g,m,r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),x,y,z)
 const ball=(g,m,x,y,z,w,h,d=w)=>part(g,m,new T.SphereGeometry(1,16,10).scale(w,h,d),x,y,z)
 const pot=(g,m,x,y,z,a,b,h)=>part(g,m,new T.CylinderGeometry(a,b,h,18),x,y,z)
 const shade=new T.MeshBasicMaterial({color:0x341b17,transparent:true,opacity:.145,depthWrite:false})
 const shadow=(x,z,w,d,y=.012)=>ball(base,shade,x,y,z,w,.003,d)
 // Plank floor, skirting and window with a layered mountain silhouette.
 box(base,frame,0,-.145,0,5.12,.25,3.96,.06)
 for(let i=0;i<12;i++)box(base,[0xe1b381,0xe7bd91,0xe4b482][i%3],0,-.033,-1.76+i*.32,4.99,.065,.316)
 box(base,wall,-2.45,1.4,0,.13,2.8,3.9)
 box(base,wall,0,1.4,-1.89,5,2.8,.13)
 box(base,frame,0,2.82,-1.89,5.12,.08,.19)
 box(base,frame,-2.45,2.82,0,.19,.08,3.95)
 box(base,wood,.01,.08,-1.78,4.88,.15,.07)
 box(base,wood,-2.36,.08,.03,.065,.15,3.7)
 const win=group(base,.83,1.7,-1.8)
 box(win,sky,0,0,0,2.18,1.52,.04)
 const sun=ball(win,0xffedaf,.45,.33,.03,.16,.16,.015)
 for(const [x,y,r,color] of [[-.48,-.54,.6,0x79a9a4],[.44,-.51,.64,0x66958a],[-.1,-.61,.6,0x477a6b]]){
   ball(win,color,x,y,.058+(y<-.6?.018:0),r,.41,.021)
 }
 for(const x of [-1.06,-.02,1.06])box(win,ivory,x,0,.105,.06,1.52,.09)
 for(const y of [-.73,.73,.32])box(win,ivory,0,y,.113,2.21,.065,.11)
 for(const s of [-1,1])for(let i=0;i<4;i++)pot(win,i%2?quilt:frame,s*(.91+i*.086),0,.19,.065,.084,1.73)
 box(base,oak,.83,.92,-1.6,2.53,.09,.48,.018)
 box(base,quilt,.09,.022,.43,2.37,.028,1.88,.014)
 for(const i of [-1,1]){
   box(base,ivory,.09+i*1.06,.039,.43,.026,.007,1.74)
   box(base,ivory,.09,.04,.43+i*.84,2.16,.007,.024)
 }
 // Bed, layered bedding and pillows.
 shadow(-1.55,.37,.94,1.31)
 const bed=group(base,-1.55,0,.42)
 for(const x of [-.55,.55])for(const z of [-.97,.97])box(bed,wood,x,.15,z,.12,.3,.12)
 box(bed,wood,0,.29,0,1.4,.2,2.24,.054)
 box(bed,oak,0,.63,-1.09,1.42,1.08,.095,.046)
 box(bed,ivory,0,.515,0,1.35,.32,2.16,.086)
 box(bed,quilt,0,.64,.368,1.42,.22,1.5,.1)
 box(bed,frame,0,.717,-.262,1.44,.116,.305,.056)
 for(const i of [-.31,.31])box(bed,ivory,i,.78,-.76,.593,.225,.407,.102).rotation.x=.23
 for(const z of [.73,.82])box(bed,ivory,0,.751,z,1.24,.009,.037)
 // Desk, chair, laptop, books.
 shadow(.82,-1.23,1.33,.53)
 for(const x of [-.21,1.91])box(base,wood,x,.364,-1.27,.088,.75,.76)
 box(base,oak,.85,.786,-1.271,2.32,.11,.84,.035)
 box(base,frame,1.57,.476,-1.358,.527,.527,.646,.02)
 for(const y of [.36,.607])box(base,ivory,1.57,y,-1.021,.125,.027,.03)
 box(base,ink,.75,.872,-1.21,.707,.046,.45,.015)
 box(base,0x72838d,.75,.902,-1.2,.61,.015,.219)
 box(base,ink,.75,1.115,-1.445,.707,.462,.044,.02)
 box(base,screen,.75,1.114,-1.416,.646,.398,.012)
 for(let j=0;j<4;j++)box(base,ivory,.635+(j%2)*.054,1.217-j*.054,-1.405,.225+j*.043,.019,.01)
 shadow(.649,-.386,.437,.401,.048)
 for(const x of [.409,.889])for(const z of [-.616,-.156])box(base,wood,x,.283,z,.049,.493,.049)
 box(base,frame,.649,.552,-.386,.604,.12,.576,.046)
 box(base,frame,.649,.842,-.113,.59,.58,.073,.03)
 function books(parent,x,y,z,count){
   for(let i=0;i<count;i++){
     const h=.22+.056*(i%3)
     box(parent,[frame,ceramic,ivory,quilt][i%4],x+i*.09,y+h/2,z,.084,h,.226)
     box(parent,oak,x+i*.09,y+.068,z+.114,.065,.017,.01)
   }
 }
 const bookPile=group(base,0,0,0);books(bookPile,1.29,.84,-1.292,5)
 box(base,wood,-2.228,1.835,.363,.34,.075,2.29,.018)
 for(let i=0;i<7;i++)box(base,[frame,quilt,ivory,ceramic][i%4],-2.206,2+i%3*.041,.32+.128*i,.231,.252+i%3*.082,.12)
 function plant(parent,x,y,z,size){
   const b=group(parent,x,y,z);b.scale.setScalar(size)
   pot(b,ceramic,0,.19,0,.255,.202,.38);pot(b,0x5f3521,0,.381,0,.221,.221,.018)
   for(let i=0;i<9;i++){
     const a=group(b,0,.38,0);a.rotation.y=i*2.4
     ball(a,i%2?green:0x79ab62,.135,.13+i*.028,0,.118,.31,.055).rotation.z=-1+i*.098
   }
 }
 plant(base,-2.218,1.878,-.443,.49)
 // Keepsake shelf and a lamp that actually illuminates the desk.
 box(base,wood,-1.407,1.89,-1.7,1.48,.063,.307)
 const medals=[]
 for(let i=0;i<3;i++){
   const trophy=group(base,-1.897+.479*i,1.925,-1.633)
   box(trophy,frame,0,.045,0,.277,.09,.15)
   ball(trophy,[0xebad43,0x86a8dc,0x82c592][i],0,.221,0,.149,.149,.05)
   ball(trophy,ivory,0,.221,.047,.067,.067,.016)
   medals.push(trophy)
 }
 pot(base,frame,.092,.873,-1.25,.135,.15,.06)
 pot(base,ink,.092,1.12,-1.25,.026,.026,.47)
 pot(base,bulb,.092,1.404,-1.25,.124,.206,.239)
 const lit=new T.PointLight(0xffbf73,0,3,1.5)
 lit.position.set(.066,1.245,-1.195);base.add(lit)
 const options=[0,1,2].map(()=>group(base,1.873,0,.94))
 plant(options[0],0,0,0,1.29)
 for(let i=1;i<3;i++){
   const g=options[i]
   box(g,oak,0,.51,0,.879,.091,.663,.025)
   for(const x of [-.352,.352])box(g,wood,x,.244,0,.065,.489,.56)
 }
 const bus=group(options[1],0,.681,0)
 box(bus,ivory,0,0,0,.698,.18,.304,.055)
 box(bus,ink,0,.167,0,.643,.224,.301,.055)
 box(bus,ivory,0,.303,0,.702,.06,.336,.028)
 for(const x of [-.21,.21]){
   for(const z of [-.157,.157])ball(bus,ink,x,-.063,z,.076,.076,.038)
   box(bus,ivory,x,.162,0,.03,.219,.314)
 }
 books(options[2],-.318,.558,-.043,7)
 shadow(1.87,.94,.55,.445)
 // The door and wardrobe close the two cutaway walls in first person.
 if(inside){
   box(base,ivory,0,2.86,0,5,.12,3.86)
   box(base,wall,0,1.4,1.93,5,2.8,.12)
   box(base,wall,2.5,1.4,0,.12,2.8,3.96)
   box(base,wood,2.42,.08,0,.04,.15,3.8)
   box(base,wood,0,.08,1.85,5,.15,.04)
   box(base,wood,0,1.12,1.81,1.11,2.24,.11)
   box(base,oak,0,1.09,1.74,1,2.18,.05)
   box(base,frame,0,1.65,1.69,.41,.18,.05,.022)
   for(let j=0;j<3;j++)box(base,ivory,.1-j*.1,1.65,1.66,.052,.084,.016)
   ball(base,ink,-.37,1,1.656,.055,.055)
   box(base,wood,2.18,1.1,-.138,.51,2.2,1.09,.025)
   for(const side of [-1,1]){
     box(base,oak,1.92,1.116,-.138+.262*side,.052,2.1,.512,.02)
     box(base,frame,1.876,1.12,-.138+.064*side,.04,.28,.032,.013)
     for(let j=0;j<3;j++)box(base,wood,1.887,1.86-.06*j,-.138+.262*side,.02,.024,.25)
   }
   box(base,wood,-1.45,1.62,1.827,1.12,.91,.071)
   box(base,ivory,-1.45,1.62,1.783,1.066,.86,.02)
   ball(base,ceramic,-1.66,1.73,1.76,.184,.184,.014)
   for(let j=0;j<3;j++)ball(base,[quilt,frame,green][j],-1.68+.23*j,1.4+j*.036,1.74-j*.02,.252,.126,.012)
   pot(base,ivory,0,2.746,0,.362,.342,.098)
 }
 const garland=group(base,0,0,0),warm=new T.MeshBasicMaterial({color:0xffda86})
 for(let i=0;i<16;i++){
   const x=-2.19+i*.29,y=2.68-.24*Math.sin(i*Math.PI/7.5)**2
   if(i<15){
     const dy=2.68-.24*Math.sin((i+1)*Math.PI/7.5)**2-y
     box(garland,wood,x+.145,y+dy/2,-1.44,Math.hypot(.29,dy)+.005,.012,.012).rotation.z=Math.atan2(dy,.29)
   }
   pot(garland,wood,x,y-.031,-1.44,.009,.009,.062)
   ball(garland,warm,x,y-.091,-1.44,.041,.05)
 }
 // Pinboard under the shelf, with a line drawing of the gate and a hanging note.
 if(inside){
   box(base,wood,-1.39,1.394,-1.79,1.18,.673,.041)
   box(base,0xc99863,-1.39,1.394,-1.765,1.13,.62,.012)
   const note=group(base,-1.625,1.427,-1.743)
   note.rotation.z=.085
   box(note,ivory,0,0,0,.477,.36,.009)
   box(note,0x92cace,0,.015,.008,.432,.27,.005)
   box(note,green,0,-.079,.014,.43,.08,.005)
   box(note,ivory,.01,-.012,.019,.32,.105,.01)
   for(let i=0;i<4;i++)box(note,ceramic,-.085+i*.061,-.01,.028,.039,.044,.008)
   for(const side of [-1,1]){
     box(note,wood,side*.187,-.032,.03,.012,.147,.009)
     ball(note,green,side*.187,.062,.032,.034,.066,.013)
   }
   ball(note,ceramic,0,.15,.034,.021,.022)
   const memo=group(base,-1.108,1.361,-1.746)
   memo.rotation.z=-.068
   box(memo,ivory,0,0,0,.37,.43,.013)
   for(let i=0;i<4;i++)box(memo,frame,-.027,.079-i*.064,.012,i===3?.163:.234,.011,.007)
   box(memo,quilt,0,.2,.019,.161,.06,.005)
   for(let i=0;i<4;i++)box(base,ivory,.75,.914,-1.269+i*.042,.52,.007,.017)
 }
 const tank=group(base,1.475,.853,-1.21)
 box(tank,frame,0,.023,0,.54,.046,.385,.012)
 for(const h of [-1,1]){
   box(tank,frame,0,.374,h*.18,.53,.018,.013)
   box(tank,frame,h*.257,.374,0,.013,.018,.36)
   box(tank,0x85c5cb,h*.254,.199,.178,.012,.34,.012)
 }
 box(tank,0x5bafb0,0,.202,-.17,.5,.302,.02)
 box(tank,new T.MeshStandardMaterial({color:0x83e2ef,transparent:true,opacity:.22,depthWrite:false}),0,.205,0,.51,.329,.355,.011)
 for(let i=0;i<7;i++)ball(tank,i%2?ivory:oak,-.21+i*.067,.064,.081*Math.cos(i*19),.044,.023)
 for(let j=0;j<3;j++)ball(tank,green,.167,.122,0,.025,.104,.024).rotation.z=(j-1)*.48
 for(const [x,y,z] of [[-.048,.24,.04],[-.12,.139,-.04]]){
   ball(tank,0xff9731,x,y,z,.069,.036,.031)
   ball(tank,ceramic,x-.071,y,z,.023,.039,.013)
   ball(tank,ink,x+.035,y+.008,z+.029,.006,.007)
 }
 return s=>{
   garland.visible=!!(s.extra&1)
   tank.visible=!!(s.extra&2)
   bookPile.visible=!tank.visible
   const [, ,a,b,c]=palettes[s.theme]
   quilt.color.set(a);frame.color.set(b);wall.color.set(c)
   const dark=s.theme===2
   sky.color.set(dark?0x273b76:0x95cbe7)
   sun.material.color.set(dark?0xe0f9ff:0xffedaf)
   screen.color.set(s.lamp?0x23728b:0x303d49)
   lit.intensity=s.lamp?1.45:0;bulb.color.set(s.lamp?0xffc077:0xe9dac3)
   bulb.emissive.set(s.lamp?0xfca638:0)
   medals.forEach((m,i)=>m.visible=!!(s.stickers&(1<<i)))
   options.forEach((m,i)=>m.visible=i===s.ornament)
   scene.background.set(dark?0x22314d:0x22403f)
 }
}

// Reuse the campus WebGL context. A preview is drawn only on a change,
// immediately before the main pass repaints the entire backbuffer.
export function makeShowcase(){
 let draw=null
 const rooms={}
 function create(mode){
   const scene=new T.Scene()
   scene.background=new T.Color(0x22403f)
   const hemi=new T.HemisphereLight(0xfff5eb,0xb9c9d1,1.72)
   const sun=new T.DirectionalLight(0xffefd0,2.05);sun.position.set(4,6,3)
   scene.add(hemi,sun)
   let change
   if(mode==='souvenir')change=groupPhoto(scene)
   else if(mode==='room'||mode==='inside'){
     const apply=studio(scene,mode==='inside')
     change=s=>{apply(s);hemi.intensity=s.theme===2?.8:1.55;sun.intensity=s.theme===2?.69:1.85}
   }else{
     const actor=avatar(scene,mode,true)
     actor.root.visible=true;actor.root.scale.setScalar(mode==='egg'?1.49:1);actor.root.rotation.y=Math.PI
     const rim=new T.DirectionalLight(0x85ecff,1.8);rim.position.set(-4,4,-3);scene.add(rim)
     const stage=new T.Mesh(new T.CylinderGeometry(.785,.81,.14,64),new T.MeshStandardMaterial({color:0x90cdb3}))
     stage.position.y=-.074;scene.add(stage)
     const ring=new T.Mesh(new T.TorusGeometry(.688,.009,6,64),new T.MeshBasicMaterial({color:0xffda96}))
     ring.rotation.x=Math.PI/2;scene.add(ring)
     change=s=>actor.dress(s)
   }
   return {scene,change}
 }
 function show(canvas,mode,s,angle=0){
   const slot=rooms[mode]??=create(mode)
   slot.change(s)
   const card=mode==='souvenir',house=mode==='room',half=house?3.16:card?1.77:1.17
   const ratio=canvas.width/canvas.height
   const camera=new T.OrthographicCamera(-half*ratio,half*ratio,half,-half,.1,60)
   const yaw=house?.61+angle*.44:angle
   const target=new T.Vector3(0,house?1.17:card?.978:mode==='egg'?.73:.87,0)
   camera.position.set(10*Math.sin(yaw),house?7.5:card?0:2.14,10*Math.cos(yaw)).add(target)
   camera.lookAt(target)
   draw={canvas,camera,scene:slot.scene,card}
 }
 function render(r){
   if(!draw)return
   const {canvas,camera,scene,card}=draw;draw=null
   if(!canvas.isConnected)return
   const vp=r.getViewport(new T.Vector4()),dpr=r.getPixelRatio(),src=r.domElement
   const f=Math.min(1,src.width/canvas.width,src.height/canvas.height)
   const w=Math.floor(canvas.width*f),h=Math.floor(canvas.height*f)
   const shadows=r.shadowMap.enabled
   try{
     r.shadowMap.enabled=false
     if(card){
       printCard(r,canvas,scene,camera)
       canvas.dataset.ready='yes'
       return
     }
     r.setViewport(0,0,w/dpr,h/dpr);r.render(scene,camera)
     canvas.getContext('2d').drawImage(src,0,src.height-h,w,h,0,0,canvas.width,canvas.height)
   }finally{r.setViewport(vp);r.shadowMap.enabled=shadows}
 }
 function walk(canvas,s,{x,z,yaw,pitch}){
   const slot=rooms.inside??=create('inside')
   slot.change(s)
   const aspect=canvas.width/canvas.height
   const camera=new T.PerspectiveCamera(aspect<1?86:71,aspect,.029,12)
   camera.position.set(x,1.43,z)
   camera.rotation.set(pitch,yaw,0,'YXZ')
   draw={canvas,camera,scene:slot.scene}
 }
 return {render,show,walk}
}
