
def entry_detail(p,i):
 # Public entrance finish. The existing portal retains its real door line.
 b=p.box
 if i==3:
  for x in [-5.76,-3.98,-1.36,1.36,3.98,5.76]:
   for y in [.952,1.039]:b('linen',x,.188,y,1.48,.024,.035)
   b('dark',x,.122,.457,1.46,.076,.145)
  for x in [-7.35,7.35]:
   b('granite',x,.875,1.936,.39,1.91,3.316)
   for y in range(10):b('copper',x,1.858,1.012+y*.207,.27,.055,.074)
  for j in range(19):b('shadow',-9+.996*j,2.453,3.46,.036,1.89,.057)
  return
 q=kits[mid]
 r=q['depth'];w=q['width'];front=-r+.286
 # Pull doors, double safety strips, kick plates and transom vents.
 n=4 if i==2 else 2
 span=(w-.65)/n
 for j in range(n):
  if i==2 and j==0:continue
  x=(j-(n-1)/2)*span
  l=max(4,round(span/1.36));u=(span-.36)/l
  for t in range(l):
   a=x+(t-(l-1)/2)*u
   b('slate',a,front-.041,.424,u-.061,.067,.145)
   for z in [1.08,1.173]:b('linen',a,front-.072,z,u-.096,.021,.038)
   b('shadow',a,front-.067,2.858,u-.133,.066,.209)
   for r0 in range(3):b('foil',a,front-.019,2.779+r0*.071,u-.142,.056,.014)
  b('slate',x,-.147,.25,span*.665,1.42,.021)
  for r0 in range(7):b('joint',x,-.762+.196*r0,.263,span*.655,.014,.008)
 if i==0:
  for z in [4.179,7.696]:
   b('rail',5.459,1.005,z,10.556,.133,.112)
  for k in range(10):b('copper',-10.036+k*.959,-1.637,3.71,.066,3.411,.113)
 elif i==1:
  for d in [-1,1]:
   for j in range(7):b('copper',d*(9.481+.114*j),1.192,4.559,.059,.138,8.511)
   b('slate',d*9.841,.08,.493,1.159,2.524,.439)
 elif i==2:
  for j in range(24):
   b('shadow',-11.958,.812+j*.335,4.113-.165*j,5.313,.038,.01)
  for j in range(3):
   t=-5.33+6.44*j
   b('rail',t,.342,2.818,5.92,1.192,.088)
   for a in range(11):b('ivory',t-2.64+.528*a,.34,2.75,.073,1.096,.069)

