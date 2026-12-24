"""Cut back the old facades. Interpolate original UVs/normals where a plane splits a triangle.
The 0.6 mesh sources are immutable. Run after loop.py, which writes the shoreline GLB.
"""
from pathlib import Path
import json,struct,numpy as np
root=Path(__file__).resolve().parents[1]
dst=root/'output'
src=root.parent/'mju-life-06'/'output'
def axes(x,z,nx,nz,ranges):
 c,s=np.array([nz,nx])/np.hypot(nx,nz)
 return np.array([x,0,z]),np.array([[c,0,s],[0,1,0],[-s,0,c]]),np.array(ranges)
# Open three vertical bays under the roof along the clock neck. Do not cut either building.
clock=axes(376.8,324,0,1,[[-3.08,3.08],[3.18,20.22],[-5.49,5.394]])
c3=axes(242.46,84.42,-.448,.894,[[-10.74,10.74],[.256,3.284],[-4.6,2.09]])
c2=axes(318.13,175.29,-.939,.343,[[-10.74,10.74],[.256,3.284],[-4.6,2.09]])
info=axes(164,70.27,-.122,.993,[[-9.08,9.08],[.17,8.74],[-4.43,1.04]])
# Open the entire ground-floor breezeway through 04060 (east wing depth ~7.5m, west wing depth ~24.5m).
info_through_e=axes(164,70.27,-.122,.993,[[-9.12,9.12],[.09,4.48],[-9.4,1.2]])
info_through_w=axes(164,70.27,-.122,.993,[[-9.12,3.85],[.09,4.48],[-25.8,-4.0]])
# Local Z runs from the centre line of the gallery towards the outside stair.
def opening(x,z,dx,dz):
 tx,tz=np.array([dx,dz])/np.hypot(dx,dz)
 def at(bounds):return axes(x+tx*4.31,z+tz*4.31,tz,-tx,bounds)
 return [at([[-1.36,1.36],[6.844,9.131],[-.44,7.98]]),at([[-2.35,2.35],[.268,9.37],[4.13,11.43]])]
first=opening(332,204.3,1.6,12.1)
second=opening(281.5,106.7,9.3,10.3)
jobs={'indoor_04001':[clock,*first],'indoor_04002':[c2,*first,*second],'indoor_04003':[c3,second[1]],'facades':[clock,c2,c3,*first,*second],'campus_exterior':[info,info_through_e,info_through_w]}
def cut(tris,box):
 origin,transform,ranges=box
 u=(tris[:,:,:3]-origin)@transform
 inside=np.all((u.max(1)>ranges[:,0]+1e-6)&(u.min(1)<ranges[:,1]-1e-6),axis=1)
 if not inside.any():return tris
 whole=((u>=ranges[:,0])&(u<=ranges[:,1])).all((1,2))
 parts=[]
 for a in tris[inside&~whole]:
  poly=a
  for axis in range(3):
   for edge in (0,1):
    if not len(poly):break
    d=((poly[:,:3]-origin)@transform[:,axis]-ranges[axis,edge])*(1-2*edge)
    if min(d)>=0:continue
    if max(d)<=0:
     outside=poly
     poly=[]
    else:
     outside=[];inner=[]
     for i,p in enumerate(poly):
      if (d[i-1]<0)!=(d[i]<0):
       x=p+(poly[i-1]-p)*(d[i]/(d[i]-d[i-1]))
       inner.append(x);outside.append(x)
      (outside if d[i]<0 else inner).append(p)
     poly=np.array(inner)
    for j in range(2,len(outside)):
     parts.append([outside[0],outside[j-1],outside[j]])
 if not parts:return tris[~inside]
 parts=np.asarray(parts)
 cross=np.cross(parts[:,1,:3]-parts[:,0,:3],parts[:,2,:3]-parts[:,0,:3])
 parts=parts[np.linalg.norm(cross,axis=1)>1e-7]
 parts[:,:,3:6]/=np.maximum(np.linalg.norm(parts[:,:,3:6],axis=2,keepdims=True),1e-8)
 return np.concatenate([tris[~inside],parts])
