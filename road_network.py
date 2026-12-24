"""Campus paving, route linework and low-level passages, in east/north metres."""
from math import hypot

import numpy as np
import shapely as sh
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union
from shapely.ops import substring

import crossings
import promenades
import teaching
from geom_builder import (add_box, add_extruded_polygon, add_flat_polygon, add_street_lamp,
                          iter_linestrings, iter_polygons)


def _curve(points):
    """Round the intermediate bends without moving either surveyed tie-in."""
    pts = np.array(points)
    for _ in range(3):
        a, b = pts[:-1], pts[1:]
        pairs = np.stack((.75*a + .25*b, .25*a + .75*b), axis=1)
        pts = np.vstack((pts[0], pairs.reshape(-1, 2), pts[-1]))
    return LineString(pts)


# Local estimates where two single-storey buildings cross the mapped pavement.
# Each replacement starts and ends on the original graph. Widths are half widths.
BYPASSES = [
    (LineString([(193.4,312.5),(211.4,288),(233.7,261.2)]),
     _curve([(193.4,312.5),(200.8,302.5),(206.8,300),(216.8,300.1),
             (228.8,283.5),(232,279),(232,269),(233.7,261.2)]), 2.97),
    (LineString([(642.4,-5),(646.8,8),(650.4,16.2),(651.4,27)]),
     _curve([(642.4,-5),(645.6,5),(645.6,18),(648,22),(651.4,27)]), 2.23)
]
OPEN = {'04072', '04070', '04010'}
OVERHEAD = OPEN | {'04001', '04064', '04065'}


def align_graph(graph):
    """Preserve node indices, graph junctions and weights outside each detour."""
    points = np.asarray(graph['n'], dtype=float).reshape(-1, 2)
    edges = np.asarray(graph['e']).reshape(-1, 3)[:, :2].astype(int)
    changed = np.zeros(len(points), dtype=bool)
    for old, new, _ in BYPASSES:
        mask = sh.contains_xy(old.buffer(1., cap_style=2), *points.T)
        t = sh.line_locate_point(old, sh.points(points[mask]), normalized=True)
        curve = sh.line_interpolate_point(new, t, normalized=True)
        points[mask] = np.round(sh.get_coordinates(curve), 3)
        changed |= mask
    graph['n'] = points.ravel().tolist()
    for i in np.nonzero(changed[edges].any(axis=1))[0]:
        a, b = points[edges[i]]
        graph['e'][3*i+2] = round(hypot(*(a-b)), 3)
    axes = sh.line_merge(sh.multilinestrings(sh.linestrings(points[edges])))
    return [line.simplify(.22) for line in iter_linestrings(axes)]


def passage(mesh, mid, footprint, roads):
    """Avoid infilling a passage between surveyed wings with a solid podium."""
    admin = mid == '04010'
    soffit = 2.82 if admin else 4.25
    cut = roads.buffer(.44 if admin else .65)
    span = footprint.intersection(cut)
    add_extruded_polygon(mesh, span, soffit, soffit+.32, 'limestone',
                         'corridor_tile', 'limestone', include_bottom=True)
    if not admin:
        add_extruded_polygon(mesh, span, soffit+.32, 7.05, 'blue_glaze', 'cream_stone')
        for poly in iter_polygons(span):
            ring = list(poly.simplify(.12).exterior.coords)
            for a, b in zip(ring, ring[1:]):
                add_box(mesh, 'cream_stone', a, b, .16, 4.55, 5.22)
                line = LineString([a,b])
                for s in np.arange(.4, line.length, 1.42):
                    x,y = line.interpolate(s).coords[0]
                    add_box(mesh, 'limestone', (x-.055,y), (x+.055,y), .14, 5.2, 7.05)
    return footprint.difference(cut), round(soffit-.125, 2)


def carriageway(survey, solid):
    # roadArea already encodes corner radii, islands, widths and T junctions.
    # Keep the continuous paved network, excluding disconnected survey scraps.
    road = max(iter_polygons(survey), key=lambda p:p.area)
    for old, new, half in BYPASSES:
        # Stop the cut short of the receiving cross street. Round the small
        # re-entrant corners locally without changing unrelated curb lines.
        cut = substring(old, 0, old.length-2.2).buffer(half+1.15, cap_style=2)
        junction = Point(new.coords[-1]).buffer(9)
        road = road.difference(cut).union(new.buffer(half))
        corner = road.intersection(junction).buffer(1.55).buffer(-1.55)
        road = road.union(corner)
    # Preserve space at the climbing hall on the side away from the facade.
    verge = LineString([(-140.5,414.9),(-81.8,449.2)]).buffer(2.3)
    road = unary_union([road, verge, teaching.FIELD_ASPHALT])
    return road.simplify(.065).difference(solid)


