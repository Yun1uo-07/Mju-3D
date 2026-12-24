"""Surgically remove the legacy 18m solid 04060 exterior mass from campus_exterior.glb
so the accurate 1:1 curved two-storey white arched colonnade + 3F maroon-roofed main block
+ east maroon-roofed gatehouse + Teaching Bldg 3 link (in field.glb) replaces it cleanly
without touching Old Library (04012) or any ground/plaza/road meshes.
"""
import json, struct, sys
from pathlib import Path
import numpy as np
from shapely.geometry import Point
from shapely.prepared import prep

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT.parent))
import export_campus_3d as campus

dst = ROOT / 'output' / 'campus_exterior.glb'
backup = ROOT / 'check' / 'campus_exterior_pre04060.glb'
backup.parent.mkdir(exist_ok=True)
if not backup.exists():
    backup.write_bytes(dst.read_bytes())

features = json.loads((ROOT.parent / 'data' / 'buildings.geojson').read_text(encoding='utf8'))['features']
g60 = campus.geojson_to_metric_shape(next(f['geometry'] for f in features if f['properties']['mapid'] == '04060'))
g12 = campus.geojson_to_metric_shape(next(f['geometry'] for f in features if f['properties']['mapid'] == '04012'))
g03 = campus.geojson_to_metric_shape(next(f['geometry'] for f in features if f['properties']['mapid'] == '04003'))
mask = prep(g60.buffer(2.2).difference(g12.buffer(0.05)).difference(g03.buffer(0.05)))
minx, miny, maxx, maxy = g60.buffer(2.4).bounds  # ENU (x, north=-z)

data = backup.read_bytes()
n = struct.unpack_from('<I', data, 12)[0]
doc = json.loads(data[20:20 + n])
buf = memoryview(data)[n + 28:]
oldv, olda = doc['bufferViews'], doc['accessors']
out = bytearray()
views, acc = [], []

def read(k):
    a = olda[k]; v = oldv[a['bufferView']]
    typ = {5123: '<u2', 5125: '<u4', 5126: '<f4'}[a['componentType']]
    cols = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
    return np.ndarray((a['count'], cols), typ, buf, v.get('byteOffset', 0) + a.get('byteOffset', 0),
                      (v.get('byteStride', np.dtype(typ).itemsize * cols), np.dtype(typ).itemsize))

def save(k, a):
    hdr = olda[k].copy(); v = oldv[hdr['bufferView']].copy()
    if hdr['type'] == 'SCALAR':
        a = np.asarray(a, dtype='<u4').reshape(-1, 1); hdr['componentType'] = 5125
    else:
        a = np.asarray(a, dtype='<f4')
    hdr.pop('byteOffset', None); hdr.update(bufferView=len(views), count=len(a))
    if 'min' in hdr: hdr.update(min=a.min(0).tolist(), max=a.max(0).tolist())
    v.pop('byteStride', None); v.update(byteOffset=len(out), byteLength=a.nbytes)
    out.extend(a.tobytes()); out.extend(b'\0' * (-len(out) % 4))
    acc.append(hdr); views.append(v); return len(acc) - 1

removed_tris = 0
for mesh in doc['meshes']:
    is_target = mesh.get('name') == 'Campus_Buildings_Exterior'
    valid = []
    for p in mesh['primitives']:
        att = p['attributes']
        keys = [k for k in ('POSITION', 'NORMAL', 'TEXCOORD_0') if k in att]
        arrays = [read(att[k]) for k in keys]
        idx = read(p['indices']).ravel()
        if is_target:
            pos = arrays[0]
            tris = idx.reshape(-1, 3)
            c = pos[tris].mean(1)  # (N, 3) viewer coords (x, y, z) -> ENU is (x, -z)
            in_bbox = (c[:, 0] >= minx) & (c[:, 0] <= maxx) & (-c[:, 2] >= miny) & (-c[:, 2] <= maxy) & (c[:, 1] > 0.04)
            cand = np.flatnonzero(in_bbox)
            if len(cand):
                keep = np.ones(len(tris), dtype=bool)
                for i in cand:
                    if mask.contains(Point(float(c[i, 0]), float(-c[i, 2]))):
                        keep[i] = False
                rem = int((~keep).sum())
                if rem:
                    removed_tris += rem
                    tris = tris[keep]
                    idx = tris.ravel()
        if len(idx):
            p['indices'] = save(p['indices'], idx)
            for k, a in zip(keys, arrays):
                att[k] = save(att[k], a)
            valid.append(p)
    mesh['primitives'] = valid

doc.update(bufferViews=views, accessors=acc, buffers=[dict(byteLength=len(out))])
header = json.dumps(doc, separators=(',', ':'), ensure_ascii=False).encode('utf8')
header += b' ' * (-len(header) % 4)
with dst.open('wb') as f:
    f.write(struct.pack('<4sIII4s', b'glTF', 2, 28 + len(out) + len(header), len(header), b'JSON'))
    f.write(header)
    f.write(struct.pack('<I4s', len(out), b'BIN\0'))
    f.write(out)
print(f'carve_04060 done: removed {removed_tris} legacy 04060 triangles -> {dst.name} ({dst.stat().st_size/1048576:.2f} MiB)')
