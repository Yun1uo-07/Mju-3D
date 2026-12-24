import {songyuan,zhiqiang} from './neighborhood.js'
// Second site visit. Coordinates are local east/south metres. Every group faces local +Z.
export function secondSurvey(h){
 const {T,start,end,block,add,badge,lettering,mat,surface,canvas,lib,ball,rod,panes,stairs,bike,meta,dorm,stations,brick,brown,rough,pave,white,black,rail,seal,glass,lit,grey,dim,granite,red,leaf}=h
 const gold=mat('BrushedBrass',0xc79a56,{metalness:.42,roughness:.38})
 const shell=surface('Cladding',0xece7db,4,3,.83,.66,false,13)
 const ash=surface('Slate',0x504947,6,2,.38,.41,false,17)
 const oak=mat('Rosewood',0x693326)
 const dark=mat('NightFrame',0x252933)
 const amber=mat('GlowWarm',0xe8bd7b)
 const scarlet=mat('GlowRed',0xbd2621)
 const tile=surface('OchreTile',0xe2b779,22,9,.062,.161,false,14)
 const cold=mat('GlowPearl',0xb5cad0)
 const basalt=mat('SlateBlack',0x343331)
 function panel(id,x,y,z,w,d,text,fg,bg,size=.68){
   badge('Glow'+id,x,y,z,w,d,lettering(text,fg,bg,false,size))
 }
 // Portals, trim and reveals are real depth. The field of glass stops at the doorway.
 function windowWall(x,y,z,w,H,n,door=false,m=dark){
   for(let i=0;i<n;i++){
    const X=x-w/2+(i+.5)*w/n
    const open=door&&Math.abs(X-x)<w/n
    if(!open)block(glass,X,y+H*.46,z,w/n-.045,H*.92,.072)
    else {
     block(glass,X,y+H*.82,z,w/n-.046,H*.286,.072)
     const s=Math.sign(X-x)
     block(rail,X+s*(w/n*.5-.114),y+1.19,z+.098,.045,.82,.05)
    }
   }
   for(let j=0;j<=n;j++)if(!door||j!==n/2)block(m,x-w/2+j*w/n,y+H/2,z+.055,.079,H,.098)
   for(const t of [.67,.966,1])block(m,x,y+H*t,z+.056,w+.11,.078,.12)
 }
 function arch(x,z,w,spring,rise,top,d,m){
   const shape=new T.Shape()
   shape.moveTo(-w/2,top);shape.lineTo(-w/2,spring)
   shape.quadraticCurveTo(0,spring+2*rise,w/2,spring)
   shape.lineTo(w/2,top);shape.closePath()
   add(m,new T.ExtrudeGeometry(shape,{curveSegments:24,depth:d,bevelEnabled:false}),x,0,z-d)
 }
 function railings(x,y,z,w){
  for(const d of [0,.54,1.04])block(black,x,y+d,z,w,.048,.065)
  for(let i=0;i<=Math.ceil(w/.96);i++)block(black,x-w*.5+w*i/Math.ceil(w/.96),y+.52,z,.052,1.04,.049)
 }
 function lampRow(y,z,w,n,depth=.28){
   for(let j=0;j<n;j++){
     const x=w*((j+.5)/n-.5)
     block(black,x,y,z,1.48,.065,depth+.08)
     block(lit,x,y-.045,z,1.38,.043,depth)
   }
 }
 function planters(x,z,n,side=1){
  for(let i=0;i<n;i++){
   const t=x+side*i*1.52
   block(ash,t,.38,z,1.32,.44,.63)
   for(let j=0;j<4;j++)ball(leaf,t-.46+j*.3,.74,z,.28,.266+.12*Math.sin(i+j),.291)
  }
 }
 // 3C and 2C. Locate the arches on the tangent to each part of the curved frontage.
 for(const [name,id,x,z,nx,nz] of [['3C','pic201',242.46,84.42,-.448,.894],['2C','pic216',318.13,175.29,-.939,.343]]){
  start(id,name+' · 拱廊',x,z,nx,nz,[-1.41,13.32,0,-1.413,3.62,.047])
  stations[id].building=name==='3C'?'04003':'04002'
  const W=6.14
  for(const t of [-1,0,1]){
   const u=t*W
   arch(u,3.2,W-.86,5.95,.77,7.22,.96,tile)
   block(white,u,6.913,1.333,W,.156,2.51)
   for(const k of [-1,1])block(lit,u+k*1.5,6.798,1.624,1.215,.062,.244)
   if(name==='2C'){
    block(shell,u,3.698,1.194,W,.86,1.07)
    railings(u,4.122,1.65,W-.12)
    for(let j=-2;j<=2;j++)ball(leaf,u+j*.93,4.51,1.403,.531,.31,.34)
   }
  }
  for(const i of [-1.5,-.5,.5,1.5]){
   block(rough,W*i,.762,2.667,1.064,1.272,1.278)
   block(tile,W*i,4.291,2.667,.924,5.845,1.124)
   for(let t=0;t<4;t++)block(brown,W*i,1.661+t*.285,2.667,.939,.082,1.151)
  }
  // The displays are on the inner wall beyond a two-step stone threshold.
  // The open aisle passes between the screens and the front piers.
  const back=name==='3C'?-4.12:-3.92
  block(pave,0,.292,-1.29,17.08,.272,6.48)
  block(rough,0,.218,2.131,17.14,.148,.362)
  for(let i=-5;i<=5;i++)block(seal,i*1.51,.43,-1.28,.012,.006,6.39)
  block(white,0,3.283,-1.644,17.2,.148,5.89)
  block(shell,0,1.827,back-.132,5.834,2.926,.292)
  for(const t of [-1,1]){
    block(white,3.145*t,1.828,back,.449,2.874,.66)
    // Site correction: both lateral bays open into the covered path.
    // Extend the landing through the former wall, then make a shallow
    // step to the adjoining paving. No side panels or raised skirting.
    block(pave,9.09*t,.321,-1.29,1.10,.214,6.48)
    block(rough,9.944*t,.244,-1.29,.608,.132,6.48)
    block(white,9.08*t,3.283,-1.644,.96,.148,5.89)
    block(seal,9.584*t,.431,-1.29,.044,.006,6.45)
    for(let j=0;j<3;j++){
     block(white,t*5.68,3.158,-3.36+1.82*j,5.36,.17,.21)
     block(lit,t*5.68,3.061,-3.36+1.82*j,1.09,.026,.196)
    }
  }
  for(const sign of [-1,1]){
    for(const x of [1,2,3])block(lit,sign*x*.844,3.104,back+.473,.378,.086,.107)
    block(white,sign*2.686,5.586,-.677,.291,3.21,2.019)
  }
  block(shell,0,3.716,-.112,17.32,.974,2.227)
  const announce=name==='3C'
  badge('GlowNotice'+name,0,1.817,back+.038,5.66,2.628,(g,w,h)=>{
    const grad=g.createLinearGradient(0,0,w,h)
    grad.addColorStop(0,announce?'#ce4420':'#ac1a22');grad.addColorStop(.52,announce?'#f19225':'#df3124')
    grad.addColorStop(1,'#a51d16');g.fillStyle=grad;g.fillRect(0,0,w,h)
    for(let i=0;i<4;i++){
     g.beginPath();g.moveTo(0,h*.8-i*22);g.bezierCurveTo(w*.25,h*1.07,w*.76,h*(.81+i*.048),w,h*.63+i*33)
     g.strokeStyle=['#e6a532','#ffdd87','#ca3015','#ffa034'][i];g.lineWidth=8+6*i;g.stroke()
    }
    g.font='bold 43px "Microsoft YaHei"';g.fillStyle='#fff2c0';g.textAlign='center'
    if(announce){
      g.fillText('闽 江 大 学',w/2,h*.2)
      g.font='bold 102px KaiTi,serif'
      g.fillText('英雄福州城',w/2,h*.46);g.fillText('血性福州人',w/2,h*.694)
    }else{
      g.fillText('学 习 贯 彻 党 的 二 十 届 三 中 全 会 精 神',w/2,h*.18)
      for(let j=0;j<4;j++){
       const x=216+j*195
       g.fillStyle='#fffaed';g.fillRect(x,159,173,223)
       g.fillStyle='#b33726';g.fillRect(x+42,173,92,5)
       g.fillStyle='#786456'
       for(let i=0;i<15;i++)g.fillRect(x+13,198+i*11,116+(i*j*7)%31,2)
      }
    }
  })
  // Small, circular blue identification plate at the inner beam.
  badge('Plate'+name,0,3.742,1.023,.655,.655,(g,w,h)=>{
    g.fillStyle='#172956';g.beginPath();g.arc(w/2,h/2,w*.49,0,Math.PI*2);g.fill()
    g.fillStyle='#fff';g.textAlign='center';g.font='bold 194px "Microsoft YaHei"'
    g.fillText(name[0]+'号教学楼',w/2,h*.467);g.font='bold 253px Arial';g.fillText('C 座',w/2,h*.74)
  })
  for(const s of [-1,1])bike(7.899*s,4.817,s*1.11)
  end()
 }
 // 3B rear glass belongs to the building, not the upper landing of the stair.
 start('pic214','3B 旁 · 风雨廊折返楼梯',294.25,95.61,.002,1,[3.28,17.72,2.28,1.27,5.683,.092])
 stations.pic214.building='04002'
 windowWall(8.32,3.812,.597,7.502,10.279,7)
 for(let i=0;i<7;i++)block(black,8.32,4.337+i*1.5,.677,7.58,.091,.125)
 for(const x of [3.54,13.28]){
  block(tile,x,7.88,.493,1.65,13.118,.824)
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)block(dim,x+(i-1)*.484,5.04+j*.519,.932,.353,.324,.092)
 }
 // Both stairs occupy the first outside bay, with their own gallery axes.
 galleryStair(stations.pic214,281.5,106.7,9.3,10.3,294.25,95.61,.002)
 end()
 start('pic301','2B 旁 · 1–2 号楼折返楼梯',332,204.3,0,1,[0,0,0,0,0])
 stations.pic301.building='04001'
 stations.pic301.alias='风雨廊 一号楼 二号楼 楼梯'
 galleryStair(stations.pic301,332,204.3,1.6,12.1,332,204.3,0)
 end()
 function galleryStair(v,x0,z0,ax,az,originX,originZ,normalX){
 const dx=ax/Math.hypot(ax,az),dz=az/Math.hypot(ax,az)
 const cx=x0+dx*4.31,cz=z0+dz*4.31
 const local=(x,z,y)=>[cx-dx*x+dz*z,y,cz-dz*x-dx*z]
 // Nominal floor heights come from the gallery slab. Landing depths and flight count are inferred.
 const lane=1.025,front=6.17,rear=9.19,step=(rear-front)/10,base=.411,top=6.857
 const rise=(top-base)/40
 v.spawn=v.path=local(-lane,-1.76,.319);v.pin=v.look=local(-lane,7.649,3.819);v.eye=local(-lane,-1.76,1.983);v.pitch=.089
 v.stairPath=[
   [-lane,4.77],[-lane,9.83],[-.81,10.144],[.81,10.144],[lane,9.83],
   [lane,5.468],[.81,5.217],[-.81,5.217],[-lane,5.468],
   [-lane,9.83],[-.81,10.144],[.81,10.144],[lane,9.83],
   [lane,5.43],[.61,4.776],[.38,3.257],[.38,1.991],[-3.71,1.991]
 ].map(([x,z])=>local(x,z,0))
 const place=(x,z)=>new T.Vector3(...local(x,z,0)).sub(new T.Vector3(originX,0,originZ)).applyAxisAngle(new T.Vector3(0,1,0),-Math.atan2(normalX,1))
 const rot=[0,Math.atan2(dz,-dx)-Math.atan2(normalX,1),0]
 function stepPiece(m,x,y,z,w,height,run){
  const p=place(x,z);block(m,p.x,y,p.z,w,height,run,0,rot)
 }
 const tread=surface('stair_Gallery',0xbbb6a9,5,2,.543,.301,false,14)
 const connect=(x,z,y)=>{const p=place(x,z);return [p.x,y,p.z]}
 // Pave the space below the return flight and close its unusable low end.
 stepPiece(pave,0,.128,7.655,4.33,.273,7.05)
 stepPiece(shell,1.032,.965,9.61,1.966,1.432,3.063)
 stepPiece(rough,1.032,.426,8.061,1.963,.31,.077)
 stepPiece(white,1.032,1.699,8.99,1.955,.09,1.83)
 const hand=mat('GalleryRail',0x384346,{metalness:.35,roughness:.5})
 const stringer=surface('stair_Edge',0xd1cec5,5,2,.74,.332,false,8)
 const pipe=(x0,y0,z0,x1,y1,z1,r,m=hand)=>rod(m,connect(x0,z0,y0),connect(x1,z1,y1),r,r,10)
 // Alternating flights share two bridge landings at each end. Keep the U-turn clear.
 for(let f=0;f<4;f++){
   const dir=f%2===0?1:-1,x=-dir*lane
   const startZ=dir===1?front:rear,level=base+10*f*rise
   for(let j=0;j<10;j++){
     const y=level+(j+1)*rise,z=startZ+dir*step*(j+.5)
     stepPiece(tread,x,y-.135,z,1.923,.27,step)
     stepPiece(seal,x,y+.002,z-dir*(step/2-.033),1.856,.005,.022)
     stepPiece(rough,x,y-.053,z-dir*(step/2+.003),1.92,.091,.009)
   }
   // Sloping concrete soffit, with no bulky rectangular block under a flight.
   const p=place(x,(front+rear)/2),run=rear-front,angle=-dir*Math.atan2(10*rise,run)
   const q=new T.Quaternion().setFromEuler(new T.Euler(...rot))
   q.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),angle))
   add(stringer,new T.BoxGeometry(1.96,.204,Math.hypot(10*rise,run)),p.x,level+5*rise-.183,p.z,q)
   for(const side of [-1,1]){
     const a=x+.883*side,y=level+.104
     for(const h of [.53,.996])pipe(a,y+h,startZ,a,y+h+10*rise,startZ+dir*run,h>.9?.035:.019)
     for(let j=0;j<=10;j++){
       const z=startZ+j*step*dir,H=level+j*rise
       pipe(a,H-.066,z,a,H+1.104,z,j%2?.014:.027)
     }
   }
 }
 for(let i=0;i<=4;i++){
   const z=i%2?10.184:5.153,H=base+i*rise*10,depth=i%2?1.988:2.034
   stepPiece(tread,0,H-.123,z,4.195,.246,depth)
   if(i%2||i===2){
     const edge=i%2?11.05:4.285
     stepPiece(white,0,H+.275,edge,4.226,.724,.169)
     for(const h of [.78,1.073])pipe(-2.008,H+h,edge,2.008,H+h,edge,.032)
     for(let j=-3;j<=3;j++)pipe(j*.616,H+.612,edge,j*.616,H+1.077,edge,.024)
   }
   // Edge guards prevent dropping through the open sides.
   for(const dir of [-1,1]){
     stepPiece(white,dir*2.035,H+.202,z,.12,.657,depth)
     for(const h of [.65,1.04])pipe(dir*1.986,H+h,z-depth/2,dir*1.986,H+h,z+depth/2,.034)
     for(const dz of [-.91,0,.91])pipe(dir*1.986,H+.42,z+dz,dir*1.986,H+1.054,z+dz,.023)
   }
   if(i>0)stepPiece(lit,0,H-.284,z,1.235,.053,.188)
 }
 stepPiece(tread,0,top-.13,2.073,2.712,.26,4.133)
 for(const side of [-1,1]){
   for(const z of [4.39,11.004]){
    stepPiece(tile,side*2.17,4.718,z,.312,9.326,.354)
    stepPiece(rough,side*2.17,.742,z,.368,1.159,.414)
    for(let k=0;k<4;k++)stepPiece(brown,side*2.17,1.522+k*.231,z,.33,.055,.387)
   }
   // Infill on the sides under the slatted roof, with high openings for daylight.
   stepPiece(white,side*2.166,1.12,7.651,.139,2.111,6.426)
   for(const h of [3.461,6.689,9.29])stepPiece(white,side*2.165,h,7.65,.201,.529,6.42)
   for(let i=0;i<4;i++)stepPiece(shell,side*2.146,5.702,5.446+i*1.474,.181,7.229,.114)
   stepPiece(white,1.447*side,8.008,4.117,.17,2.376,.28)
 }
 // Only the upper approach opens into the existing occupied floor.
 stepPiece(white,0,9.165,4.13,3.09,.167,.34)
 stepPiece(lit,0,9.043,4.102,1.84,.046,.134)
 stepPiece(shell,0,9.427,7.655,4.59,.169,7.154)
 stepPiece(tile,0,9.602,11.201,4.431,.322,.222)
 stepPiece(white,0,2.011,11.164,4.285,4.012,.132)
 for(const h of [4.672,7.946])stepPiece(white,0,h,11.204,4.285,.428,.165)
 for(const z of [5.27,8.74,10.47])stepPiece(lit,0,9.32,z,1.68,.047,.252)
 }
 start('pic218','2B · 后门',356.4,202.43,.003,1,[.75,12,0,.5,2.95,.026])
 for(const s of [-1,1]){
  block(rough,2.465*s,2.18,.47,.635,4.19,.846)
  block(black,2.096*s,2.101,.697,.055,3.136,.175)
  block(white,3.78*s,3.61,.611,1.004,.59,.497)
  for(let j=0;j<9;j++)block(seal,3.78*s,3.39+j*.055,.874,.81,.018,.025)
 }
 block(rough,0,4.244,.529,5.567,.727,.931)
 windowWall(0,.784,.533,4.158,3.13,4)
 stairs(0,1.06,5.49,5,.14)
 panel('Door2B',0,4.19,1.03,1.814,.555,'教学楼 2B','#ffd891','#752d1f')
 lampRow(3.852,1.009,3,2)
 end()
 // 1B to the riverside. The straight secondary road runs east to west.
 start('pic204','1B 与钟楼 · 架空走廊',364,325.48,0,1,[-11.24,-.727,12.84,-1.33,8.692,.153])
 // Keep the road open. The screen walls of the connector are removed in recess.py.
 // Thin parapets and horizontal black handrails are visible against the sky in photo 03.
 const X=12.8,Z=-1.496
 for(const level of [6.84,10.14,13.44,16.74]){
  const roof=level>16
  block(white,X,level-.218,Z,roof?5.41:4.531,.434,11.17)
  if(!roof)block(pave,X,level+.014,Z,3.96,.028,10.99)
  for(const t of [-1,1]){
    const a=X+2.14*t
    if(!roof){
      block(tile,a,level+.319,Z,.25,.655,10.94)
      block(white,a,level+.667,Z,.304,.065,10.97)
      for(let j=0;j<12;j++)block(black,a,level+.883,Z-5.35+.97*j,.052,.414,.046)
      for(const h of [.825,1.077])block(black,a,level+h,Z,.071,.052,10.91)
    }else block(white,a+.432*t,level+.056,Z,.303,.135,11.19)
  }
  for(let j=-1;j<=1;j++)block(lit,X,level-.453,Z+3.52*j,.511,.036,.147)
 }
 for(const t of [-1,1]){
   for(const z of [-6.57,-3.208,.611,3.694]){
    const a=X+2.13*t
    // No supports in either traffic lane.
    block(tile,a,11.407,z,.578,9.986,.554)
    if(z<-6||z>3){
     block(tile,a,3.395,z,.71,6.59,.697)
     block(rough,a,.656,z,.816,1.065,.814)
     for(let j=0;j<4;j++)block(brown,a,1.32+j*.264,z,.722,.074,.708)
    }
   }
 }
 for(const z of [-6.948,3.998]){
  block(brick,X,4.473,z,4.43,4.997,.262)
  block(brick,X,18.24,z,4.321,3.513,.254)
 }

 for(let k=-5;k<=7;k++)block(white,k*5.1,.166,.003,2.31,.012,.097)
 for(const x of [11.55,16.6]){
  rod(black,[x,.16,3.68],[x,5.46,3.68],.09,.052)
  for(const d of [-1,0,1]){
   rod(black,[x,4.64,3.68],[x+d*.49,5.084,3.68],.036)
   ball(lit,x+d*.49,5.22+(d===0?.42:0),3.68,.166,.212,.166)
  }
 }
 block(black,11.55,2.623,3.68,.125,1.76,.857)
 block(brown,0,.137,4.465,20,.031,1.53)
 end()
 const lattice=mat('LatticeGrass',0xa3ac86,{map:canvas(384,384,(g,w)=>{
   g.fillStyle='#75874d';g.fillRect(0,0,w,w)
   for(let i=0;i<6;i++)for(let j=0;j<6;j++){
    g.strokeStyle=['#d4d2c5','#bcbdb6','#d3cfc0'][(i+j*2)%3]
    g.lineWidth=17;g.strokeRect(i*64,j*64,64,64)
   }
 })})
 lattice.userData.tile=[1.75,1.75]
 start('pic206','1B 河畔 · 林下停车区',369.5,404.97,-.029,-.999,[1.5,8.09,-2,-6,1.62,-.1])
 for(let j=-3;j<=3;j++){
  block(lattice,3*j,.124,-2.74,2.936,.086,9.768)
  for(const x of [3*j-.723,3*j+.723])block(rough,x,.259,-6.165,.526,.185,.199)
 }
 end()
 // A striped crossing before the existing north bridge ramp. Local forward follows the bridge.
 start('pic210','行政楼 · 桥北斑马线',420.98,522.46,.1565,-.98768,[.13,11,0,-9,1.32,-.072])
 for(let j=-5;j<=5;j++)block(white,j*.578,.165,0,.309,.012,3.51)
 for(const s of [-1,1]){
   block(white,s*3.09,.166,-.82,.094,.015,9.67)
   rod(black,[s*4.241,.11,-2.1],[s*4.241,7.05,-2.1],.094,.048)
   rod(black,[s*4.241,6.34,-2.1],[s*3.111,6.875,-2.1],.048)
   block(lit,s*2.89,6.858,-2.1,.782,.108,.246)
   for(const t of [-1,1]){
    block(red,s*4.241+t*.428,4.339,-2.111,.724,1.682,.035)
    for(let j=0;j<3;j++) block(gold,s*4.241+t*.428,3.671+j*.067,-2.082,.636,.017,.019)
   }
 }
 end()
 // ============================================================================
 // 04060 (师生综合服务中心) — 1:1 aerial & IMG_4680 reconstruction:
 //   1) Continuous ~110m 2-storey flat-roofed white arched colonnade along the entire curved south plaza edge
 //   2) Recessed central 3-storey maroon hip-roofed main hall with high clerestory window band
 //   3) Northeast L-shaped 2-storey white arched colonnade wing
 //   4) Monumental square east gatehouse pavilion with maroon hipped pyramidal roof & 4-way ground arches
 //   5) 5-bay 2-storey white arched colonnade bridge linking east gatehouse directly into 04003 west entrance
 // ============================================================================
 {
  const grooveMat=mat('StoneGroove',0x7c786e,{roughness:.88})
  const trimStone=mat('ArchTrimStone',0xf5f2e9,{roughness:.74})
  const maroonRoof=mat('ServiceMaroonRoof',0x7d2d37,{roughness:.64,metalness:.06})
  const ridgeCap=mat('ServiceRidge',0xd2ccc0,{roughness:.76})

  // Helper: 4-slope pitched hip roof built from a clean tapered frustum geometry (local XZ centered at cx,cz)
  function hipRoof(cx,yBase,cz,w,d,h,rotY=0){
   const rLen=Math.max(.35,Math.abs(w-d)*0.82)
   const rw=w>=d?rLen*.5:.18, rd=d>w?rLen*.5:.18
   const hw=w*.5, hd=d*.5
   const v=[
    -hw,0,-hd,  hw,0,-hd,  hw,0,hd,  -hw,0,hd,
    -rw,h,-rd,  rw,h,-rd,  rw,h,rd,  -rw,h,rd
   ]
   const idx=[
    0,5,1, 0,4,5,  1,6,2, 1,5,6,  2,7,3, 2,6,7,  3,4,0, 3,7,4,
    4,6,5, 4,7,6
   ]
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(v,3))
   g.setIndex(idx)
   const ng=g.toNonIndexed()
   ng.computeVertexNormals()
   // Deep recessed eave soffit shadow lip beneath the pitched overhang
   block(ash,cx,yBase-.09,cz,w-.15,.18,d-.15,0,[0,rotY,0])
   add(maroonRoof,ng,cx,yBase,cz,[0,rotY,0])
   // Ridge cap
   block(ridgeCap,cx,yBase+h+.07,cz,w>=d?rLen+.35:.26,.14,d>w?rLen+.35:.26,0,[0,rotY,0])
  }

  // Helper: reusable IMG_4680 monumental 2-storey white stone arched colonnade segment
  // Places a segment between world (ax,az) -> (bx,bz). Local +Z faces outward (right-hand normal = (-uz, ux)).
  function buildArcadeSegment(ax,az,bx,bz,bays,opts={}){
   const dx=bx-ax, dz=bz-az, L=Math.hypot(dx,dz)
   const ux=dx/L, uz=dz/L, nx=-uz, nz=ux
   const mx=(ax+bx)*.5, mz=(az+bz)*.5
   const half=L*.5, step=L/bays
   const deckTop=.66, eaveTop=8.85, frontZ=opts.frontZ??2.65, backZ=opts.backZ??-2.65
   const wDeck=(frontZ-backZ)+1.45
   // Transform helper from local (lx, ly, lz) into current group space via nested Three.Group
   const seg=new T.Group()
   seg.position.set(mx,0,mz)
   seg.rotation.y=Math.atan2(nx,nz)
   // Local helpers writing directly into seg so every geometry matches secondSurvey's exact materials
   const put=(m,geo,x,y,z,rot)=>{
    const o=new T.Mesh(geo,m)
    o.position.set(x,y,z)
    if(rot)o.rotation.set(...rot)
    seg.add(o)
   }
   const box=(m,x,y,z,w,h,d,rot)=>put(m,new T.BoxGeometry(w,h,d),x,y,z,rot)
   const segArch=(x,z,w,spring,rise,top,d,m)=>{
    const sh=new T.Shape()
    sh.moveTo(-w/2,top);sh.lineTo(-w/2,spring)
    sh.quadraticCurveTo(0,spring+2*rise,w/2,spring)
    sh.lineTo(w/2,top);sh.closePath()
    put(m,new T.ExtrudeGeometry(sh,{curveSegments:20,depth:d,bevelEnabled:false}),x,0,z-d)
   }

   // Continuous elevated granite walkway deck (y top = 0.66m) extending cleanly to stair line
   const frontEdge=opts.frontStairs?frontZ+.86:frontZ+.55
   const rearEdge=backZ-.55
   box(pave,0,deckTop*.5,(frontEdge+rearEdge)*.5,L+1.35,deckTop,frontEdge-rearEdge)
   for(const s of [-1,1])box(red,0,deckTop+.005,s*1.52,L+.7,.01,.24)

   // Continuous flat white roof slab, double cornice overhang, crisp parapet & dark slatted soffit
   const roofW=(frontZ-backZ)+2.1
   box(shell,0,eaveTop+.18,0,L+1.45,.46,roofW)
   box(trimStone,0,eaveTop+.46,0,L+1.72,.16,roofW+.36)
   box(trimStone,0,eaveTop+.76,frontZ+.82,L+1.5,.46,.32)
   box(trimStone,0,eaveTop+.76,backZ-.82,L+1.5,.46,.32)
   box(dark,0,8.30,0,L+.8,.16,frontZ-backZ+.4)
   for(let z=backZ+.2;z<=frontZ-.2;z+=.28)box(ash,0,8.18,z,L+.5,.06,.09)

   // Recessed warm LED strips along gallery ceiling
   for(let i=0;i<bays;i++){
    const cx=-half+(i+.5)*step
    for(const s of [-1,1]){
     box(black,cx,8.14,s*.95,2.1,.05,.18)
     box(lit,cx,8.105,s*.95,1.95,.032,.12)
    }
   }

   // Rusticated stone piers with horizontal block cladding joints (IMG_4680)
   const iStart=opts.skipStartPier?1:0
   const iEnd=opts.skipEndPier?bays-1:bays
   for(let i=iStart;i<=iEnd;i++){
    const x=-half+i*step
    // Front (+Z plaza-facing) monumental rusticated pier
    box(rough,x,.48,frontZ,1.18,.96,1.56)
    box(trimStone,x,1.00,frontZ,1.22,.10,1.60)
    box(shell,x,4.88,frontZ,.96,7.68,1.38)
    for(let j=0;j<11;j++)box(grooveMat,x,1.44+j*.62,frontZ,.99,.034,1.41)
    box(trimStone,x,8.64,frontZ,1.12,.16,1.50)

    // Rear (-Z) structural pier
    if(!opts.solidBack){
     box(rough,x,.48,backZ,1.00,.96,1.16)
     box(shell,x,4.88,backZ,.84,7.68,1.00)
     for(let j=0;j<11;j++)box(grooveMat,x,1.44+j*.62,backZ,.87,.032,1.03)
     box(trimStone,x,8.64,backZ,.96,.16,1.12)
    }
   }

   // Segmental stone arches + raised architrave moldings on every bay
   for(let i=0;i<bays;i++){
    const cx=-half+(i+.5)*step
    const span=step-.92
    const spring=6.02, rise=.84, top=8.65
    // Front stone arch spandrel & raised curved architrave
    segArch(cx,frontZ+.48,span,spring,rise,top,.96,shell)
    const segs=16
    for(let k=0;k<segs;k++){
     const t0=k/segs, t1=(k+1)/segs
     const x0=(t0-.5)*span, x1=(t1-.5)*span
     const y0=spring+4*rise*t0*(1-t0), y1=spring+4*rise*t1*(1-t1)
     const xm=(x0+x1)*.5, ym=(y0+y1)*.5
     box(trimStone,cx+xm,ym+.08,frontZ+.55,Math.hypot(x1-x0,y1-y0)+.04,.19,.14,[0,0,Math.atan2(y1-y0,x1-x0)])
    }
    box(grooveMat,cx,8.24,frontZ+.50,step,.04,.08)
    box(trimStone,cx,8.74,frontZ+.58,step+.04,.16,.24)

    // Rear facade treatment: open arches, 2F glazed gallery, or recessed building wall with breezeway bays
    const isBreezeway=opts.breezewayBays?.includes(i)
    if(!opts.solidBack){
     segArch(cx,backZ+.42,span+.10,6.12,.72,top,.84,shell)
     if(opts.upperGlass || (opts.backedBays?.includes(i) && !isBreezeway)){
      // Thick stone 2F floor beam + 2F vertical mullions/windows (IMG_4680 depth)
      box(shell,cx,4.42,backZ+.05,span+.40,.58,1.02)
      box(trimStone,cx,4.74,backZ+.16,span+.22,.14,.76)
      for(let wj=0;wj<4;wj++){
       const wx=cx-span*.46+(wj+.5)*(span*.92)/4
       box(glass,wx,6.42,backZ+.04,(span*.92)/4-.06,3.15,.08)
      }
      for(let wj=0;wj<=4;wj++)box(black,cx-span*.46+wj*(span*.92)/4,6.42,backZ+.09,.08,3.26,.10)
      for(const wy of [4.84,6.92,8.02])box(black,cx,wy,backZ+.09,span*.94,.08,.10)
     }
     if(opts.backedBays?.includes(i) && !isBreezeway){
      // Ground-floor recessed glazed doors & stone mullion piers behind the colonnade (matching IMG_4680)
      box(glass,cx,2.52,backZ-.08,span*.88,3.62,.08)
      for(const s of [-1,0,1])box(black,cx+s*span*.29,2.52,backZ-.02,.08,3.70,.12)
      box(black,cx,3.78,backZ-.02,span*.90,.09,.12)
     }
    }
   }

   // Full-length 4-step granite grand stairs on the plaza side (+Z)
   if(opts.frontStairs){
    for(let s=0;s<4;s++){
     const h=.136+(4-s)*.131, d=frontEdge+(s+.5)*.39
     box(grey,0,h*.5,d,L+.8,h,.40)
     box(seal,0,h-.038,d+.195,L+.8,.016,.014)
    }
   }
   // Optional rear exit steps at breezeway/crossing bays (-Z)
   if(opts.rearStepsAt){
    for(const [rx,rw] of opts.rearStepsAt){
     for(let s=0;s<4;s++){
      const h=.136+(4-s)*.131
      box(grey,rx,h*.5,rearEdge-(s+.5)*.39,rw,h,.40)
     }
    }
   }
   // Optional gentle end-of-walkway transition stairs (for connecting to grade / 04003 entrance y=0.24m)
   if(opts.endStairsEast){
    for(let s=0;s<4;s++){
     const h=.136+(4-s)*.131
     box(grey,half+.68+(s+.5)*.39,h*.5,0,.40,h,wDeck-.6)
    }
   }
   if(opts.endStairsWest){
    for(let s=0;s<4;s++){
     const h=.136+(4-s)*.131
     box(grey,-half-.68-(s+.5)*.39,h*.5,0,.40,h,wDeck-.6)
    }
   }
   return seg
  }

  // Group 1: pic221 — Entire 04060 Student Service Center complex (curved colonnade + 3F maroon main hall + NE wing + east gatehouse)
  start('pic221','师生综合服务中心 · 弧形拱廊与红顶主楼',0,0,0,1,[164,88,164,66,5.2,-.04])
  // Override station camera cleanly onto the central portico vista
  stations.pic221.eye=[162,4.2,92];stations.pic221.look=[152,6.2,64]
  stations.pic221.spawn=[162,0.2,86];stations.pic221.pin=[152,5.5,64]

  // A. Continuous ~110m curved south plaza-facing 2-storey white arched colonnade (West -> Center -> East-Center)
  // West curved wing (x=82 -> 106, 4 bays, open both sides, flat white roof)
  const segW=buildArcadeSegment(82.4,77.8,106.4,70.2,4,{frontStairs:true,endStairsWest:true,upperGlass:false})
  // Central curved hall front (x=106.4 -> 163.5, 10 bays: bays 0..7 backed by main hall, bays 8..9 open breezeway!)
  const segM=buildArcadeSegment(106.4,70.2,163.5,67.0,10,{
   frontStairs:true,skipStartPier:true,
   backedBays:[0,1,2,3,4,5,6,7],
   breezewayBays:[8,9],
   rearStepsAt:[[20.5,11.5]]
  })
  // East-center curved link (x=163.5 -> 190.2, 5 bays: bay 0 continues open breezeway, all bays open-backed flat white roof)
  const segE=buildArcadeSegment(163.5,67.0,190.2,71.6,5,{
   frontStairs:true,skipStartPier:true,skipEndPier:true,
   rearStepsAt:[[-8.0,9.5]]
  })
  // Northeast L-shaped 2-storey white arched colonnade wing (matches right-rear white wing in aerial screenshot)
  const segNE1=buildArcadeSegment(167.2,63.2,168.4,36.6,5,{frontZ:2.4,backZ:-2.4,frontStairs:false})
  const segNE2=buildArcadeSegment(168.4,36.6,156.6,20.8,3,{frontZ:2.4,backZ:-2.4,skipStartPier:true,endStairsEast:true})
  function mountSeg(seg){
   seg.updateMatrixWorld(true)
   for(const child of [...seg.children]){
    child.updateMatrixWorld(true)
    const g=child.geometry.clone()
    g.applyMatrix4(child.matrixWorld)
    add(child.material,g,0,0,0)
   }
  }
  mountSeg(segW);mountSeg(segM);mountSeg(segE);mountSeg(segNE1);mountSeg(segNE2)

  // Seamless corner plinth & roof fill patches at the curve bends (rotated to align cleanly with wing angles)
  for(const [bx,bz,ry] of [[106.4,70.2,.18],[163.5,67.0,-.05],[168.4,36.6,-.35]]){
   block(pave,bx,.33,bz,6.4,.66,6.4,0,[0,ry,0])
   block(shell,bx,9.03,bz,6.9,.46,6.9,0,[0,ry,0])
   block(trimStone,bx,9.31,bz,7.1,.16,7.1,0,[0,ry,0])
  }

  // B. Central 3-storey Maroon-Roofed Main Hall directly behind segM (x=101..155, z=47.5..64.0)
  {
   const hx=129.5, hz=55.8, hw=54.0, hd=16.0, rotY=.055
   const hall=new T.Group()
   hall.position.set(hx,0,hz)
   hall.rotation.y=rotY
   const hput=(m,geo,x,y,z,rot)=>{const o=new T.Mesh(geo,m);o.position.set(x,y,z);if(rot)o.rotation.set(...rot);hall.add(o)}
   const hbox=(m,x,y,z,w,h,d,rot)=>hput(m,new T.BoxGeometry(w,h,d),x,y,z,rot)
   // Ground plinth & 1F-2F main body (y=0..8.85m)
   hbox(rough,0,.33,0,hw+.4,.66,hd+.4)
   hbox(shell,0,4.75,0,hw,8.20,hd)
   // North & side 1F/2F office windows
   for(let i=-6;i<=6;i++){
    const wx=i*3.9
    for(const wy of [2.55,6.45]){
     hbox(glass,wx,wy,-hd*.5-.04,2.55,2.35,.08)
     hbox(black,wx,wy,-hd*.5-.07,2.62,.08,.10)
     hbox(trimStone,wx,wy-1.22,-hd*.5-.10,2.75,.12,.22)
    }
   }
   // 3F White Clerestory Upper Band (y=8.85..11.85m) rising proudly above the flat white colonnade!
   hbox(shell,0,10.35,0,hw-.6,3.05,hd-.8)
   hbox(trimStone,0,8.98,0,hw+.2,.24,hd+.2)
   hbox(trimStone,0,11.92,0,hw+.55,.28,hd+.55)
   // Signature row of evenly spaced clerestory square windows along south & north faces (exact match to video!)
   for(let i=-7;i<=7;i++){
    const wx=i*3.35
    for(const s of [-1,1]){
     hbox(glass,wx,10.42,s*(hd*.5-.36),2.05,1.42,.10)
     hbox(black,wx,10.42,s*(hd*.5-.32),.07,1.46,.12)
     hbox(trimStone,wx,9.66,s*(hd*.5-.30),2.22,.12,.22)
    }
   }
   for(const s of [-1,1]){
    for(const wz of [-4.2,0,4.2])hbox(glass,s*(hw*.5-.26),10.42,wz,.10,1.42,2.2)
   }
   mountSeg(hall)
   // Signature Maroon 4-slope pitched hip roof (y=12.02..15.45m)
   hipRoof(hx,12.02,hz,hw+1.3,hd+1.3,3.45,rotY)
  }

  // C. Monumental East Square Gatehouse Pavilion with Maroon Pyramidal Roof (center = 195.2, 72.3)
  {
   const gx=195.2, gz=72.3, gs=10.2, rotY=-.13
   const gate=new T.Group()
   gate.position.set(gx,0,gz)
   gate.rotation.y=rotY
   const gput=(m,geo,x,y,z,rot)=>{const o=new T.Mesh(geo,m);o.position.set(x,y,z);if(rot)o.rotation.set(...rot);gate.add(o)}
   const gbox=(m,x,y,z,w,h,d,rot)=>gput(m,new T.BoxGeometry(w,h,d),x,y,z,rot)
   const gArch=(x,z,w,spring,rise,top,d,rotY0)=>{
    const sh=new T.Shape()
    sh.moveTo(-w/2,top);sh.lineTo(-w/2,spring)
    sh.quadraticCurveTo(0,spring+2*rise,w/2,spring)
    sh.lineTo(w/2,top);sh.closePath()
    const g=new T.ExtrudeGeometry(sh,{curveSegments:20,depth:d,bevelEnabled:false})
    g.translate(0,0,-d*.5)
    gput(shell,g,x,0,z,[0,rotY0,0])
   }
   // Continuous granite floor deck (y=0.66m) + 4-way ground steps on south & north faces
   gbox(pave,0,.33,0,gs+1.2,.66,gs+1.2)
   for(const s of [-1,1]){
    for(let k=0;k<4;k++){
     const h=.136+(4-k)*.131
     gbox(grey,0,h*.5,s*(gs*.5+.6+(k+.5)*.39),gs-.8,h,.40)
    }
   }
   // Four massive rusticated corner piers (4-way open ground portal!)
   const off=gs*.5-.75
   for(const sx of [-1,1])for(const sz of [-1,1]){
    gbox(rough,sx*off,.48,sz*off,1.72,.96,1.72)
    gbox(trimStone,sx*off,1.00,sz*off,1.76,.10,1.76)
    gbox(shell,sx*off,4.90,sz*off,1.46,7.72,1.46)
    for(let j=0;j<11;j++)gbox(grooveMat,sx*off,1.44+j*.62,sz*off,1.49,.036,1.49)
    gbox(trimStone,sx*off,8.66,sz*off,1.62,.16,1.62)
   }
   // Four-sided monumental stone arches (East/West link colonnades, South/North open portal!)
   const span=gs-2.9
   for(const [ax,az,ry] of [[0,off,0],[0,-off,0],[off,0,Math.PI/2],[-off,0,Math.PI/2]]){
    gArch(ax,az,span,6.05,.86,8.72,1.26,ry)
   }
   // Dark slatted ceiling inside gatehouse + warm downlights
   gbox(dark,0,8.30,0,gs-1.2,.18,gs-1.2)
   for(let z=-3.6;z<=3.6;z+=.32)gbox(ash,0,8.18,z,gs-1.6,.06,.09)
   for(const lx of [-2.0,2.0])gbox(lit,lx,8.10,0,2.2,.04,.24)
   // Upper pavilion attic storey (y=8.72..10.68m) with wrap-around row of small clerestory windows
   gbox(shell,0,9.72,0,gs-.2,1.96,gs-.2)
   gbox(trimStone,0,8.82,0,gs+.55,.22,gs+.55)
   gbox(trimStone,0,10.72,0,gs+.80,.28,gs+.80)
   for(let k=-2;k<=2;k++){
    const u=k*1.32
    for(const s of [-1,1]){
     gbox(glass,u,9.76,s*(gs*.5-.06),.82,.82,.10)
     gbox(glass,s*(gs*.5-.06),9.76,u,.10,.82,.82)
    }
   }
   mountSeg(gate)
   // Signature Maroon Pyramidal Hip Roof atop East Gatehouse (exact match to bottom-right of video screenshot!)
   hipRoof(gx,10.82,gz,gs+1.2,gs+1.2,3.15,rotY)
  }

  // Plaza column lamps along the curved forecourt (IMG_4680)
  for(const [lx,lz] of [[118,76.8],[146,74.2],[174,75.2],[195,81.2]]){
   block(rough,lx,.18,lz,.36,.36,.36)
   rod(trimStone,[lx,.36,lz],[lx,4.25,lz],.12,.085)
   block(trimStone,lx,4.35,lz,.28,.16,.28)
   block(lit,lx,4.64,lz,.22,.42,.22)
   block(ash,lx,4.90,lz,.30,.10,.30)
  }
  end()

  // Group 2: infoLink — 5-Bay 2-Storey White Flat-Roofed Arched Colonnade Bridge
  // connecting East Gatehouse (200.2, 71.7) directly & seamlessly into Teaching Bldg 3 West Entrance (227.4, 68.1)!
  {
   start('infoLink','师生综合服务中心 · 三号楼五跨拱券连廊',0,0,0,1)
   const linkSeg=buildArcadeSegment(200.2,71.7,225.2,68.4,5,{
    frontStairs:true,skipStartPier:true,skipEndPier:true,upperGlass:false,
    rearStepsAt:[[0,10.2]],
    endStairsEast:true
   })
   mountSeg(linkSeg)
   // Seamless covered porch threshold wrapping right up to 04003 west entrance (228.01, 67.93)
   // leaving the full 3.4m doorway wide open with zero blocking piers!
   const [ex,ez]=[226.7,68.2]
   const ang=Math.atan2(68.4-71.7,225.2-200.2)
   const join=new T.Group()
   join.position.set(ex,0,ez)
   join.rotation.y=-ang
   const jbox=(m,x,y,z,w,h,d)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);join.add(o)}
   // Flat white roof canopy bridging the last 2.8m straight into Teaching Bldg 3 facade
   jbox(shell,0,9.03,0,3.8,.46,7.4)
   jbox(trimStone,0,9.31,0,4.0,.16,7.7)
   jbox(dark,0,8.30,0,3.6,.16,5.8)
   // Flanking tie piers neatly outside the 3.4m doorway (at z = +-2.75m)
   for(const s of [-1,1]){
    jbox(rough,1.1,.42,s*2.75,.92,.84,1.05)
    jbox(shell,1.1,4.88,s*2.75,.78,7.68,.92)
   }
   mountSeg(join)
   end()
  }
 }
 start('pic222','旧图书馆 · 黄砖门廊',53.57,31.41,-.83,.557,[.2,18.88,0,.7,4.102,.079])
 block(tile,0,6.316,1.637,16.427,4.043,3.325)
 block(white,0,8.48,1.523,16.71,.327,3.78)
 for(const s of [-1,1]){
   block(tile,6.914*s,2.508,1.581,2.617,4.184,3.488)
   for(const y of [1.31,1.665,2.023])block(brown,6.914*s,y,3.351,2.625,.095,.076)
   block(shell,8.064*s,4.23,-2.18,.425,8.21,4.803)
 }
 for(let i=-8;i<=8;i++)block(ash,i*.593,7.306,3.327,.121,.807,.064)
 windowWall(0,.79,.531,11.07,3.513,8,false,rail)
 badge('Legacy',0,5.476,3.374,5.11,1.6,lettering('图 书 馆','#124592'))
 stairs(0,3.32,16.552,5,.142)
 block(grey,0,.412,1.611,16.114,.742,3.383)
 railings(-6.45,.815,3.145,2.86);lampRow(4.241,1.529,9.8,4)
 end()
 start('pic225','新馆 · 博学广场拱顶',...lib(-10.5,17.92),.559193,.829038,[1,22.6,0,-4,7,.14])
 // 12.02 m spring line and 1.525 m rise follow the old portal mesh.
 for(let i=0;i<36;i++){
   const u=(i+.5)/36
   const x=-11.58+23.16*u,y=12.02+6.1*u*(1-u),theta=Math.atan(6.1*(1-2*u)/23.16)
   block(basalt,x,y-.091,-1.424,.673/Math.cos(theta),.111,2.922,0,[0,0,theta])
   block(amber,x,y-.153,-.17,.644/Math.cos(theta),.061,.07,0,[0,0,theta])
 }
 for(const s of [-1,1]){
   for(const j of [0,1,2]){
    const z=-6-j*8.3
    bike(s*8.866,z,1.19*s)
    bike(s*8.866,z-1.08,1.11*s)
   }
   for(let i=0;i<6;i++)ball(rough,s*(13.202+1.398*i),.379,3,.326,.36,.326)
 }
 // Recessed lighting kept outside the central skylight.
 for(let j=0;j<4;j++)lampRow(13.395,-5.42-j*5.87,18.24,6,.336)
 end()
 for(const side of [-1,1]){
  const east=side===1
  start(east?'pic227':'pic226',east?'新馆东区 · 门厅':'新馆西区 · 门厅',...lib(east?12.48:-33.45,47.75),-.829038*side,.559193*side,[.51,23.02,0,.6,4.862,.085])
  stations[east?'pic227':'pic226'].building='04063'
  // The public door remains clear for 5.3 m. Both vestibules face the square.
  for(const s of [-1,1]){
    windowWall(s*6.96,.236,.582,8.345,4.002,6,false)
    block(shell,s*11.414,4.473,4.96,1.315,8.48,9.968)
    block(shell,s*10.469,4.481,9.42,1.11,8.543,1.417)
    block(rough,s*10.47,.531,9.47,1.14,.635,1.451)
    block(black,s*2.793,1.762,.747,.072,3.082,.177)
    bike(s*8.877,8.53,.88*s)
    bike(s*8.877,7.32,.93*s)
  }
  block(black,0,4.319,.603,22.52,.215,.255)
  block(dark,0,4.419,5.36,21.16,.152,10.91)
  for(let j=-33;j<=33;j++)block(ash,j*.313,4.311,5.355,.098,.078,10.91)
  for(let i=0;i<3;i++)lampRow(4.224,1.844+i*3.483,20.48,5,.349)
  windowWall(0,4.71,11.832,21.76,4.113,16,false)
  // Lit reveals at each entrance. Leave the centre of the passage clear.
  for(const t of [-1,1]){
    block(rail,2.616*t,1.669,.945,.091,2.83,.085)
    for(let k=0;k<3;k++)block(cold,2.616*t,1.03+k*.77,1.002,.06,.511,.041)
    block(shell,10.617*t,4.572,10.931,1.324,8.81,1.992)
  }
  lampRow(4.26,10.667,17.562,5,.171)
  if(east){
   block(dark,0,6.291,12.041,8.521,2.83,.17)
   badge('GlowScreen',0,6.291,12.146,8.326,2.63,(g,w,H)=>{
     const a=g.createLinearGradient(0,0,w,H);a.addColorStop(0,'#15386b');a.addColorStop(.56,'#328aa4');a.addColorStop(1,'#eddfc8')
     g.fillStyle=a;g.fillRect(0,0,w,H)
     g.fillStyle='#ffffffa9'
     for(let i=0;i<15;i++)g.fillRect(w*.7+i*18,H*.22,11,H*.55)
     g.font='bold 87px KaiTi,serif';g.fillText('东 区 · 大 厅',78,H*.56)
     g.font='25px Arial';g.fillText('EAST  LOBBY',89,H*.764)
   })
  }
  for(let i=0;i<4;i++)block(rail,0,.231,2.373+i*2.76,20.78,.007,.047)
  for(const s of [-1,1])block(rail,s*2.344,.233,5.893,.042,.008,10.556)
  end()
 }
 // 3 dining halls, separately aligned to the door axes of their as-built meshes.
 for(const [id,code,title,dist] of [['04044','pic235','松园 · 露台',20],['04045','pic233','篁园 · 大堂',23],['04046','pic229','梅园 · 沿街商铺',23]]){
  dorm(id,code,[id==='04046'?4:id==='04045'?-1.854:-2,dist,0,1,5.495,.097])
  stations[code].name=title
  const song=id==='04044',huang=id==='04045',w=song?20:huang?18:26
  for(let j=0;j<3;j++)lampRow(3.668+j*3.91,-.84,w,song?6:8,.4)
  for(let i=-3;i<=3;i++)bike(i*1.433+(song?7:huang?-9:5),5.29+Math.sin(i)*.22,1.979-.17*Math.sin(i*3))
  if(song){
   railings(0,8.153,.51,22.36)
   railings(-5.53,4.192,.471,10.36)
   for(let k=-1;k<=1;k++){
    const x=k*3.66-5.41
    rod(gold,[x,3.24,.33],[x,3.67,.33],.016)
    ball(scarlet,x,2.979,.33,.315,.342,.315)
    for(const y of [2.695,3.26])rod(gold,[x,y,.33],[x,y+.069,.33],.14)
    rod(gold,[x,2.488,.33],[x,2.7,.33],.029)
   }
   panel('Songyuan',-5.47,4.44,1.059,6.86,1.12,'松 园 餐 厅','#fff8df','#1e242d')
   panel('SongUpper',1.516,9.126,-.63,7.27,.868,'万 鱼 缘','#ffe396','#91492b',.62)
   for(let j=-5;j<=5;j++)block(amber,j*1.954,11.601,.785,.266,.064,.303)
  }else if(huang){
   for(const s of [-1,1])block(amber,9.371*s,4.682,1.206,.067,7.36,.137)
   for(const y of [4.294,8.706])block(amber,0,y,1.334,18.671,.073,.061)
   panel('Huang',-3.578,4.951,1.136,9.408,1.221,'篁 园 餐 厅','#fffada','#40372b',.65)
   panel('HuangEN',-3.578,4.158,1.387,7.57,.281,'HUANGYUAN CANTEEN','#ffefd6','#603d29')
   panel('HuangMenu',4.716,4.721,1.121,7.021,.827,'篁 园','#fff0d6','#493831',.61)
   for(const s of [-1,1]){
    const x=14.181*s
    rod(seal,[x,.14,3.31],[x+.26*s,10.381,3.22],.264,.19)
    for(let i=0;i<12;i++){
     const a=i*Math.PI/6
     for(let k=0;k<4;k++){
       const t=k*.916
       const p=t=>[x+s*.26+Math.cos(a)*t,10.381+(.91+.23*Math.cos(i*7))*t-.366*t*t,3.22+Math.sin(a)*t]
       rod(leaf,p(t),p(t+.918),.206,.169,6)
       const l=p(t+.48)
       ball(leaf,...l,.308,.136,.926,[0,Math.PI/2-a,-.6+.367*t,'YXZ'])
     }
    }
   }
  }else{
   panel('Mei',-.296,8.287,.806,14.01,1.069,'梅     园     餐     厅','#638cff','#d5ceb9',.77)
   panel('Market',-5.33,3.156,.813,5.99,.552,'超  市  入  口','#ffffdb','#45954e',.63)
   panel('Bank',1.11,3.156,.813,6.02,.552,'中国移动','#f1fbff','#276eaa')
   panel('Food',7.55,3.156,.813,6.01,.552,'风 味 小 吃','#fff0c9','#773728')
   for(let i=-1;i<2;i++)block(lit,-11.958+i*2.21,4.118,.596,1.348,.055,.054)
   for(let i=0;i<9;i++)block(amber,-9.087,4.111-i*.45,.968+i*.91,.072,.045,.863,0,[.453,0,0])
   railings(2.49,4.086,.428,21.78)
   for(let k=-1;k<=1;k++)add(lit,new T.TorusGeometry(.74,.056,6,32),k*4.31,7.332,-.657,[Math.PI/2,0,0])
  }
  end()
 }
 start('pic231','三创 · 玻璃入口',155.82,-194.03,.548,.836,[1.3,14,0,1,4.34,.068])
 block(dark,0,4.876,.883,14.893,.922,2.56)
 panel('Chuang',0,4.897,2.213,14.6,.81,'三 创 学 院','#ffab64','#341e1b')
 windowWall(0,.308,.49,13.34,3.972,10)
 windowWall(0,5.39,.431,13.25,5.878,10)
 for(const s of [-1,1]){
   block(shell,3.83*s,2.351,1.519,.952,4.383,.961)
   for(let i=0;i<3;i++)block(cold,3.83*s,2.772-i*.692,2.02,.783,.63,.07)
 }
 lampRow(4.348,1.48,12,6)
 end()
 // Keep bank front offset from the gated residence entrance.
 start('pic234','二区一号楼 · 临街服务点',279.17,-50.08,.0093,.99996,[-1.92,11,0,.48,2.2,.001])
 block(pave,0,.107,2.491,11.5,.097,7.33)
 block(shell,0,2.036,-.571,10.43,3.911,1.89)
 for(const s of [-1,1]){
   const x=s*2.521,m=s===-1?cold:scarlet
   block(white,x,3.58,.499,5.015,1.176,.526)
   panel('ATM'+(s+1),x,3.59,.786,4.83,1.009,s<0?'中国建设银行':'自 助 银 行',s<0?'#203d7c':'#ffedec',s<0?'#e3ebeb':'#8e2825',.504)
   windowWall(x,.158,.432,4.369,2.761,4)
   for(const f of [-1,1]){
    block(m,x+f*2.111,1.622,.671,.087,1.552,.101)
    rod(m,[x+f*2.111,2.397,.671],[x+f*1.642,2.87,.671],.044)
    rod(m,[x+f*2.111,.846,.671],[x+f*1.642,.313,.671],.044)
   }
   block(m,x,2.87,.671,3.284,.087,.091)
   bike(x,3.42,.672*s)
 }
 end()
 // Six basketball courts occupy the west court apron near Zhiyuan. Do not relocate a track from EXIF.
 start('pic238','致远片区 · 篮球场围网',-47.841,591.514,-.002,1,[8.91,13,0,0,2.15,-.018])
 const fence=mat('LatticeWire',0x32544a,{side:T.DoubleSide,alphaTest:.31,map:canvas(128,128,g=>{
  g.lineWidth=4.9;g.strokeStyle='#a8bbb4';g.beginPath()
  for(let i=-1;i<=1;i++){g.moveTo(i*128,0);g.lineTo(i*128+128,128);g.moveTo(i*128,0);g.lineTo(i*128-128,128)}
  g.stroke()
 })})
 fence.userData.tile=[.149,.149]
 for(let j=-12;j<=12;j++){
  const x=j*4.55
  rod(black,[x,.15,0],[x,4.32,0],.067)
  if(j===12||j===1||j===-7)continue
  block(black,x+2.275,4.29,0,4.55,.073,.061)
  add(fence,new T.PlaneGeometry(4.54,4.12),x+2.275,2.202,0)
  block(rough,x+2.275,.24,0,4.55,.216,.253)
 }
 for(let j=-2;j<=1;j++){
  const x=j*18.96+9.52
  rod(rail,[x,.18,-.919],[x,3.361,-.919],.096)
  rod(rail,[x,2.2,-.919],[x,3.28,-2.57],.072)
  block(white,x,3.375,-2.58,1.82,1.074,.073)
  block(red,x,3.276,-2.63,.571,.357,.031)
  block(white,x,3.276,-2.652,.487,.274,.021)
  add(red,new T.TorusGeometry(.223,.022,6,20),x,3.053,-2.882,[Math.PI/2,0,0])
 }
 badge('Banner',-3.1,3.127,.113,12.08,1.04,lettering('青 春 长 征 路','#ffde78','#b22929'))
 end()
 songyuan(h)
 zhiqiang(h)
 // Hotel. Wall follows the original concave curve d=0.0136*s*s.
 start('pic239','闽院酒店 · 迎宾门庭',455.2,826,.809017,-.587785,[4.76,27.944,0,5.48,6.64,.127])
 for(const x of [9.5,12.5,15.5,18.5]){
   const z=.0136*x*x+.315
   block(scarlet,x,3.651,z,.921,4.28,.093,0,[0,-Math.atan(.0272*x),0])
   for(let i=-1;i<=1;i++)block(oak,x,3.61+i*1.069,z+.067,.923,.049,.067,0,[0,-Math.atan(.0272*x),0])
 }
 for(const s of [-1,1]){
   const top=s===1?15.62:21.74
   const pt=t=>[s*14+t,top+.29-(Math.abs(t)/7>.18?1.04*(1-((Math.abs(t)/7-.69)/.51)**2):0),-2.727]
   for(let i=0;i<48;i++)rod(lit,pt(-7+i*14/48),pt(-7+(i+1)*14/48),.092,.092,6)
   for(const rad of [1.2,1.061,.82])add(gold,new T.TorusGeometry(rad,.064,6,8),s*14,top-1.66,-2.893)
   for(const k of [-1,1]){
    block(gold,s*14+.47*k,top-1.66,-2.83,.091,1.068,.072)
    block(gold,s*14,top-1.66+.47*k,-2.83,.98,.09,.072)
   }
 }
 for(let i=-12;i<=12;i++){
   const x=i*.385
   rod(ash,[x,6.643,8.937],[x,6.816,8.148],.097,.085,7)
   ball(amber,x,6.579,8.948,.059,.059,.048)
 }
 for(const s of [-1,1]){
  block(gold,s*3.745,2.897,8.232,.081,4.13,.081)
  for(let k=0;k<4;k++)block(oak,s*3.745,5.13+k*.25,8.239,1.23+k*.36,.13,.36)
 }
 lampRow(5.054,7.919,6.38,6)
 end()
}
