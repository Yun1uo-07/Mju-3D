"""Measure projected contours on signs from the photographer's 21 December set.
Stores polygons only. No source photos, people, numbers on vehicles or metadata in app.
"""
import json,cv2,numpy as np
from pathlib import Path
base=Path(__file__).resolve().parents[1]
res={}
def measure(n,quad,w,h,select,close=2,area=75):
 p=next((base.parent/'pic').glob('*_'+str(n)+'_*.jpg'))
 frame=cv2.imdecode(np.frombuffer(p.read_bytes(),dtype=np.uint8),cv2.IMREAD_COLOR)
 src=np.array(quad,'f')*(frame.shape[0]/(1008 if n==123 else 1100))
 dst=np.array([(0,0),(w,0),(w,h),(0,h)],'f')
 b,g,r=cv2.split(cv2.GaussianBlur(cv2.warpPerspective(frame,cv2.getPerspectiveTransform(src,dst),(w,h)),(3,3),0).astype('f'))
 mask=np.uint8(select(b,g,r))*255
 mask=cv2.morphologyEx(mask,cv2.MORPH_CLOSE,np.ones((close,close),np.uint8))
 rings,_=cv2.findContours(mask,cv2.RETR_LIST,cv2.CHAIN_APPROX_SIMPLE)
 paths=[cv2.approxPolyDP(c,.85,True).reshape((-1,2)).tolist() for c in rings if cv2.contourArea(c)>area]
 if n==122:paths=[p for p in paths if min(a[0] for a in p)>2 and max(a[0] for a in p)<w-2 and min(a[1] for a in p)>2]
 res[n]=[w,h,paths];print(n,len(paths))
measure(120,[(279,430),(498,387),(498,439),(279,478)],1200,196,lambda b,g,r:(b>r+21)&(b>g+12),4)
measure(119,[(185,399),(445,418),(444,481),(184,460)],1550,345,lambda b,g,r:(r>g+33)&(r>b+27)&(r>113),2)
measure(122,[(466,150),(617,134),(736,811),(497,847)],265,1030,lambda b,g,r:(b<110)&(r<115)&(g<109),3,135)
measure(123,[(220,397),(516,357),(517,417),(220,456)],1260,371,lambda b,g,r:((g<140)&(b<150)&(r>g+11)),3,130)
(base/'preview/traces.json').write_text(json.dumps(res,separators=(',',':')))