def meal(q,p):
 entry_detail(p,int(mid)-4044)
 b=p.box
 if mid=='04047':
  # Brushed aluminium entry frame and ribs on both existing bike shelters.
  for side in [-1,1]:
   for j in range(17):
    b('foil',side*17.8+(j-8)*1.19,6,2.902,.052,4.14,.045)
   b('soffit',side*17.8,8.103,2.775,19.62,.117,.181)
   for j in range(5):b('optic',side*17.8+(j-2)*3.6,6.15,2.575,1.09,.076,.049)
   for j in range(14):
    b('smoke',side*24.44,.729,3.49+.536*j,5.34,.131,.045)
  for j in range(25):
   b('copper',-7.2+j*.6,1.9,3.64,.047,3.98,.092)
  b('rail',0,3.82,3.83,15,.44,.34)
  sign(p,'菊 园 餐 厅',0,4.09,3.86,5.31,.81,'linen','rail')
  finish(mid,'portal',.012)
  return
 song=mid=='04044';huang=mid=='04045';mei=mid=='04046'
 h=q['h'];w=q['width'];r=q['depth']
 cl='blond' if mei else 'biscuit' if huang else 'ivory'
 for polygon in q['core']:
  prism(polygon,.05,h-.21,cl,'slate')
  prism(polygon,h-.21,h,'bone','granite')
 # Deep reveals in the long elevations and the segmented corner shop glazing.
 for wall in q['walls']:
  f=plane(wall);u=wall[-1]
  if u<.9:continue
  if mei and wall[0]>-91 and wall[1]<276:
   for k in range(2):
    panel(f,u/2,.124,.347+k*3.95,u-.18,3.11,max(1,round(u/1.54)),'rail')
   for y in [3.77,7.719,10.83]:
    f.box('plaster',u/2,.295,y,u+.224,.695,.32)
   f.box('terraDark',u/2,.38,3.273,u+.062,.12,.629)
  elif u>3.58:
   n=max(1,round(u/4.2))
   for i in range(n):
    t=(i+.5)*u/n
    for k in range(3):
     panel(f,t,.091,k*3.86+1.03,u/n*.684,2.13,3)
     if song and k==1:
      ac(f.box,t,.379,4.285,1.15)
  f.box('bone',u/2,.072,h-.068,u,.285,.131)
 if mei:
  p.box('blond',-w/2-.29,-1.96,6.302,.598,6.64,12.508)
 # The facade is set back inside the original footprint. The deep eaves are open underneath.
 b('granite',0,-r*.5,.178,w,r+.18,.12)
 for level in range(3):
  z=level*3.91
  nw=4 if mei else 2
  width=(w-.65)/nw
  for j in range(nw):
   x=(j-(nw-1)/2)*width
   panel(p,x,-r+.123,z+.312,width-.36,3.036,max(4,round(width/1.36)),'rail',level==0 or (level==1 and mei))
   if not level or mei and level==1:
    b('red' if not mei or j%2==0 else 'leaf',x,-r+.42,z+3.338,width-.248,.186,.58)
  for j in range(nw+1):
   b('bone',(j-nw/2)*width,-r+.33,z+2.03,.252,.51,3.74)
  b('plaster',0,-r/2+.201,z+3.951,w+.42,r+.54,.259)
  b('soffit',0,-r/2+.171,z+3.788,w-.07,r+.262,.073)
  b('face',0,.503,z+3.842,w+.223,.111,.088)
  if level:
   if mei and level==1:bal(p,3.13,.1,z+.164,w-6.5)
   else:bal(p,0,.1,z+.164,w-.27)
  for j in [-1,1]:
   b('optic',j*w*.24,-r*.501,z+3.73,1.51,.19,.065)
  if level<2:
   for j in range(12):
    b('soffit',-w*.5+(j+.5)*w/12,.55,z+3.952,.022,.026,.185)
 b('granite',0,.69,.175,w+.63,1.161,.117)
 b('bone',0,1.34,.138,w+.87,.31,.077)
 for j in range(8):
  t=(j-3.5)*(w-.47)/8
  b('optic',t,-r+.547,3.101,1.3,.055,.052)
  for d in [-.22,.22]:
   b('foil',t+d,-r+.46,2.152,.379,.038,.578)
   b('terra' if j%2==0 else 'leaf',t+d,-r+.486,2.216,.322,.032,.16)
 if song:
  for x in (-11.04,0,11.04):b('ivory',x,.062,6.063,.675,1.27,11.89)
  b('ivory',0,.415,11.87,22.98,.601,1.09)
  b('soffit',-5.39,.718,4.456,10.936,.533,1.6)
  sign(p,'松 园 餐 厅',-5.47,1.04,4.44,6.66,1.07,'linen',None)
  b('face',5.46,.694,5.93,10.6,.48,3.74)
  b('black',5.46,.949,5.93,10.31,.043,3.482)
  b('plaster',-12.34,.47,6.357,2.26,.59,11.971)
  sign(p,'松园餐厅',-12.34,.792,6.95,1.175,7.1,'shadow',None,True)
  for j in range(15):
   b('rail',-10.47+j*1.5,.684,3.567,.054,1.684,.071)
 elif huang:
  for side in (-1,1):
   x=side*9.847
   b('terraDark',x,.14,4.501,.979,1.842,8.781)
   b('terra',x,.998,4.51,.818,.342,8.829)
   b('biscuit',side*12.34,.114,6.095,4.21,.74,12.083)
   for i in range(3):
    for j in range(3):
     for k in range(3):
      t=side*(11.23+i*1.07);z=1.54+3.855*k+j*.896
      b('bone',t,.543,z,.832,.218,.834)
      b('shadow',t,.658,z,.619,.05,.626)
   b('plaster',side*4.52,.223,6.166,.591,.622,11.94)
  for z in (4.04,8.532):
   b('terra',0,.563,z,20.423,1.423,.683)
   b('terraDark',0,1.246,z-.288,20.32,.131,.132)
  b('biscuit',-10.722,.554,7.197,1.39,1.01,8.91)
  sign(p,'篁园餐厅',-10.772,1.107,7.322,1.016,6.527,'shadow',None,True)
  sign(p,'篁 园 餐 厅',-3.578,1.103,4.951,9.251,1.091,'linen','rail')
 else:
  for j in range(8):
   x=-14.695+4.195*j
   b('granite',x,.073,6.016,.521,.775,11.781)
   b('soffit',x,.47,6.016,.09,.062,11.781)
  b('bone',-.227,.515,8.28,24.195,.392,1.246)
  sign(p,'梅   园   餐   厅',-.296,.743,8.28,13.8,1.02,'sign',None)
  # External stair to upper terrace on left, clear public shop arcade at grade to its right.
  for j in range(24):
   y=4.108-.165*j;d=.71+j*.335
   b('granite',-11.958,d,y/2+.043,5.773,.339,y-.086)
   b('bone',-11.958,d+.153,y-.012,5.786,.067,.056)
   for side in (-1,1):
    if j%3==0:b('rail',-11.958+side*2.714,d,y+.492,.064,.071,1.011)
  sideplane=Plane(p.pt(-11.958,.71,0).xy,p.pt(-11.958,1.71,0).xy)
  for side in [-1,1]:
   for z in [0,.53]:sideplane.strip('foil',0,7.81,side*2.714,5.104-z,1.26-z,.072,.063)
  for j in range(3):b('face',-5.33+j*6.44,.671,3.156,6.081,.218,.568)
 finish(mid,'market')
