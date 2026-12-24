"""Convert the existing surveyed footprints and late campus photographs into a metric kit.
The source counts are retained separately from measured and inferred facade elements.
"""
import json,sys,csv,struct,math
from pathlib import Path
import numpy as np
from shapely.geometry import Point,LineString,Polygon,box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT.parent))
import export_campus_3d as campus,residences,dining,waterfront
from geom_builder import add_box,add_extruded_polygon,add_flat_polygon
from teaching import Face
from glb_writer import GlbScene
check=ROOT/'check'
out=ROOT/'output'
def read(path):return json.loads(path.read_text(encoding='utf8'))
def scene():
 s=GlbScene()
 campus.register_common_materials(s,campus.load_style(str(ROOT.parent/'campus_style.json')))
 return s
original=ROOT.parent/'mju-life-hd'/'output'
meta=read(original/'campus_meta.json')
plan=meta['plan']
shapes={f['properties']['mapid']:campus.geojson_to_metric_shape(f['geometry']) for f in read(ROOT/'data/buildings.geojson')['features']}
# Correspondences in the two reference diagrams (satellite 872x655 / local survey @1.28px/m).
# Towers, corners of buildings, north/south footbridges and eastern edge of the crescent.
P=np.array([[416,316,422,431],[401,384,410,514],[579,453,605,580],[579,517,607,652],[760,306,804,422],[820,286,863,409],[702,178,739,258],[810,78,856,169],[688,303,720,400],[822,214,861,323],[637,352,654,463]])
src=np.c_[P[:,:2],np.ones(len(P))]
A=np.linalg.lstsq(src,P[:,2:],rcond=None)[0]
error=np.linalg.norm((src@A-P[:,2:])/1.28,axis=1)
green=np.array([(659,428),(660,436),(677,437),(722,429),(751,431),(793,439),(803,455),(814,462),(825,462),(750,441),(763,450),(759,464),(766,479),(763,488),(755,493)])
targets=np.c_[green,np.ones(len(green))]@A/1.28-[250,0]
def curve(points):
 waterfront.GUIDE=points
 return waterfront.path()
# Snap the mapped west landing back onto its bank, stop short of the eastern street.
main=curve([(289,425.35),(289,434),(289.5,438),(299,441),(311,440),(343,434.2),(355,436)])
fork=367
main=np.vstack([main,[[x,436] for x in (357,359,361,363,365,367,369,371,373,375,377)],curve([(379,436),(394,439),(403,443),(411,458),(417,463),(424.1,464)])])
branch=curve([(367,438),(367,445),(377,453),(373.7,465),(379,478),(377.8,486),(371,491)])
bank=curve([(287.012,427.2),(282,427.2),(277,425),(266,419),(245,404),(232,392),(211,378),(183,366),(161,349),(149,344),(129,343),(107,342),(93,339),(81.84,338.28)])
plan.update(boardwalk=main.round(3).tolist(),boardwalkBranch=branch.round(3).tolist(),promenade=bank.round(3).tolist())
s=scene()
mesh=s.create_mesh('Qingzhi_Walk')
def en(xz):return (xz[0],-xz[1])
def deck(axis,mode):
 tangent=np.gradient(axis,axis=0);tangent/=np.linalg.norm(tangent,axis=1)[:,None]
 normal=np.stack([tangent[:,1],-tangent[:,0]],axis=1)
 along=np.r_[0,np.cumsum(np.linalg.norm(np.diff(axis,axis=0),axis=1))]
 path=mode=='bank'
 half=1.56 if path else 2.
 a,b=axis+normal*half,axis-normal*half
 levels=np.full(len(axis),.163) if path else .296-.123*np.maximum(0,1-np.minimum(along if mode!='branch' else along+10,along[-1]-along)/4.6)
 for i in range(len(axis)-1):
  p,q,r,t=a[i],a[i+1],b[i+1],b[i]
  lo,hi=levels[i:i+2]
  verts=np.array([(p[0],lo,p[1]),(q[0],hi,q[1]),(r[0],hi,r[1]),(t[0],lo,t[1])])
  order=[0,2,1,0,3,2]
  assert np.cross(verts[2]-verts[0],verts[1]-verts[0])[1]>0
  u,v=along[i:i+2]/2.4
  uv=np.array([[half/2,u],[half/2,v],[0,v],[0,u]])
  mesh.add_triangles('granite_path' if path else 'river_boards',verts[order],np.tile([0.,1.,0.],(6,1)),uv[order])
  for side,edge in enumerate((a,b)):
   if mode=='main' and side==1 and 365<=axis[i,0]<369:continue
   if path and i<2:continue
   x,y=edge[i:i+2]
   def bar(mat,w,l,h):
    add_box(mesh,mat,en(x),en(y),w,l,h)
   def post(p,w,l,h,mat='river_rail'):
    x,z=en(p);add_box(mesh,mat,(x-w*.5,z),(x+w*.5,z),w,l,h)
   bar('ashlar' if path else 'river_edge',.14,-.065,min(lo,hi)+.004)
   if path:continue
   if i%3==0:post(x,.23,-.53,lo,'ashlar')
   if (mode=='main' and i<3) or i>=len(axis)-3:continue
   post(x,.096,lo,lo+1.16)
   if i==len(axis)-4 or (mode=='main' and side and abs(y[0]-365)<.01):post(y,.096,hi,hi+1.16)
   bar('river_rail',.119,1.359,1.45)
   bar('river_rail',.054,.428,.48)
   inset=(1 if side else -1)*.054
   add_box(mesh,'lamp_glow',en(x+normal[i]*inset),en(y+normal[i+1]*inset),.025,1.314,1.36)
   n=math.ceil(np.linalg.norm(y-x)/.166)
   for j in range(1,n):post(x+(y-x)*j/n,.024,.476,1.368)
