// Follow-up field notes. The two new groups each share local materials and a single draw per finish.
export function songyuan(h){
 const {T,start,end,block,add,badge,mat,canvas,stations,panes,bike,rail,glass,black,rough,pave,lit,white,red,rod}=h
 // #36 faces the east return of the dining hall. The visible doorway centre and
 // the depth of the display window remain estimates pending a straight-on view.
 start('pic302','一堂旁 · 六意超市',383.32,-52.73,1,0,[-1.68,8.89,.2,2.9,2.71,.018])
 const site=stations.pic302
 site.building='04044';site.alias='第一食堂 松园餐厅 便利店 六意 LIUYI 一区二'
 const navy=mat('ShopFascia',0x182333,{metalness:.23,roughness:.44})
 const aluminium=mat('ShopFrame',0x647675,{metalness:.37})
 const warm=mat('GlowShopCeiling',0xfff1ca)
 const inside=mat('ShopLining',0xd2c7aa)
 const tint=mat('StorefrontGlass',0x84bfc1,{transparent:true,opacity:.18,depthWrite:false,roughness:.12,metalness:.24})
 const bottle=[0xd84a34,0x485888,0xffeddb,0x629c4c,0xe8be5b,0xee8133].map((c,i)=>mat('ShelfPack'+i,c))
 const w=14.46
 block(pave,0,.087,2.834,w+.52,.246,5.23)
 block(inside,0,1.982,.566,w,3.594,.125)
 block(white,0,3.681,2.207,w,.29,3.286)
 for(const s of [-1,1]){
  block(white,s*7.116,1.91,1.699,.24,3.55,2.725)
  block(rough,s*7.115,.461,1.694,.254,.542,2.78)
  block(white,s*2.729,1.868,2.795,.389,3.44,.396)
  block(rough,s*2.729,.45,2.814,.429,.48,.414)
 }
 // Shallow returns and actual stock on shelves keep the view through the windows legible.
 for(let i=-3;i<=3;i++){
  const x=i*1.924
  block(aluminium,x- .89,1.33,.921,.055,2.22,.545)
  for(let k=0;k<5;k++){
   block(white,x,.41+.411*k,.943,1.9,.068,.589)
   for(let j=0;j<7;j++){
    const n=Math.abs(i*31+19*k+11*j),X=x+(j-3)*.248,Y=.451+k*.411,H=.213+.021*(n%6)
    block(bottle[(Math.floor(n/26)+j+k)%6],X,Y+H/2,1.045,.218,H,.291)
    block(bottle[2],X,Y+.101,1.195,.151,.058,.013)
    if(n%4===0)block(bottle[4],X,Y+H+.022,1.051,.117,.043,.132)
   }
  }
  for(const z of [1.48,2.578])block(warm,x,3.471,z,1.532,.063,.146)
 }
 for(let i=-5;i<=5;i++){
   if(i===0)continue
   const x=Math.sign(i)*(1.172+(Math.abs(i)-.5)*1.154)
   block(aluminium,x+Math.sign(x)*.569,1.616,2.924,.055,2.83,.079)
   block(tint,x,1.568,2.935,1.1,2.69,.022)
   block(aluminium,x,.348,2.927,1.164,.26,.083)
   block(rail,x,2.576,2.944,1.17,.063,.084)
 }
 for(const s of [-1,1]){
  block(aluminium,s*1.176,1.544,2.921,.091,2.73,.121)
  block(rail,s*1.332,1.398,3.03,.052,.79,.07)
  for(let j=0;j<4;j++){
   const x=s*(3.28+j*.952)
   block(aluminium,x,.769,2.297,.838,1.118,.719)
   block(lit,x,1.361,2.31,.89,.076,.751)
   block(navy,x,1.256,2.66,.759,.111,.045)
  }
 }
 block(white,0,3.134,2.948,w-.45,.716,.064)
 badge('ShopBlue',0,3.127,2.992,w-.54,.667,(g,W,H)=>{
  g.fillStyle='#426cac';g.fillRect(0,0,W,H);g.fillStyle='#d6ebfe';g.textAlign='center';g.textBaseline='middle'
  for(const x of [.19,.5,.81]){
    g.font='600 '+H*.62+'px Arial';g.fillText('LIUYI',x*W,H*.528)
  }
 })
 block(navy,0,4.109,3.39,w,1.006,1.246)
 badge('GlowLiuyi',0,4.103,4.021,w-.07,.868,(g,W,H)=>{
  g.fillStyle='#111c2d';g.fillRect(0,0,W,H)
  g.fillStyle='#f3f8ff';g.fillRect(16,H*.336,W*.35,H*.337);g.fillRect(W*.65-16,H*.336,W*.35,H*.337)
  g.textAlign='center';g.textBaseline='middle';g.font='bold '+Math.floor(H*.685)+'px "Microsoft YaHei",sans-serif'
  g.fillText('六意 LIUYI',W*.5,H*.533,W*.25)
 })
 block(lit,0,3.568,3.813,w-.18,.065,.118)
 // Two window rows, sunshade grilles and the outer screen below the top row.
 for(let j=0;j<2;j++){
  const y=6.125+3.538*j
  panes(0,y,2.379,w-.18,2.93,13,2,j?glass:mat('MarketWindow',0x446459))
  block(white,0,y+1.582,1.415,w,.266,2.684)
  for(const side of [-1,1]){
   block(white,side*(w/2-.05),y,1.249,.19,3.73,2.43)
   block(white,side*(w/2-1.325),y-1.391,2.51,2.56,.186,.244)
  }
 }
 for(let j=0;j<15;j++){
   const x=-7.11+j*1.014
   block(aluminium,x,8.241,2.853,.047,1.396,.59)
   for(let k=0;k<4;k++)block(aluminium,x+(k-1.5)*.212,8.231,3.114,.018,1.338,.024)
 }
 for(let i=0;i<10;i++)block(aluminium,0,7.57+i*.15,3.143,w,.024,.038)
 for(let j=0;j<4;j++)bike(-5.69+j*.963,5.565,-1.13+j*.084)
 for(let j=0;j<3;j++)bike(3.57+j*1.023,5.71,1.16-.083*j)
 // The opposite wall is the shallow central return of Lide 2. Align the
 // reveals with the existing seven floor slabs. Window counts are inferred.
 const {door:[X]}=h.meta.quarters['04015']
 const wall=h.surface('LideReturn',0xe0d5b4,8,13,.22,.092,false,9)
 const bay=(m,x,y,z,w,h,d)=>block(m,x,y,X-383.32-1.574-z,w,h,d)
 bay(wall,0,12.461,0,6.07,17.991,.29)
 for(const sign of [-1,1]){
  bay(white,sign*2.851,12.475,.195,.214,18.013,.174)
  bay(rough,sign*2.85,2.009,.195,.212,2.922,.153)
  bay(white,sign*2.84,2.054,.268,.122,2.943,.047)
 }
 const wallGlass=mat('ReturnWindow',0x314758,{roughness:.245,metalness:.19})
 for(let i=0;i<6;i++){
  const base=3.463+3.007*i
  bay(white,0,base+.116,.224,6.215,.21,.236)
  bay(rough,0,base+.239,.194,5.638,.038,.121)
  bay(black,0,base+1.64,.167,3.806,1.856,.067)
  for(let k=-2;k<=2;k++){
   bay(wallGlass,k*.728,base+1.636,.221,.699,1.676,.049)
   bay(aluminium,k*.728+.355,base+1.64,.27,.041,1.742,.059)
  }
  for(const d of [.78,1.968,2.49])bay(white,0,base+d,.279,3.733,.067,.08)
  bay(white,0,base+.704,.281,3.987,.079,.297)
  bay(white,0,base+2.603,.352,3.98,.119,.463)
 }
 bay(white,0,21.491,.182,6.297,.197,.331)
 // Narrow splayed end walls flank the raised centre. Keep them blind until
 // a survey shows openings, and follow the mapped bends with separate panels.
 const returnTile=h.surface('ReturnTile',0xe3d9c7,9,22,.183,.079,false,18)
 for(const face of [
   [[400.86,-42.357],[402.002,-45.973],[402.652,-49.292],[399.622,-49.656]],
   [[399.558,-55.778],[402.395,-56.152],[401.506,-60.759],[400.717,-62.645]]
 ]){
  for(let i=1;i<face.length;i++){
   const [x,z]=face[i-1],[a,b]=face[i],length=Math.hypot(a-x,b-z)
   const rot=[0,Math.atan2(x-a,z-b),0],u=-(z+b)*.5-52.73,v=(x+a)*.5-383.32
   function band(m,y,height,depth){
    block(m,u,y,v-.044,length+.012,height,depth,0,rot)
   }
   band(returnTile,11.043,20.838,.168)
   band(rough,.365,.565,.212)
   for(let j=0;j<7;j++){
    band(white,3.44+j*2.996,.112,.241)
    band(rough,3.356+j*2.996,.033,.204)
   }
  }
 }
 for(const [x,z]of [[400.77,-42.29],[400.62,-62.647]]){
  const u=-z-52.73,v=x-383.32
  rod(rail,[u,.24,v],[u,21.36,v],.074)
  for(let i=0;i<7;i++)block(rough,u,1.661+i*2.975,v,.184,.071,.187)
 }
 // Flush strip across the narrow pavement in front of the hall.
 block(pave,0,.103,15.837,13.285,.145,1.335)
 for(const side of [-1,1])block(rough,side*4.91,.148,15.09,3.311,.077,.141)
 end()
}

