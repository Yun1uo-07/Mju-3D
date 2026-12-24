from pathlib import Path
import bpy,json,math
root=Path(__file__).resolve().parents[1]
scene=bpy.context.scene
bpy.context.view_layer.update()
files=bpy.utils.blend_paths(absolute=True,packed=False)
missing=[f for f in files if f and not Path(f).is_file()]
cols={c.name[1:6]:c for c in scene.collection.children if c.name.startswith('B04')}
assert len(cols)==33 and not missing, (len(cols),missing)
for i,c in cols.items():
 assert all(math.isfinite(x)for o in c.all_objects for x in o.dimensions)
 assert any(o.name.startswith('D'+i) for o in c.all_objects)
 assert any(o.name.startswith('Label_'+i) for o in c.all_objects)
hallcols=[k for k,c in cols.items() if any(o.name.endswith('_atrium') for o in c.all_objects)]
assert len(hallcols)==27
for mid in hallcols:
 for key in ['gates','flaps','office','atrium']:
  assert bpy.data.objects.get('D'+mid+'_'+key)
print('BLENDER CHECK',len(cols),len(scene.objects),len(scene.collection.children),len(missing))
audit={'lobbies':len(hallcols),'buildings':len(cols),'objects':len(scene.objects),'meshes':len([o for o in scene.objects if o.type=='MESH']),'cameras':len([o for o in scene.objects if o.type=='CAMERA']),'materials':len(bpy.data.materials),'externalMissing':missing}
(root/'check/reopen.json').write_text(json.dumps(audit,indent=2),encoding='utf8')
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(root/'UE/MJU-Quarters.glb'))
scene=bpy.context.scene
n=len([o for o in scene.objects if o.type=='MESH'])
print('GLB CHECK',n)
assert n>=audit['meshes']
