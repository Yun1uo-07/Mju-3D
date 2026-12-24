"""Rebuild the parent shell without the three replaced cafeterias. Do not edit the legacy game."""
from pathlib import Path
import sys,os
root=Path(__file__).resolve().parents[1]
os.chdir(root.parent)
sys.path.insert(0,str(root.parent))
import export_campus_3d as campus
from glb_writer import GlbScene
write=GlbScene.write_glb
def keep(self,path):
    self.meshes=[m for m in self.meshes if m.name=='Campus_Buildings_Exterior']
    return write(self,path)
GlbScene.write_glb=keep
campus.export_exterior('data',str(root/'check/base.glb'),campus.DEFAULT_INDOOR_IDS+['04044','04045','04046'],campus.load_style('campus_style.json'))
