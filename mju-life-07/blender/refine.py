"""Run from a fresh factory-startup Blender in background. Units are metres."""
from pathlib import Path
import bpy, json, math, sys, time
from math import sin,cos,pi,hypot
from mathutils import Vector
from collections import defaultdict
from itertools import chain
from mathutils.geometry import normal
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'output'
SCANS=OUT/'scans'
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene.unit_settings.scale_length=1
scene.render.engine='CYCLES'
scene.cycles.samples=16
scene.cycles.use_denoising=True
scene.render.resolution_x=1760
scene.render.resolution_y=1000
scene.render.resolution_percentage=100
def group(name,parent=None):
    col=bpy.data.collections.new(name)
    (parent or scene.collection).children.link(col)
    return col
ids=['04001','04002','04003','04063']
cols={mid:group('B'+mid+' · '+name) for mid,name in zip(ids,['一号教学楼','二号教学楼','三号教学楼','新图书馆'])}
detail={mid:group('B'+mid+' · 外立面细部',col) for mid,col in cols.items()}
mats={}
def material(name,hexcode,rough=.68,metal=0):
    m=bpy.data.materials.new('HD_'+name);m.use_nodes=True
    c=[(int(hexcode[k:k+2],16)/255)**2.2 for k in (0,2,4)]+[1]
    m.diffuse_color=c
    bs=m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=c
    bs.inputs['Roughness'].default_value=rough
    bs.inputs['Metallic'].default_value=metal
    mats[name]=m
