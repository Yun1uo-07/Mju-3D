"""Separate residential UV bands above the first ceiling, before carving doors.
Use original per-building vertices as exact keys in the campus batch. Keep the
Mingda entrance fences, support piers and upper balcony geometry in place.
"""
from pathlib import Path
from collections import Counter
import json,struct
import numpy as np
from size import blocks,root
src=root.parent/'mju-life-05/check'
home={k:v for k,v in blocks.items() if v['typ'] not in ('staff','meal')}
panes={'hall_doors','hall_glass','hall_window'}
keys={}
out={k:[] for k in home}
counts=Counter()
def change(file,single):
 raw=bytearray((src/file).read_bytes())
 n=struct.unpack_from('<I',raw,12)[0];g=json.loads(raw[20:20+n])
 def arr(key):
  a=g['accessors'][key];v=g['bufferViews'][a['bufferView']]
  dim={'VEC3':3,'VEC2':2,'SCALAR':1}[a['type']]
  return np.frombuffer(raw,offset=28+n+v.get('byteOffset',0)+a.get('byteOffset',0),dtype={5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']],count=a['count']*dim).reshape(-1,dim)
 changed=Counter()
 for mesh in g['meshes']:
  k=mesh['name'][1:6]
  if single and k not in home:continue
  keep=[]
  for pr in mesh['primitives']:
   mat=g['materials'][pr['material']]['name']
   if mat not in panes and mat not in ('dorm_rail','window_aluminium') and not mat.startswith('hall_'):
    keep.append(pr);continue
   index=arr(pr['indices']).reshape(-1,3)
   pi=pr['attributes']['POSITION'];ui=pr['attributes']['TEXCOORD_0']
   pos=arr(pi);uv=arr(ui)
   pts=pos[index];y=pts[:,:,1];lo=y.min(1);hi=y.max(1)
   if single and mat in panes:
    for i in range(0,len(index),2):
     a,b=pts[i,:2][:,[0,2]]
     uvrow=uv[index[i]]
     bays=round(4*float(uvrow[1,0]-uvrow[0,0]))
     assert bays>0
     out[k].append(dict(a=a.tolist(),b=b.tolist(),bays=bays,material=mat))
   delete=np.zeros(len(index),bool);lift={}
   for j in np.flatnonzero(lo<1.79):
    if single:
     base=1.77 if home[k]['typ']=='new' else .42
     height=home[k]['h'];pitch=(height-base)/home[k]['levels']
     if mat in panes:action='band'
     elif base==.42 and mat=='dorm_rail' and hi[j]<1.52:action='omit'
     elif base==.42 and mat in ('dorm_rail','window_aluminium') and abs(lo[j]-base)<.005:action='post'
     elif mat=='hall_'+home[k]['typ'] and abs(hi[j]-1.03)<.001 and lo[j]>.418:action='omit'
     else:continue
     keys[mat,pts[j].tobytes()]=(action,base,pitch)
    else:
     row=keys.get((mat,pts[j].tobytes()))
     if not row:continue
     action,base,pitch=row
    changed[action]+=1
    if action=='omit' or hi[j]<base+.01:delete[j]=True
    else:
     for v in index[j]:
      if abs(pos[v,1]-base)<.008:lift[v]=(base+pitch,action=='band')
   for v,(h,band) in lift.items():
    pos[v,1]=h
    if band:uv[v,1]+=.5
   if delete.any():
    left=index[~delete]
    if not len(left):continue
    index[:len(left)]=left
    g['accessors'][pr['indices']]['count']=int(left.size)
   if lift:
    for key,a in [(pi,pos),(ui,uv)]:
     g['accessors'][key].update(min=a.min(0).tolist(),max=a.max(0).tolist())
   keep.append(pr)
  mesh['primitives']=keep
 print(file,changed)
 if single:counts.update(changed)
 else:assert counts==changed,(counts,changed)
 header=json.dumps(g,separators=(',',':'),ensure_ascii=False).encode()
 header+=b' '*(-len(header)%4)
 (root/'check'/file).write_bytes(struct.pack('<4sIII4s',b'glTF',2,len(raw)+len(header)-n,len(header),b'JSON')+header+raw[20+n:])
change('shells.glb',True)
change('base.glb',False)
assert len(out)==27 and all(out.values())
(root/'check/service.json').write_text(json.dumps(out,ensure_ascii=False),encoding='utf8')
print(len(out),sum(len(a) for a in out.values()),sum(w['bays']for walls in out.values()for w in walls))
