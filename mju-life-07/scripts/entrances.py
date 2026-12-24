"""Carve real entrance openings in both the campus batch and individual Blender source shells.
Run after aprons.mjs. The hand-editable overrides are relative to facing IN from the street.
"""
from pathlib import Path
import numpy as np, json,struct,csv
from collections import Counter
from shapely.geometry import box
from size import blocks,local,root
out=root/'output'
check=root/'check'
original=root.parent/'mju-life-hd/output'
changes=json.loads((root/'data/hall-survey.json').read_text(encoding='utf8'))
meta=json.loads((out/'campus_meta.json').read_text(encoding='utf8'))
halls={}
for mid,q in sorted(blocks.items()):
 if q['typ'] in ['meal','staff']: continue
 wide=mid=='04056'
 width=4.62 if wide else 3.855
 # The projecting centre bay faces Songyuan across the lane. Use its clear
 # width, rather than pushing the lobby through the two side returns.
 if mid=='04015':width=2.94
 depth=10.8 if wide else 6.26 if mid=='04023' else 7.42
 shape=local(mid)
 if not shape.buffer(.15).covers(box(-width,.18,width,depth)): depth=6.26
 assert shape.buffer(.15).covers(box(-width,.18,width,depth)),mid
 h=dict(w=width,depth=depth,threshold=.24 if not wide else 1.77,ceiling=2.59 if not wide else 3.45,
        gate=4.26 if wide else 3.20,side=-1 if wide or int(mid)%2==0 else 1,
        spacing=1.13 if wide else 1.23,lanes=6 if wide else 2,
        basis='门口及大厅全景，服务台用途、方位与通道尺寸推定' if wide else '按用户描述和本楼净空推定，生管室方向未核实')
 if mid=='04015':h['basis']='入口朝一堂，据现场反馈。取西面中间凸出开间，生管室方向、门宽待核'
 h.update(changes.get(mid,{}))
 assert h['side'] in [-1,1] and h['lanes'] in (2,3,6)
 h['centres']=[round((j-(h['lanes']-1)//2)*h['spacing']*(-h['side']),3) for j in range(h['lanes'])]
 halls[mid]=h
meta['lobbies']=halls
(out/'campus_meta.json').write_text(json.dumps(meta,ensure_ascii=False,separators=(',',':')),encoding='utf8')
with (root/'门厅实拍核对.csv').open('w',encoding='utf-8-sig',newline='') as fp:
 w=csv.writer(fp);w.writerow(['编号','公寓','模型生管室（站在门外朝里看）','模型通道数','模型进深（米）','依据','现场方向','实拍张数'])
 for mid,q in halls.items():w.writerow(['B'+mid,blocks[mid]['name'],'左' if q['side']==-1 else '右',q['lanes'],q['depth'],q['basis'],'',''])
def split(poly,signed):
 high=[];low=[]
 for i,B in enumerate(poly):
  A=poly[i-1];va=signed(A);vb=signed(B)
  if (va>0)!=(vb>0):
   q=A+(B-A)*(va/(va-vb));high.append(q);low.append(q)
  (high if vb>0 else low).append(B)
 return high,low
def subtract(poly,bounds):
 # Positive distance is outside the cutter. Remaining polygons stay convex.
 for bound in bounds:
  out,poly=split(poly,bound)
  for i in range(1,len(out)-1):
   tri=np.array([out[0],out[i],out[i+1]])
   if np.linalg.norm(np.cross(tri[1,:3]-tri[0,:3],tri[2,:3]-tri[0,:3]))>1.e-7:yield tri
  if len(poly)<3:break
def glb(p):
 raw=p.read_bytes();n=struct.unpack_from('<I',raw,12)[0]
 return json.loads(raw[20:20+n]),memoryview(raw)[28+n:]
def carve(source,target):
 g,raw=glb(source)
 counts=Counter();data=bytearray()
 def array(i):
  a=g['accessors'][i];view=g['bufferViews'][a['bufferView']]
  dt={5126:'<f4',5125:'<u4',5123:'<u2'}[a['componentType']]
  width={'SCALAR':1,'VEC3':3,'VEC2':2}[a['type']]
  return np.frombuffer(raw,dtype=dt,offset=view.get('byteOffset',0),count=a['count']*width).reshape(-1,width)
 def store(i,arr):
  a=g['accessors'][i];view=g['bufferViews'][a['bufferView']]
  a['count']=len(arr)
  view['byteOffset']=len(data);view['byteLength']=arr.nbytes
  if 'min' in a:a['min']=arr.min(axis=0).tolist()
  if 'max' in a:a['max']=arr.max(axis=0).tolist()
  data.extend(arr.tobytes());data.extend(b'\0'*(-len(data)%4))
 for mesh in g['meshes']:
  key=mesh['name']
  allowed=list(halls) if key=='Campus_Buildings_Exterior' else [k for k in halls if key.startswith('B'+k+'_')]
  for prim in mesh['primitives']:
   idx=prim['indices'];keys=[prim['attributes'][k] for k in ('POSITION','NORMAL','TEXCOORD_0')]
   ii=array(idx);p,n,uv=[array(i) for i in keys]
   xyz=p[ii.reshape(-1,3)]
   hi=xyz.max(axis=1);lo=xyz.min(axis=1)
   drop=np.zeros(len(xyz),bool);extra=[]
   for mid in allowed:
    wide=mid=='04056'
    x,y,u,v=blocks[mid]['door']
    width,outer,inner,top=(4.34,.924,1.13,4.442) if wide else (1.84,1.654,.482,2.838)
    if not wide:inner=halls[mid]['depth']+.022
    cap=not wide and g['materials'][prim['material']]['name']=='ashlar'
    # The original stone floor was 18 cm above the new threshold. Clip
    # the full top face inside, keep the outside plinth intact under windows.
    if cap:width=halls[mid]['w']+.025
    ix=np.flatnonzero((lo[:,0]<x+11)&(hi[:,0]>x-11)&(lo[:,2]<-y+11)&(hi[:,2]>-y-11)&(lo[:,1]<top)&(hi[:,1]>.077)&~drop)
    if not len(ix):continue
    a=(xyz[ix, :,0]-x);b=(xyz[ix,:,2]+y)
    xx=u*a-v*b;dd=v*a+u*b
    hit=ix[(xx.max(1)>-width)&(xx.min(1)<width)&(dd.max(1)>-inner)&(dd.min(1)<outer)]
    if not len(hit):continue
    if cap:
     lateral=abs((xyz[hit,:,0]-x)*u-(xyz[hit,:,2]+y)*v)
     hit=hit[(lo[hit,1]>.401)|(lateral.min(axis=1)<1.84)|(np.ptp(xyz[hit,:,0]*u-xyz[hit,:,2]*v,axis=1)>4.)]
    distances=[lambda a:a[1]-top,lambda a:(a[0]-x)*u-(a[2]+y)*v-width,lambda a:-(a[0]-x)*u+(a[2]+y)*v-width,lambda a:(a[0]-x)*v+(a[2]+y)*u-outer,lambda a:-(a[0]-x)*v-(a[2]+y)*u-inner]
    drop[hit]=True;counts[mid]+=len(hit)
    for tri in ii.reshape(-1,3)[hit]:
     if cap:width=halls[mid]['w']+.025 if p[tri,1].min()>.401 else 1.84
     joined=np.column_stack((p[tri],n[tri],uv[tri])).astype('d')
     extra.extend(subtract(joined,distances))
   if drop.any():
    keep=ii.reshape(-1,3)[~drop].flatten()
    allpts=np.column_stack((p[keep],n[keep],uv[keep]))
    if extra:allpts=np.vstack([allpts,np.array(extra).reshape(-1,8)])
    out=np.asarray(allpts,dtype='<f4')
    p,n,uv=out[:,:3],out[:,3:6],out[:,6:]
    ii=np.arange(len(p),dtype='<u4').reshape(-1,1)
    g['accessors'][idx]['componentType']=5125
   for i,arr in zip(keys+[idx],[p,n,uv,ii]):store(i,arr)
 assert set(counts)==set(halls),counts
 g['buffers'][0]['byteLength']=len(data)
 js=json.dumps(g,separators=(',',':')).encode();js+=b' '*(-len(js)%4)
 with target.open('wb') as fp:
  fp.write(struct.pack('<4sIII4s',b'glTF',2,len(js)+len(data)+28,len(js),b'JSON'));fp.write(js)
  fp.write(struct.pack('<I4s',len(data),b'BIN\0'));fp.write(data)
 print(source.name,len(counts),sum(counts.values()))
carve(check/'shells.glb',check/'open-shells.glb')
carve(check/'base.glb',check/'open-base.glb')
# loop.py has already merged the current shoreline and navigation graph.
old,buf=glb(out/'campus_exterior.glb')
new={m['name']:(m,d,z) for d,z in [glb(check/'open-base.glb')] for m in d['meshes']}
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
