"""Inspect local metre coordinates from the actual triangulated assets."""
import json,struct,numpy as np
from pathlib import Path
from shapely import Polygon,unary_union
base=Path(__file__).resolve().parents[1]
def primitives(name):
 raw=(base/'output'/(name+'.glb')).read_bytes()
 n=struct.unpack_from('<I',raw,12)[0]
 d=json.loads(raw[20:20+n])
 def access(i):
  a=d['accessors'][i];view=d['bufferViews'][a['bufferView']]
  k=3 if a['type']=='VEC3' else 1
  dt=np.dtype({5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']])
  return np.ndarray((a['count'],k),dt,raw,n+28+view.get('byteOffset',0)+a.get('byteOffset',0),(view.get('byteStride',k*dt.itemsize),dt.itemsize))
 for obj in d['nodes']:
  if 'mesh' not in obj:continue
  for p in d['meshes'][obj['mesh']]['primitives']:
   v=access(p['attributes']['POSITION'])
   if 'indices' in p:v=v[access(p['indices']).ravel()]
   yield obj['name'],d['materials'][p['material']]['name'],v.reshape(-1,3,3)
def footprint(v):
 t=v[:,:,[0,2]].astype(float)
 a,b,c=t.transpose(1,0,2)
 delta=(b[:,0]-a[:,0])*(c[:,1]-a[:,1])-(b[:,1]-a[:,1])*(c[:,0]-a[:,0])
 return unary_union([Polygon(p) for p in t[abs(delta)>.00001]]).buffer(.006).simplify(.04)
def xy(g,eps=.6):
 for a in getattr(g,'geoms',[g]):
  if a.area>10:print(round(a.area),np.round(np.array(a.simplify(eps).exterior.coords),1).tolist())
if __name__=='__main__':
 for i in ['04001','04002','04003']:
  for name,m,v in primitives('indoor_'+i):
   if 'L1_Slab' in name:xy(footprint(v),1.4)
 for name,m,v in primitives('campus_exterior'):
  if 'SportsCourts' in name and 'line' not in m:
   print(name,m);xy(footprint(v[v[:,0,2]>530]),2)
  if 'Building' in name and m.startswith(('bldg_', 'roof_')):
   for x,z in [(81,3),(173,-212)]:
    w=v[(abs(v[:,0,0]-x)<52)&(abs(v[:,0,2]-z)<52)]
    if len(w):print(m);xy(footprint(w),1)
