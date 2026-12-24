from shellmesh import glb
import numpy as np,json
from pathlib import Path
# Only rectangular pairs of vertical triangles. Find free intervals by projecting
# existing window, sign, trim and stair geometry onto each candidate wall.
import sys,collections,csv
from scipy.spatial import cKDTree
from shapely import Point,Polygon,STRtree,LineString
from shapely.affinity import scale
base=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(base.parent))
import export_campus_3d as campus
meta=json.loads((base/'output/campus_meta.json').read_text(encoding='utf8'))
shapes={f['properties']['mapid']:scale(campus.geojson_to_metric_shape(f['geometry']),xfact=1,yfact=-1,origin=(0,0))
 for f in json.loads((base/'data/buildings.geojson').read_text(encoding='utf8'))['features']}
ids=list(shapes)
foot=STRtree(list(shapes.values()))
docs={b['mapid']:b for b in meta['buildings']}
panels=collections.defaultdict(list);walls=[];obstacles=[]
for file in ['campus_exterior','indoor_04001','indoor_04002','indoor_04003','indoor_04061','indoor_04063','field','facades','residence','services']:
 for name,mat,pts,N in glb(file):
  if mat in ['tree_trunk','tree_canopy_dark','tree_canopy_light'] or any(x in name for x in ('_Furniture','_Lights','_IntWalls','_Stairs','Campus_Bridges')):continue
  size=np.ptp(pts,axis=1)
  width=np.hypot(size[:,0],size[:,2]); height=size[:,1]
  ok=(np.abs(N[:,1])<.015)&(height>.19)&(width>.091)
  if not ok.any():continue
  obstacles.append(pts[ok])
  if not (mat.startswith(('ext_wall','pier_','hall_')) or mat in ['cream_stone','ashlar','limestone','sandstone','gym_brick','hotel_white','dining_cladding','brick_piers','champagne','Courts_masonry','clock_ochre','Ivory','Limewash','LideReturn','ReturnTile','Cladding']):continue
  if mat in ['hall_window','hall_glass','hall_lobby','hall_doors'] or 'Campus_' in name and name!='Campus_Buildings_Exterior':continue
  if 'Zhishan_Backdrop' in name:continue
  for j in np.flatnonzero(ok&(width>=3.16)&(height>2.34)&(pts[:,:,1].min(1)>-.21)):
   t=pts[j].astype(float);n=N[j,[0,2]].astype(float)
   u=np.array([n[1],-n[0]])
   x=t[:,[0,2]]@u
   y=t[:,1]
   if np.ptp(x)<3.1 or np.ptp(t[:,[0,2]]@n)>.004:continue
   a=t[x.argmin(),[0,2]];b=t[x.argmax(),[0,2]]
   k=(name,mat,*np.round([*a,*b,y.min(),y.max()],3))
   panels[k].append((a,b,n,y.min(),y.max(),abs(np.linalg.det(np.diff(np.stack([x,y],1),axis=0)))*.5))
O=np.concatenate(obstacles).astype(float)
tree=cKDTree(O[:,:,[0,2]].mean(1))
for k,parts in panels.items():
 name,mat=k[:2]
 a,b,n,y0,y1,_=parts[0];length=np.linalg.norm(b-a);u=(b-a)/length
 if len(parts)!=2 or abs(sum(q[-1] for q in parts)-(y1-y0)*length)>.03:continue
 mid=(a+b)/2
 midid=name[1:6] if name.startswith('B04') else ids[foot.nearest(Point(*mid))]
 if midid not in docs:continue
 obj=docs[midid]
 if midid=='04015' and mid[0]<404.81:continue
 if mat.startswith('hall_') and length>=5.7:continue
 if name.startswith("D04"):midid=name[1:6];obj=docs[midid]
 if mat=='Courts_masonry' and not name.startswith(('D04044','D04045','D04046')):continue
 if '_L' in name and not name.endswith(('_ExtWalls','_Pillars','_HallEnvelope')):continue
 shape=shapes[midid]
 if shape.distance(Point(*mid))>2.1:continue
 if not name.startswith('B04') and shape.contains(Point(*(mid+n*.48))) and not mat.startswith('pier_'):continue
 pick=tree.query_ball_point(mid,length*.55+8.0)
 f=O[pick]
 d=(f[:,:,[0,2]]-a)@n
 along=(f[:,:,[0,2]]-a)@u
 # Evaluate the upper gable above office sills independently. A ground
 # floor return must not hide an entire seven-storey wall from the scan.
 if mat.startswith('pier_') and midid in meta['lobbies'] and y1-y0>9:
  y0+= (y1-y0)/obj['floors']
 front=(d.max(1)>.012)&(d.min(1)<.62)&(f[:,:,1].max(1)>y0+.53)&(f[:,:,1].min(1)<y1-.27)&(along.max(1)>.03)&(along.min(1)<length-.03)
 ranges=[(.136,length-.136)]
 for vec in along[front]:
  lo=vec.min()-.138;hi=vec.max()+.138
  ranges=[(l,r) for x,y in ranges for l,r in [(x,min(y,lo)),(max(x,hi),y)] if r-l>2.97]
  if not ranges:break
 for x,y in ranges:
  c=a+u*x;end=a+u*y
  walls.append(dict(mid=midid,name=obj['name'],kind=mat,a=c.round(4).tolist(),b=end.round(4).tolist(),N=n.round(6).tolist(),y0=round(y0,3),y1=round(y1,3),floors=obj['floors']))
print('candidates',len(panels),'eligible',len(walls),'buildings',len(set(p['mid'] for p in walls)))
print(collections.Counter(p['kind'] for p in walls))
(base/'check/blank.json').write_text(json.dumps(walls,ensure_ascii=False),encoding='utf8')
