"""Build a self-contained, local exchange package from the verified meshes."""
from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
import json,hashlib
base=Path(__file__).resolve().parents[1]
out=base/'dist/MJU-UE-Academic.zip'
with ZipFile(out,'w',compression=ZIP_DEFLATED,compresslevel=5) as f:
    for name in sorted((base/'UE').glob('*')):f.write(name,'MJU-Academic/'+name.name)
    for rel in ['check/blender.json','output/scans/README.md','NOTICE.md','LICENSE']:
        f.write(base/rel,'MJU-Academic/'+rel)
with ZipFile(out) as f:
    assert not f.testzip()
    assert len([Name for Name in f.namelist() if Name.endswith('.glb')])==4
print(out,out.stat().st_size)
