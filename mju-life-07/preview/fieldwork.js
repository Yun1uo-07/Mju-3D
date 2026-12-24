import {trackEntry} from './track-entry.js'
import {secondSurvey} from './second-survey.js'
// December field notes. Coordinates are metres. Each storefront looks along +Z.
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import ink from './traces.json'
const pi=Math.PI
export function model(meta){
 const scene=new T.Group(),stations={}
 scene.name='MJU_December'
 let batch,seed=27182,group
 function rand(){seed=seed*16807%2147483647;return seed/2147483647}
 const mat=(name,color,props={})=>Object.assign(new T.MeshStandardMaterial({color,roughness:.77,...props}),{name})
 function canvas(w,h,paint){
   const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h)
   const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8
   return t
 }
 // Joint spacing, coursing and colour sampled by facade family.
 function surface(name,tint,cols,rows,cw,rh,stagger=true,grain=11){
  const map=canvas(512,512,(g,w,h)=>{
    g.fillStyle=cols>1?'#99948b':'#e1dfd8';g.fillRect(0,0,w,h)
    const a=w/cols,b=h/rows
    for(let i=0;i<rows;i++)for(let j=-1;j<cols;j++){
     const v=218+Math.round(rand()*19)
     g.fillStyle='rgb('+v+','+v+','+v+')'
     g.fillRect(j*a+((i%2&&stagger)?.5*a:0),i*b,a-1.5,b-1.5)
    }
    const tile=g.getImageData(0,0,w,h)
    for(let k=0;k<tile.data.length;k+=4){
     const v=(rand()+rand()-1)*grain
     for(let j=0;j<3;j++)tile.data[k+j]+=v
    }
    g.putImageData(tile,0,0)
   })
  const m=mat(name,tint,{map})
  m.userData.tile=[cols*cw,rows*rh]
  return m
 }
 const brick=surface('Clay',0xe9c189,8,17,.216,.083),brown=surface('Stripe',0xa46146,8,17,.216,.083)
 const rough=surface('Rock',0x96938a,3,6,.622,.29,false,49),pave=surface('Paver',0xc4c0b6,4,6,.688,.52,false,36)
 const snow=surface('Smalltile',0xfffdfa,16,16,.079,.079,false,7),cream=surface('Limewash',0xffe7a1,1,1,4,5,false,13)
 const granite=surface('Granite',0xb7a99e,1,1,1.66,1.21,false,82),grey=surface('Slab',0xb5afa7,4,2,.66,.42,false,44)
 const black=mat('Steel',0x212a2e,{metalness:.32}),white=mat('Ivory',0xeeeae0),seal=mat('Seam',0x756d5c)
 const rail=mat('Aluminium',0xbababc,{metalness:.4,roughness:.36}),glass=mat('Mirror',0x25474a,{metalness:.22,roughness:.135})
 const dim=mat('Shade',0x16252c),red=mat('Garnet',0xa8302e),yellow=mat('Warning',0xf9bf4b)
 const lit=mat('Amber',0xffefd3,{emissive:0xffe3ac,emissiveIntensity:.28})
 const leaf=mat('Green',0x526728),leaf2=mat('Spring',0x779039),teal=mat('Jade',0x27a592,{metalness:.23})
 function start(id,title,x,z,nx,nz,shot){
   batch=new Map()
   group=new T.Group();group.name=id;group.position.set(x,0,z);group.rotation.y=Math.atan2(nx,nz)
   scene.add(group)
   if(!shot)return
   const rel=(a,h,b)=>new T.Vector3(a,h,b).applyQuaternion(group.quaternion).add(group.position).toArray()
   const spawn=rel(shot[0],.19,shot[1]),pin=rel(shot[2],shot[4],shot[3])
   stations[id]={spawn,pin,look:pin,path:spawn,eye:rel(shot[0]+.6,2.48,shot[1]),name:title,pitch:shot[5]??-.075}
 }
 function dorm(mid,key,shot){
   const {door:[x,y,u,v],name}=meta.quarters[mid]
   start(key,name+' · 门前',x,-y,v,u,shot)
 }
 function add(m,g,x,y,z,rotation){
   if(g.index)g=g.toNonIndexed()
   if(rotation)g.applyQuaternion(rotation.isQuaternion?rotation:new T.Quaternion().setFromEuler(new T.Euler(...rotation)))
   g.translate(x,y,z)
   if(m.userData.tile){
    const [w,h]=m.userData.tile,{position:p,normal:n,uv}=g.attributes
    for(let i=0;i<p.count;i++){
     const a=Math.abs(n.getX(i))>.7?p.getZ(i):p.getX(i)
     const b=Math.abs(n.getY(i))>.7?p.getZ(i):p.getY(i)
     uv.setXY(i,a/w,b/h)
    }
   }
   if(!batch.has(m))batch.set(m,[])
   batch.get(m).push(g)
 }
 function end(){
   for(const [m,parts]of batch){
    const mesh=new T.Mesh(mergeGeometries(parts),m)
    mesh.name=group.name+'_'+m.name;group.add(mesh)
   }
 }
 const block=(m,x,y,z,w,h,d,r=0,rot)=>add(m,r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),x,y,z,rot)
 function rod(m,a,b,r,r2=r,seg=10){
   const p=new T.Vector3(...a),q=new T.Vector3(...b),v=q.clone().sub(p),ctr=q.add(p).multiplyScalar(.5)
   add(m,new T.CylinderGeometry(r2,r,v.length(),seg),...ctr.toArray(),new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize()))
 }
 const ball=(m,x,y,z,w,h,d,a)=>add(m,new T.SphereGeometry(1,12,9).scale(w,h,d),x,y,z,a)
 function trace(g,id,x,y,w,h){
  const [a,b,paths]=ink[id]
  g.beginPath()
  for(const path of paths){
   path.forEach(([r,t],i)=>g[i?'lineTo':'moveTo'](x+w*r/a,y+h*t/b));g.closePath()
  }
  g.fill('evenodd')
 }
 function badge(name,x,y,z,w,h,paint,options={}){
  const W=Math.ceil(w>=h?1200:1240*w/h),H=Math.ceil(w>=h?1200*h/w:1240)
  const t=canvas(W,H,paint)
  const m=mat(name,0xffffff,{map:t,transparent:true,depthWrite:false,roughness:.47,...options})
  add(m,new T.PlaneGeometry(w,h),x,y,z)
 }
 function lettering(text,fg,bg='',kai=false,size=.72){
  return (g,w,h)=>{
   if(bg){g.fillStyle=bg;g.fillRect(0,0,w,h)}
   g.font='bold '+Math.floor(h*size)+'px '+(kai?'KaiTi,STKaiti,serif':'"Microsoft YaHei",sans-serif')
   g.textBaseline='middle';g.textAlign='center'
   g.fillStyle=fg;g.shadowColor='#271918ae';g.shadowOffsetY=h*.043;g.shadowBlur=h*.041
   g.fillText(text,w*.5,h*.54,w*.94)
  }
 }
 function panes(x,y,z,w,h,nx,ny,color=glass){
  block(color,x,y,z,w,h,.091)
  for(let i=0;i<=nx;i++)block(white,x-w/2+i*w/nx,y,z+.066,.061,h+.042,.076)
  for(let i=0;i<=ny;i++)block(white,x,y-h/2+i*h/ny,z+.07,w+.084,.065,.078)
 }
 function stairs(x,z,w,n,rise=.131,run=.36,base=.075){
  for(let i=0;i<n;i++){
   const h=base+(n-i)*rise,d=z+(i+.5)*run
   block(grey,x,h/2,d,w,h,run)
   block(seal,x,h-.038,d+run*.5,w,.016,.014)
   block(rough,x,h+.003,d+run*.34,w,.006,.03)
  }
 }
 function bike(x,z,rot=0){
  const base=group.name==='pic122'?.208:group.name==='pic120'?.112:.123
  const v=(u,y,d=0)=>[x+u*Math.cos(rot)+d*Math.sin(rot),y+base,z+d*Math.cos(rot)-u*Math.sin(rot)]
  const bar=(m,a,b,r)=>rod(m,v(...a),v(...b),r,r,7)
  for(const c of [-.525,.525]){
   for(const [m,r,h]of [[black,.293,.027],[rail,.26,.009]])add(m,new T.TorusGeometry(r,h,5,19),...v(c,.321),[0,rot,0])
   for(let k=0;k<8;k++)bar(rail,[c,.321],[c+.26*Math.cos(k*.7854),.321+.26*Math.sin(k*.7854)],.003)
   bar(teal,[c,.321],[c===.525?.425:-.156,.77],.025)
  }
  bar(teal,[-.525,.321],[0,.312],.04);bar(teal,[0,.312],[.416,.719],.048);bar(teal,[0,.312],[-.161,.794],.03)
  bar(black,[-.16,.736],[-.173,.862],.021);ball(black,...v(-.193,.872),.148,.038,.094,[0,rot,0])
  bar(black,[.426,.735],[.38,1.01],.019);bar(black,[.38,1.01,-.27],[.38,1.01,.27],.021)
  for(const s of [-1,1]){
   bar(black,[.38,1.01,.26*s],[.27,1.071,.29*s],.023)
   for(const h of [.63,.817]){
    bar(teal,[.49,h,.151*s],[.709,h,.151*s],.009)
    bar(teal,[s>0?.49:.709,h,-.151],[s>0?.49:.709,h,.151],.009)
   }
   for(const a of [.49,.6,.709])bar(teal,[a,.63,s*.151],[a,.817,s*.151],.007)
  }
  bar(black,[0,.304],[-.1,0,.12],.012)
 }
 // Densely clipped hedges: twig tips with small lanceolate leaves, shaded inner branches.
 const deep=mat('Hedge',0x304927)
 const foliage=[deep,leaf,leaf2]
 for(const m of foliage)m.side=T.DoubleSide
 function tuft(x,y,z,s){
   const f=new T.IcosahedronGeometry(s,1),p=f.attributes.position
   for(let i=0;i<p.count;i++){
    const v=new T.Vector3().fromBufferAttribute(p,i),a=1+.16*Math.sin(v.x*143+v.y*38+v.z*56)
    p.setXYZ(i,v.x*a,v.y*a*.68,v.z*a)
   }
   add(deep,f,x,y,z)
   for(let i=0;i<90;i++){
    const t=i*2.399,a=rand()*2-1,u=Math.sqrt(1-a*a)
    const m=foliage[Math.floor(rand()*2+(a>0?1:0))]
    add(m,new T.OctahedronGeometry(1).scale(.13*s,.26*s,.062*s),x+1.01*s*Math.cos(t)*u,y+.708*s*a,z+1.01*s*Math.sin(t)*u,[.67+rand(),-t,rand()*2])
   }
 }
 function shrub(x,y,z,s){
  for(let i=0;i<6;i++){
   const a=i*2.4,r=Math.sqrt(i)*s*.225
   tuft(x+r*Math.sin(a),y+s*(.45+rand()*.12-r*.13),z+r*Math.cos(a),s*.411)
  }
 }
 // Public square on the east side of the cultural centre.
 const lib=(u,v)=>[.829038*u-.559193*v,-.559193*u-.829038*v]
 start('pic120','融侨文体中心 · 门廊',...lib(-51.86,-56),.829038,-.559193,[-3,21,0,2,3.5,.012])
 for(const s of [-1,1]){
  const x=s*6.92
  block(brick,x,3.51,1.78,1.79,6.84,3.92)
  for(let i=0;i<4;i++)block(brown,x,1.23+i*.468,1.78,1.804,.105,3.937)
  block(rough,x,.458,1.78,1.811,.726,3.975)
  for(let i=0;i<2;i++)rod(black,[s*5.72,.8+i*.52,1],[s*5.72,.8+i*.52,4.21],.035)
  for(let i=0;i<5;i++)rod(black,[s*5.72,.67,.97+i*.791],[s*5.72,1.45,.97+i*.791],.026)
  panes(s*9.02,4.306,.24,2.29,7.61,2,5)
 }
 block(brick,0,5.992,1.8,12.105,1.612,3.886)
 block(brick,0,7.634,1.8,15.64,.365,3.89)
 for(let i=0;i<=21;i++)block(brick,(i-10.5)*.527,7.104,1.8,.284,.697,3.88)
 for(const s of [-1,1])block(brick,s*6.76,7.1,1.8,2.103,.71,3.88)
 badge('Rongqiao',0,5.958,3.783,6.97,1.25,(g,w,h)=>{
  g.fillStyle='#204e94';g.shadowColor='#181d2ce8';g.shadowBlur=6;g.shadowOffsetX=5;g.shadowOffsetY=9;trace(g,120,0,0,w,h)
 })
 block(white,0,5.08,1.88,12.14,.121,3.66)
 for(let i=-6;i<=6;i++)block(rail,i*.927,4.99,1.85,.086,.143,3.577)
 for(let i=0;i<4;i++){
  block(rail,0,4.964,.41+i,12,.154,.079)
  for(const x of [-4,-1.86,0,1.86,4])block(lit,x,4.855,.41+i,.119,.078,.124)
 }
 panes(0,2.866,.48,11.91,4.426,10,3)
 panes(0,1.975,.635,4.012,2.54,4,1,dim)
 for(const s of [-1,1]){
  block(glass,s*1.49,1.951,.993,.981,2.43,.082,0,[0,s*.865,0])
  rod(rail,[s*1.2,1.37,1.41],[s*1.2,2.22,1.41],.03)
 }
 block(pave,0,.403,2,16.9,.685,3.58);stairs(0,3.776,16.94,5,.134)
 block(pave,0,.091,9.516,21,.041,8.065)
 for(const x of [-6.1,-2,2,6.1])block(brown,x,.115,9.8,.223,.009,7.1)
 for(const x of [-7.5,-3.8,3.8,7.5]){
  block(black,x,.153,8.88,.37,.092,.37,.036)
  rod(black,[x,.17,8.88],[x,.762,8.88],.139,.052)
  for(const t of [.32,.51,.697])rod(yellow,[x,t,8.88],[x,t+.057,8.88],.147-(t-.17)*.147,.137-(t-.17)*.147)
 }
 bike(4.65,8.16,-.51)
 end()
 // South-facing recess on the mapped central projection, #04008.
 start('pic118','经成楼 · 材料与化工学院',-38.17,481.87,-.531,.84735,[-1.92,18.1,0,3.6,4.5,.021])
 // Overclad the old red template on the exposed bay and fit the grey stone dado.
 block(brick,0,7.49,.365,20.37,14.92,.646)
 for(const s of [-1,1]){
  block(rough,s*8.07,.674,.712,3.98,1.348,.169)
  panes(s*8.17,3.93,.79,3.84,4.95,4,3)
  block(white,s*6.87,3.74,2.294,.77,7.48,4.17)
  block(brick,s*6.87,3.734,4.421,.796,7.45,.19)
  rod(white,[s*4.15,.48,4.966],[s*4.15,7.727,4.966],.275,.275,32)
  rod(grey,[s*4.15,.48,4.966],[s*4.15,.613,4.966],.316,.311,32)
  block(brick,s*4.384,2.964,3.38,2.041,4.991,.63)
  block(rough,s*4.384,.966,3.397,2.05,.945,.669)
  for(const y of [1.96,2.61,3.27,4.11])block(brown,s*4.38,y,3.718,2.053,.069,.053)
  for(let i=0;i<2;i++)block(black,s*(4.07+i*.72),2.766,3.773,.64,1.01,.071)
  block(white,s*3.287,2.426,2.01,.362,3.945,2.457)
 }
 block(white,0,7.536,3.194,14.41,.529,5.732)
 block(brick,0,5.827,3.38,10.816,2.502,.673)
 block(pave,0,.282,3.235,15.1,.402,5.914)
 stairs(0,6.184,15.122,3,.136)
 panes(0,2.562,.861,6.45,4.089,6,2,dim)
 badge('College',0,6.08,3.778,8.182,1.078,(g,w,h)=>{
  const grad=g.createLinearGradient(0,0,0,h)
  for(const [k,c]of [[0,'#ffed9f'],[.45,'#f9e4a0'],[.52,'#ab803d'],[.88,'#ffe3a3']])grad.addColorStop(k,c)
  lettering('材料与化工学院',grad,'',true,.89)(g,w,h)
 })
 ball(rail,0,5.169,3.764,.564,.302,.044);ball(white,0,5.169,3.788,.532,.278,.053)
 badge('Name',0,5.2,3.849,.888,.264,lettering('经 成 楼','#282721','',true))
 for(const x of [-5.7,0,5.7]){
  rod(black,[x,6.91,4.37],[x,7.299,4.37],.022)
  rod(black,[x,6.841,4.37],[x,7.021,4.37],.145,.045);ball(lit,x,6.831,4.37,.082,.057,.082)
 }
 for(const h of [8.01,11.34]){
  panes(0,h+1.295,.976,18.72,2.658,18,2)
  block(white,0,h-.019,1.161,19.701,.346,1.063)
  for(let i=0;i<8;i++)block(white,(i-3.5)*2.642,h+1.316,1.044,.181,3.167,.39)
  for(let j=0;j<6;j++)rod(rail,[-9.24,h+.27+j*.157,1.704],[9.24,h+.27+j*.157,1.704],.027)
  for(let j=0;j<13;j++)block(rail,(j-6)*1.525,h+.526,1.705,.062,1.076,.08)
 }
 block(white,0,14.49,1.258,20.54,.738,2.086)
 block(pave,0,.083,10.55,19.2,.041,6.554)
 end()
 // Granite college sign and lawn beside the court, not in its through path.
 start('pic119','新华都商学院 · 校牌',-264.9,312.95,0,1,[2.7,11,1,0,1.44,-.082])
 block(granite,0,.913,0,7.411,1.458,.602,.027)
 block(granite,0,.27,.006,7.455,.234,.671)
 block(seal,0,.411,.009,7.429,.027,.645)
 badge('Newhuadu',0,1.02,.334,5.366,1.017,(g,w,h)=>{
   g.fillStyle='#a9442f';g.shadowBlur=3;g.shadowOffsetX=3;g.shadowOffsetY=5;g.shadowColor='#301409e0'
   g.save();g.beginPath();g.rect(0,0,259,h);g.clip();trace(g,119,0,0,w,h);g.restore()
   g.textAlign='center';g.font='bold 132px Microsoft YaHei';g.fillText('新华都商学院',721,153,857)
   g.font='bold 51px Arial';g.fillText('NEWHUADU BUSINESS SCHOOL',721,222,845)
 })
 for(const x of [-2.86,0,2.86]){
   block(black,x,.247,1.08,.37,.244,.12,.022,[-.54,0,0])
   block(rail,x,.278,1.009,.299,.173,.047,0,[-.54,0,0])
 }
 for(let i=0;i<7;i++)shrub(-4.54+i*1.525,.093,-1.68,1.04+rand()*.32)
 for(let j=0;j<2;j++){
  const x=j?-4.68:4.817
  rod(rough,[x,.069,0],[x,.825,0],.187,.13)
  for(let i=0;i<24;i++){
    const a=i*2.4,y=.802+i*.015,r=1.37-rand()*.5
    const d=Math.sin(a)*r,h=Math.cos(a)*r
    for(let k=0;k<4;k++){
      const f=k/4,t=f+.25
      rod(leaf,[x+d*f,y+Math.sin(pi*f)*.31,h*f],[x+d*t,y+Math.sin(pi*t)*.31,h*t],.018,.012,6)
      for(let j=0;j<4;j++){
       const p=f+.0625*j
       for(const side of [-1,1]){
        const length=.25*Math.sin((.15+p)*2.63)
        add(i%2?leaf:deep,new T.OctahedronGeometry(1).scale(length,.016,.043),
          x+d*p+side*h*length,y+.31*Math.sin(pi*p)+.02,h*p-side*d*length,[0,a,side*.28])
       }
      }
    }
  }
 }
 block(pave,0,.084,2.98,11,.036,1.626)
 block(rough,0,.113,3.799,11,.112,.176)
 end()
 // Library portico. Keep the centre aisle clear from both directions.
 start('pic122','图书馆 · 发光竖牌',...lib(-.76,13.32),.559193,.829038,[-3.78,8.14,-.85,.03,2.47,.012])
 block(rough,0,.36,0,1.229,.328,.584,.046)
 block(black,0,2.376,0,1.096,3.927,.291,.128)
 block(lit,0,2.394,.113,1.039,3.838,.129,.062)
 block(granite,.015,2.399,.143,.982,3.775,.138,.066)
 badge('Library',.026,2.468,.223,.899,3.51,(g,w,h)=>{
   g.shadowColor='#ffe4a5';g.shadowBlur=31
   for(let k=0;k<4;k++){g.fillStyle='#fff9d9';trace(g,122,12,26,w-24,h-52)}
   g.shadowBlur=6;g.shadowOffsetX=2;g.shadowOffsetY=2;g.shadowColor='#fff'
   g.fillStyle='#251d1a';trace(g,122,12,26,w-24,h-52)
 },{emissive:0x1d160f})
 block(black,-.48,2.328,.179,.195,3.414,.102,.047)
 badge('LibraryEnglish',-.475,2.266,.241,.164,3.006,(g,w,h)=>{
  g.translate(w,0);g.rotate(pi/2);lettering('MINJIANG UNIVERSITY LIBRARY','#fff6e6','',false,.7)(g,h,w)
 })
 for(let i=0;i<7;i++)shrub(-.666+.271*i,.2,-.546,.74)
 for(let i=0;i<3;i++)bike(-1.8-i*.82,-.558,.77)
 // Ground floor remains open. Recessed ceiling strips follow the 13.49 m soffit in second-survey.
 end()
 // 121: side window beside the door. Four vents, a scalloped plaque and a rough plinth.
 dorm('04017','pic121',[4.47,10.88,2.28,2.76,2.07,-.095])
 const plaque=mat('Plaque',0xbf9281)
 block(cream,0,3.054,2.69,4.21,.79,.19)
 block(grey,0,.102,4.84,9.146,.036,1.816)
 bike(3.549,5.094,.425)
 block(cream,3.778,1.968,1.47,3.949,3.74,2.71)
 block(rough,3.778,.548,1.47,4.003,.967,2.772)
 block(white,3.76,3.998,1.59,4.19,.31,3.14)
 for(let i=0;i<35;i++)rod(brown,[1.667+i*.122,4.337,.02],[1.667+i*.122,4.151,3.211],.076,.075,8)
 block(white,3.76,4.046,3.183,4.487,.185,.144)
 panes(3.445,1.873,2.868,2.403,1.638,3,1)
 for(let i=0;i<16;i++)rod(rail,[2.279+.155*i,1.06,2.993],[2.279+.155*i,2.374,2.993],.012)
 for(let i=0;i<3;i++){
   const x=2.64+i*.805
   for(let j=0;j<12;j++){
    const arc=t=>[x+.39*Math.cos(pi*t/12),2.34+.332*Math.sin(pi*t/12),2.994]
    rod(white,arc(j),arc(j+1),.017)
    if(j%3===0)rod(rail,[x,2.343,2.994],arc(j),.012)
   }
 }
 for(let i=0;i<4;i++){
   block(seal,2.661+i*.537,3.62,2.844,.31,.297,.063)
   block(dim,2.661+i*.537,3.631,2.884,.246,.246,.027)
 }
 block(seal,3.47,3.101,2.884,1.008,.658,.104,.052)
 block(plaque,3.47,3.101,2.925,.953,.608,.093,.043)
 for(const i of [-1,0,1])ball(plaque,3.47+i*.208,3.366,2.938,.169,.114,.043)
 badge('Lide',3.47,3.112,2.992,.85,.648,(g,w,h)=>{
   g.textAlign='center';g.font='bold 212px Microsoft YaHei';g.fillStyle='#243453';g.fillText('立德社区',600,302,1100)
   g.font='bold 510px Georgia';g.fillStyle='#392521';g.fillText('4',600,812)
 })
 block(rough,3.83,.301,3.347,3.714,.512,1.047)
 for(const x of [2.84,4.76]){
  rod(seal,[x,.481,3.36],[x,1.814,3.36],.064,.036)
  shrub(x,1.59,3.36,.742)
 }
 rod(red,[5.771,.102,2.699],[5.771,3.941,2.699],.06)
 end()
 // No building number in 116. These three entries share the community details.
 for(const id of ['04019','04020','04021']){
  dorm(id,'pic116_'+id,[-2.2,12,0,2,2.42,-.06])
  block(white,0,3.057,2.855,4.182,.735,.181)
  block(plaque,0,3.04,2.987,1.463,.58,.127,.06)
  badge('Yuying',0,3.047,3.061,1.36,.48,lettering('毓英社区','#0e344c'))
  block(pave,0,.083,4.288,12.74,.069,3.963)
  block(rail,0,3.513,1.744,6.318,.122,3.846)
  for(const s of [-1,1]){
    for(let i=0;i<2;i++)rod(rail,[s*(1.595+i*1.3),3.527,3.588],[s*(1.595+i*1.3),4.825,.118],.041)
    const x=s*1.834
    rod(black,[x,3.103,3.11],[x,3.484,3.11],.019)
    ball(red,x,3.054,3.11,.236,.172,.223)
    rod(yellow,[x,2.846,3.11],[x,3.226,3.11],.054)
    for(let i=0;i<8;i++)rod(red,[x+.029*Math.sin(i),2.862,3.11+.028*Math.cos(i)],[x+.029*Math.sin(i),2.671,3.11+.028*Math.cos(i)],.011)
    block(cream,s*4.28,1.836,1.079,4.03,3.479,2.078)
    panes(s*3.92,1.737,2.148,2.991,2.57,4,3)
    block(rough,s*4.24,.366,1.114,4.11,.59,2.121)
    for(let j=0;j<2;j++)rod(rail,[2.29*s,.693+.29*j,2.43],[2.29*s,.541+.29*j,4.48],.029)
    for(let j=0;j<=3;j++)rod(rail,[2.29*s,.1,2.43+.68*j],[2.29*s,.98-.05*j,2.43+.68*j],.028)
  }
  for(let i=0;i<9;i++)block(rail,(i-4)*.751,3.415,1.798,.059,.092,3.782)
  bike(-3.58,4.69,1.1);bike(-4.376,4.57,1.034)
  end()
 }
 // #123 the stair runs up to the west end of the second floor at Meiyuan.
 dorm('04046','pic123',[-9.41,19.62,-6.25,0,5.86,.088])
 block(snow,-11.893,7.997,.764,6.172,1.251,.34)
 block(black,-11.893,8.993,.793,6.173,.753,.336)
 for(let i=0;i<8;i++)block(seal,-14.772+i*.823,7.997,.951,.023,1.164,.024)
 badge('Juying',-11.9,7.964,.984,5.548,1.274,(g,w,h)=>{
   g.fillStyle='#9d2d34';g.shadowColor='#301009';g.shadowBlur=4;g.shadowOffsetY=3;trace(g,123,0,0,w,h)
 })
 badge('Led',-11.893,9,.989,6.038,.709,lettering('三堂二楼锦康餐饮欢迎您！','#fa5146','',false,.58),{emissive:0x331008})
 for(let j=0;j<4;j++){
   const x=-13.92+j*1.284
   block(white,x,10.343,.201,1.074,.853,.636,.048)
   for(let k=0;k<12;k++)block(seal,x+.301,10.076+k*.048,.533,.279,.017,.029)
   ball(seal,x-.161,10.363,.531,.324,.329,.027)
   for(let k=0;k<10;k++)block(rail,x-.161,10.119+k*.054,.562,.528,.016,.021)
 }
 end()
 // The covered walks follow the two source polylines in promenades.py.
 const paths=[[[332,204.3],[333.6,216.4],[334.6,229.4],[334.5,241],[334.3,248.4]],[[281.5,106.7],[290.8,117],[299,127.6],[309.1,142.6]]]
 for(const [i,line] of paths.entries()){
  const n=i===0?7:6,[x0,z0]=line[0]
  const id='pic115_'+i
  start(id,(i?'2–3':'1–2')+' 号楼 · 风雨廊',x0,z0,0,1,i?[1.2,25,13,16,3,.039]:[-11.8,13,0,27,3,.018])
  stations[id].building=i?'04002':'04001'
  const path=new T.CurvePath()
  for(let j=1;j<line.length;j++){
   const point=u=>new T.Vector3(line[u][0]-x0,0,line[u][1]-z0)
   path.add(new T.LineCurve3(point(j-1),point(j)))
  }
  const length=path.getLength()
  // Each ground-level walk rises from the court to a shallow raised platform.
  // Shared edge stations keep all bands continuous through bends. Profile is an estimate.
  const spans=Math.ceil(length/1.04),grade=i?.462:.396
  const section=(j,r)=>{
    const t=j/spans,p=path.getPoint(t)
    const d=path.getPoint(Math.min(1,t+.04)).sub(path.getPoint(Math.max(0,t-.04))).normalize()
    const ease=t=>t*t*(3-2*t)
    const top=.264+grade*ease(Math.min(1,Math.min(t,1-t)*2.3))
    const y=Math.abs(r)<=3.12?top:top+(.168-top)*Math.min(1,(Math.abs(r)-3.12)/3.34)
    return [p.x+r*d.z,y,p.z-r*d.x]
  }
  const uphill=surface('corridor_tile_slope'+i,0xc8bcb0,4,5,.604,.663,false,21)
  for(const [lo,hi,m] of [[-6.46,-3.12,pave],[-3.12,-2.447,uphill],[-2.447,-2.218,brown],[-2.218,2.218,uphill],[2.218,2.447,brown],[2.447,3.12,uphill],[3.12,6.46,pave]]){
    const positions=[]
    for(let j=0;j<spans;j++){
      const a=section(j,lo),b=section(j,hi),c=section(j+1,lo),q=section(j+1,hi)
      positions.push(...a,...c,...q,...q,...b,...a)
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(positions.length*2/3),2))
    g.computeVertexNormals();add(m,g,0,0,0)
  }
  for(let j=0;j<=n;j++){
   const t=(.66+(length-1.32)*j/n)/length
   const p=path.getPoint(t),d=path.getPoint(t+.2/length).sub(p).normalize()
   const angle=[0,Math.atan2(-d.z,d.x),0]
   const raise=section(t*spans,0)[1]-.264
   for(const side of [1,-1]){
    const x=p.x+side*d.z*3.12,z=p.z-side*d.x*3.12
    block(rough,x,.779+raise/2,z,1.264,1.096+raise,1.264,.014,angle)
    block(brick,x,3.718,z,.994,4.858,.994,0,angle)
    for(let k=0;k<5;k++)block(brown,x,1.557+raise+k*.265,z,1.004,.074,1.004,0,angle)
    for(const sign of [-1,1])block(brick,x+sign*.375*d.x,3.77,z+sign*.375*d.z,.066,4.85,1.031,0,angle)
   }
  }
  // Shaded, open two-storey passage with a coffered soffit and stone sill rails.
  for(let j=0;j<n;j++){
    const at=k=>path.getPoint((.66+(length-1.32)*k/n)/length)
    const a=at(j),b=at(j+1),L=a.distanceTo(b),c=a.clone().lerp(b,.5),d=b.clone().sub(a).normalize()
    const rot=[0,Math.atan2(-d.z,d.x),0]
    function part(m,u,y,r,w,h,t){block(m,c.x+d.x*u+d.z*r,y,c.z+d.z*u-d.x*r,w,h,t,0,rot)}
    for(const u of [-.25,.25]){
     part(white,L*u,6.192,0,.22,.26,6.02)
     part(lit,L*u,6.037,0,.86,.062,.23)
    }
    part(white,0,6.213,0,L,.28,.22)
    for(const side of [-1,1]){
      // Keep middle bays and both ends open to crossings at ground level.
      if(i&&j!==2&&j!==3&&j!==n-1&&!(j===0&&side===1)){
       const offset=section((j+.5)*spans/n,0)[1]-.264
        part(rough,0,.355+offset*.5,side*3.11,L-1.22,.291+offset,.35)
       part(grey,0,.978+offset,side*3.11,L-1.13,.152,.295)
       for(let r=-2;r<=2;r++)part(grey,(L-1.01)*r/5,.657+offset,side*3.11,.154,.51,.19)
      }
      if(j===0&&side===1){
        // The stair is aligned with the first bay. Leave the middle free on the upper floor.
        const portal=4.31-(.66+(length-1.32)*.5/n)
        for(const s of [-1,1]){
          const span=L*.5-1.364-s*portal
          part(brick,portal+s*(1.364+span*.5),7.982,3.897,span,2.88,.22)
        }
        part(white,portal,9.29,3.897,2.734,.297,.27)
        continue
      }
      part(brick,0,7.982,3.897*side,L+.03,2.88,.22)
      part(white,0,6.673,4.024*side,L+.02,.158,.156)
      part(glass,0,8.33,4.038*side,L-1.12,1.49,.071)
      for(let u=-2;u<=2;u++)part(white,(L-1.1)*u/4,8.33,4.095*side,.074,1.54,.086)
      for(const y of [7.56,8.73,9.09])part(white,0,y,4.095*side,L-1.04,.065,.084)
    }
  }
  if(!i){
    for(const z of [7,30]){
     rod(rail,[-7.92,.144,z],[-7.92,3.927,z],.066)
     for(const y of [3.146,3.62])block(rail,-7.92,y,z,.056,.051,1.261)
     for(let j=-1;j<=1;j++){
      block(black,-7.96,3.872,z+j*.443,.298,.329,.389,.03,[0,0,.398])
      block(lit,-8.11,3.821,z+j*.443,.03,.27,.34,0,[0,0,.398])
     }
    }
    for(let j=0;j<4;j++){
     const z=8.4+j*5.15
     block(white,-6.21,.16,z,3.687,.013,.071)
     for(const x of [-8.024,-4.37])block(white,x,.16,z+2.31,.073,.013,4.66)
    }
  }
  end()
 }
 // Representative classroom: front wall is the +X side of the existing 1B101 sample.
 start('pic117','智慧教室 · 实拍示意',349.49,314.12,-1,0,[0,8.14,0,.2,1.93,-.044])
 stations.pic117.building='04001'
 for(const side of [-1,1]){
   block(black,side*1.052,2.01,.23,2.079,1.396,.036)
   badge('Display'+(side>0?'B':'A'),side*1.052,2.018,.256,2.038,1.35,(g,w,h)=>{
     const grad=g.createLinearGradient(0,0,w,h)
     grad.addColorStop(0,'#444853');grad.addColorStop(.64,'#282a33');grad.addColorStop(1,'#393a41')
     g.fillStyle=grad;g.fillRect(0,0,w,h);g.fillStyle='#f2f5ff'
     if(side<0){g.font='76px KaiTi';g.fillText('38 · 39 · 40 · 41 · 42',w*.13,h*.25);g.fillText('46',w*.34,h*.41)}
     for(let i=0;i<11;i++){g.fillStyle=['#ffbe46','#bedcff','#828fa2','#66bba8'][i%4];g.fillRect(w*.31+41*i,h-47,24,22)}
   })
   for(const d of [2.02,5.175,7.848]){
     block(lit,side*2.706,3.18,d,.58,.079,.573)
   }
 }
 block(black,2.684,2.973,.091,.665,.268,.065)
 badge('LedTime',2.684,2.973,.135,.64,.251,lettering('09:45:21','#ff4653','#16171e',false,.57))
 for(const z of [1.22,6.412]){
   rod(rail,[0,2.716,z],[0,3.225,z],.019)
   rod(black,[0,2.709,z],[0,2.709,z+.171],.028)
 }
 end()
 // Use the detail on 102 on the existing campus road bridge at the Admin drive.
 const cr=meta.crossings.find(c=>c.id==='admin')
 const [[x,z],[x2,z2]]=cr.axisXZ
 start('pic102','行政楼西南桥 · 石栏',(x+x2)/2,(z+z2)/2,(x2-x)/cr.length,(z2-z)/cr.length,[-.51,8,-.5,-7,1.4,-.134])
 for(const f of [-9.91,9.91]){
   block(grey,0,.441,f,6.19,.016,.324)
   block(black,0,.454,f,6.19,.012,.037)
 }
 for(const s of [-1,1]){
  for(let i=0;i<9;i++){
    const d=(i-4)*(cr.length-.38)/9
    block(granite,s*3.097,.984,d,.176,.622,1.979,.042)
    ball(seal,s*3.002,.984,d,.043,.051,.051)
  }
  rod(granite,[s*3.118,1.566,-10.38],[s*3.118,1.566,10.38],.079,.079,12)
 }
 end()
 secondSurvey({T,start,end,block,add,badge,lettering,mat,surface,canvas,lib,ball,rod,panes,stairs,bike,meta,dorm,stations,brick,brown,rough,pave,white,black,rail,seal,glass,lit,grey,dim,granite,red,leaf})
 trackEntry({T,start,end,block,add,canvas,mat,surface,grey,rod})
 return {scene,stations}
}
