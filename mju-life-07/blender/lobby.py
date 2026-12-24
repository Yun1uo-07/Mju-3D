"""Single-source hall components. Loaded in residence.py with its geometry helpers.
p.x means right as seen from outside, s is positive inward. Heights relative to paving."""
halls_config=json.loads((OUT/'campus_meta.json').read_text(encoding='utf8'))['lobbies']
for args in [('oak','ab7850',.52),('veneer','d5aa78',.48),('steel','bfc5c4',.295,.66),
             ('inox','e1e0d9',.26,.78),('putty','fbf9f2'),('jade','076361'),('navy','235589'),
             ('stoneFloor','a6a6a3',.34),('slabFloor','c6b6a1',.39),('frit','b9e5e2',.09,.12),
             ('smokePanel','81aeae',.24,.2),('charcoal','273035',.35),('lcd','245a71',.32),
             ('arrow','3ddca3',.25),('graphite','454949',.66),('cotton','efefec',.82),
             ('creamLight','fff6e2',.32),('honey','d3a644'),('clay','ac5142'),('rattan','93623a')]:
 material(*args)
for k in ['frit','smokePanel']:
 mat=mats[k];mat.node_tree.nodes.get('Principled BSDF').inputs['Alpha'].default_value=.18 if k=='frit' else .38
 mat.diffuse_color[3]=.18 if k=='frit' else .38
for k,col in [('creamLight',(1,.91,.74,1)),('arrow',(.07,.83,.42,1)),('lcd',(.06,.29,.48,1))]:
 bs=mats[k].node_tree.nodes.get('Principled BSDF')
 bs.inputs['Emission Color'].default_value=col
 bs.inputs['Emission Strength'].default_value=2.5 if k=='creamLight' else .57
