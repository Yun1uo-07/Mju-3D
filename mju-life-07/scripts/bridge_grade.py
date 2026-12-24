"""Elevate the existing S bend as one unit, keeping bearings on the river bed."""
from pathlib import Path
import json,struct
import numpy as np
from shapely import LineString,points,distance,line_locate_point
root=Path(__file__).resolve().parents[1]/'output'
src=root/'campus_exterior.glb'
buf=bytearray(src.read_bytes())
n=struct.unpack_from('<I',buf,12)[0]
g=json.loads(buf[20:20+n])
def array(i):
 a=g['accessors'][i]
 v=g['bufferViews'][a['bufferView']]
 assert a['componentType']==5126
 return np.ndarray((a['count'],3),'<f4',buf,28+n+v.get('byteOffset',0)+a.get('byteOffset',0),(v.get('byteStride',12),4))
dst=root/'campus_meta.json'
m=json.loads(dst.read_text(encoding='utf8'))
bridge=next(b for b in m['crossings'] if b['id']=='zhishan')
axis=np.asarray(bridge['axisXZ'])
s=LineString(axis)
station=np.r_[0,np.cumsum(np.linalg.norm(np.diff(axis,axis=0),axis=1))]
# 2.65 m of additional rise, not a surveyed height. Tangent returns to
# horizontal at both ends. There is no change to the two short kerb ramps.
rise=2.65
def lift(d):return rise*np.sin(np.pi*d/s.length)**2
def slope(d):return rise*np.pi/s.length*np.sin(2*np.pi*d/s.length)
mesh=next(q for q in g['meshes'] if q['name']=='Campus_Bridges')
changed=0
for r in mesh['primitives']:
 key=r['attributes']['POSITION']
 a=g['accessors'][key]
 pos=array(key)
 normals=array(r['attributes']['NORMAL'])
 near=np.where((pos[:,0]>-167)&(pos[:,0]<-126)&(pos[:,2]>-147)&(pos[:,2]<51))[0]
 if not len(near):continue
 v=points(pos[near][:,[0,2]])
 mask=distance(v,s)<5.85
 idx=near[mask]
 if not len(idx):continue
 if g['materials'][r['material']]['name']=='road_asphalt':
  assert pos[idx,1].max()<.44,'Rebuild from loop.py before applying the bridge profile again.'
 t=line_locate_point(s,v[mask])
 k=(np.searchsorted(station,t,side='right')-1).clip(0,len(axis)-2)
 unit=(axis[k+1]-axis[k])/(station[k+1]-station[k])[:,None]
 foot=pos[idx,1]<.03
 pos[idx,1]+=lift(t)
 pos[idx[foot],1]=-.44
 N=normals[idx].astype(float)
 N[:,[0,2]]-=unit*(slope(t)*N[:,1])[:,None]
 normals[idx]=N/np.linalg.norm(N,axis=1,keepdims=True).clip(1e-8)
 a.update(min=pos.min(0).tolist(),max=pos.max(0).tolist())
 changed+=len(idx)
assert changed>30000
bridge.update(deckY=(.435+lift(station)).round(5).tolist(),riseEstimate=rise,gradeSource='用户确认图书馆旁桥梁有高差，暂按西侧至善桥估算，未实测')
head=json.dumps(g,separators=(',',':'),ensure_ascii=False).encode()
head+=b' '*(-len(head)%4)
with src.open('wb') as f:
 f.write(struct.pack('<4sIII4s',b'glTF',2,len(buf)+len(head)-n,len(head),b'JSON'))
 f.write(head);f.write(buf[n+20:])
dst.write_text(json.dumps(m,ensure_ascii=False,separators=(',',':')),encoding='utf8')
print('Zhishan',changed,'vertices, deck',max(bridge['deckY']),'max grade',round(np.pi*rise/s.length,4))
