"""Assemble the offline meshes in Blender, retaining campus coordinates and the editable character."""
from pathlib import Path
import bpy,json,math,csv
from mathutils import Vector
root=Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
s=bpy.context.scene
s.unit_settings.system='METRIC'
s.render.engine='CYCLES'
s.cycles.samples=36
s.render.resolution_x=1600;s.render.resolution_y=1000
s.world=bpy.data.worlds.new('Hazy daylight')
s.world.use_nodes=True
nodes=s.world.node_tree.nodes
sky=nodes.new('ShaderNodeTexSky')
sky.sun_elevation=math.radians(38)
sky.sun_rotation=math.radians(110)
sky.location=(-520,318)
s.world.node_tree.links.new(sky.outputs[0],nodes.get('Background').inputs[0])
nodes.get('Background').inputs[1].default_value=.32
def group(name,parent=None):
 c=bpy.data.collections.new(name);(parent if parent is not None else s.collection).children.link(c)
 return c
def read(asset,name):
 col=group(name)
 bpy.context.view_layer.active_layer_collection=bpy.context.view_layer.layer_collection.children[col.name]
 bpy.ops.import_scene.gltf(filepath=str(root/'output'/asset),import_pack_images=True,merge_vertices=False)
 print('Imported',name,len(col.all_objects),flush=True)
 assert len(col.all_objects)>0
 return col
views=json.loads((root/'preview/stations.json').read_text(encoding='utf8'))
references={}
with (root/'补拍对照.csv').open(encoding='utf-8-sig',newline='') as f:
 for row in csv.DictReader(f):references.setdefault(row['机位 ID'],[]).append(row['序号'])
col=read('field.glb','08 · 十二月现场细节')
cameras=group('09 · 实拍参考机位')
for k,v in views.items():
 pivot=col.all_objects.get(k)
 assert pivot,k
 pivot['地标']=v['name'];pivot['照片序号']=int(k[3:6])%200
 pivot['对应实拍']=('首批 '+k[3:6] if int(k[3:6])<200 else '')+('　补拍 '+', '.join(references[k]) if k in references else '')
 if k.startswith('pic3'):
  pivot['照片序号']={'pic301':14,'pic302':36,'pic303':38,'pic304':38}[k]
  pivot['对应实拍']={'pic301':'位置据用户反馈，样式借鉴补拍 14，跑数未测','pic302':'补拍 36，东侧开间及招牌尺寸估算','pic303':'补拍 38，校图南侧场地边界，网门估位','pic304':'现场反馈，同款绿网参考补拍 38，开口待核'}[k]
 pivot['位置精度']='校图结合照片估算，机位非 GPS 测点'
 label=v['name'];target=v['pin']
 def convert(a):return Vector((a[0],-a[2],a[1]))
 cam=bpy.data.cameras.new(label);cam.lens=24;cam.clip_end=3100
 o=bpy.data.objects.new(label,cam);cameras.objects.link(o)
 o.location=convert(v['spawn'])+Vector((0,0,1.55))
 o.rotation_euler=(convert(target)-o.location).to_track_quat('-Z','Y').to_euler()
 if k=='pic201':s.camera=o
for material in bpy.data.materials:
 if material.use_nodes and material.name in ['Amber','Led','Library','LibraryEnglish','LedTime']:
  p=material.node_tree.nodes.get('Principled BSDF')
  if p and p.inputs['Base Color'].is_linked:
   material.node_tree.links.new(p.inputs['Base Color'].links[0].from_socket,p.inputs['Emission Color'])
   p.inputs['Emission Strength'].default_value=.46
hero=group('10 · 奶娃与动作骨架')
with bpy.data.libraries.load(str(root/'blender/MJU-Mascot.blend')) as (source,target):
 target.objects=[k for k in source.objects if k not in ('Front','Side','Back') and not k.startswith('Softbox')]
for o in target.objects:
 if o is not None:hero.objects.link(o)
rig=hero.objects.get('Citrus')
rig.location=convert(views['pic201']['spawn'])+(convert(views['pic201']['pin'])-convert(views['pic201']['spawn'])).normalized()*5.4
rig.location.z=.075
rig.rotation_euler.z=-2.1
for file,title in [('services.glb','13 · 公寓首层办公窗'),('verge.glb','12 · 至善桥北岸乔木'),('relief.glb','11 · 实墙分格与桥头铺装'),('campus_exterior.glb','01 · 校园基底与室外'),('indoor_04001.glb','02 · 一号教学楼'),('indoor_04002.glb','03 · 二号教学楼'),('indoor_04003.glb','04 · 三号教学楼'),('indoor_04061.glb','05 · 音乐厅'),('indoor_04063.glb','06 · 新图书馆'),('facades.glb','07 · 教学区立面'),('residence.glb','07 · 宿舍与餐厅')]:
 read(file,title)
axis=read('south.glb','15 · 芙蓉广场与南门轴线')
proxy=bpy.data.objects.get('SouthGate_Proxy')
if proxy:
 for old in [proxy,*proxy.children_recursive]:
  old.hide_viewport=True;old.hide_render=True
