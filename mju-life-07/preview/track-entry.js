// Roadside elevation, user photograph 致远田径场外侧.HEIC.
// Full perimeter enclosure around 致强田径场 with two outer entrances facing the
// east teaching-building road (north gate at z=141.55, south gate at z=251.40).
export function trackEntry({T,start,end,block,add,canvas,mat,surface,grey,rod}) {
 const rust=mat('TrackPickets',0x414542,{metalness:.46,roughness:.52})
 const brick=surface('GateBrick',0xb89d79,8,13,.209,.064,false,22)
 const granite=mat('TrackCoping',0x897f71)
 const path=surface('GatePaving',0xb6ab95,5,6,.54,.39,false,34)
 let n=86243
 const random=()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296)
 const vine=mat('HedgeJasmine',0xffffff,{alphaTest:.49,side:T.DoubleSide,map:canvas(1024,256,(g,w,h)=>{
  // Trailing vines, clipped top, and individual leaves interrupting the silhouette.
  for(let i=0;i<420;i++){
    const x=random()*w,base=42+9*Math.sin(x*.025)+12*random()
    const length=32+random()**3*145
    g.strokeStyle='#544a2c';g.lineWidth=1.8
    g.beginPath();g.moveTo(x,base);g.quadraticCurveTo(x-13,base+.57*length,x+5,base+length);g.stroke()
    for(let j=0;j<22;j++){
      const t=random()**1.5,yy=base+t*length+random()*18-13
      g.fillStyle='hsl('+(71+random()*25)+' 36% '+(18+21*random()+14*(1-yy/87))+'%)'
      g.beginPath();g.ellipse(x+random()*28-16,yy,3+random()*3,4+random()*5,random()*3.14,0,Math.PI*2);g.fill()
    }
  }
 })})
 const cloth=mat('TrackBanner',0xffffff,{roughness:.93,side:T.DoubleSide,map:canvas(2048,192,(g,w,h)=>{
    const grad=g.createLinearGradient(0,0,0,h)
    grad.addColorStop(0,'#952533');grad.addColorStop(.56,'#bc2d32');grad.addColorStop(1,'#94222b')
    g.fillStyle=grad;g.fillRect(0,0,w,h)
    g.font='bold 117px SimSun, serif';g.fillStyle='#f5ce73';g.textAlign='center';g.textBaseline='middle'
    g.fillText('练真本领；青春逐梦，奋勇争先',w/2,h*.52,w-76)
    for(let i=0;i<6;i++){
      const x=(i+.03)*w/5
      g.strokeStyle='#f8edc322';g.lineWidth=4;g.beginPath();g.moveTo(x-50,h);g.lineTo(x+17,h-41);g.stroke()
    }
 })})

 // Use world-aligned group so all four perimeter sides align directly with the
 // surveyed track, forecourt plaza, adjacent courts, and east teaching road.
 start('trackGate','致强田径场 · 外围围栏',0,0,0,1)

 // Helper: place a brick gate pier at world (x, z) with yaw aligned to fence.
 function pier(x,z,yaw){
  block(brick,x,1.093,z,.273,1.92,.4,0,[0,yaw,0])
  block(granite,x,2.076,z,.316,.068,.447,0,[0,yaw,0])
 }

 // Helper: build a continuous fence run from (ax, az) to (bx, bz).
 // Local +X runs a->b, local +Z points to the right-hand side (-uz, ux).
 function span(ax,az,bx,bz,{bay=2.35,pickets=12,hedge=true,phase=0}={}){
  const dx=bx-ax,dz=bz-az,L=Math.hypot(dx,dz)
  if(L<.5)return
  const ux=dx/L,uz=dz/L,nx=-uz,nz=ux
  const yaw=Math.atan2(-uz,ux)
  const mx=(ax+bx)*.5,mz=(az+bz)*.5
  const count=Math.max(1,Math.round(L/bay))
  const step=L/count
  block(brick,mx,.37,mz,L,.62,.304,0,[0,yaw,0])
  block(granite,mx,.703,mz,L,.046,.36,0,[0,yaw,0])
  for(const y of [.81,1.516,1.974]) block(rust,mx,y,mz,L,.037,.046,0,[0,yaw,0])
  const total=count*pickets
  for(let i=0;i<=total;i++){
   const t=L*i/total,px=ax+ux*t,pz=az+uz*t,post=i%pickets===0
   const d=post?.066:.019
   block(rust,px,1.373,pz,d,1.31,d,0,[0,yaw,0])
   if(post)block(rust,px,2.04,pz,.082,.042,.082,0,[0,yaw,0])
  }
  if(hedge){
   for(let i=0;i<count;i++){
    const t=(i+.5)*step,px=ax+ux*t,pz=az+uz*t,h=2.036+.055*Math.sin(i*4+phase)
    block(rust,px,h-.116,pz,step,.17,.24,0,[0,yaw,0])
    const pw=step+.07
    for(const side of [-1,1]){
     add(vine,new T.PlaneGeometry(pw,.81),px+nx*.149*side,h-.216,pz+nz*.149*side,[0,yaw+(side>0?0:Math.PI),.023*Math.sin(i*7+phase)])
    }
    add(vine,new T.PlaneGeometry(pw,.78),px+nx*.018,h-.006,pz+nz*.018,[-Math.PI/2,0,yaw])
   }
  }
 }

 // Helper: build an entrance apron extending inward from (gx, gz) along inward normal (ix, iz).
 function apron(gx,gz,ux,uz,depth){
  // Outward normal is (-uz, ux) pointing west toward road; inward is (uz, -ux) pointing east.
  const ix=uz,iz=-ux
  const yaw=Math.atan2(-uz,ux)
  const cx=gx+ix*(depth*.5-1.86),cz=gz+iz*(depth*.5-1.86)
  block(path,cx,.118,cz,5.16,.122,depth,0,[0,yaw,0])
 }

 // Perimeter corners (clockwise starting from NW along the outer west road):
 // NW->W1 follows the existing north-gate angle (0.06, 0.998) through (453.48, 141.55).
 // W1->SW runs along the east edge of the red sidewalk / west edge of the gray forecourt.
 // SW->SE sits between track south bend (z=300.92) and south basketball courts (z=302.00).
 // SE->NE runs just east of the fitness room 04073 (x=574.77) and west of east courts (x=575.67).
 // NE->NW sits between north courts (z=117.39) and track north bend (z=120.85).
 const NW=[452.11,118.80]
 const W1=[454.59,160.00]
 const SW=[455.20,301.40]
 const SE=[574.90,301.40]
 const NE=[574.90,118.80]

 // 1. West-north segment (NW -> W1) with North Gate at (453.48, 141.55), clear width 5.2m.
 {
  const ux=0.06,uz=0.9982,yaw=Math.atan2(-uz,ux)
  const gx=453.48,gz=141.55,half=2.60
  const nEnd=[gx-ux*half,gz-uz*half], sStart=[gx+ux*half,gz+uz*half]
  apron(gx,gz,ux,uz,17.06)
  span(NW[0],NW[1],nEnd[0],nEnd[1],{bay:2.35,pickets:14,hedge:true,phase:-1})
  span(sStart[0],sStart[1],W1[0],W1[1],{bay:2.35,pickets:14,hedge:true,phase:1})
  pier(gx-ux*2.719,gz-uz*2.719,yaw)
  pier(gx+ux*2.719,gz+uz*2.719,yaw)

  // Red banner hung on the outer roadside face south of the north gate.
  const clothMesh=new T.PlaneGeometry(11.75,1.045,100,9),p=clothMesh.attributes.position
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),t=p.getY(i),sag=Math.cos(Math.PI*x/2.35)**2
   p.setY(i,t-.032*sag);p.setZ(i,.038*sag+.014*Math.cos(11*x-4*t)+.006*Math.sin(28*x+8*t))
  }
  clothMesh.computeVertexNormals()
  const ox=-uz,oz=ux // outward (west, facing teaching road)
  const bx=gx+ux*9.65+ox*.102,bz=gz+uz*9.65+oz*.102
  add(cloth,clothMesh,bx,1.179,bz,[0,yaw,0])
  for(const dist of [3.775,15.525]){
   for(const y of [.658,1.699]){
    const rx=gx+ux*dist,rz=gz+uz*dist
    rod(rust,[rx+ox*.116,y,rz+oz*.116],[rx-ox*.03,y,rz-oz*.03],.019)
   }
  }
 }

 // 2. West-south segment (W1 -> SW) with South Gate at z=251.40 (aligned to crosswalk 3 / Bldg 1A), clear width 5.2m.
 {
  const dx=SW[0]-W1[0],dz=SW[1]-W1[1],L=Math.hypot(dx,dz)
  const ux=dx/L,uz=dz/L,yaw=Math.atan2(-uz,ux)
  const tGate=(251.40-W1[1])/uz
  const gx=W1[0]+ux*tGate,gz=W1[1]+uz*tGate,half=2.60
  const nEnd=[gx-ux*half,gz-uz*half], sStart=[gx+ux*half,gz+uz*half]
  apron(gx,gz,ux,uz,10.5)
  span(W1[0],W1[1],nEnd[0],nEnd[1],{bay:2.50,pickets:12,hedge:true,phase:2})
  span(sStart[0],sStart[1],SW[0],SW[1],{bay:2.50,pickets:12,hedge:true,phase:3})
  pier(gx-ux*2.719,gz-uz*2.719,yaw)
  pier(gx+ux*2.719,gz+uz*2.719,yaw)
 }

 // 3. South, East, and North perimeter sides closing the full enclosure.
 span(SW[0],SW[1],SE[0],SE[1],{bay:2.65,pickets:8,hedge:true,phase:4})
 span(SE[0],SE[1],NE[0],NE[1],{bay:2.65,pickets:8,hedge:true,phase:5})
 span(NE[0],NE[1],NW[0],NW[1],{bay:2.65,pickets:8,hedge:true,phase:6})

 // Corner masonry piers sealing all four corners cleanly.
 for(const [cx,cz] of [NW,SW,SE,NE]){
  block(brick,cx,1.093,cz,.42,1.92,.42)
  block(granite,cx,2.076,cz,.48,.068,.48)
 }
 end()
}
