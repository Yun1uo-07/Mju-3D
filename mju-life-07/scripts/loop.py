"""Follow the actual north bank. The timber deck has a single water-facing rail."""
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
original=ROOT.parent/'mju-life-06'/'output'
meta=read(original/'campus_meta.json')
plan=meta['plan']
main=np.array(plan['boardwalk'])
bank=np.array(plan['promenade'])
# Follow the mapped north bank with a gentle transition to the two existing paths.
# The centre travels on land or over the bank edge, never on a separate island.
water=unary_union([Polygon(p).buffer(0) for p in plan['water']])
shore=LineString([(287.2,432),(348.3,428.2),(373.4,434.2),(388.7,434.2),(405.5,439.6),(415.5,460.2)])
offset=shore.offset_curve(-.49,join_style=2)
controls=LineString([(289,425.35),(289.52,428.48),(291.06,430.83),*list(offset.coords)[1:-1],(413.85,455.55),(416.91,460.11),(420.22,462.82),(424.1,464)])
spline=np.asarray(controls.coords)
for _ in range(3):
 p,q=spline[:-1],spline[1:]
 spline=np.vstack((spline[0],np.stack([.76*p+.24*q,.24*p+.76*q],1).reshape(-1,2),spline[-1]))
line=LineString(spline)
main=np.array([line.interpolate(t).coords[0] for t in np.linspace(0,line.length,math.ceil(line.length/1.55)+1)]).round(3)
# Place the timber surface astride the shore, joined to solid ground on its land side.
norm=np.gradient(main,axis=0);norm=np.column_stack([norm[:,1],-norm[:,0]])/np.linalg.norm(norm,axis=1)[:,None]
assert line.is_simple and not LineString(main+norm*1.93).intersects(water)
assert all(water.boundary.distance(Point(p))<2.1 for p in main if 294<p[0]<413)
print('shore',round(line.length,2),'max offset',round(max(water.boundary.distance(Point(p)) for p in main if 294<p[0]<413),2))
plan['boardwalk']=main.tolist()
plan.pop('boardwalkBranch',None)
plan['boardwalkEast']=int(np.argmin(abs(main[:,0]-365)))
# Suppress only trunks that intrude on the usable board surface.
meta['planting']=[p for p in meta['planting'] if line.distance(Point(*p[:2]))>2.43]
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
 levels=np.full(len(axis),.163) if path else .219-.038*np.maximum(0,1-np.minimum(along,along[-1]-along)/4.6)
 for i in range(len(axis)-1):
  p,q,r,t=a[i],a[i+1],b[i+1],b[i]
  lo,hi=levels[i:i+2]
  verts=np.array([(p[0],lo,p[1]),(q[0],hi,q[1]),(r[0],hi,r[1]),(t[0],lo,t[1])])
  order=[0,2,1,0,3,2]
  assert np.cross(verts[2]-verts[0],verts[1]-verts[0])[1]>0
  u,v=along[i:i+2]/2.4
  uv=np.array([[half/2,u],[half/2,v],[0,v],[0,u]])
  mesh.add_triangles('granite_path' if path else 'river_boards',verts[order],np.tile([0.,1.,0.],(6,1)),uv[order])
  # A flush stone verge joins the 3.5 cm lawn to the timber deck. No shore rail.
  if mode=='main' and along[i]>6 and along[-1]-along[i+1]>4:
   outer=a[i:i+2]+1.37*normal[i:i+2]
   skirt=np.array([[outer[0,0],.037,outer[0,1]],[outer[1,0],.037,outer[1,1]],[q[0],hi,q[1]],[p[0],lo,p[1]]])
   face=skirt[order]
   N=np.cross(face[1]-face[0],face[2]-face[0])
   assert N[1]>0,(i,axis[i])
   mesh.add_triangles('granite_path',face,np.tile(N/np.linalg.norm(N),(6,1)),uv[order])
  for side,edge in enumerate((a,b)):
   if path and i<2:continue
   x,y=edge[i:i+2]
   def bar(mat,w,l,h):
    add_box(mesh,mat,en(x),en(y),w,l,h)
   def post(p,w,l,h,mat='river_rail'):
    x,z=en(p);add_box(mesh,mat,(x-w*.5,z),(x+w*.5,z),w,l,h)
   bar('ashlar' if path else 'river_edge',.14,-.065,min(lo,hi)+.004)
   if path:continue
   if side==0:continue # open landward edge
   if i%3==0:post(x,.23,-.53,lo,'ashlar')
   if (mode=='main' and i<3) or i>=len(axis)-3:continue
   post(x,.096,lo,lo+1.16)
   if i==len(axis)-4:post(y,.096,hi,hi+1.16)
   bar('river_rail',.119,1.359,1.45)
   bar('river_rail',.054,.428,.48)
   inset=(1 if side else -1)*.054
   add_box(mesh,'lamp_glow',en(x+normal[i]*inset),en(y+normal[i+1]*inset),.025,1.314,1.36)
   n=math.ceil(np.linalg.norm(y-x)/.166)
   for j in range(1,n):post(x+(y-x)*j/n,.024,.476,1.368)
for line,k in ((main,'main'),(bank,'bank')):deck(line,k)
s.write_glb(str(check/'shore.glb'))
graph=read(original/'walk_graph.json')
baseline=read(ROOT/'data/walk.json')
graph['n']=graph['n'][:len(baseline['n'])]
graph['e']=graph['e'][:len(baseline['e'])]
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
i=lineids(plan['boardwalk']);k=lineids(plan['promenade'])
join(i[1],k[0])
for idx,xy in [(i[-1],main[-1]),(k[-1],bank[-1])]:
 target=int(np.argmin(np.linalg.norm(nodes-xy,axis=1)))
 assert math.dist(nodes[target],xy)<6.5
 join(idx,target)
meta['walk_stats']=dict(nodes=len(graph['n'])//2,edges=len(graph['e'])//3)
(out/'walk_graph.json').write_text(json.dumps(graph,separators=(',',':')))
(out/'campus_meta.json').write_text(json.dumps(meta,ensure_ascii=False,separators=(',',':')),encoding='utf8')
def glb(p):
 raw=p.read_bytes();n=struct.unpack_from('<I',raw,12)[0]
 return json.loads(raw[20:20+n]),memoryview(raw)[28+n:]
old,buf=glb(original/'campus_exterior.glb')
new={m['name']:(m,d,z) for d,z in [glb(check/'shore.glb')] for m in d['meshes']}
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
