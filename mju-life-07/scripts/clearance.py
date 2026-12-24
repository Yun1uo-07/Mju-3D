"""Constrain background trees to unpaved land. The original stand is retained
in the base model, so that this step is reproducible on each rebuild."""
from pathlib import Path
import json,struct,numpy as np
from shapely import Polygon,Point,box,LineString,union_all,prepare,intersects_xy
base=Path(__file__).resolve().parents[1]
dst=base/'output/campus_meta.json'
m=json.loads(dst.read_text(encoding='utf8'))
raw=(base/'output/campus_exterior.glb').read_bytes()
n=struct.unpack_from('<I',raw,12)[0];doc=json.loads(raw[20:20+n])
def read(k):
 a=doc['accessors'][k];v=doc['bufferViews'][a['bufferView']]
 t={5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]
 return np.frombuffer(raw,t,count=a['count']*(3 if a['type']=='VEC3' else 1),offset=n+28+v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(a['count'],-1)
# Work from the mesh outlines instead of a nominal width for the approach curve.
zone=box(-230,-250,-63,-93)
triangles=[]
for mesh in doc['meshes']:
 for pr in mesh['primitives']:
  mat=doc['materials'][pr['material']]['name']
  if mat not in ('road_asphalt','road_sidewalk','bridge_deck','env_road','parking_pad','yzdm_plaza'):continue
  t=read(pr['attributes']['POSITION'])[read(pr['indices']).reshape(-1,3)][:,:,[0,2]]
  low,high=t.min(1),t.max(1)
  for a in t[(high[:,0]>-230)&(low[:,0]<-63)&(low[:,1]<-93)&(high[:,1]>-250)]:
   poly=Polygon(a)
   if poly.area>1e-6:triangles.append(poly)
road=union_all(triangles).buffer(.05)
near=union_all([road.buffer(3.85),LineString([(-149.8,-144),(-139,-168),(-123,-186),(-159,-236)]).buffer(11)])
plan=m['plan']
paths=union_all([LineString(v).buffer(d,quad_segs=2) for arr,d in [('roads',8.7),('paths',4.5)] for v in plan[arr] if len(v)>1])
wet=union_all([Polygon(p).buffer(0) for p in plan['water'] if len(p)>2]).buffer(3.7)
structures=union_all([Polygon(p).buffer(0) for p in plan['buildings'] if len(p)>2]).buffer(5.7)
# Keep the outside village clear as well. The corner triangle gives a rider
# sight of both approaches before reaching the T junction.
junction=Polygon([(-158,-154),(-130,-154),(-104,-191),(-150,-207)])
limits=union_all([paths,wet,structures,near,junction])
prepare(limits)
src=json.loads((base.parent/'mju-life-06/output/campus_meta.json').read_text(encoding='utf8'))['outer_groves']
trees=[a for a in src if not intersects_xy(limits,*a)]
excluded=[a for a in src if zone.contains(Point(*a)) and a not in trees]
# Small groups along the receding verge, with irregular spacing. Approximate.
from scipy.spatial import cKDTree
occupied=[a[:2] for a in m['planting']]+trees
rng=np.random.default_rng(703)
new=[]
for x,z in [(-157,-152),(-164,-163),(-169,-180),(-164,-202),(-178,-214),(-186,-229)]:
 for j in range(28):
  a=np.round(rng.normal((x,z),(7.8,8.6)),2).tolist()
  if intersects_xy(limits,*a) or a[0]<-191 or a[1]>-149:continue
  if min(np.linalg.norm(np.asarray(occupied+new)-a,axis=1))>6.8:new.append(a)
trees.extend(new)
local=[a for a in trees if zone.contains(Point(*a))]
assert local and min(road.distance(Point(*a)) for a in local)>3.8
m['outer_groves']=trees
m['verge']={'reference':'校图道路、水面和路口视距。植栽点位估算','north':new}
dst.write_text(json.dumps(m,ensure_ascii=False,separators=(',',':')),encoding='utf8')
stats={'before':len(src),'after':len(trees),'removedNear':excluded,'additional':len(new),'minDistance':round(min(road.distance(Point(*a))for a in local),2)}
(base/'check/clearance.json').write_text(json.dumps(stats,indent=2),encoding='utf8')
print(stats)