s['芙蓉广场实拍']='两张补拍，圆池中心按校图，导向牌暂定西侧。池高、树距和灯位为估算，流动水纹由网页驱动。'
for name,eye,target in [('芙蓉 · 叠水喷泉',(-.24,1.82,96.4),(.21,2.55,129.25)),('芙蓉 · 西侧导向牌',(-19,1.78,104.4),(-30.8,2.42,105.17))]:
 def axial(x,y,z):
  a=math.pi/5
  return Vector((326.6+math.cos(a)*x+math.sin(a)*z,-501.2+math.sin(a)*x-math.cos(a)*z,y))
 cam=bpy.data.cameras.new(name);cam.lens=21;cam.clip_end=3100
 o=bpy.data.objects.new(name,cam);cameras.objects.link(o)
 o.location=axial(*eye);o.rotation_euler=(axial(*target)-o.location).to_track_quat('-Z','Y').to_euler()
# Retire the original globe proxies in the editable scene as well as the browser.
# Linked collections keep thousands of independently editable placements small.
woods=group('14 · 校园乔木')
plants=json.loads((root/'check/planting074.json').read_text(encoding='utf8'))
legacy=bpy.data.objects.get('Campus_Trees')
if legacy:
 for old in [legacy,*legacy.children_recursive]:
  old.hide_viewport=True;old.hide_render=True
templates=[o for o in bpy.data.collections['12 · 至善桥北岸乔木'].all_objects if not o.parent]
assert len(templates)==25
for i,kind in enumerate(['hardwood','avenue','flowers','pines']):
 family=group(['常绿阔叶','行道树','花树','针叶树'][i],woods)
 variants=[]
 for j in range(3):
  c=bpy.data.collections.new(kind+'_variant_'+str(j))
  src=templates[3*i+j]
  for o in src.children:
   part=o.copy();part.parent=None;part.matrix_parent_inverse.identity()
   if i==3 and not o.name.startswith('枝干'):
    part.scale=(.61,.61,1.27)
   if i==2 and o.name.startswith('细叶'):
    part.data=part.data.copy()
    mat=part.active_material.copy();part.active_material=mat
    shader=next((n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED'),None)
    if shader:
     pin=shader.inputs['Base Color']
     for link in list(pin.links):mat.node_tree.links.remove(link)
     pin.default_value=(.83,.427,.398,1)
   c.objects.link(part)
  variants.append(c)
 for n,tree in enumerate(plants[kind]):
  o=bpy.data.objects.new(kind+'_%04d'%n,None)
  o.instance_type='COLLECTION';o.instance_collection=variants[n%3]
  o.empty_display_size=.19
  h=tree['h'];o.location=(tree['x'],-tree['z'],0)
  o.rotation_euler.z=tree['angle'];o.scale=(h,h,h)
  family.objects.link(o)
s['植被说明']='校园乔木按网页种植点布置，使用共享树模。树种及点位推定，针叶与花树在 Blender 中简化。远景林带及灌木在网页生成。'
s['说明']='基于校图与现场照片的交互校园几何源文件。动态树叶、水面、闸机、人物实时 IK、标牌和后期使用网页渲染管线。'
s['首层']='按学生反馈取消首层住宅窗带和阳台，27 栋公寓采用公共大堂与办公室外观，百叶、窗型和内景为估算。'
s['北桥头']='净空及路缘按模型路面修订，25 株乔木位置估算。细部记录见外墙复核.csv。'
s['教学楼动线']='E:/Mju/web/data 三栋楼层与房间。教学楼对照.html 区分原始房间和游戏门位。楼梯连续性及门位为模型推定。'
s['致强田径场']='入口反馈为致强。致远田径场外侧.HEIC 仅作栏杆、砖基、绿篱、红幅样式参照。开口位置和宽度估算。'
gate=col.all_objects.get('trackGate')
assert gate
gate['资料']=s['致强田径场']
for label,eye,target in [('致强 · 路侧入口',(441,1.94,138),(453,1.21,143.7)),('一号楼 · 1A 走廊',(349.2,1.85,260.84),(361,1.78,260.62)),('二号楼 · 2B 走廊',(346,1.86,191.42),(356,1.66,191.32)),('三号楼 · 3B 折返梯',(292.34,1.87,85.7),(293.07,1.76,78.16))]:
 cam=bpy.data.cameras.new(label);cam.lens=21;cam.clip_end=3100
 o=bpy.data.objects.new(label,cam);cameras.objects.link(o)
 o.location=convert(eye);o.rotation_euler=(convert(target)-o.location).to_track_quat('-Z','Y').to_euler()
s['图源索引']='实拍对照.csv 和补拍对照.csv，场景原点同 campus_meta.json，Z 轴向上。'
s['至善桥']='桥名暂按新馆西侧位置推断。中段比桥头高约 2.65 米，纵坡待核。'
s['立德2号楼']='入口按反馈移到第一食堂一侧，西向。门窗及门厅开间估算。'
s.frame_end=48;s.render.fps=24
bpy.ops.file.pack_all()
bpy.context.view_layer.active_layer_collection=bpy.context.view_layer.layer_collection
bpy.ops.object.select_all(action='DESELECT')
for area in bpy.context.screen.areas:
 if area.type=='VIEW_3D':
  area.spaces.active.clip_end=5300
  area.spaces.active.region_3d.view_perspective='CAMERA'
  area.spaces.active.overlay.show_overlays=False
  area.spaces.active.shading.color_type='MATERIAL'
bpy.ops.wm.save_as_mainfile(filepath=str(root/'blender/MJU-Life-07.blend'),compress=True)
