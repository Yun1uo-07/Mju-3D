"""Verify both saved Blender files via Blender Lab MCP's background process.
Run from the MCP python environment with BLENDER_PATH set to Blender 5.3.
"""
import json,os,sys,asyncio
from pathlib import Path
from mcp import ClientSession,StdioServerParameters
from mcp.client.stdio import stdio_client
root=Path(__file__).resolve().parents[1]
check="""import bpy
scene=bpy.context.scene
rig=bpy.data.objects['Citrus']
body=bpy.data.objects['Mango']
result=dict(actions=sorted([a.name for a in bpy.data.actions]),meshes=sum(o.type=='MESH' for o in scene.objects),cameras=sum(o.type=='CAMERA' for o in scene.objects),objects=len(scene.objects),joints=len(rig.data.bones),activeRig=body.find_armature().name,bodyVertices=len(body.data.vertices),dimensions=[round(float(x),5) for x in body.dimensions],zeroWeight=sum(not v.groups for v in body.data.vertices),sites=sorted(o.name for o in scene.objects if o.get('照片序号')),missing=[m.name for m in bpy.data.images if m.source=='FILE' and m.filepath and not m.packed_file and not __import__('os').path.isfile(bpy.path.abspath(m.filepath))])
if scene.collection.children.get('12 · 至善桥北岸乔木'):
 grove=scene.collection.children['12 · 至善桥北岸乔木']
 trees=[o for o in grove.all_objects if not o.parent]
 bounds=[tuple(o.matrix_world.translation) for o in trees]
 axis=scene.collection.children['15 · 芙蓉广场与南门轴线']
 result.update(axisMeshes=sum(o.type=='MESH' for o in axis.all_objects),furongViews=sum(o.type=='CAMERA' and o.name.startswith('芙蓉 ·') for o in scene.objects))
 result.update(instancedTrees=len(bpy.data.collections['14 · 校园乔木'].all_objects),serviceMeshes=sum(o.type=='MESH' for o in scene.collection.children['13 · 公寓首层办公窗'].all_objects),vergeCount=len(trees),vergeBounds=[[min(x),max(x)] for x in zip(*bounds)],vergeMeshes=sum(o.type=='MESH' for o in grove.all_objects),reliefMeshes=sum(o.type=='MESH' for o in scene.collection.children['11 · 实墙分格与桥头铺装'].all_objects))"""
async def main():
 server=Path(sys.executable).with_name('blender-mcp.exe')
 assert server.is_file() and Path(os.environ['BLENDER_PATH']).is_file()
 spec=StdioServerParameters(command=str(server),env={**os.environ,'PYTHONUTF8':'1'})
 async with stdio_client(spec)as (read,write):
  async with ClientSession(read,write) as session:
   await session.initialize()
   for name in sys.argv[1:] or ['MJU-Mascot','MJU-Life-07']:
    r=await session.call_tool('execute_blender_code_for_cli',arguments={'blend_file':str(root/'blender'/(name+'.blend')),'code':check})
    assert not r.isError,r.content
    data=r.structuredContent or json.loads(r.content[0].text)
    if 'result' in data:data=data['result']
    print(name,data,flush=True)
    (root/'check'/(name+'-mcp.json')).write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf8')
    assert all(a in data['actions'] for a in ['Idle','Run','Walk','Ride','Wave'])
    assert data['joints']==17 and not data['zeroWeight'] and not data['missing']
    assert 1.58<data['dimensions'][2]<1.75
    if name=='MJU-Life-07':assert set(data['sites'])==set(json.loads((root/'preview/stations.json').read_text(encoding='utf8')))
asyncio.run(main())
