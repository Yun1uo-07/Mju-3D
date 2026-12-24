"""Local facade relief, separate from walkable geometry. Run wall-study.py first."""
import sys,json,csv,math
from pathlib import Path
import numpy as np
import shapely as sh
from shellmesh import glb
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root.parent))
from glb_writer import GlbScene
scene=GlbScene()
groups={}
for name,rgb in dict(joint=(.24,.235,.205),trim=(.655,.613,.529),clay=(.54,.385,.255),base=(.405,.40,.37),stone=(.604,.594,.557),zinc=(.435,.465,.45)).items():
 scene.add_material('Relief_'+name,(*rgb,1),roughness=.7 if name=='zinc' else .91,metallic=.23 if name=='zinc' else 0)
def select(k):
 if k not in groups:groups[k]=scene.create_mesh('D'+k+'_Relief')
 return groups[k]
# The local axes are tangent, vertical, outward. Omit the hidden rear face.
corners=np.array([[x,y,z] for z in [0,1] for y in [0,1] for x in [0,1]],float)
order=np.array([[4,5,7,6],[0,4,6,2],[5,1,3,7],[2,6,7,3],[0,1,5,4]])
idx=(np.array([0,1,2,0,2,3])+4*np.arange(5)[:,None]).ravel()
up=np.array([0.,1.,0.])
def section(k,a,u,n):
 mesh=select(k)
 origin=np.array([a[0],0,a[1]])
 v=np.array([u[0],0,u[1]])
 normal=np.array([n[0],0,n[1]])
 basis=np.stack((v,up,normal))
 assert np.linalg.det(basis)>.999
 normals=np.repeat([normal,-v,v,up,-up],4,axis=0)
 def box(mat,left,right,y0,y1,front,back=-.008):
  assert right>left and y1>y0 and front>back
  pts=origin+((corners*[right-left,y1-y0,front-back]+[left,y0,back])@basis)
  mesh.add_triangles('Relief_'+mat,pts[order.ravel()],normals,indices=idx)
  if back>0:
   mesh.add_triangles('Relief_'+mat,pts[[1,0,2,3]],np.repeat([-normal],4,axis=0),indices=idx[:6])
 return box
walls=json.loads((root/'check/blank.json').read_text(encoding='utf8'))
rows=[]
for w in walls:
 a=np.asarray(w['a']);b=np.asarray(w['b']);n=np.asarray(w['N'])
 width=np.linalg.norm(b-a)
 box=section(w['mid'],a,(b-a)/width,n)
 y=w['y0'];top=w['y1'];H=top-y
 mat=w['kind'];home=mat.startswith(('hall_','pier_'))
 tall=H>7.0
 count=round(H/3.12) if tall else 1
 if home and tall:count=min(count,w['floors'])
 tone='clay' if mat in ('brick_piers','pier_bolan','pier_lide','gym_brick','ext_wall_teach') else 'trim'
 if y<.65:
  # Shallow plinth with a projecting cap.
  box('base',0,width,y+.018,y+.485,.055)
  box('joint',0,width,y+.485,y+.52,.052)
  box('stone',0,width,y+.52,y+.594,.092)
 for j in range(1,count+1):
  h=y+j*H/count-.21
  box('joint',0,width,h-.052,h,.029)
  box(tone,0,width,h,h+(.094 if tall else .068),.072)
 # Paired vertical returns on the broader blank spans.
 if width>5.62:
  bays=max(1,round(width/4.5))
  for i in range(1,bays):
   x=width*i/bays
   box('joint',x-.095,x+.095,y+(.61 if y<.65 else .015),top-.082,.084)
   box(tone,x-.076,x+.076,y+(.61 if y<.65 else .015),top-.082,.108,.078)
 # Slim standing seam downpipe and mounting straps on high gables.
 if tall and (home or width>6):
  x=.31 if int(w['mid'])%2 else width-.31
  box('zinc',x-.057,x+.057,y+.24,top-.068,.186,.076)
  for i in range(count):
   h=y+(i+.29)*H/count
   box('base',x-.078,x+.078,h,h+.055,.198)
 rows.append([w['mid'],w['name'],mat,*a,*b,y,top,round(width,2),'分层收边'+('、勒脚' if y<.65 else '')+('、竖向压条' if width>5.62 else '')+('、雨管' if tall and (home or width>6) else ''),'实体面取自现有模型，收口样式与尺寸估算'])
# Low granite edge along the backs of both approach pavements. Do not
# introduce ridges where the ramps, footpaths and roadway meet.
mask=sh.union_all([sh.box(-172,-195,-106,-149.5),sh.box(-169,54,-118,85)])
areas={}
for name,mat,pts,N in glb('campus_exterior'):
 if name=='Campus_Roads' and mat in ('road_sidewalk','road_asphalt'):
  areas[mat]=sh.union_all(sh.polygons(pts[N[:,1]>.88][:,:,[0,2]]))
walk=areas['road_sidewalk']; road=areas['road_asphalt']
outline=walk.boundary.intersection(mask).difference(road.buffer(.75))
total=0
for l in sh.get_parts(sh.line_merge(outline)):
 if l.length<3:continue
 path=sh.get_coordinates(l.simplify(.035))
 for a,b in zip(path,path[1:]):
  length=np.linalg.norm(b-a)
  if length<.26:continue
  u=(b-a)/length
  n=np.array([-u[1],u[0]])
  # Horizontal coping needs a back face as well. Bed sits inside pavement.
  if not walk.contains(sh.Point((a+b)*.5+n*.12)):
   a,b,u,n=b,a,-u,-n
  if not walk.contains(sh.Point((a+b)*.5+n*.10)):continue
  box=section('Bend',a,u,n)
  slots=max(1,round(length/.94));step=length/slots
  for j in range(slots):
   x=j*step
   box('base' if j%5 else 'stone',x+.009,x+step-.009,.073,.151,.178,.014)
   total+=1
  box('trim',.01,length-.01,.097,.116,.246,.207)
print('trim',len(rows),'buildings',len(groups)-1,'edge stones',total,scene.write_glb(str(root/'output/relief.glb')))
with (root/'外墙复核.csv').open('w',newline='',encoding='utf-8-sig') as f:
 out=csv.writer(f);out.writerow(['编号','楼栋','原材质','起点X','起点Z','终点X','终点Z','底高','顶高','宽度米','处理','依据']);out.writerows(rows)
