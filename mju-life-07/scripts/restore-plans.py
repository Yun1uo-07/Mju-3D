"""Recover the 0.7.6 floor viewer from restored original geometry data.
Door axes and stair cores come directly from the byte-identical game build.
"""
from pathlib import Path
import json,sys
from collections import defaultdict
from shapely.ops import unary_union
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root.parent))
import export_campus_3d as campus
from geom_builder import iter_polygons
import academic,promenades
meta=json.loads((root/'output/campus_meta.json').read_text(encoding='utf8'))
plans=root.parent/'data'
result={}
def features(cat,mid):
 return json.loads((plans/cat/(mid+'.json')).read_text(encoding='utf8'))['features']
def rings(g):
 return [[[round(x,2),round(-y,2)] for x,y in ring.coords] for p in iter_polygons(g.simplify(.04)) for ring in [p.exterior,*p.interiors]]
for mid in academic.TEACH:
 b=meta['indoor_buildings'][mid]
 align=b['alignment']
 floors=defaultdict(list);rooms=defaultdict(list)
 for cat,container in [('floors',floors),('rooms',rooms)]:
  for f in features(cat,mid):
   pr=f['properties'];lv=int(pr.get('level',1));g=campus.apply_rigid_to_geom(campus.geojson_to_metric_shape(f['geometry']),align)
   for p in iter_polygons(g):
    if p.area>=1.5:container[lv].append(p if cat=='floors' else (pr,p))
 scene=campus.GlbScene()
 academic.open_court(mid,floors,rooms,scene.create_mesh('Court'))
 promenades.passage_floors(mid,floors,rooms)
 result[mid]=dict(doors=b['door_axes'],cores=b['stair_cores'],levels=[])
 for lv in range(1,7):
  result[mid]['levels'].append(dict(level=lv,floor=rings(unary_union(floors[lv])),rooms=[[pr.get('no'),rings(p)]for pr,p in rooms[lv]]))
out=root/'check/mapping076.json'
out.write_text(json.dumps(result,ensure_ascii=False),encoding='utf8')
print('Recovered layers',sum(len(b['levels']) for b in result.values()),'doors',sum(len(b['doors']) for b in result.values()))