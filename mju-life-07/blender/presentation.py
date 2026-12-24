"""Finish the presentation scene from the saved editable file, leaving it reusable."""
from pathlib import Path
from mathutils import Vector
import bpy,math
root=Path(bpy.data.filepath).parents[1]
scene=bpy.context.scene
for obj in bpy.data.objects:
    if obj.type!='CAMERA':continue
    if obj.name.startswith('一号楼'):
        obj.location=(306,-264,3.25);obj.rotation_euler=(Vector((326,-272,6.54))-obj.location).to_track_quat('-Z','Y').to_euler()
        obj.data.lens=22
    if obj.name.startswith('一二号楼'):
        obj.location=(318,-222,1.95);obj.rotation_euler=(Vector((333,-224,3.67))-obj.location).to_track_quat('-Z','Y').to_euler()
        obj.data.lens=26
if 'CampusTitle' not in bpy.data.objects:
    gold=bpy.data.materials.new('Brushed brass');gold.use_nodes=True
    bs=next(n for n in gold.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    bs.inputs['Metallic'].default_value=.38;bs.inputs['Roughness'].default_value=.33
    bs.inputs['Base Color'].default_value=(.99,.78,.33,1)
    bs.inputs['Emission Color'].default_value=(.91,.69,.28,1)
    bs.inputs['Emission Strength'].default_value=.36
    curve=bpy.data.curves.new('CampusTitle','FONT')
    curve.body='闽 江 大 学 图 书 馆';curve.align_x='CENTER';curve.align_y='CENTER'
    curve.font=bpy.data.fonts.load('C:/Windows/Fonts/simkai.ttf')
    curve.resolution_u=5;curve.extrude=.008;curve.bevel_depth=.003;curve.size=1.72
    obj=bpy.data.objects.new('CampusTitle',curve)
    scene.collection.objects.link(obj)
    obj.rotation_euler=(math.pi/2,0,math.radians(34))
    obj.location=(-19.39+.55919*.39,9.96-.82904*.39,15.83)
    obj.data.materials.append(gold)
    bpy.context.view_layer.update()
    if obj.dimensions.x>16:obj.scale*=16/obj.dimensions.x
    bpy.ops.object.select_all(action='DESELECT');obj.select_set(True)
    bpy.context.view_layer.objects.active=obj;bpy.ops.object.convert(target='MESH')

for m in bpy.data.materials:
    if not m.use_nodes:continue
    bs=next((o for o in m.node_tree.nodes if o.type=='BSDF_PRINCIPLED'),None)
    if bs is None:continue
    if m.name.split('.')[0] in ['ground_base','green_lawn']:
        ip=bs.inputs['Base Color']
        if ip.links:
            tex=ip.links[0].from_node
            if tex.type=='TEX_IMAGE':
                tex.location.x=-830
                tint=m.node_tree.nodes.new('ShaderNodeMixRGB');tint.blend_type='MULTIPLY'
                tint.location=(-375,250);tint.inputs[0].default_value=1
                tint.inputs[2].default_value=(.46,1.13,.47,1)
                m.node_tree.links.new(tex.outputs[0],tint.inputs[1]);m.node_tree.links.new(tint.outputs[0],ip)
scene.view_settings.exposure=.38
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'blender'/'MJU-Academic-Site.blend'),compress=True)
