"""Blender 5.3, editable mesh + weighted armature. Character faces +Y."""
import bpy, numpy as np, math
from pathlib import Path
b=Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
src=np.load(b/'check/mascot.npz')
unit=.00272
def pos(x,y,z):return (x*unit,z*unit,(740-y)*unit)
def srgb(c):return [((i/255+.055)/1.055)**2.4 for i in c]+[1.]
def material(name,rgb,rough=.6):
 m=bpy.data.materials.new(name)
 m.use_nodes=True
 m.diffuse_color=srgb(rgb)
 n=m.node_tree.nodes.get('Principled BSDF')
 n.inputs['Base Color'].default_value=m.diffuse_color
 n.inputs['Roughness'].default_value=rough
 return m
def smooth(obj):
 for p in obj.data.polygons:p.use_smooth=True
 return obj
def obj(name,data):
 o=bpy.data.objects.new(name,data)
 scene.collection.objects.link(o)
 return o
def active(o):
 bpy.ops.object.select_all(action='DESELECT');o.select_set(True)
 bpy.context.view_layer.objects.active=o
rig=obj('Citrus',bpy.data.armatures.new('Citrus_controls'))
rig.show_in_front=True;rig.data.display_type='STICK'
active(rig)
bpy.ops.object.mode_set(mode='EDIT')
def bone(name,co,parent=None):
 h=rig.data.edit_bones.new(name)
 h.head=pos(*co);h.tail=h.head;h.tail.z+=.085
 h.align_roll((0,-1,0))
 if parent:h.parent=rig.data.edit_bones[parent]
bone('Pelvis',(0,540,10))
bone('Spine',(0,490,12),'Pelvis')
bone('Head',(0,274,0),'Spine')
for s,c in [(-1,'L'),(1,'R')]:
 bone('Upper'+c,(s*106,322,0),'Spine')
 bone('Fore'+c,(s*145,410,10),'Upper'+c)
 bone('Palm'+c,(s*145,494,53),'Fore'+c)
 bone('Hip'+c,(s*61,535,18),'Pelvis')
 bone('Shin'+c,(s*68,620,10),'Hip'+c)
 bone('Ankle'+c,(s*79,703,-4),'Shin'+c)
 bone('Eye'+c,(s*35,177,61),'Head')
bpy.ops.object.mode_set(mode='OBJECT')
mesh=bpy.data.meshes.new('Rounded silhouette')
p=src['xyz']; x,y,z=p.T
mesh.from_pydata((np.stack((x,z,740-y),1)*unit).tolist(),[],src['quads'].tolist())
mesh.validate();mesh.update()
coat=material('Saffron • cream • cocoa',[255,255,255],.78)
nt=coat.node_tree;n=nt.nodes.get('Principled BSDF')
n.inputs['Subsurface Weight'].default_value=.055
n.inputs['Subsurface Scale'].default_value=.021
n.inputs['Sheen Weight'].default_value=.065
vcol=nt.nodes.new('ShaderNodeVertexColor');vcol.layer_name='Fleece';vcol.location=(-270,300)
nt.links.new(vcol.outputs[0],n.inputs['Base Color'])
col=mesh.color_attributes.new(name='Fleece',type='FLOAT_COLOR',domain='POINT')
arr=np.column_stack((((src['color']/255+.055)/1.055)**2.4,np.ones(len(x))))
col.data.foreach_set('color',arr.astype(np.float32).ravel())
body=smooth(obj('Mango',mesh));body.data.materials.append(coat)
def bind(o):
 modifier=o.modifiers.new('Rig','ARMATURE');modifier.object=rig;o.parent=rig
def weight(name,vals):
 g=body.vertex_groups.new(name=name)
 slots=np.rint(96*vals).astype(int)
 for k in np.unique(slots):
  if k:g.add(np.where(slots==k)[0].tolist(),int(k)/96,'REPLACE')
def ramp(l,h):
 d=((y-l)/(h-l)).clip(0,1)
 return d*d*(3-2*d)
arm=src['arm']*ramp(273,345)
leg=src['leg']*ramp(497,562)
core=1-arm-leg
weight('Head',core*(1-ramp(222,317)))
weight('Spine',core*ramp(222,317)*(1-ramp(420,535)))
weight('Pelvis',core*ramp(420,535))
for c,q in [('L',x<0),('R',x>=0)]:
 weight('Upper'+c,arm*q*(1-ramp(378,441)))
 weight('Fore'+c,arm*q*ramp(378,441)*(1-ramp(476,514)))
 weight('Palm'+c,arm*q*ramp(476,514))
 weight('Hip'+c,leg*q*(1-ramp(580,659)))
 weight('Shin'+c,leg*q*ramp(580,659)*(1-ramp(680,717)))
 weight('Ankle'+c,leg*q*ramp(680,717))
