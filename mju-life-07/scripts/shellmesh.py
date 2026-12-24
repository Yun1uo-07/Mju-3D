import numpy as np,json,struct
from pathlib import Path
def glb(file):
 raw=Path('output/'+file+'.glb').read_bytes()
 n=struct.unpack_from('<I',raw,12)[0];d=json.loads(raw[20:20+n])
 def arr(k):
  t=d['accessors'][k];v=d['bufferViews'][t['bufferView']]
  cols={'VEC3':3,'VEC2':2,'SCALAR':1}[t['type']];dtype={5123:'<u2',5125:'<u4',5126:'<f4'}[t['componentType']]
  return np.ndarray((t['count'],cols),dtype,raw,n+28+v.get('byteOffset',0)+t.get('byteOffset',0),(v.get('byteStride',np.dtype(dtype).itemsize*cols),np.dtype(dtype).itemsize))
 for node in d['nodes']:
  if 'mesh' not in node:continue
  mesh=d['meshes'][node['mesh']]
  q=node.get('rotation',[0,0,0,1])
  s=node.get('translation',[0,0,0]);angle=2*np.arctan2(q[1],q[3])
  c,b=np.cos(angle),np.sin(angle)
  mat=np.array([[c,0,b],[0,1,0],[-b,0,c]],dtype='f4')
  for pr in mesh['primitives']:
   name=d['materials'][pr['material']]['name']
   ids=(arr(pr['indices']) if 'indices' in pr else np.arange(d['accessors'][pr['attributes']['POSITION']]['count'])).reshape(-1,3)
   pts=arr(pr['attributes']['POSITION'])[ids];N=arr(pr['attributes']['NORMAL'])[ids[:,0]]
   if s!=[0,0,0] or abs(angle)>.0001:
    pts=pts@mat.T+np.asarray(s,dtype='f4');N=N@mat.T
   yield mesh.get('name',node.get('name','')),name,pts,N