for line,k in ((main,'main'),(branch,'branch'),(bank,'bank')):deck(line,k)
s.write_glb(str(check/'shore.glb'))
water=unary_union([Polygon(p).buffer(0) for p in plan['water']])
stats=dict(controls=len(P),fit_rms_m=round(np.mean(error**2)**.5,2),inferred_points=targets.round(2).tolist(),previous_m=round(LineString(read(original/'campus_meta.json')['plan']['boardwalk']).length,2))
for k,l in [('main',main),('branch',branch),('bank',bank)]:
 stats[k]=dict(length_m=round(LineString(l).length,2),ends_over_water=[water.contains(Point(p)) for p in l[[0,-1]]],over_water_m=round(water.intersection(LineString(l)).length,2))
print(stats)
(check/'shore.json').write_text(json.dumps(stats,indent=2))
clear=[LineString(l).buffer(3.28) for l in (main,branch,bank)]

# Residential kits are emitted per map id for Blender. In the game the original shells
# stay batched, so a new door or louvre never reintroduces a second envelope.
kit=scene()
roads=unary_union([LineString([(x,-z) for x,z in l]) for l in plan['roads']+plan['paths'] if len(l)>1])
obstacles=unary_union([v.buffer(.15) for v in shapes.values() if v is not None])
blocks={}
names=['松园餐厅','篁园餐厅','梅园餐厅','菊园餐厅']
for b in meta['buildings']:
 mid=b['mapid']
 if b['style']!='dorm' and mid not in ('04044','04045','04046','04047'):continue
 g=shapes[mid]
 typ=b.get('residence_style','meal')
 height=b['height'];levels=b['floors']
 label=b['name'].split('#')[0].strip().replace('社区','')+'号楼' if typ!='meal' else names[int(mid)-4044]
 desc=blocks[mid]=dict(id=mid,name=label,typ=typ,levels=levels,h=height,walls=[])
 entry=None
 if typ=='meal':
  # datum: midpoint, facade axis (ENU), clear opening, rear setback, viewing distance
  x,y,u,v,w,recess,dist,h=[
    (354.32,28.58,1,-.004,22.2,4.56,18,12.06),
    (245.0,200.8,1,.006,19.7,4.12,15,12.22),
    (-103.48,247.64,.840,.542,30.2,5.08,20,12.12),
    (-174,758.15,1,0,40,3.1,18.45,17.24)
  ][int(mid)-4044]
  f=Face((x,y),(x+u,y+v))
  entry=(f,0,dist)
  if mid=='04047':dining.build(kit,g)
  else:
   b.update(source_height=height,height=h,height_basis='estimated_from_elevations')
   b['center'][1]=h
   desc.update(h=h,width=w,depth=recess)
   cut=Polygon([f.xy(l,d) for l,d in [(-w/2,1.6),(w/2,1.6),(w/2,-recess),(-w/2,-recess)]])
   core=g.difference(cut).simplify(.27,preserve_topology=True)
   # No old curtain wall behind an open gallery. Exterior returns including the rounded shop on Meiyuan.
   for poly in getattr(core,'geoms',[core]):
    for ring in [orient(poly).exterior]:
     for a,c in zip(ring.coords,list(ring.coords)[1:]):
      face=Face(a,c)
      if face.width<.46:continue
      center=Point(face.xy(face.width/2))
      if center.distance(cut)<.34:continue
      desc['walls'].append([*a,face.u,face.v,face.width])
   desc['core']=[list(orient(p).exterior.coords) for p in getattr(core,'geoms',[core]) if p.area>1]
  desc['basis']='校园建筑篇正面照'+('、松园全景 78551723' if mid=='04044' else '')+'，檐高与后墙估算'
 else:
  residences.build(kit.create_mesh('B'+mid+'_shell'),mid,g,height,levels)
  candidates=[]
  for poly in getattr(g,'geoms',[g]):
   for ring in [orient(poly).exterior,*orient(poly).interiors]:
    for a,c in zip(ring.coords,list(ring.coords)[1:]):
     face=Face(a,c)
     w=face.width
     if w<8.95:continue
     if typ=='new' and abs(a[1]-805)<.5 and abs(c[1]-805)<.5:continue
     n=max(2,round(w/(3.65 if typ in ('lide','yuying') else 3.9)))
     bal=typ not in ('new','staff') and w>15 and not (mid=='04038' and min(a[1],c[1])>681)
     corridor=bal and (face.u<-.5 or (abs(face.u)<=.5 and face.v>0))
     desc['walls'].append([*a,face.u,face.v,w,n,1.42 if corridor else 1.12 if bal else 0])
     for j in range(1,n-1):
      t=.18+(w-.36)*(j+.5)/n
      for dist in [13,10,7.6]:
       approach=LineString([face.xy(t,2.1),face.xy(t,dist+5.8)])
       if obstacles.distance(approach)<1.16:continue
       p=Point(face.xy(t,dist))
       rd=roads.distance(p)
       score=-rd*.45+min(38,w)*.085+dist*.55-abs(t/w-.5)*5+(1.76 if corridor else 0)
       candidates.append((score,face,t,dist));break
  if typ=='new':
   entry=(Face((-264.33,804.94),(-263.33,804.94)),0,21.39)
  else:
   score,*entry=max(candidates,key=lambda a:a[0])
  desc['basis']='明达5号门口及大厅全景 78073052、78078599' if typ=='new' else '校图楼栋轮廓，门厅根据道路、净空、开间推定'
 f,t,dist=entry
 x,y=f.xy(t)
 desc['door']=[x,y,f.u,f.v]
 desc['approach']=next((j*.25 for j in range(13,46) if roads.distance(Point(f.xy(t,j*.25)))<4.15),min(dist,9))
 xx,yy=f.xy(t,dist)
 desc['spawn']=[round(xx,3),.16,round(-yy,3)]
 clear.append(LineString([(x,-y),en(f.xy(t,dist+5.8))]).buffer(2.48 if typ!='meal' else 4.2))
 print(mid,label,'door',round(x),round(-y),'spawn',round(xx),round(-yy))
