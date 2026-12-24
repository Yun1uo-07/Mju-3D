"""Supply local visual context for the four editable models. Run after refine.py."""
from pathlib import Path
import json,math,bpy
from mathutils import Vector
base=Path(bpy.data.filepath).parents[1]
scene=bpy.context.scene
scans=base/'output/scans'
col=bpy.data.collections.new('街景参照 · 道路和场地')
scene.collection.children.link(col)
old=set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=str(base/'output/campus_exterior.glb'))
keep=('Campus_Ground','Campus_Green','Campus_Plazas','Campus_Roads','Campus_StreetLamps','Campus_Bridges','Campus_Kerbs','Garden_Squares','Teaching','Qingzhi_Walk','Campus_Water','Campus_SportsCourts','Campus_Track','Campus_Buildings_Exterior','B04012','B04065','B04064','B04011')
materials=set()
for ob in set(bpy.data.objects)-old:
    if ob.type!='MESH' or not ob.name.startswith(keep):
        bpy.data.objects.remove(ob,do_unlink=True);continue
    for c in list(ob.users_collection):c.objects.unlink(ob)
    col.objects.link(ob)
    materials.update(ob.data.materials)
for m in materials:
    if not m or not m.use_nodes:continue
    name=m.name.split('.')[0]
    f={'ground_base':'grass_ground','green_lawn':'grass_ground','granite_path':'concrete_pavement','yzdm_plaza':'concrete_pavement','road_asphalt':'asphalt_02','road_sidewalk':'concrete_pavement'}.get(name)
    if not f:continue
    nt=m.node_tree;bs=next((x for x in nt.nodes if x.type=='BSDF_PRINCIPLED'),None)
    if not bs:continue
    tex=nt.nodes.new('ShaderNodeTexImage');tex.image=bpy.data.images.load(str(scans/(f+'_Diffuse.jpg')),check_existing=True);tex.location=(-520,125)
    nt.links.new(tex.outputs[0],bs.inputs['Base Color'])
    bs.inputs['Roughness'].default_value=.86
site=base.parent/'minjiang-sandbox'
coll=bpy.data.collections.new('街景参照 · 树木推定');scene.collection.children.link(coll)
grove=json.loads((site/'data/grove.json').read_text())
with bpy.data.libraries.load(str(site/'minjiang-university.blend'),link=False) as (src,dst):
    target={'Tree_%05d'%j for j,(x,y,z,scale,yaw,v) in enumerate(grove) if v!=8 and ((-160<x<138 and -153<z<105) or (163<x<482 and 24<z<411))}
    dst.objects=[o for o in src.objects if o in target]
for ob in dst.objects:
    if ob:coll.objects.link(ob)
print('Trees',len(coll.objects),flush=True)
bpy.ops.object.select_all(action='DESELECT')
for o in bpy.data.objects:
    if o.type=='CAMERA' and o.name.startswith('图书馆'):
        o.location=(18.7,-46.5,4.7);o.rotation_euler=(Vector((-18.55,8.83,7.9))-o.location).to_track_quat('-Z','Y').to_euler();o.data.lens=25
bpy.ops.file.pack_all()
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(base/'blender'/'MJU-Academic-Site.blend'),compress=True)
