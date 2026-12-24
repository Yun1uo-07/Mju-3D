"""Metric, top-down ambient occlusion around wall feet and columns. No aerial imagery."""
import numpy as np,cv2,json,struct
from pathlib import Path
base=Path(__file__).resolve().parents[1]
root=base/'output'
px=5
side=640*px
wall=np.zeros((side,side),np.uint8); roof=wall.copy()
def read(f):
    f.seek(12);n=struct.unpack('<I',f.read(4))[0];f.seek(20)
    meta=json.loads(f.read(n));f.read(8)
    return meta,f.read()
def fetch(j):
    a=meta['accessors'][j]
    v=meta['bufferViews'][a['bufferView']]
    dt={5123:'<u2',5125:'<u4',5126:'<f4',5121:'u1'}[a['componentType']]
    k=a['count']*(3 if a['type']=='VEC3' else 1)
    return np.frombuffer(buf,dt,k,offset=v.get('byteOffset',0)+a.get('byteOffset',0))
def pix(points):
    return np.rint((points+[163,172])*px).astype('int32')
for mid in ['04001','04002','04003','04063']:
    with open(root/('indoor_'+mid+'.glb'),'rb') as f:meta,buf=read(f)
    for obj in meta['meshes']:
        name=obj['name']
        if not any(key in name for key in ['ExtWalls','Slab','Pillars','Arcade','Gallery','Stairs']):continue
        for part in obj['primitives']:
            pos=fetch(part['attributes']['POSITION']).reshape(-1,3)
            tris=pos[fetch(part['indices']).reshape(-1,3)]
            low=tris[:,:,1].min(axis=1);high=tris[:,:,1].max(axis=1)
            contact=tris[(low<.96)&(high>.45)&(high-low>.21)]
            for tri in pix(contact[:,:,[0,2]]):cv2.fillConvexPoly(wall,tri,255)
            overhead=tris[(low>2.22)&(high<11.4)&(high-low<.025)]
            for tri in pix(overhead[:,:,[0,2]]):cv2.fillConvexPoly(roof,tri,255)
for x,z in json.loads((root/'pillars.json').read_text()):
    cv2.circle(wall,tuple(pix(np.array([x,z]))),3,255,-1)
trees=json.load(open(root/'campus_meta.json',encoding='utf8'))['planting']
for x,z,k,_ in trees:
    if -160<x<476 and -170<z<460:cv2.circle(wall,tuple(pix(np.array([x,z]))),max(1,round(k*1.1)),255,-1)
dst=cv2.distanceTransform(255-wall,cv2.DIST_L2,5)/px
oc=.47*np.exp(-dst/.54)+.235*np.exp(-dst/2.3)
for k,w in [(3,.17),(13,.24)]:oc+=cv2.GaussianBlur(roof,(0,0),k)*(w/255.)
np.rint(255*np.clip(1-oc,.196,1.)).astype('uint8').tofile(root/'portico.bin')
print('Wall pixels',np.count_nonzero(wall),'Covered m2',np.count_nonzero(roof)/px**2)
