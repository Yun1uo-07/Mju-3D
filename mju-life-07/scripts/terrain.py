"""Regenerate the far terrain and contact shading in the existing campus metre grid."""
from pathlib import Path
import json
import numpy as np
import cv2
base=Path(__file__).resolve().parents[1]
data=base/'output'
dem=np.load(base/'data/topography.npy')
assert dem.shape==(401,401)
np.rint(dem*10).astype('<i2').tofile(data/'heights.bin')
features=json.loads((base/'data/buildings.geojson').read_text(encoding='utf-8'))['features']
side=3072
mat=np.zeros((side,side),np.uint8)
for feat in features:
    g=feat['geometry']
    for poly in ([g['coordinates']] if g['type']=='Polygon' else g['coordinates']):
        loops=[]
        for loop in poly:
            points=(np.array(loop)[:,:2]-[119.162312,26.069234])*[99994.712806,-110540]
            loops.append(np.rint(side*(.5+points/2048)).astype(np.int32))
        cv2.fillPoly(mat,loops,255)
dist=cv2.distanceTransform(255-mat,cv2.DIST_L2,5)/1.5
occ=.26*np.exp(-dist/1.4)+.18*np.exp(-dist/5.6)
for kern,amp in [(4,0.14),(14,.13)]:
    occ+=amp*cv2.GaussianBlur(mat,(0,0),kern)/255
occ=np.clip(occ,0,.49)
np.rint((1-occ)*255).astype('uint8').tofile(data/'contact.bin')
print(len(features), 'estimated footprint contact shadows',dem.shape,dem.min(),dem.max())
