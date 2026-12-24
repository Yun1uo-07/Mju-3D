"""Silhouette check, not a 3D precision score. Compare normalised 2D masks, no new source images exported."""
from pathlib import Path
import sys,json,cv2,numpy as np
root=Path(__file__).resolve().parents[1]
def read(p):return cv2.imdecode(np.fromfile(p,dtype=np.uint8),cv2.IMREAD_COLOR)
source=read(sys.argv[1])
assert source.shape[:2]==(1152,2048)
sheet=read(root/'preview-pages/model.jpg')
def profile(frame):
 mask=((np.min(frame,axis=2)<202) | ((np.ptp(frame,axis=2)>12)&(np.min(frame,axis=2)<239))).astype('uint8')
 n,labels,stats,_=cv2.connectedComponentsWithStats(mask)
 idx=1+np.argmax(stats[1:,4])
 x,y,w,h=stats[idx,:4]
 # Measure outer shape. Light cream and highlights within the silhouette are foreground.
 region=(labels[y:y+h,x:x+w]==idx).astype('uint8')
 outlines,_=cv2.findContours(region,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)
 m=cv2.drawContours(region,outlines,-1,1,-1).astype(bool)
 scale=600/h;pixels=round(w*scale)
 out=np.zeros((600,600),dtype=bool)
 a=(600-pixels)//2
 out[:,a:a+pixels]=cv2.resize(m.astype('uint8'),(pixels,600),interpolation=cv2.INTER_NEAREST)>0
 return out,round(w/h,4)
rows=[]
for i,((a,b),label) in enumerate(zip([(8,496),(501,814),(816,1295)],['front','side','back'])):
 ref,ra=profile(source[164:1013,a:b])
 render,rb=profile(sheet[:557,i*500:(i+1)*500])
 rows.append(dict(view=label,referenceWidthPerHeight=ra,modelWidthPerHeight=rb,maskIoU=round(float((ref & render).sum()/(ref | render).sum()),4)))
print(rows)
(root/'check/silhouette.json').write_text(json.dumps(rows,indent=2))

assert all(r["maskIoU"]>.913 for r in rows),rows