// Boundaries in metres, measured from Campus_SportsCourts, not from the track oval.
// Keep a lane to the south pool and separate the four groups to the north.
export function zhiqiang(h){
 const {T,start,end,stations,rod,add,mat,canvas,block,rough,white,red,rail}=h
 const pole=mat('CourtFrame',0x165842,{roughness:.55,metalness:.18})
 const wire=mat('CourtNet',0x267354,{side:T.DoubleSide,roughness:.78,alphaTest:.22,map:canvas(128,128,g=>{
  g.lineWidth=5.8;g.strokeStyle='#fff';g.beginPath()
  for(let j=-1;j<=1;j++){
    g.moveTo(128*j,0);g.lineTo(128*j+128,128)
    g.moveTo(128*j,0);g.lineTo(128*j-128,128)
  }
  g.stroke()
 })})
 wire.userData.tile=[.14,.17]
 function edge(x,z,X,Z,gate){
   const L=Math.hypot(X-x,Z-z),a=(X-x)/L,b=(Z-z)/L,rot=[0,Math.atan2(-b,a),0]
   const parts=gate?[[0,L/2-1.385],[L/2+1.385,L]]:[[0,L]]
   for(const [lo,hi] of parts){
    const n=Math.ceil((hi-lo)/3.83)
    for(const d of [lo,hi]){
      if(d===lo&&lo===0)continue
      block(pole,x+a*d,2.149,z+b*d,.092,4.047,.092)
    }
    for(let j=1;j<n;j++){
     const d=lo+(hi-lo)*j/n
     block(pole,x+a*d,2.149,z+b*d,.064,4.055,.064)
    }
    const len=hi-lo-.016,cx=x+a*(lo+hi)/2,cz=z+b*(lo+hi)/2
    add(wire,new T.PlaneGeometry(len,3.864),cx,2.211,cz,rot)
    for(const y of [.346,2.851,4.15])block(pole,cx,y,cz,len,.048,.052,0,rot)
    block(rough,cx,.224,cz,len,.183,.144,0,rot)
   }
 }
 function compound(x0,z0,x1,z1){
   edge(x0,z0,x1,z0,true);edge(x1,z0,x1,z1,true)
   edge(x1,z1,x0,z1,true);edge(x0,z1,x0,z0,true)
 }
 function basket(x,z,s){
   const post=z-s*1.374
   block(pole,x,1.633,post,.142,3.024,.157)
   block(rough,x,.302,post,.43,.278,.671)
   rod(pole,[x,2.166,post],[x,3.234,z+s*1.07],.066,.066,7)
   block(pole,x,3.563,z-.152*s,.122,.136,2.522)
   block(white,x,3.63,z+s*1.08,1.8,1.07,.072)
   block(red,x,3.49,z+s*1.127,.62,.435,.022)
   block(white,x,3.49,z+s*1.146,.548,.359,.021)
   add(red,new T.TorusGeometry(.227,.021,5,16),x,3.214,z+s*1.411,[Math.PI/2,0,0])
 }
 start('pic303','致强 · 南侧球场',0,0,0,1,[450.3,338.93,466.8,326.1,2.31,-.022])
 stations.pic303.alias='致强 志强 篮球场 排球场 游泳池 绿网'
 compound(457.32,301.978,546.843,332.53)
 compound(546.974,305.568,576.261,329.22)
 for(const x of [466.48,483.72,501.625,519.65,537.74]){
  basket(x,303.427,1);basket(x,331.253,-1)
 }
 for(const x of [554.14,569.1]){
   for(const s of [-1,1])rod(pole,[x+s*5.01,.18,317.3],[x+s*5.01,2.681,317.3],.047)
   add(wire,new T.PlaneGeometry(9.99,.971),x,2.06,317.3)
   block(white,x,2.561,317.3,10.05,.077,.037)
 }
 end()
 start('pic304','致强 · 北侧球场',0,0,0,1,[447.82,125.21,464.7,109.94,2.44,-.026])
 stations.pic304.alias='致强 志强 篮球场 绿网'
 for(const [bounds,xs,zs] of [
   [[456.27,54.24,493.98,117.47],[465.14,484.09],[55.78,87.57]],
   [[504.12,83.59,581.32,115.55],[514.89,533.81,552.78,571.83],[85.52]],
   [[587.19,51.74,624.98,115.18],[596.14,615.13],[53.33,85.24]],
   [[575.62,118.18,613.43,149.8],[585.19,604.23],[120.11]]
 ]){
   compound(...bounds)
   for(const x of xs)for(const z of zs){basket(x,z,1);basket(x,z+28,-1)}
 }
 end()
}