active(body)
for mod in ['SMOOTH','DECIMATE']:
 m=body.modifiers.new(mod,mod)
 if mod=='SMOOTH':m.factor=.64;m.iterations=9
 else:m.ratio=.112
 bpy.ops.object.modifier_apply(modifier=m.name)
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.object.vertex_group_smooth(group_select_mode='ALL',factor=.68,repeat=5)
bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.object.vertex_group_normalize_all(lock_active=False)
bind(body)
def rigid(o,name,mat,bone):
 o.name=name;o.data.materials.append(mat)
 active(o);bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
 o.vertex_groups.new(name=bone).add(list(range(len(o.data.vertices))),1.,'REPLACE')
 smooth(o);bind(o)
def orb(c,r,a,mat,bone):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=18,location=pos(*c))
 o=bpy.context.object;o.scale=[u*unit for u in r];o.rotation_euler.z=a
 rigid(o,mat.name+bone,mat,bone)
lime=material('Green iris',[94,185,67],.36)
ring=material('Iris rim',[53,118,43],.36)
ink=material('Pupil',[11,16,10],.35)
catch=material('Catchlight',[255,255,235])
for s,c in [(-1,'L'),(1,'R')]:
 eye='Eye'+c
 orb((s*35,177,60),(14.,8.,16.5),-s*.61,ring,eye)
 orb((s*35.6,177,61.8),(13.2,7.6,15.8),-s*.61,lime,eye)
 orb((s*36.4,179,66.6),(8.7,4.7,9.9),-s*.46,ink,eye)
 orb((s*38.0+1.8,175.6,70.1-s*.86),(.85,.76,.82),0,catch,eye)
curve=bpy.data.curves.new('Smile','CURVE');curve.dimensions='3D';curve.bevel_depth=.0033;curve.bevel_resolution=3
sp=curve.splines.new('POLY');sp.points.add(28)
for point,t in zip(sp.points,np.linspace(-1,1,29)):
 point.co=(*pos(26.8*t,212-4.3*t*t,85.4-5.45*t*t),1)
 point.radius=.12+(1-t*t)**.68
smile=obj('Smile',curve);active(smile);bpy.ops.object.convert(target='MESH')
rigid(smile,'Smile',material('Cocoa',[129,64,26]),'Head')
rig['Source']='User turnaround, 2048 x 1152. Reconstructed silhouette, colours, eyes and deformation weights.'
rig['Height in metres']=607*unit
active(rig)
bpy.ops.export_scene.gltf(filepath=str(b/'output/mascot.glb'),export_format='GLB',export_animations=False,export_vertex_color='MATERIAL',export_yup=True,export_rest_position_armature=True)
print('BODY',len(body.data.vertices),len(body.data.polygons),len(rig.data.bones))
# Three inspectable cameras in the source file.
from mathutils import Vector
for name,pt in [('Front',(0,4,.82)),('Side',(4,0,.82)),('Back',(0,-4,.82))]:
 camera=obj(name,bpy.data.cameras.new(name));camera.location=pt
 camera.rotation_euler=(Vector((0,0,.82))-camera.location).to_track_quat('-Z','Y').to_euler()
 camera.data.type='ORTHO';camera.data.ortho_scale=2.05
 if name=='Front':scene.camera=camera
for point,strength in [((-2,1.8,3.4),145),((2,-2,2.8),180)]:
 light=obj('Softbox',bpy.data.lights.new('Softbox','AREA'));light.location=point
 light.rotation_euler=(Vector((0,0,.82))-light.location).to_track_quat('-Z','Y').to_euler()
 light.data.energy=strength;light.data.shape='DISK';light.data.size=2
scene.world=bpy.data.worlds.new('Studio');scene.world.color=(.6,.63,.67)
scene.render.resolution_x=960;scene.render.resolution_y=960
scene.frame_start=1;scene.frame_end=48;scene.render.fps=24
for f in range(1,50,3):
 t=(f-1)*math.pi/12
 for i,c in enumerate('LR'):
  for node,angle in [('Hip',.65*math.sin(t+i*math.pi)),('Upper',-.36*math.sin(t+i*math.pi)),('Shin',-.46*max(0,math.cos(t+i*math.pi)))]:
   h=rig.pose.bones[node+c];h.rotation_mode='XYZ';h.rotation_euler.x=angle;h.keyframe_insert(data_path='rotation_euler',frame=f)
scene.frame_set(1)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(b/'blender/MJU-Mascot.blend'))
