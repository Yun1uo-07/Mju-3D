"""Blender -> game: one indexed mesh per surface class per model and LOD, with linear vertex colour."""
import struct,json,numpy as np
from pathlib import Path
from collections import defaultdict
base=Path(__file__).resolve().parents[1]/'output'
raw=(base/'courts.glb').read_bytes()
n=struct.unpack_from('<I',raw,12)[0];g=json.loads(raw[20:20+n])
binary=memoryview(raw)[n+28:]
def read(i):
 a=g['accessors'][i];v=g['bufferViews'][a['bufferView']]
 return np.frombuffer(binary,dtype={5123:'<u2',5125:'<u4',5126:'<f4',5121:'u1'}[a['componentType']],count=a['count']*(3 if a['type']=='VEC3' else 1),offset=v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(a['count'],-1)
acc=[];views=[];data=bytearray()
def write(arr,kind,ctype,indices=False,norm=False):
 a=dict(bufferView=len(views),componentType=ctype,count=len(arr),type=kind)
 if not indices and not norm:a.update(min=arr.min(axis=0).tolist(),max=arr.max(axis=0).tolist())
 if norm:a.update(normalized=True)
 views.append(dict(buffer=0,byteOffset=len(data),byteLength=arr.nbytes,target=34963 if indices else 34962))
 data.extend(arr.tobytes());data.extend(b'\0'*(-len(data)%4));acc.append(a)
 return len(acc)-1
for mesh in g['meshes']:
 groups=defaultdict(list)
 for p in mesh['primitives']:
  m=g['materials'][p['material']]
  name=m['name'].removeprefix('Court_')
  buckets={'steel':3,'inox':3,'frit':4,'smokePanel':4,'creamLight':2,'arrow':5,'stoneFloor':6,'slabFloor':6,'lcd':7,'oak':8,'veneer':8}
  bucket=buckets.get(name,1 if name in ['deep','glaze','sky','glass'] else 2 if name=='optic' else 0)
  pos=read(p['attributes']['POSITION']);nor=read(p['attributes']['NORMAL']);idx=read(p['indices'])
  color=np.tile(np.round(np.array(m['pbrMetallicRoughness']['baseColorFactor'])*255).astype('u1'),(len(pos),1))
  groups[bucket].append((pos,nor,color,idx))
 mesh['primitives']=[]
 for typ,items in groups.items():
  pts,ns,cs,indices=zip(*items)
  pos=np.concatenate(pts);normal=np.round(np.concatenate(ns)*127).clip(-127,127).astype('i1')
  # Normals are written as float vec3 for WebGL alignment.
  idx=np.concatenate([x.astype('<u4')+int(off) for x,off in zip(indices,np.cumsum([0]+[len(v) for v in pts]))])
  small=len(pos)<65535
  mesh['primitives'].append(dict(material=typ,mode=4,attributes=dict(POSITION=write(pos,'VEC3',5126),NORMAL=write(normal.astype('<f4')/127.,'VEC3',5126),COLOR_0=write(np.concatenate(cs),'VEC4',5121,norm=True)),indices=write(idx.astype('<u2' if small else '<u4'),'SCALAR',5123 if small else 5125,True)))
g.update(accessors=acc,bufferViews=views,buffers=[dict(byteLength=len(data))],materials=[dict(name='Courts_'+name,pbrMetallicRoughness=dict(metallicFactor=m,roughnessFactor=r)) for name,m,r in [('masonry',.045,.72),('glass',.46,.17),('lighting',.22,.49),('brushed',.76,.28),('clear',.10,.21),('status',.05,.42),('tile',.09,.32),('lcd',.09,.29),('timber',.03,.54)]])
js=json.dumps(g,separators=(',',':')).encode();js+=b' '*(-len(js)%4)
with (base/'residence.glb').open('wb') as f:
 f.write(struct.pack('<4sIII4s',b'glTF',2,len(js)+len(data)+28,len(js),b'JSON'));f.write(js)
 f.write(struct.pack('<I4s',len(data),b'BIN\0'));f.write(data)
print(len(g['meshes']),len(data))