exec(compile((ROOT/'blender/lobby.py').read_text(encoding='utf8'),'lobby.py','exec'))
boards=[]
for mid in ids:
 q=kits[mid];p=plane(q['door']);rnd=random.Random(int(mid))
 (meal if q['typ']=='meal' else halls)(q,p)
 if mid in halls_config:hall(p)
(OUT/'addresses.json').write_text(json.dumps(boards,ensure_ascii=False),encoding='utf8')

def export(path,objects,exact):
 bpy.ops.object.select_all(action='DESELECT')
 for o in objects:o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',export_yup=True,export_extras=True,
     use_selection=True,export_apply=exact,export_image_format='AUTO',export_materials='EXPORT',export_animations=False)
export(OUT/'courts.glb',[o for o in chain.from_iterable(parts.values()) if not o.name.endswith('_flaps')],False)
def source(name):
 bpy.ops.import_scene.gltf(filepath=str(ROOT/'check'/name),merge_vertices=False,import_pack_images=True)
source('open-shells.glb')
bpy.ops.import_scene.gltf(filepath=str(OUT/'services.glb'),merge_vertices=False,import_pack_images=True)
for obj in list(scene.objects):
 if obj.name.startswith(('B','D')) and obj.name[1:6] in cols:
  for c in list(obj.users_collection):c.objects.unlink(obj)
  cols[obj.name[1:6]].objects.link(obj)
shore=group('群芳栈道 · 主线 支线 岸路')
source('shore.glb')
for obj in list(scene.objects):
 if obj.name.startswith('Qingzhi_Walk'):
  for c in list(obj.users_collection):c.objects.unlink(obj)
  shore.objects.link(obj)
