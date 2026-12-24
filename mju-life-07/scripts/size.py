from pathlib import Path
import json,sys
from shapely.geometry import LineString,Polygon,Point
from shapely.affinity import affine_transform
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root.parent))
import export_campus_3d as campus
blocks=json.loads((root/'check/blocks.json').read_text(encoding='utf8'))
shapes={f['properties']['mapid']:campus.geojson_to_metric_shape(f['geometry']) for f in json.loads((root/'data/buildings.geojson').read_text(encoding='UTF-8'))['features']}
def local(mid):
 q=blocks[mid];g=shapes[mid]
 x,y,u,v=q['door']
 return affine_transform(g,[u,v,-v,u,-x*u-y*v,x*v-y*u])
if __name__=='__main__':
 for k,d in sorted(blocks.items()):
  if d['typ']=='meal':continue
  l=local(k)
  print(k,d['name'],round((d['h']-.42)/d['levels'],2),[round(l.intersection(LineString([(i,.03),(i,10)])).length,1) for i in [-5,-4,-3,-2,0,2,3,4,5]])
  if k=='04056':print(l.intersection(Polygon([(-8,-2),(8,-2),(8,11),(-8,11)])).simplify(.3))
