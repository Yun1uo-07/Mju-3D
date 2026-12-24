import bpy,json
from pathlib import Path
base=Path(bpy.data.filepath).parents[1]
images=[i.name for i in bpy.data.images if not i.packed_file and i.source=='FILE' and i.users>0]
r={'missing_or_external':images,'cameras':len(bpy.data.cameras),'title':bpy.data.objects['CampusTitle'].type,'trees':len([o for o in bpy.data.objects if o.name.startswith('Tree_')]),'details':len([o for o in bpy.data.objects if o.name.startswith('D040')]),'libraries':len(bpy.data.libraries)}
print(r)
(base/'check'/'site.json').write_text(json.dumps(r))
assert not images and r['cameras']==5 and r['details']==16 and r['libraries']==0