# Geometry labels are kept as outlines. The Chinese font file is never packed.
font=bpy.data.fonts.load('C:/Windows/Fonts/msyh.ttc')
for i,s in enumerate(boards):
 c=bpy.data.curves.new('楼牌','FONT');c.font=font;c.align_x='CENTER';c.align_y='CENTER'
 c.body='\n'.join(s['text']) if s['vertical'] else s['text'];c.extrude=.009;c.resolution_u=4
 o=bpy.data.objects.new('Label_'+s['mid']+'_'+str(i),c);cols[s['mid']].objects.link(o)
 c.materials.append(mats[s['ink']])
 x,z,y=s['xyz'];o.location=(x,-y,z);o.rotation_euler=(pi/2,0,math.atan2(s['u'][1],s['u'][0]))
 bpy.context.view_layer.update()
 o.scale*=min(s['size'][0]*.88/max(.01,o.bound_box[6][0]-o.bound_box[0][0]),s['size'][1]*.89/max(.01,o.bound_box[6][1]-o.bound_box[0][1]))
 bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
 bpy.ops.object.convert(target='MESH')
bpy.data.fonts.remove(font)
def cam(label,pos,target):
 data=bpy.data.cameras.new(label);data.lens=30;data.clip_end=3500
 o=bpy.data.objects.new(label,data);scene.collection.objects.link(o);o.location=pos
 o.rotation_euler=(Vector(target)-Vector(pos)).to_track_quat('-Z','Y').to_euler();scene.camera=o
for mid in ['04056','04047','04044','04045','04046']:
 p=plane(kits[mid]['door'])
 cam(kits[mid]['name'],p.pt(5,39,6),p.pt(0,0,5.6))
for mid in ['04014','04056']:
 p=plane(kits[mid]['door'])
 base=halls_config[mid]['threshold']
 cam('入户 · '+kits[mid]['name'],p.pt(.09,.02,base+1.66),p.pt(-.5,-3.71,base+1.28))
 scene.camera.data.lens=18
 for j in [-1,1]:
  lampData=bpy.data.lights.new('吊顶漫射','AREA')
  lampData.energy=64;lampData.shape='RECTANGLE';lampData.size=3.0;lampData.size_y=1.45
  obj=bpy.data.objects.new('门厅灯',lampData);cols[mid].objects.link(obj)
  obj.location=p.pt(j*1.37,-2.85,base+halls_config[mid]['ceiling']-.227)
lamp=bpy.data.lights.new('福州午后','SUN');lamp.energy=2.02;lamp.angle=.086
sun=bpy.data.objects.new('太阳',lamp);sun.rotation_euler=(.55,-.48,-.39);scene.collection.objects.link(sun)
scene.world=bpy.data.worlds.new('天光');scene.world.color=(.42,.51,.62)
scene['sources']='参考 逐栋核对.csv 和 来源与验收.md。地面高程与尺寸未经实测。'
scene['axis']='E,N,Z metres; viewer x,height,-north'
bpy.context.view_layer.update()
audit={}
for mid,col in cols.items():
 objs=[o for o in col.all_objects if o.type=='MESH']
 assert objs and all(min(o.dimensions)>=0 for o in objs)
 pts=[o.matrix_world@Vector(x) for o in objs for x in o.bound_box]
 size=[round(max(v[i] for v in pts)-min(v[i] for v in pts),3) for i in range(3)]
 assert size[2]>7 and size[0]>4,(mid,size)
 audit[mid]=dict(name=kits[mid]['name'],size=size,meshes=len(objs),polygons=sum(len(o.data.polygons) for o in objs))
(ROOT/'check/blender.json').write_text(json.dumps(audit,ensure_ascii=False,indent=1),encoding='utf8')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'blender/MJU-Quarters.blend'),compress=True)
export(ROOT/'UE/MJU-Quarters.glb',[o for o in scene.objects if o.type=='MESH'],True)
print('Built',len(audit),'blocks',len(boards),'addresses')