def hall(p):
 cfg=halls_config[mid];big=mid=='04056'
 B=cfg['threshold'];H=cfg['ceiling'];D=cfg['depth'];W=cfg['w'];G=cfg['gate'];side=cfg['side'];spacing=cfg['spacing']
 lanes=sorted(cfg['centres']);frame='charcoal'
 slats='oak' if big or int(mid)%2==0 else 'veneer'
 def box(m,x,s,h,w,d,z):p.box(m,x,-s,h+B,w,d,z)
 def plate(txt,x,s,z,w,h,fg='linen',bg='navy'):sign(p,txt,x,-s,z+B,w,h,fg,bg)
 def post(m,x,s,low,high,w=.049,d=.05):box(m,x,s,(low+high)/2,w,d,high-low)
 def roundbar(m,x,s,z,rad,h,n=16,r2=None):
  # round shaft or circular tabletop with proper end caps
  start=len(verts)
  for end,R in ((z-h*.5,rad),(z+h*.5,rad if r2 is None else r2)):
   for j in range(n):
    a=j*2*pi/n;verts.append(p.pt(x+R*cos(a),-s-R*sin(a),B+end))
  faces.extend((tuple(start+i for i in reversed(range(n))),tuple(start+n+i for i in range(n))))
  idslot.extend((m,m))
  for j in range(n):
   a=start+j;b=start+(j+1)%n;faces.append((a,b,b+n,a+n));idslot.append(m)
 # complete room all the way from the front landing to the rear partition
 F=-.945 if big else -1.63
 box('stoneFloor',0,(D+F)/2,-.038,W*2,D-F,.082)
 for signum in (-1,1):
  x=signum*W
  box('putty',x,D/2,H/2,.122,D+.075,H)
  box('graphite',x-signum*.074,D/2,.061,.038,D,.118)
  box('slabFloor',x-signum*.319,D/2,.008,.504,D,.012)
  if not big:
   xx=signum*(W+1.815)/2
   box('putty',xx,.224,H/2,W-1.815,.138,H)
   box('graphite',xx,.307,.059,W-1.815,.042,.116)
   box('ivory',signum*1.862,-.709,1.254,.127,1.91,2.512)
 # A recessed glazed vestibule at Mingda, framed doors at the smaller courts.
 if big:
  for j in [-1,1]:
   box('putty',j*(W+1.75)*.5,D,H/2,W-1.75,.161,H)
   box('putty',j*1.72,D+.78,H/2,.105,1.67,H)
   for k in range(3):post('charcoal',j*1.58,D+.05+k*.682,0,H,.093,.08)
  box('putty',0,D,H-.264,3.5,.164,.529)
  box('stoneFloor',0,D+.78,.003,3.46,1.73,.062)
  box('putty',0,D+1.677,H*.5,3.46,.12,H)
  box('putty',0,D+.882,H-.18,3.46,1.62,.161)
  for t in range(-2,3):
   post('rail',t*.654,D+1.574,.01,2.98,.046,.078)
  box('creamLight',0,D+.614,2.797,2.75,.274,.065)
  for t in [-1,1]:
   box('charcoal',t*1.315,D-.138,2.291,.106,.098,.595)
   post('rail',t*1.707,D-.067,.05,2.855,.075,.136)
  box('smokePanel',0,D-.094,1.45,3.466,.05,2.877)
  box('charcoal',0,D-.146,2.724,3.445,.136,.068)
 else:
  box('putty',0,D,H/2,2*W,.161,H)
 box('graphite',0,D-.09,.062,2*W,.042,.12)
 box('putty',0,D/2,H+.056,W*2+.05,D+.4,.126)
 box('slabFloor',0,D-.421,.009,W*2-.21,.63,.014)
 # Transom and stiles either side of an open central leaf.
 Y=2.605 if big else 2.366
 sx=4.34 if big else 1.808;entrance=.524 if big else -1.59;opening=1.375 if big else 1.105
 for signum in (-1,1):
  for x in [opening,sx-.04]:post(frame,signum*x,entrance,0,Y+.013,.075,.093)
  t=signum*(sx+opening)/2;w=sx-opening-.08
  box('smokePanel',t,entrance,1.069,w,.031,2.124)
  if big:
   for ax in [2.15,3.27]:post(frame,signum*ax,entrance,0,Y,.061,.081)
  box('jade',t,entrance-.027,1.13,w,.034,.071)
  box('steel',t,entrance-.014,.139,w,.056,.24)
  # push bars on the parked leaves
  post('inox',signum*(opening+.088),entrance-.079,.76,1.51,.038,.056)
  if big:box('putty',signum*4.5,.605,H/2,.315,.185,H)
 box('frit',0,entrance,(2.18+Y)/2,sx*2,.032,Y-2.18)
 for z in (2.141,Y):box(frame,0,entrance,z,2*sx,.091,.078)
 box('graphite',0,entrance+1.016,.012,1.81 if not big else 2.68,1.021,.018)
 for i in range(11):box('smoke',0,entrance+.587+i*.085,.022,1.76 if not big else 2.62,.008,.004)
 if not big:box('putty',0,.212,2.498,3.76,.178,.21)
 # Suspended timber blades, recessed line luminaires and downlights.
 span=W*2-1.4;start=.544;length=D-1.37;cz=H-.101
 box('shadow',0,D*.5,H-.033,span,length,.052)
 for j in range(int(span/.156)):
  x=(j-(int(span/.156)-1)*.5)*.156
  box(slats if j%3 else 'veneer',x,D*.5,cz,.064,length,.106)
 for end in [-1,1]:
  for k in range(2 if not big else 3):
   count=3 if big else 2
   box('creamLight',end*1.38,.923+(k+.5)*(D-1.85)/count,cz-.069,.098,1.58,.048)
  for k in range(4):
   roundbar('creamLight',end*(W-.366),.78+k*(D-1.56)/3,H-.015,.092,.018,12)
 # Rear glazed separation. Beyond this is private circulation, kept closed.
 rw=2.55 if big else 1.94
 for i in [-1,1]:
  x=i*rw*.25
  box('frit' if big else 'deep',x,D-.149,1.13,rw*.5-.057,.089,2.202)
  box('foil',x,D-.202,.159,rw*.5-.056,.035,.24)
  post('inox',i*.137,D-.252,.781,1.493,.036,.071)
 for i in [-1,0,1]:post('charcoal',i*rw*.5,D-.187,.016,2.226,.086,.094)
 for z in [1.975,2.209]:box('charcoal',0,D-.211,z,rw+.089,.096,.073)
 box('jade',0,D-.242,1.071,rw-.061,.032,.064)
 # Limited messaging, wall-mounted backlit locator.
 if not big:plate('公 寓 内 区',0,D-.294,2.115,1.134,.245,'linen','jade')
 finish(mid,'atrium')
 # Duty room and pass-through counter. Retain a visible desk, chair and shelving behind the glazing.
 width=2.05 if big else 1.73;cx=side*(W-width*.5-.132);s=G-1.29
 wall=cx-side*(width/2-.054)
 box('putty',cx,s+1.69,H/2,width,.104,H)
 box('putty',wall,s+.845,.429,.098,1.728,.856)
 box('putty',wall,s+.845,(H+2.074)*.5,.108,1.728,H-2.074)
 box('frit',wall,s+.841,1.458,.042,1.639,1.204)
 box('putty',cx,s,.448,width,.139,.858)
 box('veneer',cx,s-.088,.44,width-.052,.05,.73)
 for j in range(10):box('oak',cx+(j-4.5)*(width-.17)/10,s-.122,.44,.017,.028,.708)
 box('charcoal',cx,s-.045,.922,width+.084,.572,.083)
 box('ivory',cx,s-.087,.978,width+.091,.614,.056)
 box('putty',cx,s,H/2+1.031,width,.146,H-2.062)
 for t in (-.47,.02,.47):
  post('rail',cx+t*width,s,.98,2.08,.05,.071)
  post('rail',wall,s+.822+t*1.71,.873,2.09,.048,.066)
 box('frit',cx+side*width*.232,s,1.539,width*.431,.037,1.04)
 for y in [1.03,1.913,2.054]:
  box('rail',cx,s,y,width,.09,.048)
  box('rail',wall,s+.838,y,.083,1.7,.049)
 plate('生  管  室',cx,s-.129,2.242,width-.078,.308,'linen','navy')
 # Desk accessories, notice folder, blue plastic chair
 x=cx+side*.263
 box('charcoal',x,s+.202,1.351,.531,.053,.329)
 post('graphite',x,s+.224,1.016,1.284,.074,.066)
 box('rail',x,s+.197,1.019,.284,.137,.018)
 box('navy',cx-side*.436,s-.19,1.064,.326,.088,.124)
 box('cotton',cx-side*.436,s-.238,1.064,.268,.015,.077)
 box('navy',cx,s+.79,.468,.452,.393,.068)
 box('navy',cx,s+.991,.719,.444,.067,.436)
 roundbar('steel',cx,s+.794,.242,.052,.431,10)
 for j in range(3):
  box('oak',cx,s+1.435,.686+j*.433,width-.174,.272,.046)
  for i in range(5):box(['navy','red','cotton','jade','face'][(i+j)%5],cx+side*(.532-i*.077),s+1.453,.857+j*.433,.069,.202,.295)
 # Bulletin board on the rear wall opposite the office
 x=-side*(W-.985)
 box('rail',x,D-.142,1.537,1.49,.068,.974)
 box('cotton',x,D-.192,1.537,1.416,.054,.921)
 plate('公 寓 公 告',x,D-.235,1.908,1.405,.185)
 for i in (-1,0,1):
  box('bone',x+i*.44,D-.223,1.489,.397,.016,.558)
  for j in range(6):box('face' if j else 'navy',x+i*.44,D-.237,1.683-.066*j,.282,.012,.023 if not j else .009)
 # Small sitting group clear of entry and gate paths
 tx=side*(W-.864);ty=D-1.14
 roundbar('rail',tx,ty,.049,.312,.064,20)
 roundbar('inox',tx,ty,.381,.054,.714)
 roundbar('plaster',tx,ty,.765,.488,.054,32)
 for j in [-1,1]:
  x=tx+j*.62
  seat='clay' if j==1 else 'honey'
  roundbar(seat,x,ty,.47,.221,.081,18)
  box(seat,x+.188*j,ty,.664,.068,.376,.345)
  for a in [-1,1]:
   for b in [-1,1]:post('rail',x+.131*a,ty+.118*b,.023,.455,.026,.026)
 # Pinboard, single wood door and a small wayfinding stripe on the side wall
 opp=-side;wallx=opp*(W-.092)
 box('rail',wallx,1.71,1.527,.071,1.925,.934)
 box('cotton',wallx-opp*.046,1.71,1.527,.033,1.843,.87)
 box('navy',wallx-opp*.079,1.71,1.855,.016,1.837,.146)
 for j in range(4):
  box('bone',wallx-opp*.069,1.135+j*.39,1.443,.031,.326,.552)
  for k in range(7):box('face' if k else 'navy',wallx-opp*.09,1.135+j*.39,1.64-k*.062,.018,.242,.015)
 if big:
  box('oak',wallx,D-2.19,1.105,.081,1.117,2.142)
  box('veneer',wallx-opp*.046,D-2.19,1.046,.032,.997,2.05)
  box('charcoal',wallx-opp*.104,D-2.43,1.02,.088,.187,.028)
  for k in range(3):
   box('glass',side*(W-.103),D-1.601-k*1.206,1.69,.034,1.161,2.353)
   box('foil',side*(W-.142),D-2.177-k*1.206,1.69,.089,.07,2.362)
 finish(mid,'office',.009)

 # Brushed stainless lanes, dark plate, readers and an infill guardrail.
 columns=[lanes[0]-spacing/2]+[t+spacing/2 for t in lanes]
 for i,x in enumerate(columns):
  box('charcoal',x,G,.081,.194,1.412,.127)
  box('steel',x,G,.497,.205,1.386,.819)
  for j in (-1,1):
   roundbar('steel',x,G+j*.682,.498,.103,.81,14)
   roundbar('charcoal',x,G+j*.679,.918,.104,.047,14)
   box('inox',x+j*.106,G,.496,.019,1.154,.669)
   box('arrow',x,G+j*.791,.807,.106,.012,.044)
  box('charcoal',x,G,.92,.216,1.37,.057)
  for j in (-1,1):
   box('inox',x+.103*j,G,.943,.014,1.35,.014)
   box('charcoal',x+j*.119,G,.614,.036,.081,.437)
  if i<len(lanes):
   t=G-.503
   roundbar('inox',x,t,1.095,.038,.322,12)
   roundbar('charcoal',x,t,.965,.064,.028)
   box('charcoal',x,t,1.376,.192,.067,.321)
   box('lcd',x,t-.04,1.361,.166,.018,.242)
   box('foil',x,t-.038,1.507,.042,.012,.033)
   box('black',x,t-.05,1.508,.027,.014,.023)
   box('creamLight',x,t-.06,1.463,.124,.014,.013)
   box('lcd',x,G+.399,.953,.132,.179,.015)
 for j,x in [(-1,columns[0]),(1,columns[-1])]:
  target=(wall-side*.059) if side==j else j*(W-.127)
  width=abs(target-x)-.16
  if width<.048:continue
  t=(x+target)*.5+.053*j
  for y in [.124,.887]:box('inox',t,G,y,width,.058,.056)
  n=max(2,int(width/.119))
  for idx in range(n+1):post('steel',t+(idx/n-.5)*width,G,.012 if idx in (0,n) else .126,.875,.041 if idx in (0,n) else .023,.038)
 finish(mid,'gates',.011)
 # Separate closed glass paddles for Blender and interchange. Web uses animated pivots.
 for i,x in enumerate(lanes):
  for j in (-1,1):
   w=spacing*.5-.146;t=x+j*(w*.5+.019)
   box('smokePanel',t,G,.599,w,.033,.532)
   box('turq',t,G,.785,w,.043,.04)
   box('steel',x+j*.026,G,.6,.019,.055,.533)
 finish(mid,'flaps',.006)