def rewrite(name,boxes,source=None):
 inp=(source or (dst if name=='campus_exterior' else src))/(name+'.glb')
 data=inp.read_bytes()
 n=struct.unpack_from('<I',data,12)[0];doc=json.loads(data[20:20+n]);buf=memoryview(data)[n+28:]
 oldv=doc['bufferViews'];olda=doc['accessors'];out=bytearray();views=[];acc=[]
 def read(k):
  a=olda[k];v=oldv[a['bufferView']]
  typ={5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]
  cols={'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']]
  return np.ndarray((a['count'],cols),typ,buf,v.get('byteOffset',0)+a.get('byteOffset',0),(v.get('byteStride',np.dtype(typ).itemsize*cols),np.dtype(typ).itemsize))
 def save(k,a):
  hdr=olda[k].copy();v=oldv[hdr['bufferView']].copy()
  if hdr['type']=='SCALAR':
   a=np.asarray(a,dtype='<u4').reshape(-1,1);hdr['componentType']=5125
  else:a=np.asarray(a,dtype='<f4')
  hdr.pop('byteOffset',None);hdr.update(bufferView=len(views),count=len(a))
  if 'min' in hdr:hdr.update(min=a.min(0).tolist(),max=a.max(0).tolist())
  v.pop('byteStride',None);v.update(byteOffset=len(out),byteLength=a.nbytes)
  out.extend(a.tobytes());out.extend(b'\0'*(-len(out)%4))
  acc.append(hdr);views.append(v);return len(acc)-1
 changes=0
 for mesh in doc['meshes']:
  valid=[]
  for p in mesh['primitives']:
   att=p['attributes'];keys=['POSITION','NORMAL','TEXCOORD_0']
   arrays=[read(att[k]) for k in keys];idx=read(p['indices']).ravel()
   pos=arrays[0];lo=pos.min(0);hi=pos.max(0)
   def close(box):
    o,t,r=box
    a=(r.mean(1)@t.T)+o;d=(np.ptp(r,axis=1)*.5)@np.abs(t.T)
    return np.all(hi>a-d)&np.all(lo<a+d)
   if name=='indoor_04001' and doc['materials'][p['material']]['name']=='blue_glaze':
    # Keep clock faces and frames but remove the tinted infill on the shaft.
    centre=pos[idx.reshape(-1,3)].mean(1)
    idx=idx.reshape(-1,3)[~((abs(centre[:,0]-376.8)<4.14)&(abs(centre[:,2]-333.4)<4.16))].ravel()
    if not len(idx):continue
   for b in boxes:
    if not close(b):continue
    material=doc['materials'][p['material']]['name']
    if name=='campus_exterior' and not any(s in material for s in ('bldg','limestone','glaze','pillar','cream_stone','sandstone','building','metal','window','podium_stone')):continue
    tr=np.concatenate(arrays,axis=1)[idx.reshape(-1,3)]
    res=cut(tr,b)
    if res is tr:continue
    changes+=1
    if not len(res):idx=[];break
    # Re-index the remaining vertices, including the new border loops.
    flat=res.reshape(-1,8).astype('<f4')
    _,keep,idx=np.unique(flat.view('V32'),return_index=True,return_inverse=True)
    vert=flat[keep];arrays=[vert[:,:3],vert[:,3:6],vert[:,6:8]]
    idx=idx.ravel()
   if len(idx):
    p['indices']=save(p['indices'],idx)
    for k,a in zip(keys,arrays):att[k]=save(att[k],a)
    valid.append(p)
  assert valid,(name,mesh.get('name'))
  mesh['primitives']=valid
 doc.update(bufferViews=views,accessors=acc,buffers=[dict(byteLength=len(out))])
 header=json.dumps(doc,separators=(',',':'),ensure_ascii=False).encode('utf8');header+=b' '*(-len(header)%4)
 with (dst/(name+'.glb')).open('wb') as f:
  f.write(struct.pack('<4sIII4s',b'glTF',2,28+len(out)+len(header),len(header),b'JSON'));f.write(header)
  f.write(struct.pack('<I4s',len(out),b'BIN\0'));f.write(out)
 print(name,changes,flush=True)
if __name__=='__main__':
 for k,b in jobs.items():rewrite(k,b)
