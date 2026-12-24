"""Idempotent aerial-matched geometry & roof-material patcher for campus_exterior.glb.
Reads immutable backup check/campus_exterior_pre04060.glb and writes output/campus_exterior.glb:
  1. Removes legacy 18m solid 04060 mass (replaced 1:1 by curved colonnade complex in field.glb)
  2. Reassigns Engineering Bldgs A/B/C (04040/04041/04042) roofs: hip_terracotta -> hip_skyblue (royal blue aerial match)
  3. Reassigns Fumo & Haixia Teaching Bldgs (04070/04072) roofs: hip_terracotta -> hip_charcoal (slate aerial match)
  4. Strips wrong pitched roofs from Fine Arts II (04066) & Fumo Lab (04071) and reassigns their facades to crisp white bldg_library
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
if not backup.exists():
    raise FileNotFoundError(f'Missing immutable backup: {backup}')

features = json.loads((ROOT.parent / 'data' / 'buildings.geojson').read_text(encoding='utf8'))['features']
def shape_of(mid):
    return campus.geojson_to_metric_shape(next(f['geometry'] for f in features if f['properties']['mapid'] == mid))

g60 = shape_of('04060')
g12 = shape_of('04012')
g03 = shape_of('04003')

def make_rule(mids, buf=1.2, exclude=None):
    from shapely.ops import unary_union
    poly = unary_union([shape_of(m).buffer(buf) for m in mids])
    if exclude:
        for ex in exclude:
            poly = poly.difference(ex)
    return prep(poly), poly.bounds

mask_04060, box_04060 = make_rule(['04060'], 2.2, [g12.buffer(0.05), g03.buffer(0.05)])
mask_eng, box_eng = make_rule(['04040', '04041', '04042'], 1.3)
mask_fumo_teach, box_fumo_teach = make_rule(['04070', '04072'], 1.3)
mask_white_flat, box_white_flat = make_rule(['04066', '04071'], 1.3)

data = backup.read_bytes()
n = struct.unpack_from('<I', data, 12)[0]
doc = json.loads(data[20:20 + n])
buf = memoryview(data)[n + 28:]
oldv, olda = doc['bufferViews'], doc['accessors']
mat_names = [m['name'] for m in doc['materials']]
mat_idx = {m: i for i, m in enumerate(mat_names)}

def read(k):
    a = olda[k]; v = oldv[a['bufferView']]
    typ = {5123: '<u2', 5125: '<u4', 5126: '<f4'}[a['componentType']]
    cols = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
    return np.ndarray((a['count'], cols), typ, buf, v.get('byteOffset', 0) + a.get('byteOffset', 0),
                      (v.get('byteStride', np.dtype(typ).itemsize * cols), np.dtype(typ).itemsize))

def filter_mask(ctr, bbox, pmask, y_min=0.04):
    x0, y0, x1, y1 = bbox
    cand = np.flatnonzero((ctr[:, 0] >= x0) & (ctr[:, 0] <= x1) & (-ctr[:, 2] >= y0) & (-ctr[:, 2] <= y1) & (ctr[:, 1] > y_min))
    hits = np.zeros(len(ctr), dtype=bool)
    for i in cand:
        if pmask.contains(Point(float(ctr[i, 0]), float(-ctr[i, 2]))):
            hits[i] = True
    return hits

out = bytearray()
views, acc = [], []

def save(k_template, a, is_scalar=False):
    hdr = olda[k_template].copy(); v = oldv[hdr['bufferView']].copy()
    if is_scalar:
        a = np.asarray(a, dtype='<u4').reshape(-1, 1); hdr['componentType'] = 5125
    else:
        a = np.asarray(a, dtype='<f4')
    hdr.pop('byteOffset', None); hdr.update(bufferView=len(views), count=len(a))
    if 'min' in hdr: hdr.update(min=a.min(0).tolist(), max=a.max(0).tolist())
    v.pop('byteStride', None); v.update(byteOffset=len(out), byteLength=a.nbytes)
    out.extend(a.tobytes()); out.extend(b'\0' * (-len(out) % 4))
    acc.append(hdr); views.append(v); return len(acc) - 1

stats = {'removed_04060': 0, 'eng_skyblue': 0, 'fumo_charcoal': 0, 'stripped_pitched': 0, 'whitened_walls': 0}

for mesh in doc['meshes']:
    is_target = mesh.get('name') == 'Campus_Buildings_Exterior'
    if not is_target:
        for p in mesh['primitives']:
            att = p['attributes']
            keys = [k for k in ('POSITION', 'NORMAL', 'TEXCOORD_0') if k in att]
            p['indices'] = save(p['indices'], read(p['indices']).ravel(), True)
            for k in keys:
                att[k] = save(att[k], read(att[k]), False)
        continue

    # Collect reassigned triangle chunks keyed by target material name
    reassigned = {}  # mat_name -> list of (pos_tri, norm_tri, uv_tri, template_att, template_idx)
    kept_prims = []

    for p in mesh['primitives']:
        mname = mat_names[p['material']]
        att = p['attributes']
        keys = [k for k in ('POSITION', 'NORMAL', 'TEXCOORD_0') if k in att]
        arrays = {k: read(att[k]) for k in keys}
        pos = arrays['POSITION']
        tris = read(p['indices']).ravel().reshape(-1, 3)
        ctr = pos[tris].mean(1)

        keep = np.ones(len(tris), dtype=bool)

        # 1. Remove legacy 04060
        h60 = filter_mask(ctr, box_04060, mask_04060, 0.04)
        if h60.any():
            keep &= ~h60
            stats['removed_04060'] += int(h60.sum())

        def move_tris(hit_mask, target_mat, stat_key):
            h = hit_mask & keep
            if not h.any(): return
            keep[h] = False
            stats[stat_key] += int(h.sum())
            sub = tris[h]
            reassigned.setdefault(target_mat, []).append((
                arrays['POSITION'][sub].reshape(-1, 3),
                arrays['NORMAL'][sub].reshape(-1, 3),
                arrays['TEXCOORD_0'][sub].reshape(-1, 2) if 'TEXCOORD_0' in arrays else np.zeros((len(sub) * 3, 2), '<f4'),
                att, p['indices']
            ))

        # 2. Engineering A/B/C roofs -> royal blue (hip_skyblue / hip_skyblue_eave)
        if mname == 'hip_terracotta':
            move_tris(filter_mask(ctr, box_eng, mask_eng, 13.0), 'hip_skyblue', 'eng_skyblue')
            move_tris(filter_mask(ctr, box_fumo_teach, mask_fumo_teach, 15.0), 'hip_charcoal', 'fumo_charcoal')
            # Strip wrong terracotta roof on 04071 Fumo Lab
            h71 = filter_mask(ctr, box_white_flat, mask_white_flat, 15.0) & keep
            if h71.any():
                keep &= ~h71
                stats['stripped_pitched'] += int(h71.sum())
        elif mname == 'hip_terracotta_eave':
            move_tris(filter_mask(ctr, box_eng, mask_eng, 13.0), 'hip_skyblue_eave', 'eng_skyblue')
            move_tris(filter_mask(ctr, box_fumo_teach, mask_fumo_teach, 15.0), 'hip_charcoal_eave', 'fumo_charcoal')
            h71e = filter_mask(ctr, box_white_flat, mask_white_flat, 15.0) & keep
            if h71e.any():
                keep &= ~h71e
                stats['stripped_pitched'] += int(h71e.sum())
        elif mname in ('hip_charcoal', 'hip_charcoal_eave'):
            # Strip wrong charcoal pitched roof on 04066 Fine Arts II
            h66 = filter_mask(ctr, box_white_flat, mask_white_flat, 16.5) & keep
            if h66.any():
                keep &= ~h66
                stats['stripped_pitched'] += int(h66.sum())
        elif mname in ('bldg_neo_chinese', 'bldg_college'):
            # Reassign 04066 Fine Arts II & 04071 Fumo Lab walls to crisp white modern bldg_library
            move_tris(filter_mask(ctr, box_white_flat, mask_white_flat, 0.1), 'bldg_library', 'whitened_walls')

        if keep.any():
            kept_prims.append((p, mname, keys, arrays, tris[keep]))

    # Emit updated primitives + append reassigned geometry cleanly into matching material primitives
    final_prims = []
    emitted_mats = set()
    for p, mname, keys, arrays, tris in kept_prims:
        att = p['attributes']
        if mname in reassigned and mname not in emitted_mats:
            emitted_mats.add(mname)
            base_pos = arrays['POSITION']
            base_norm = arrays['NORMAL']
            base_uv = arrays['TEXCOORD_0'] if 'TEXCOORD_0' in arrays else np.zeros((len(base_pos), 2), '<f4')
            extra_pos, extra_norm, extra_uv, extra_idx = [], [], [], []
            v_off = len(base_pos)
            for ep, en, eu, _, _ in reassigned[mname]:
                extra_pos.append(ep); extra_norm.append(en); extra_uv.append(eu)
                extra_idx.append(np.arange(v_off, v_off + len(ep), dtype='<u4'))
                v_off += len(ep)
            all_pos = np.concatenate([base_pos, *extra_pos], axis=0)
            all_norm = np.concatenate([base_norm, *extra_norm], axis=0)
            all_uv = np.concatenate([base_uv, *extra_uv], axis=0)
            all_idx = np.concatenate([tris.ravel().astype('<u4'), *extra_idx], axis=0)
            p['indices'] = save(p['indices'], all_idx, True)
            att['POSITION'] = save(att['POSITION'], all_pos, False)
            att['NORMAL'] = save(att['NORMAL'], all_norm, False)
            if 'TEXCOORD_0' in att:
                att['TEXCOORD_0'] = save(att['TEXCOORD_0'], all_uv, False)
        else:
            p['indices'] = save(p['indices'], tris.ravel(), True)
            for k in keys:
                att[k] = save(att[k], arrays[k], False)
        final_prims.append(p)

    # Emit any target material that had no existing primitive in this mesh
    for mname, chunks in reassigned.items():
        if mname in emitted_mats: continue
        all_pos = np.concatenate([c[0] for c in chunks], axis=0)
        all_norm = np.concatenate([c[1] for c in chunks], axis=0)
        all_uv = np.concatenate([c[2] for c in chunks], axis=0)
        tpl_att, tpl_idx = chunks[0][3], chunks[0][4]
        new_p = {
            'material': mat_idx[mname],
            'indices': save(tpl_idx, np.arange(len(all_pos), dtype='<u4'), True),
            'attributes': {
                'POSITION': save(tpl_att['POSITION'], all_pos, False),
                'NORMAL': save(tpl_att['NORMAL'], all_norm, False),
            }
        }
        if 'TEXCOORD_0' in tpl_att:
            new_p['attributes']['TEXCOORD_0'] = save(tpl_att['TEXCOORD_0'], all_uv, False)
        final_prims.append(new_p)

    mesh['primitives'] = final_prims

doc.update(bufferViews=views, accessors=acc, buffers=[dict(byteLength=len(out))])
header = json.dumps(doc, separators=(',', ':'), ensure_ascii=False).encode('utf8')
header += b' ' * (-len(header) % 4)
with dst.open('wb') as f:
    f.write(struct.pack('<4sIII4s', b'glTF', 2, 28 + len(out) + len(header), len(header), b'JSON'))
    f.write(header)
    f.write(struct.pack('<I4s', len(out), b'BIN\0'))
    f.write(out)
print('patch_exterior_aerial done:', stats, f'-> {dst.name} ({dst.stat().st_size/1048576:.2f} MiB)')
