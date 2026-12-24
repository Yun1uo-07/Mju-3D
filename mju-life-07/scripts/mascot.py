"""Reconstruct the supplied 3 views as a smooth implicit rest mesh in image-space units.
Y increases down the sheet.  X is signed from the centre.  Z is forward.
Run with system Python before blender/mascot.py. No image pixels used in game.
"""
from pathlib import Path
import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import map_coordinates
base=Path(__file__).resolve().parents[1]
def blend(a,b,k):
 return np.minimum(a,b)-np.square(np.maximum(0,k-np.abs(a-b)))*(.25/np.maximum(k,.01))
def ramp(v,l,h):
 d=np.clip((v-l)/(h-l),0,1)
 return d*d*(3-2*d)
# body cross sections (scanline, half width, near/far in profile)
# 2048 x 1152 reference mapped to the 607 unit rig. Interpolate squared radii for smooth caps.
body=np.array([
 [133,.2,23.95,24.05],[136,20,2,47],[142,33,-9,57],[150,42,-18,66],
 [160,49,-26,72],[175,54,-35,78],[190,57,-43,82],[205,59.5,-49,86.8],
 [212,61,-53,85.6],[225,64,-58,80],[240,70,-63,73],[256,78,-69,69],
 [270,89,-74,69],[280,96,-77,71],[296,100,-81,76],[320,99,-85,85],
 [341,102,-87,95],[365,110,-89,105],[393,118,-91,119],[425,122,-92,130],
 [445,123,-91.6,130.3],[470,120,-88,126],[491,114,-83,120],[513,104,-76,111],
 [532,94,-64,98],[549,79,-46,82],[561,59,-25,59],[569,36,-6,37],[573,.3,15,15.1]])
def section(x,y,z,rows):
 h,u,b,c=rows.T
 a2,mid,r2=PchipInterpolator(h,np.stack((u*u,(b+c)*.5,((c-b)*.5)**2),1))(y.clip(h[0],h[-1])).astype('f').transpose(3,0,1,2)
 a,r=np.sqrt(a2),np.sqrt(r2)
 b,c=mid-r,mid+r
 f=(np.sqrt((x/a)**2+((z-(c+b)*.5)/r)**2)-1)*np.minimum(r,a)
 return np.maximum(f, np.maximum(rows[0,0]-y,y-rows[-1,0]))
def loft(x,y,z,rows):
 data=np.array(rows)
 cx,cz,rx,rz=PchipInterpolator(data[:,0],data[:,1:])(y.clip(data[0,0],data[-1,0])).astype('f').transpose(3,0,1,2)
 cap=np.maximum(0,np.maximum(data[0,0]-y,y-data[-1,0]))
 return (np.sqrt(((x-cx)/rx)**2+((z-cz)/rz)**2+(cap/rx)**2)-1)*np.minimum(rx,rz)
def ball(x,y,z,c,r,a=0):
 u,v,w=x-c[0],y-c[1],z-c[2]
 s,t=np.sin(a),np.cos(a)
 return (np.sqrt(((u*t-w*s)/r[0])**2+(v/r[1])**2+((u*s+w*t)/r[2])**2)-1)*min(r)
def field(x,y,z):
 x=abs(x)
 f=section(x,y,z,body)
 arm=loft(x,y,z,[(277,75,-3,14,21),(302,93,-2,25,33),(335,114,0,28,39),(359,131,0,25,40),(380,140,1,24,39),(411,148,9,22,38),(434,150,23,21,34),(462,148,39,20,29),(497,145,52,14.4,19),(514,143,55,15,16),(530,139,56,13,15),(537,136,57,10,12)])
 finger=loft(x,y,z,[(504,136,60,6,10),(515,128,64,5.6,8),(526,122,66,4.3,6)])
 arm=blend(arm,finger,4)
 leg=loft(x,y,z,[(535,60,19,36,44),(569,61,18,35,39),(605,66,14,28,32),(640,70,6,21,24),(677,76,-1,12,15),(700,79,-3,9.3,12),(720,79,-4,14,19)])
 foot=ball(x,y,z,(87,723,17),(20,14,40),.4)
 for c in [(120,730,55),(100,731,62)]:
  foot=blend(foot,ball(x,y,z,c,(11,9,39),.62 if c[0]>115 else .32),7)
 leg=blend(leg,foot,13)
 lower=blend(f,leg,21)
 k=1+49*ramp(y,354,291)
 d=blend(lower,arm,k)
 return np.maximum(d,y-740),np.clip(.5+(lower-arm)/(2*k),0,1),np.clip(.5+(f-leg)/56,0,1)
