"""Close tiny trapped sidewalk triangles in the paved area at the north bend.
Use the existing road vertices so normals and texture mapping stay continuous.
"""
from pathlib import Path
import json, struct
import numpy as np
import shapely as sh
root=Path(__file__).resolve().parents[1]
src=root/'output/campus_exterior.glb'
buf=src.read_bytes()
n=struct.unpack_from('<I',buf,12)[0]
g=json.loads(buf[20:20+n])
binary=bytearray(buf[28+n:])
def fetch(mesh,material):
 m=next(x for x in g['meshes'] if x['name']==mesh)
 prim=next(x for x in m['primitives'] if g['materials'][x['material']]['name']==material)
 def arr(key,dtype):
  a=g['accessors'][key]
  v=g['bufferViews'][a['bufferView']]
  return np.frombuffer(binary,dtype,offset=v.get('byteOffset',0)+a.get('byteOffset',0),count=v['byteLength']//4).reshape(-1,3).copy()
 key=prim['indices']
 assert g['accessors'][key]['componentType']==5125
 v=arr(prim['attributes']['POSITION'],'<f4')
 return key,arr(key,'<u4'),v[:,[0,2]].astype(float)
def update(key,ids):
 a=g['accessors'][key]
 v=g['bufferViews'][a['bufferView']]
 raw=ids.astype('<u4').tobytes()
 v.update(byteOffset=len(binary),byteLength=len(raw))
 binary.extend(raw)
 a['count']=int(ids.size)
r,idx,v=fetch('Campus_Roads','road_asphalt')
roads=sh.union_all(sh.polygons(v[idx])).intersection(sh.box(-159,-180,-123,-142))
patches=[sh.Polygon(x) for x in roads.interiors if sh.Polygon(x).area<2]
if not patches:
 print('North bend continuous')
 quit()
def triangles(poly):
 from shapely.ops import triangulate
 for tri in triangulate(poly):
  if not poly.covers(tri):continue
  pts=sh.get_coordinates(sh.orient_polygons(tri,exterior_cw=True))[:3]
  yield [np.flatnonzero((v==p).all(1))[0] for p in pts]
added=np.array([t for poly in patches for t in triangles(poly)])
area=sum(p.area for p in patches)
assert abs(sh.area(sh.polygons(v[added])).sum()-area)<1e-5
update(r,np.vstack([idx,added]))
# Trim only the kerb inside the junction. Keep the actual roadside on either side.
k,ii,z=fetch('Campus_Kerbs','ashlar')
p=z[ii].mean(1)
cut=sh.contains_xy(sh.union_all(patches).buffer(.115),*p.T)
assert 0<cut.sum()<50
update(k,ii[~cut])
g['buffers'][0]['byteLength']=len(binary)
header=json.dumps(g,ensure_ascii=False,separators=(',',':')).encode()
header+=b' '*(-len(header)%4)
out=struct.pack('<4sIII4s',b'glTF',2,len(header)+len(binary)+28,len(header),b'JSON')+header+struct.pack('<I4s',len(binary),b'BIN\x00')+binary
dst=src.with_suffix('.tmp')
dst.write_bytes(out)
dst.replace(src)
stats=dict(area=round(area,3),holes=len(patches),facesAdded=len(added),curbFacesRemoved=int(cut.sum()))
(root/'check/junction.json').write_text(json.dumps(stats))
print(stats)
