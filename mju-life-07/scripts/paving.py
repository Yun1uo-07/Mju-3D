"""Clip the three brick bands to the actual 5.6 m wide library path."""
import json,struct,numpy as np
from pathlib import Path
path=Path(__file__).resolve().parents[1]/'output/campus_exterior.glb'
raw=bytearray(path.read_bytes())
n=struct.unpack_from('<I',raw,12)[0]
obj=json.loads(raw[20:20+n])
a=np.radians(34)
c,s=np.cos(a),np.sin(a)
changed=0
for mesh in obj['meshes']:
    for prim in mesh['primitives']:
        if obj['materials'][prim['material']]['name']!='red_pavers':continue
        acc=obj['accessors'][prim['attributes']['POSITION']]
        view=obj['bufferViews'][acc['bufferView']]
        pos=np.frombuffer(raw,'<f4',offset=28+n+view.get('byteOffset',0)+acc.get('byteOffset',0),count=3*acc['count']).reshape(-1,3)
        x,h,z=pos.T
        u=x*c-z*s;v=-x*s-z*c
        match=(abs(h-.149)<.001)&(abs(abs(u+10.5)-4.8)<.003)&(v< -32.8)&(v> -47.01)
        changed+=int(match.sum())
        d=(u.clip(-13.296,-7.704)-u)[match]
        x[match]+=c*d;z[match]-=s*d
print('Extremities adjusted',changed)
assert changed in (0,12,18)
if changed:path.write_bytes(raw)
