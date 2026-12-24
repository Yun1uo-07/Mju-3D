"""Find actual setbacks before placing lights and signage; field axes face the viewer."""
from survey import *
stations=json.load(open(base/'preview/stations.json',encoding='utf8'))
buf=(base/'output/field.glb').read_bytes()
d=json.loads(buf[20:20+struct.unpack_from('<I',buf,12)[0]])
sites={}
for o in d['nodes']:
 k=o.get('name')
 if k not in stations:continue
 if 'matrix' in o:
  a=o['matrix'];sites[k]=[a[12],a[14],np.arctan2(a[8],a[10])]
  continue
 x,y,z=o['translation']
 r=o.get('rotation',[0,0,0,1])
 sites[k]=[x,z,2*np.arctan2(r[1],r[3])]
def space(f):
 x,z,rot=sites[f]
 c,s=np.cos(rot),np.sin(rot)
 mats=[]
 for glb in ['campus_exterior','indoor_04063','facades','residence','indoor_04002','indoor_04003']:
  for name,m,v in primitives(glb):
   X,Y,Z=v.transpose(2,0,1)
   clip=np.any((abs(X-x)<42)&(abs(Z-z)<42),1)
   if not clip.any():continue
   local=(v[clip]-[x,0,z])@np.array([[c,0,s],[0,1,0],[-s,0,c]])
   mats.append((name,m,local))
 return mats
def cast(mats,at,axis=2):
 out=[]
 for n,m,v in mats:
  a,b,c=np.delete(v,axis,2).transpose(1,0,2)
  def det(l,r):return l[:,0]*r[:,1]-l[:,1]*r[:,0]
  D=det(b-a,c-a)
  S=det(b-a,at-a)/(D+1e-20)
  T=det(at-a,c-a)/(D+1e-20)
  ok=(S>=0)&(T>=0)&(S+T<=1)&(abs(D)>1e-6)
  u=v[:,0,axis]*(1-S-T)+v[:,1,axis]*T+v[:,2,axis]*S
  out.extend((round(float(k),2),m) for k in u[ok] if -3.6<k<14)
 return ' '.join(str(a)+'/'+b for a,b in sorted(set(out)))
if __name__=='__main__':
 import sys
 for k in sys.argv[1:]:
  mt=space('pic'+k)
  for x,y in [(0.1,2),(.1,5.44),(-3.6,2.2),(4.8,2),(4.72,5.44),(-7.95,2.9)]:
   print(k,x,y,cast(mt,[x,y])[-126:])
  if k in ['226','225']:
   for z in [1,4.6,8.4,10.2,13,19]:
    print(k,'ceil',z,cast(mt,[1.44,z],1)[-130:])