def pave(scene, mesh, survey, buildings, water, courts, axes):
    solid = unary_union([g for mid,g in buildings.items() if mid not in OVERHEAD])
    road = carriageway(survey, solid)
    road, teaching_walk = promenades.road_surfaces(scene.create_mesh('Teaching_Promenade'), road)
    # Keep the approach to the footbridge stone all the way to the south bank.
    approach = LineString([(85,-316),(75,-352),(79,-380),(60,-422)]).buffer(5.3, cap_style=2)
    garden = Point(138,-243).buffer(123).union(approach)
    deck = unary_union([b['line'].buffer(b['width']/2, cap_style=2)
                        for b in crossings.DECKS if b['id'].startswith('garden')])
    loop = road.intersection(garden).difference(deck)
    road = unary_union([p for p in iter_polygons(road.difference(garden)) if p.area>1])

    # Paths missing from roadArea are pedestrian links. Stop their paving at
    # the curb. Keep the established hotel grounds and sports surfaces intact.
    known = unary_union([road, loop, teaching_walk, teaching.VERGES])
    unknown = sh.multilinestrings(axes).difference(known.buffer(.35))
    links = [line.buffer(1.36) for line in iter_linestrings(unknown)
             if line.length > 5 and line.centroid.y > -600]
    exclusions = [known, solid, courts, crossings.KEEP_CLEAR]
    if water is not None:
        exclusions.append(water)
    fill = unary_union(links).difference(unary_union(exclusions))
    walks = loop.union(fill).simplify(.055)
    add_flat_polygon(mesh, 'granite_path', walks, .161, uv_scale=.245)
    # Match the two edges of the garden walk rather than overlaying a second loop.
    inset = loop.buffer(-.32)
    if not inset.is_empty:
        border = inset.boundary.buffer(.072).difference(garden.boundary.buffer(1.6))
        border = border.difference(teaching_walk.buffer(.5)).difference(crossings.KEEP_CLEAR)
        add_flat_polygon(mesh, 'cream_stone', border, .166, uv_scale=.4)
    # End the sidewalk at the abutment. The larger vegetation setback left
    # triangular grass gaps on the approach to several short decks.
    ends = unary_union([b['line'].buffer(b['width']/2+1.3,cap_style=2) for b in crossings.DECKS])
    blocked = [solid, courts, teaching.VERGES, teaching_walk, walks, ends]
    if water is not None:
        blocked.append(water)
    margin = road.buffer(1.14).difference(unary_union([road, *blocked]))
    add_flat_polygon(mesh, 'road_sidewalk', margin, .095, uv_scale=.35)
    add_flat_polygon(mesh, 'road_asphalt', road, .125, uv_scale=.18)
    return road, walks.union(teaching_walk)


def furniture(mesh, lamps, roads, paths, axes, obstacles):
    """Derive foliage spines, lights and paint from the same final road geometry."""
    reserved = unary_union([crossings.SURFACE_ONLY, crossings.KEEP_CLEAR, teaching.VERGES,
                            promenades.CLOCK_ROAD.buffer(4.8), promenades.LIB_STREET])
    interior = roads.buffer(-1.85).difference(reserved)
    forbidden = unary_union([roads.buffer(.26), paths, reserved, *obstacles])
    sh.prepare(interior)
    sh.prepare(forbidden)
    sh.prepare(roads)
    edge = roads.boundary
    rows = []
    placed = []
    for line in sorted(axes, key=lambda l:-l.length):
        if line.length < .8:
            continue
        center = line.interpolate(.5, normalized=True)
        if not roads.covers(center):
            continue
        half = max(2.6, min(5.5, edge.distance(center)))
        rows.append((line,half))
        for d in np.arange(5., line.length-7.4, 6.2):
            a, b = line.interpolate(d), line.interpolate(d+2.4)
            # A long graph edge can continue past unsplit T junctions.
            # Require a curb on each side before drawing a centre dash.
            mid = line.interpolate(d+1.2)
            dx, dy = (b.y-a.y)/2.4, (a.x-b.x)/2.4
            width = edge.distance(mid)+.52
            if (interior.covers(LineString([a,b])) and
                    not any(roads.covers(Point(mid.x+s*dx*width, mid.y+s*dy*width)) for s in (-1,1))):
                add_box(mesh, 'road_marking', a.coords[0], b.coords[0], .125, .134, .148)
        for d in np.arange(11., line.length-6., 32.):
            if len(placed) >= 160:
                break
            p = line.interpolate(d)
            if not interior.covers(p):
                continue
            a,b = line.interpolate(d-.5),line.interpolate(d+.5)
            dx,dy = b.y-a.y,a.x-b.x
            offset = edge.distance(p)+.72
            for side in (1,-1):
                x,y = p.x+side*dx*offset, p.y+side*dy*offset
                if forbidden.intersects(Point(x,y)) or any(hypot(x-u,y-v)<26 for u,v in placed):
                    continue
                add_street_lamp(lamps, 'lamp_pole', 'lamp_glow', x,y,-side*dx,-side*dy,y_ground=.1)
                placed.append((x,y))
                break
    return rows, placed
