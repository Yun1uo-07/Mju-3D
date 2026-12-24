"""Transfer the actual game poses onto the editable Blender rigs and the portable GLB."""
import bpy,json,math,os,struct,sys
from pathlib import Path
p=Path(__file__).resolve().parents[1]
motion=json.loads((p/'data/motion.json').read_text())
bpy.context.preferences.filepaths.save_version=0
for file in (['MJU-Mascot'] if '--solo' in sys.argv else ['MJU-Life-07'] if '--campus' in sys.argv else ['MJU-Mascot','MJU-Life-07']):
 bpy.ops.wm.open_mainfile(filepath=str(p/'blender'/(file+'.blend')))
 scene=bpy.context.scene
 rig=bpy.data.objects['Citrus']
 rig.animation_data_clear()
 for a in list(bpy.data.actions):
  if a.users==0 or a.name in motion:bpy.data.actions.remove(a)
 rig.animation_data_create()
 scene.render.fps=30
 scene.frame_start=1;scene.frame_end=len(motion['Idle'])
 items={}
 for name,clip in motion.items():
  action=bpy.data.actions.new(name)
  rig.animation_data.action=action;action.use_fake_user=True
  items[name]=action
  for i,frame in enumerate(clip+[clip[0]],1):
   for bone,xyzw in frame['q'].items():
    h=rig.pose.bones[bone];h.rotation_mode='QUATERNION'
    x,y,z,w=xyzw
    h.rotation_quaternion=(w,x,y,z)
    h.keyframe_insert('rotation_quaternion',frame=i,group=bone)
    if bone=='Pelvis':
     h.location=frame['offset'];h.keyframe_insert('location',frame=i,group=bone)
     h.scale=(frame['size'],)*3;h.keyframe_insert('scale',frame=i,group=bone)
    if bone.startswith('Eye') or bone=='Spine':
     h.scale=(1,frame['spine' if bone=='Spine' else 'blink'],1)
     h.keyframe_insert('scale',frame=i,group=bone)
  print('Clip',name,tuple(action.frame_range),flush=True)
 rig.animation_data.action=items['Idle'];scene.frame_set(1)
 rig['Actions']='Idle / Walk / Run / Wave / Ride'
 if file=='MJU-Mascot':
  bpy.ops.object.select_all(action='DESELECT')
  for o in scene.objects:
   if o.type in ('ARMATURE','MESH'):o.select_set(True)
  bpy.context.view_layer.objects.active=rig
  glb=p/'UE/MJU-Mascot.glb'
  bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',use_selection=True,export_yup=True,export_animations=True,export_animation_mode='ACTIONS',export_anim_single_armature=True,export_frame_range=False,export_vertex_color='MATERIAL',export_rest_position_armature=True)
  with glb.open('rb') as f:
   f.seek(12);count=struct.unpack('<I',f.read(4))[0];f.seek(20);data=json.loads(f.read(count))
  names=[c['name'] for c in data['animations']]
  print('Clips',names);assert sorted(names)==sorted(motion)
  assert len(data['skins'][0]['joints'])==17
  bpy.ops.object.select_all(action='DESELECT');rig.select_set(True)
 scene.frame_set(1)
 bpy.ops.wm.save_as_mainfile(filepath=str(p/'blender'/(file+'.blend')),compress=True)