# Dual-grid surface nets. Generate one vertex for each cell with a zero crossing.
def nets(d):
 flags=d<0
 starts=[]; ends=[]; faces=[]
 for i in range(3):
  di=np.eye(3,dtype=int)[i];dj=np.roll(di,1);dk=np.roll(di,2)
  a=np.argwhere(np.diff(flags,axis=i))
  side=flags[tuple(a.T)]
  starts.append(a);ends.append(a+di)
  face=np.stack([a,a-dj,a-dj-dk,a-dk],axis=1)
  face[~side]=face[~side,::-1]
  faces.append(face)
 starts=np.concatenate(starts);ends=np.concatenate(ends)
 v=d[tuple(starts.T)];t=v/(v-d[tuple(ends.T)])
 pos=starts+(ends-starts)*t[:,None]
 index=np.ravel_multi_index(tuple(np.concatenate(faces).reshape(-1,3).T),d.shape)
 _,inverse=np.unique(index,return_inverse=True)
 ids=inverse.flatten()
 count=np.bincount(ids)
 xyz=np.stack([np.bincount(ids,weights=np.repeat(p,4))/count for p in pos.T],axis=1)
 return xyz,ids.reshape(-1,4)
step=2.0
origin=np.array([-200,120,-120])
x,y,z=[a.astype('f') for a in np.ogrid[-200:200:step,120:755:step,-120:155:step]]
d,a,l=field(x,y,z)
p,cells=nets(d)
arm,leg=(map_coordinates(v,p.T,order=1) for v in [a,l])
xyz=p*step+origin
X,Y,Z=xyz.T
# Smooth deformation weights along the surface, without bleeding across the arm gap.
edges=np.stack([cells,np.roll(cells,1,axis=1)],axis=-1).reshape(-1,2)
a,b=edges.T
n=np.bincount(a)
arm=np.where(Y>355,np.round(arm),arm)
for it in range(60):
 arm=.25*arm+.75*np.bincount(a,weights=arm[b])/np.maximum(1,n)
leg*=1-arm
# Soft colour transitions. All colour swatches are sRGB.
def mix(c1,c2,t):return np.array(c1)+(np.array(c2)-c1)*t[:,None]
basecoat=mix([255,223,56],[229,139,31],ramp(Y,278,698))
basecoat=mix(basecoat,[251,169,37],np.exp(-((Y-215)/39)**2)*ramp(Z,18,75)*.81)
# A rounded bib follows the front instead of clipping the bottom with a horizontal plane.
edge=np.sqrt((X/123)**2+((Y-428)/np.where(Y<428,116,64))**2)
bib=(1-ramp(edge,.921,1.077))*ramp(Z,11,39)*(1-arm)**2
basecoat=mix(basecoat,[255,235,205],bib)
basecoat=mix(basecoat,[77,58,43],ramp(Y,482,520)*arm)
basecoat=mix(basecoat,[189,135,74],ramp(Y,665,725)*leg)
basecoat=mix(basecoat,[104,75,48],ramp(Y,710,742)*ramp(Z,24,93))
np.savez(base/'check/mascot.npz',xyz=xyz,quads=cells,arm=arm,leg=leg,color=basecoat)
print(len(xyz),len(cells),xyz.min(0),xyz.max(0))
