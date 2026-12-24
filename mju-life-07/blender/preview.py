import bpy,sys
from pathlib import Path
from mathutils import Vector
base=Path(bpy.data.filepath).parents[1]
scene=bpy.context.scene
scene.render.resolution_percentage=100
scene.cycles.max_bounces=4
scene.cycles.diffuse_bounces=2
scene.cycles.samples=12
scene.cycles.use_denoising=True
scene.render.resolution_x=1200;scene.render.resolution_y=675
scene.render.image_settings.file_format='JPEG'
scene.render.image_settings.quality=94
for tag,p,t,lens in [('lib',(20,-46,4.8),(-19,9,8.2),25),('teaching',(306,-264,3.25),(326,-272,6.54),22),('walk',(318,-222,1.95),(333,-224,3.67),26)]:
    if '--library' in sys.argv and tag!='lib':continue
    cam=scene.camera
    cam.data.lens=lens;cam.location=p
    cam.rotation_euler=(Vector(t)-cam.location).to_track_quat('-Z','Y').to_euler()
    scene.render.filepath=str(base/'preview-pages'/('cycles-'+tag+'.jpg'))
    bpy.ops.render.render(write_still=True)