for stuff in [('ivory','e8dfcd'),('sand','ddb171'),('shade','9e8b72'),('joint','988d80'),('granite','91877b'),('slate','575b58'),('edge','e7e5dd',.4,.32),('metal','798782',.32,.74),('dark','36484a',.4,.63),('glass','367070',.16,.38),('deep','305359',.17,.35),('sky','587885',.16,.36),('warm','b9a48b',.45,.1),('tile','934e34'),('optic','f7ddae',.4,.12)]:material(*stuff)
focus=[]
# All vectors in Blender metric Z-up. Transverse axis d points to the exterior.
class Plane:
    def __init__(self,a,b):
        self.a=Vector((*a,0));v=Vector((*b,0))-self.a
        self.w=v.length;self.u=v.normalized();self.d=Vector((self.u.y,-self.u.x,0))
    def pt(self,x,d,z):return self.a+self.u*x+self.d*d+Vector((0,0,z))
    def box(self,m,x,d,z,w,r,h):
        assert min(w,r,h)>0
        base=len(verts)
        # Basis (u,-d,z) is right handed.
        for k in (-1,1):
            for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]:
                verts.append(self.pt(x+i*w/2,d-j*r/2,z+k*h/2))
        for face in [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:
            faces.append(tuple(base+i for i in face));idslot.append(m)
    def strip(self,m,x1,x2,d,h1,h2,depth,t):
        b=len(verts)
        for x,h in [(x1,h1),(x2,h2)]:
            for delta,z in [(1,0),(-1,0),(-1,1),(1,1)]:verts.append(self.pt(x,d+delta*depth/2,h+t*z))
        for face in [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:
            # Cross section (-d,z) has normal u.
            faces.append(tuple(b+i for i in face));idslot.append(m)
verts=[];faces=[];idslot=[]
parts=defaultdict(list)
def finish(mid,name,bevel=0):
    if not verts:return
    tag='D'+mid+'_'+name
    me=bpy.data.meshes.new(tag);me.from_pydata(verts,[],faces)
    obj=bpy.data.objects.new(tag,me);detail[mid].objects.link(obj)
    used=list(dict.fromkeys(idslot))
    for k in used:me.materials.append(mats[k])
    uv=me.uv_layers.new(name='MetricUV')
    for p,k in zip(me.polygons,idslot):
        p.material_index=used.index(k)
        n=p.normal
        for index in p.loop_indices:
            x,y,z=verts[me.loops[index].vertex_index]
            uv.data[index].uv=((x,y) if abs(n.z)>.6 else ((x if abs(n.x)<.64 else y),z))
    me.update()
    if bevel:
        mod=obj.modifiers.new('Edge easing','BEVEL');mod.width=bevel;mod.segments=2;mod.limit_method='ANGLE'
        mod.angle_limit=.5;mod.harden_normals=True
    obj['source']='校园全景与校图，尺寸估算';obj['campus_id']=mid
    obj['purpose']='decorative, no collision'
    parts[mid].append(obj)
    verts.clear();faces.clear();idslot.clear()
def station(points,t):
    for a,b in zip(points,points[1:]):
        length=math.dist(a,b)
        if t<=length+.0001:return tuple(x+(y-x)*t/length for x,y in zip(a,b))
        t-=length
    return points[-1]
def line(points):return [(x,-z) for x,z in points]
def total(path):return sum(math.dist(a,b) for a,b in zip(path,path[1:]))
def arch(f,x,w,d,low,rise,count,stone):
    for j in range(count):
        t=(j+.016)/count;v=(j+.984)/count
        h=lambda u:low+rise*4*u*(1-u)
        a=x+w*t;b=x+w*v
        f.strip(stone if j%3 else 'ivory',a,b,d,h(t),h(v),.085,.19)
        f.strip('shade',a,b,d-.021,h(t)-.038,h(v)-.038,.053,.039)
        f.strip('ivory',a,b,d+.024,h(t)+.19,h(v)+.19,.136,.048)
def pillar(f,x,d,bottom,top,width):
    for z,w,h,depth,key in [(bottom+.06,width+.075,.12,.115,'slate'),(bottom+.24,width,.228,.093,'granite'),(bottom+.45,width-.02,.166,.078,'granite'),(bottom+.59,width+.035,.073,.119,'ivory'),(top-.17,width+.08,.12,.14,'ivory'),(top-.32,width+.025,.05,.116,'shade')]:
        f.box(key,x,d,z,w,depth,h)
    for j in [-1,1]:
        f.box('ivory',x+j*(width/2-.082),d, (bottom+top)/2+.16,.053,.058,top-bottom-1.05)
    for i in range(1,int((top-bottom-1)*1.65)):
        f.box('joint',x,d-.012,bottom+.66+.58*i,width-.07,.045,.017)
def pane(f,x,d,z,width,height,n,seed):
    for i in range(n):
        a=x-width*.5+(i+.5)*width/n
        tint=('glass','deep','glass','sky','deep')[(seed+i//2)%5]
        f.box(tint,a,d,z+height/2,width/n-.067,.035,height-.045)
        f.box('dark',a-width/n*.5+.025,d+.019,z+height/2,.031,.04,height)
        f.box('edge',a-width/n*.5+.052,d+.043,z+height/2,.046,.061,height)
    for off in [0,height*.718,height]:
        f.box('edge',x,d+.038,z+off,width+.045,.092,.055)
    f.box('ivory',x,d+.052,z-.082,width+.225,.27,.104)
    f.box('shade',x,d+.016,z-.164,width+.169,.148,.036)
# Control lines digitised along Chenqing garden. Shared with teaching.py.
FRONTS={
'04001': ([(328.2,268.6),(326.8,275.4),(325.3,281.5),(323.6,287.7),(322,292.9)],[(329.1,249.4),(326.7,268.4)],[(320.6,292.4),(313.6,310.3)]),
'04002': ([(314.9,162.1),(318.35,170.4),(320.35,175.9),(323.5,185.6)],[(304.8,145.7),(313.6,162.7)],[(322.1,186),(326.5,204.6)]),
'04003': ([(242.7,82.5),(250.3,87.2),(255.2,90.5),(263.6,96.4)],[(224.8,75.2),(241.9,83.8)],[(262.6,97.5),(277.2,110)])}
LINKS={'04001':[(332,204.3),(333.6,216.4),(334.6,229.4),(334.5,241),(334.3,248.4)],'04002':[(281.5,106.7),(290.8,117),(299,127.6),(309.1,142.6)]}
for mid,lines in FRONTS.items():
    path=line(lines[0]);length=total(path)
    for j in range(4):
        f=Plane(station(path,length*j/4),station(path,length*(j+1)/4))
        if j==0:pillar(f,0,1.371,.24,3.54,.91)
        pillar(f,f.w,1.371,.24,3.54,.91)
        arch(f,.414,f.w-.828,.489,2.69,.435,17,'ivory')
        f.box('ivory',f.w/2,.463,3.48,f.w-.82,.32,.12)
        f.box('shade',f.w/2,.432,3.388,f.w-.85,.229,.037)
        # Existing column base and pass-through remain clear.
        for i in [0,1,2]:
            y=3.54+3.3*i
            pane(f,f.w/2,.145,y+.81,3.26,1.85,4,i+j)
            for x in ([0,f.w] if j==3 else [0]):
                f.box('ivory',x,1.28,y+2.98,1.01,.154,.15)
                f.box('shade',x,1.275,y+.215,.82,.051,.034)
        for x in [1.04,f.w-1.04]:
            f.box('metal',x,-.7,3.214,.32,.32,.084)
            f.box('optic',x,-.7,3.166,.24,.24,.014)
    finish(mid,'Garden',.009)
    for k,flank in enumerate(lines[1:]):
        f=Plane(*line(flank));x=f.w/2
        for row in range(12):
            for i in range(6):
                center=x+(i-2.5)*1.11
                f.box('glass' if (i+row*2+k)%5 else 'deep',center,1.67,.24+.55+1.1*row,1.025,.022,1.011)
            f.box('metal',x,1.728,.24+row*1.1,6.69,.055,.018)
        f.box('ivory',x,1.805,13.4,7.5,.306,.172)
        for dx in [-5.46,5.46]:
            for level in [1,3]:
                pane(f,x+dx,1.471,.24+level*3.3+.98,2.45,1.47,3,level+k)
        finish(mid,'Stair'+str(k+1),.008)
    if mid not in LINKS:continue
    path=line(LINKS[mid]);n=7 if mid=='04001' else 6
    step=(total(path)-1.32)/n
    for j in range(n+1):
        t=.66+step*j
        f=Plane(station(path,t),station(path,t+.2))
        for sign in (-1,1):
            d=sign*3.12
            for side in (-1,1):
                for z,w,h,key in [(.344,1.25,.16,'slate'),(.575,1.233,.252,'granite'),(.79,1.28,.093,'ivory'),(1.348,.995,.07,'ivory'),(6.024,1.016,.11,'shade'),(6.155,1.139,.134,'ivory')]:
                    f.box(key,0,d+side*(.62 if z<.8 else .48),z,w,.077,h)
                for row in range(1,9):f.box('joint',0,d+side*.47,1.33+.51*row,.909,.03,.017)
            for u in (-.436,.436):
                f.box('ivory',u,d+.476,3.694,.038,.052,4.546)
            p=f.pt(0,d,.24);focus.append([round(p.x,3),round(-p.y,3)])
        if j<n:
            g=Plane(station(path,t),station(path,t+step))
            pane(g,g.w/2,4.36,7.56,3.58,1.74,4,j)
            for d in (-3.61,3.61):
                g.box('shade',g.w*.5,d,6.298,g.w,.25,.048)
                g.box('ivory',g.w*.5,d,6.359,g.w,.32,.073)
            for d in [-2.02,0,2.02]:
                g.box('ivory',g.w*.5,d,6.581,g.w-.51,.115,.074)
            g.box('edge',g.w*.5,4.37,9.38,g.w,.27,.083)
    finish(mid,'RainGallery',.008)

mid='04063'
f=Plane((0,0),(cos(math.radians(34)),sin(math.radians(34))))
# Local d is negative v. The original 14 piers and stairs define the datum.
for sign in (-1,1):
    colsx=sorted(-10.5+sign*(12.3+8.47*i) for i in range(8))
    for x in colsx:
        pillar(f,x,-14.5,.13,8.135,1.46)
        f.box('granite',x,-14.488,.372,1.743,.124,.47)
        for h in [9.02,9.37,12.94,13.58]:
            f.box('ivory',x,-14.48,h,1.482,.136,.078)
        p=f.pt(x,-16,.16);focus.append([round(p.x,3),round(-p.y,3)])
    for j,(l,r) in enumerate(zip(colsx,colsx[1:])):
        x=(l+r)/2
        arch(f,l+.714,r-l-1.428,-14.423,7.971,.603,19,'ivory')
        f.box('shade',x,-14.375,9.216,6.98,.131,.065)
        f.box('ivory',x,-14.321,9.362,6.98,.167,.158)
        # Set back behind the gallery. Split into 3 masonry bays.
        for n in range(3):
            pos=x+(n-1)*2.82
            w=2.442 if n==1 else 1.939
            pane(f,pos+(1-n)*.27,-16.19,9.91,w,2.902,2,j+n)
        for k in range(5):
            f.box('joint',l+(k+1)*8.47/6,-14.455,13.408,.014,.072,.91)
        for z in [13.275,13.701]:
            f.box('joint',x,-14.461,z,8.445,.075,.016)
        f.box('slate',x,-14.238,14.159,8.472,.206,.055)
        # Thin beams follow the upper shadow line, leaving the grade open.
        f.box('dark',x,-16.018,17.563,8.47,.266,.16)
        f.box('edge',x,-15.925,17.641,8.47,.185,.075)
        for t in range(5):
            f.box('metal',l+(t+.5)*1.694,-16.84,17.606,.055,1.827,.09)
        for v in [15.41,16.93]:
            f.box('slate',x,-v,8.421,.425,.397,.054)
            f.box('optic',x,-v,8.377,.335,.314,.039)
    finish(mid,'Portico'+('West' if sign<0 else 'East'),.007)
    # Continuous brushed handrail, tread edge and glazing clamps.
    xl=-10.5+sign*30.7
    for j in range(27):
        h=.18+4.55*(j+1)/27
        x=xl+sign*j*.38
        f.box('granite',x-sign*.139,-18.289,h+.008,.057,1.934,.016)
        if j%3==0:
            f.box('metal',x,-17.115,h+.393,.07,.094,1.162)
    for z in [.947,1.062]:
        f.strip('metal',xl-sign*.18,xl+sign*10.07,-17.115,.215+z,4.762+z,.084,.063)
    finish(mid,'Stair'+str(sign+1),.008)
arch(f,-22.05,23.1,-17.746,12.075,1.516,41,'ivory')
for x in [-22.21,1.21]:
    f.box('ivory',x,-16.136,13.98,.305,3.37,.262)
for z,d in [(17.68,-15.949),(18.196,-15.956)]:
    f.box('edge',-10.5,d,z,147.12,.242,.072)
# Trim without infill at the transverse pedestrian portal on both sides.
for u,orient in [(-33.45,-1),(12.48,1)]:
    for v,side in [(45.1,-1),(50.4,1)]:
        f.box('metal',u+orient*.218,-v-side*.078,1.703,.123,.146,2.893)
        f.box('granite',u+orient*.205,-v-side*.198,.412,.22,.373,.326)
        f.box('ivory',u+orient*.175,-v-side*.224,1.92,.186,.157,2.682)
    f.box('metal',u+orient*.223,-47.75,3.108,.175,5.689,.108)
    f.box('ivory',u+orient*.293,-47.75,3.29,.473,6.181,.21)
finish(mid,'PublicHall',.006)
(OUT/'pillars.json').write_text(json.dumps(focus))
def export(path,objects,apply=False):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:o.select_set(True)
    bpy.context.view_layer.objects.active=objects[0]
    bpy.context.view_layer.update()
    bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',export_yup=True,export_extras=True,
      use_selection=True,export_apply=apply,export_image_format='AUTO',export_materials='EXPORT',export_animations=False)
export(OUT/'facades.glb',list(chain.from_iterable(parts.values())))
if '--patch' in sys.argv:sys.exit(0)
def physical(m,filename,scale=1.0):
    """Metric UVs, embedded CC0 scans for Blender and Unreal exchange."""
    nt=m.node_tree;bs=nt.nodes.get('Principled BSDF')
    if not bs:return
    tex=nt.nodes.new('ShaderNodeTexImage')
    tex.image=bpy.data.images.load(str(SCANS/(filename+'_nor_gl.jpg')),check_existing=True)
    tex.image.colorspace_settings.name='Non-Color'
    tex.location=(-670,-320)
    norm=nt.nodes.new('ShaderNodeNormalMap');norm.location=(-300,-250)
    norm.inputs['Strength'].default_value=scale
    nt.links.new(tex.outputs['Color'],norm.inputs['Color'])
    nt.links.new(norm.outputs['Normal'],bs.inputs['Normal'])
    if filename=='concrete_pavement':
        diff=nt.nodes.new('ShaderNodeTexImage');diff.location=(-680,70)
        diff.image=bpy.data.images.load(str(SCANS/(filename+'_Diffuse.jpg')),check_existing=True)
        nt.links.new(diff.outputs['Color'],bs.inputs['Base Color'])
for name in ['ivory','sand','granite']:physical(mats[name],'white_plaster_02',.23)
def upgrade(m):
    if not m or not m.use_nodes or m.get('tuned'):return
    m['tuned']=1
    name=m.name.split('.')[0]
    bs=m.node_tree.nodes.get('Principled BSDF')
    if not bs:return
    if name.startswith('ext_wall') or name in ['limestone','cream_stone','sand_pillar','sandstone']:
        physical(m,'white_plaster_02',.32)
    if name in ['corridor_tile','podium_stone','yzdm_plaza']:
        physical(m,'concrete_pavement',.35)
    if name in ['stair_green','glass_teal','window_glass','blue_glaze']:
        bs.inputs['Metallic'].default_value=.27
        bs.inputs['Roughness'].default_value=.19
    if name=='ext_wall_teach':bs.inputs['Base Color'].default_value=(.81,.598,.318,1)
report={}
for mid in ids:
    before=set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(OUT/('indoor_'+mid+'.glb')),merge_vertices=False)
    objset=list(set(bpy.data.objects)-before)
    base=group('B'+mid+' · 建筑和室内',cols[mid])
    for obj in objset:
        for c in list(obj.users_collection):c.objects.unlink(obj)
        base.objects.link(obj)
        if obj.type=='MESH':
            for m in obj.data.materials:upgrade(m)
    bpy.context.view_layer.update()
    pts=[o.matrix_world@Vector(c) for o in objset if o.type=='MESH' for c in o.bound_box]
    report[mid]={'base_objects':len(objset),'additions':len(parts[mid]),'size_m':[round(max(p[i] for p in pts)-min(p[i] for p in pts),3) for i in range(3)]}
    export(ROOT/'UE'/('MJU_'+mid+'.glb'),objset+parts[mid],True)
    print(mid,report[mid],flush=True)
(ROOT/'UE'/'buildings.json').write_text(json.dumps(report,indent=2))
env=group('环境与机位')
world=bpy.data.worlds.new('Campus HDRI');scene.world=world;world.use_nodes=True
nt=world.node_tree;bg=nt.nodes.get('Background')
hdri=nt.nodes.new('ShaderNodeTexEnvironment');hdri.location=(-480,40)
hdri.image=bpy.data.images.load(str(SCANS/'kloofendal_48d_partly_cloudy_hdri.hdr'))
nt.links.new(hdri.outputs[0],bg.inputs[0]);bg.inputs[1].default_value=.52
sun=bpy.data.lights.new('Warm daylight','SUN');sun.energy=2.1;sun.angle=.052
obj=bpy.data.objects.new('晨光',sun);env.objects.link(obj);obj.rotation_euler=(.54,-.68,-.24)
for name,p,t in [('一二号楼风雨廊',(312,-225,2.65),(334,-225,4.3)),('三号楼',(237,-111,3.2),(252,-87,6.4)),('一号楼',(292,-271,3.7),(324,-277,6.5)),('二号楼',(286,-184,4),(318,-173,6)),('图书馆南侧',(21,-47,4),(-19,9,6.4))]:
    cam=bpy.data.cameras.new(name);cam.lens=27;cam.clip_end=3000
    ob=bpy.data.objects.new(name,cam);env.objects.link(ob)
    ob.location=p;ob.rotation_euler=(Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler()
    scene.camera=ob
bpy.ops.object.select_all(action='DESELECT')
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        area.spaces.active.clip_end=4000
        area.spaces.active.region_3d.view_distance=408
        area.spaces.active.region_3d.view_location=(175,-160,8)
txt=bpy.data.texts.new('资料说明')
txt.write('米制。B04001 至 B04003 与 B04063，X 向东，Y 向北，Z 向上。建筑和室内来自原校园地图工程。新增细部为视图估算。\nhttps://lib.mju.edu.cn/2023/1227/c3629a166792/page.htm\nhttps://www.720yun.com/vr/576jz7hkkk9\n材质 Poly Haven CC0。\n')
bpy.ops.file.pack_all()
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'blender'/'MJU-Academic.blend'),compress=True)