kit.write_glb(str(check/'shells.glb'))
mask=unary_union(clear)
meta['planting']=[p for p in meta['planting'] if not mask.intersects(Point(*p[:2]))]
# The university graph is east/north, unlike the browser. Snap both ends to existing roads;
# the remote end of the branch is a cul-de-sac. Never connect across the channel by proximity.
graph=read(original/'walk_graph.json')
nodes=np.array(graph['n']).reshape(-1,2)*[1,-1]
def join(i,j):
 a,b=[graph['n'][k*2:k*2+2] for k in [i,j]]
 graph['e'] += [i,j,round(math.dist(a,b),3)]
def lineids(path):
 result=[]
 for x,z in path:
  result.append(len(graph['n'])//2)
  graph['n']+=[x,-z]
  if len(result)>1:join(result[-2],result[-1])
 return result
i=lineids(plan['boardwalk']);j=lineids(plan['boardwalkBranch']);k=lineids(plan['promenade'])
join(i[1],k[0]);join(i[plan['boardwalk'].index([367,436])],j[0])
for idx,xy in [(i[-1],main[-1]),(k[-1],bank[-1])]:
 target=int(np.argmin(np.linalg.norm(nodes-xy,axis=1)))
 assert math.dist(nodes[target],xy)<6.5
 join(idx,target)
meta['walk_stats']=dict(nodes=len(graph['n'])//2,edges=len(graph['e'])//3)
(out/'walk_graph.json').write_text(json.dumps(graph,separators=(',',':')))
meta['quarters']={mid:{k:d[k] for k in ['name','door','spawn','typ','basis']} for mid,d in sorted(blocks.items())}
(check/'blocks.json').write_text(json.dumps(blocks,ensure_ascii=False,indent=1),encoding='utf8')
(out/'campus_meta.json').write_text(json.dumps(meta,ensure_ascii=False,separators=(',',':')),encoding='utf8')
with (ROOT/'逐栋核对.csv').open('w',encoding='utf-8-sig',newline='') as fh:
 writer=csv.writer(fh)
 writer.writerow(['校图编号','名称','楼层参考','模型檐高或总高 m（估算）','入口 X 东','入口 Z 南','外立面依据','造型分组','长墙段数','补拍'])
 for mid,q in sorted(blocks.items()):
  x,y,*_=q['door']
  writer.writerow(['B'+mid,q['name'],q['levels'],q['h'],round(x,2),round(-y,2),q['basis'],q['typ'],len(q['walls']),'门牌及左右转角，外廊背面' if q['typ']!='meal' else '入口对街全貌、侧廊和侧门'])
# Repack GLB primitives with material references by name, dropping superseded binary buffers.
def glb(p):
 raw=p.read_bytes();n=struct.unpack_from('<I',raw,12)[0]
 return json.loads(raw[20:20+n]),memoryview(raw)[28+n:]
old,buf=glb(original/'campus_exterior.glb')
new={m['name']:(m,d,z) for d,z in [glb(check/'base.glb'),glb(check/'shore.glb')] for m in d['meshes']}
acc=[];views=[];data=bytearray()
mats={m['name']:i for i,m in enumerate(old['materials'])}
for i,m0 in enumerate(old['meshes']):
 m,d,z=new.get(m0['name'],(m0,old,buf))
 old['meshes'][i]=m
 for p in m['primitives']:
  p['material']=mats[d['materials'][p['material']]['name']]
  for field,key in [(p,'indices')]+[(p['attributes'],k) for k in p['attributes']]:
   a=d['accessors'][field[key]].copy()
   view=d['bufferViews'][a['bufferView']].copy()
   k=view.get('byteOffset',0);n=view['byteLength']
   view['byteOffset']=len(data)
   data.extend(z[k:k+n]);data.extend(b'\0'*(-len(data)%4))
   a['bufferView']=len(views);views.append(view)
   field[key]=len(acc);acc.append(a)
old.update(accessors=acc,bufferViews=views,buffers=[{'byteLength':len(data)}])
js=json.dumps(old,separators=(',',':')).encode();js+=b' '*(-len(js)%4)
with (out/'campus_exterior.glb').open('wb') as fh:
 fh.write(struct.pack('<4sIII4s',b'glTF',2,len(js)+len(data)+28,len(js),b'JSON'));fh.write(js)
 fh.write(struct.pack('<I4s',len(data),b'BIN\0'));fh.write(data)
