"""Check the actual campus meshes from glb_writer, in east/north metres."""
import json
from pathlib import Path
import struct

import numpy as np
import shapely as sh

from export_campus_3d import geojson_to_metric_shape
from road_network import OVERHEAD

ROOT = Path(__file__).resolve().parent
OUT = ROOT/'output'


def triangles(path, surface_only=False):
    """glb_writer emits identity transforms and tightly packed, indexed primitives."""
    with path.open('rb') as f:
        magic, version, _, size, kind = struct.unpack('<4sIII4s', f.read(20))
        assert (magic,version,kind) == (b'glTF',2,b'JSON')
        doc = json.loads(f.read(size))
        assert f.read(8)[4:] == b'BIN\0'
        base = f.tell()

        def array(index):
            acc = doc['accessors'][index]
            view = doc['bufferViews'][acc['bufferView']]
            dtype = {5126:'<f4',5125:'<u4'}[acc['componentType']]
            dim = {'SCALAR':1,'VEC3':3}[acc['type']]
            assert 'byteStride' not in view
            f.seek(base+view.get('byteOffset',0)+acc.get('byteOffset',0))
            return np.fromfile(f,dtype,count=acc['count']*dim)

        for mesh in doc['meshes']:
            name = mesh['name']
            for primitive in mesh['primitives']:
                material = doc['materials'][primitive['material']]['name']
                if surface_only and (name,material) != ('Campus_Roads','road_asphalt'):
                    continue
                points = array(primitive['attributes']['POSITION']).reshape(-1,3)
                points[:,2] *= -1
                yield name, material, points[array(primitive['indices']).reshape(-1,3)]


def check_clearance(paths, pavement):
    # Intersect triangle edges with horizontal planes at the wheels, frame,
    # handlebars, rider and overhead. Retain 40 cm for the curb.
    clear = pavement.buffer(-.4)
    sh.prepare(clear)
    for path in paths:
        for name, material, faces in triangles(path):
            if name == 'Campus_Bridges':
                # check-geometry.mjs checks the deck and railings in bridge coordinates.
                continue
            low,high = faces[:,:,1].min(axis=1),faces[:,:,1].max(axis=1)
            for height in (.47,.72,1.15,1.6,2.2):
                plane = faces[(low < height) & (high >= height)]
                if not len(plane):
                    continue
                other = plane[:,[1,2,0]]
                mask = (plane[:,:,1] < height) != (other[:,:,1] < height)
                a,b = plane[mask],other[mask]
                weight = (height-a[:,1])/(b[:,1]-a[:,1])
                section = a+weight[:,None]*(b-a)
                lines = sh.linestrings(section[:,[0,2]].reshape(-1,2,2))
                hits = lines[sh.intersects(clear,lines)]
                if len(hits):
                    x,n = hits[0].coords[0]
                    raise AssertionError(f'{name} {material} at X={x:.2f} Z={-n:.2f}, height {height}')


def check():
    meta = json.loads((OUT/'campus_meta.json').read_text(encoding='utf-8'))
    exterior = OUT/meta['exterior_glb']
    patches = [sh.polygons(faces[:,:,[0,2]]) for _,_,faces in triangles(exterior,True)]
    asphalt = sh.union_all(np.concatenate(patches))
    assert asphalt.geom_type == 'Polygon' and asphalt.is_valid, 'Disconnected asphalt'
    features = json.loads((ROOT/'data/buildings.geojson').read_text(encoding='utf-8'))['features']
    ground = sh.union_all([geojson_to_metric_shape(f['geometry']) for f in features
                           if f['properties']['mapid'] not in OVERHEAD])
    overlap = ground.intersection(asphalt).area
    assert overlap < .01, f'{overlap:.3f} square metres of asphalt under buildings'
    for key in ('planting','street_lamps'):
        items = np.array(meta[key])
        z = 1 if key == 'planting' else 2
        conflicts = items[sh.contains_xy(asphalt, items[:,0], -items[:,z])]
        assert not len(conflicts), f'{key} in roadway {conflicts[:3]}'
    indoors = [OUT/b['glb_file'] for b in meta['indoor_buildings'].values()]
    check_clearance([exterior,*indoors], asphalt)
    print(f'Continuous base asphalt, {asphalt.area:,.1f} m². Ground overlap {overlap:.5f} m². Five clearance planes checked.')


if __name__ == '__main__':
    check()
