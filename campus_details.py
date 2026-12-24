"""Local detail in east/north metres. The library axis follows the four upper slabs.
Dimensions of architectural trim and planting are illustrative, not survey data.
"""
from math import cos, sin, radians, hypot, pi
from random import Random

import numpy as np
from shapely.affinity import rotate
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union, polylabel
from shapely.prepared import prep

from geom_builder import (add_box, add_flat_polygon, add_extruded_polygon,
                          add_pitched_hip_roof, iter_polygons, iter_linestrings)


def detail_materials(scene):
    for name, rgb in {
        "sandstone": (0.77, 0.68, 0.54),
        "limestone": (0.90, 0.855, 0.74),
        "bronze": (0.106, 0.077, 0.063),
        "blue_glaze": (0.048, 0.116, 0.159),
        "brick_piers": (0.45, 0.171, 0.098),
        "bank": (0.23, 0.31, 0.17),
        "park_path": (0.59, 0.53, 0.41),
    }.items():
        scene.add_material(name, (*rgb, 1.0), roughness=0.3 if name == "blue_glaze" else 0.81)


def lib_point(u, v):
    a = radians(34)
    return (u * cos(a) - v * sin(a), u * sin(a) + v * cos(a))


def library_front(mesh):
    """Shallow repeated arches and the two open stairs, matching the panorama."""
    def beam(mat, a, b, depth, width, low, high):
        add_box(mesh,mat,lib_point(a,depth),lib_point(b,depth),width,low,high)

    def arch(start, end, central=False):
        # Each pair of piers has a shallow segmented arch above its clear span.
        def section(t):
            u = start+(end-start)*t
            height = (12.02+6.1*t*(1-t)) if central else (7.93+2.45*t*(1-t))
            front,top=(17.92,13.94) if central else (14.56,9.38)
            def vertex(v,h):
                x,y=lib_point(u,v)
                return np.array([x,h,-y])
            return (vertex(front,height),vertex(front,top),
                    vertex(front+2.85,height),vertex(front+2.85,top),
                    vertex(front-.07,height-.10),vertex(front-.07,height+.16))
        def face(mat,a,b,c,d):
            n=np.cross(b-a,c-a)
            mesh.add_triangles(mat,np.array([a,b,c,a,c,d]),np.tile(n/np.linalg.norm(n),(6,1)))
        a,b,c,d,e,f=section(0)
        for j in range(1,13):
            g,h,i,k,l,m=section(j/12)
            face("cream_stone",a,g,h,b)
            face("cream_stone",c,d,k,i)
            face("sandstone",a,c,i,g)
            face("limestone",b,h,k,d)
            face("sandstone",e,l,m,f)
            a,b,c,d,e,f=g,h,i,k,l,m

    for side in (-1,1):
        columns=sorted([-10.5+side*(12.3+8.47*i) for i in range(8)])
        for u in columns:
            for w,lo,hi,mat in [(1.73,.08,.62,"sandstone"),(1.44,.62,13.6,"cream_stone")]:
                beam(mat,u-w/2,u+w/2,16,2.92,lo,hi)
            for h in np.arange(1.08,13.5,.64):
                beam("sandstone",u-.73,u+.73,15.995,2.94,h,h+.021)
        for a,b in zip(columns,columns[1:]):
            arch(a+.7,b-.7)
            for t in (1/3,2/3):
                x=a+t*(b-a)
                beam("limestone",x-.14,x+.14,16,2.55,9.29,13.29)
        a,b=columns[0]-.76,columns[-1]+.76
        beam("cream_stone",a,b,16.95,4.94,9.21,9.86)
        beam("sandstone",a,b,14.48,.22,9.27,9.41)
        beam("cream_stone",a,b,17.1,5.24,12.94,13.93)
        beam("limestone",a-.18,b+.18,17.06,5.61,13.93,14.16)
        # An exterior flight ascends away from the square on each side.
        for j in range(27):
            u=-10.5+side*(30.7+.38*j)
            y=.18+4.55*(j+1)/27
            beam("limestone",u-.195,u+.195,18.28,2.15,.105,y)
            beam("blue_glaze",u-.196,u+.196,17.2,.11,y-.08,y+.85)
            beam("bronze",u-.202,u+.202,17.2,.14,y+.85,y+.92)
        u=-10.5+side*41.4
        beam("limestone",u-.73,u+.73,18.28,2.3,4.4,4.73)
    # Fourth floor bridges the central square. The middle of levels 1–2
    # stays open all the way to the opposite side of the building.
    arch(-22.08,1.08,central=True)
    beam("blue_glaze",-22.2,1.22,19.3,.48,13.94,17.78)
    for x in np.linspace(-22.2,1.22,14):
        beam("bronze",x-.045,x+.045,19.01,.13,13.92,17.8)
    beam("bronze",-84,63,18.12,4.2,17.65,17.98)
    beam("limestone",-84,63,18.15,4.24,17.98,18.25)


def library_square(mesh):
    """博学广场, underneath the cultural corridor, local +v runs inland."""
    def slab(mat, bounds,y):
        add_flat_polygon(mesh,mat,rotate(box(*bounds),34,origin=(0,0)),y,uv_scale=.22)
    slab("granite_path",(-22.16,12.3,1.11,79.2),.208)
    slab("granite_path",(-33.5,35,12.55,60.45),.207)
    for u,w in [(-33.45,1),(12.48,-1)]:
        x=u+.22*w
        for z in (44.93,50.57):
            add_box(mesh,"bronze",lib_point(x,z-.105),lib_point(x,z+.105),.4,.2,3.7)
        add_box(mesh,"blue_glaze",lib_point(x,44.72),lib_point(x,50.78),.46,3.06,3.77)
        add_box(mesh,"limestone",lib_point(x+.52*w,44.26),lib_point(x+.52*w,51.24),2.12,3.77,3.99)
    # East lobby. The desk is parallel to the lockers on the library guide.
    add_box(mesh,"hotel_wood",lib_point(33.6,42.7),lib_point(33.6,52.8),1.3,.24,1.16)
    add_box(mesh,"cream_stone",lib_point(33.6,42.58),lib_point(33.6,52.92),1.49,1.16,1.25)
    for v in (44.3,47.75,51.2):
        add_box(mesh,"bronze",lib_point(33.64,v-.069),lib_point(33.64,v+.069),.14,1.25,1.52)
        add_box(mesh,"blue_glaze",lib_point(33.64,v-.32),lib_point(33.64,v+.32),.08,1.42,1.81)
    for u in (-20.35,-17.65,-3.35,-.65):
        slab("red_pavers",(u-.13,12.4,u+.13,79.1),.217)
    for v in (44.46,50.92):
        slab("red_pavers",(-33.42,v,12.46,v+.15),.219)
    for v in range(19,78,9):
        slab("red_pavers",(-22.12,v,1.08,v+.28),.22)
    for u in (-20.4,-.60):
        for v in (22,34.8,42.65,52.85,60.4,71.8):
            for width,lo,hi,mat in [(1.28,.18,.68,"sandstone"),(1.02,.68,13.6,"cream_stone")]:
                add_box(mesh,mat,lib_point(u-width/2,v),lib_point(u+width/2,v),width,lo,hi)
    for v in (59,62.32):
        add_box(mesh,"limestone",lib_point(-22.3,v),lib_point(1.23,v),.28,9,9.82)
        add_box(mesh,"bronze",lib_point(-22.3,v),lib_point(1.23,v),.18,10.29,10.39)


def library_roof(mesh, footprint, y):
    # Local roof plan from page 37 of the experimental centre proposal.
    # The recessed courts stop above the ceiling to preserve the mapped rooms below.
    outline = rotate(footprint, -34, origin=(0, 0))
    courts = [(-81, 40, -48, 49), (-27, 39, -4, 54), (13, 38, 51, 57)]
    gaps = [box(*bounds) for bounds in courts]
    slabs = outline.difference(unary_union(gaps))
    for start, end in [(17, 35.4), (36.2, 57.6), (58.4, 84)]:
        roof = rotate(slabs.intersection(box(-87, start, 101, end)), 34, origin=(0, 0))
        add_pitched_hip_roof(mesh, roof, y+0.36, "hip_terracotta", "limestone",
                             overhang=0.82, slope=0.23, max_rise=2.5)
    for i, (a, b, c, d) in enumerate(courts):
        glass_y = y + (2.8 if i == 2 else 0.53)
        add_extruded_polygon(mesh, rotate(box(a, b, c, d), 34, origin=(0, 0)),
                             y, glass_y, "bronze", "blue_glaze")
        for u in np.linspace(a, c, int((c-a)/2.1) + 1):
            add_box(mesh, "sandstone", lib_point(u, b), lib_point(u, d),
                    0.135, glass_y, glass_y + 0.18)
        for v in np.linspace(b, d, 5):
            add_box(mesh, "bronze", lib_point(a, v), lib_point(c, v),
                    0.14, glass_y, glass_y + 0.14)
    for u in [62.3, 94.2]:
        add_box(mesh, "brick_piers", lib_point(u-3.4, 57), lib_point(u+3.4, 57), 12, y, y+6.15)
        add_box(mesh, "limestone", lib_point(u-3.55, 57), lib_point(u+3.55, 57), 12.25, y+6.15, y+6.46)


def building_trim(mesh, geom, style, top, base):
    """Cornices, vertical ribs and sun screens projecting beyond mapped facades."""
    if top - base < 5.6 or style not in {"college", "teach", "admin", "dorm", "library", "neo_chinese"}:
        return
    for part in iter_polygons(geom.simplify(0.35)):
        coords = list(part.exterior.coords)
        for p, q in zip(coords, coords[1:]):
            length = hypot(q[0]-p[0], q[1]-p[1])
            if length < 5:
                continue
            add_box(mesh, "limestone", p, q, 0.58, top-0.45, top-0.15)
            if length < 12:
                continue
            mat = "brick_piers" if style in ("admin", "college", "teach") else "limestone"
            dx, dy = (q[0]-p[0])/length, (q[1]-p[1])/length
            n = max(1, round(length/(9.6 if style == "dorm" else 6.4)))
            for i in range(n + 1):
                s = (length-1.4)*i/n + 0.7
                a = p[0]+dx*(s-0.27), p[1]+dy*(s-0.27)
                b = p[0]+dx*(s+0.27), p[1]+dy*(s+0.27)
                add_box(mesh, mat, a, b, 0.92, base+0.25, top-0.46)


def football_pitch(mesh, poly, height):
    """Infield lines use the actual turf orientation, not an axis-aligned texture."""
    coords = list(poly.minimum_rotated_rectangle.exterior.coords)
    dx, dy = min(((b[0]-a[0], b[1]-a[1]) for a, b in zip(coords, coords[1:])),
                 key=lambda d: hypot(*d))
    length = hypot(dx, dy)
    if not 68 < length < 76:
        return
    dx, dy = dx / length, dy / length
    def point(u, v):
        return (poly.centroid.x + u*dx - v*dy, poly.centroid.y + v*dx + u*dy)
    def line(points):
        shape = LineString([point(*p) for p in points]).buffer(0.11, join_style=2)
        add_flat_polygon(mesh, "court_line", shape, height+0.03, up=True)
    line([(-34,-52), (34,-52), (34,52), (-34,52), (-34,-52)])
    line([(-34,0), (34,0)])
    line([(9.15*cos(t), 9.15*sin(t)) for t in np.linspace(0, 2*pi, 49)])
    for side in (-1, 1):
        for w, d in [(20.16,16.5), (9.16,5.5)]:
            line([(-w,side*52), (-w,side*(52-d)), (w,side*(52-d)), (w,side*52)])
        a, b = [point(x, side*52) for x in (-3.66, 3.66)]
        add_box(mesh, "court_line", a, b, 0.15, 2.54, 2.69)
        for p in (a, b):
            add_box(mesh, "court_line", p, (p[0]+0.14, p[1]), 0.14, height, 2.6)


def outline_data(geometry, tolerance):
    return [[[round(x,1), round(-y,1)] for x,y in p.exterior.coords]
            for p in iter_polygons(geometry.simplify(tolerance)) if p.area > 24]


def planting(campus, excluded, water, roads, existing):
    """Seeded street rows, bank planting, and clusters. Keep circulation clear."""
    rng = Random(1958)
    allowed = prep(campus.buffer(-1.5))
    forbidden = prep(excluded)
    grid = {}
    trees = []

    def plant(x, y, kind, gap):
        key = (int(x//8), int(y//8))
        pt = Point(x, y)
        if not allowed.contains(pt) or forbidden.intersects(pt):
            return
        for i in range(key[0]-1, key[0]+2):
            for j in range(key[1]-1, key[1]+2):
                if any((x-a)**2+(y-b)**2 < gap**2 for a,b in grid.get((i,j), ())):
                    return
        grid.setdefault(key, []).append((x,y))
        trees.append([round(x,2), round(-y,2), round(rng.uniform(0.76,1.23),2), kind])

    for x,y in existing:
        plant(x,y,0,3.4)
    for ls, hw in roads:
        for d in np.arange(4.0, ls.length-2, 8.3):
            p, q = ls.interpolate(d), ls.interpolate(d+1)
            for s in (-1,1):
                plant(p.x+s*(q.y-p.y)*(hw+2.8), p.y-s*(q.x-p.x)*(hw+2.8), 1, 5.7)
    if water is not None:
        for ls in iter_linestrings(water.buffer(5.1).boundary):
            for d in np.arange(0,ls.length,6.1):
                p = ls.interpolate(d)
                plant(p.x+rng.uniform(-1,1), p.y+rng.uniform(-1,1), 2, 4.7)
    x0,y0,x1,y1 = campus.bounds
    for _ in range(2900):
        x, y = rng.uniform(x0,x1), rng.uniform(y0,y1)
        for _ in range(rng.randint(3,11)):
            a, b = rng.gauss(x,11), rng.gauss(y,11)
            # Preserve the broad lawns in the circular garden.
            if hypot(a-136,b+247) < 136 and rng.random() < 0.68:
                continue
            plant(a,b,3 if 212 < a < 400 and b < -610 else 0,5.9)
    return trees

def fit_stairs(stairs, floors, rooms):
    """Only retain flights bounded by *both* slabs. Use the same rectangle for
    geometry and the slab cut. Never carve holes for unplaced stair candidates.
    """
    result, inferred = {}, []
    slabs = {lv: unary_union(parts) for lv, parts in floors.items()}
    for lv, lower in slabs.items():
        upper = slabs.get(lv+1)
        if lv < 1 or upper is None:
            continue
        inside = lower.intersection(upper).buffer(-0.34)
        flights = []
        for props, poly, _ in stairs.get(lv, []):
            rect = poly.minimum_rotated_rectangle
            if rect.area < 3.4 or not inside.covers(rect):
                continue
            if any(rect.intersects(p) for _, p, _ in flights):
                continue
            # Using the principal axes avoids rotated bounding boxes overshooting a wall.
            flights.append((props, rect, []))
        if not flights:
            # Infer one demonstrative flight in common circulation space.
            # The source map can mistake outdoor hatch lines for indoor stairs.
            closed = [g for level in (lv,lv+1) for props,g in rooms.get(level,[])
                      if (props.get("name") or props.get("no") or g.area < 120)
                      and not any(k in (props.get("name") or "") for k in ("走廊","大厅","门厅","过道"))]
            space = inside.difference(unary_union(closed).buffer(0.15))
            for comp in sorted(iter_polygons(space), key=lambda p:-p.area):
                if comp.area < 8:
                    break
                center = polylabel(comp, tolerance=0.22)
                for a in range(0,180,15):
                    x,y = center.x,center.y
                    rect=rotate(box(x-2.45,y-0.72,x+2.45,y+0.72),a)
                    if comp.covers(rect):
                        flights.append(({},rect,[]))
                        inferred.append(lv)
                        break
                if flights:
                    break
        result[lv]=flights
    return result, inferred


def track_lanes(mesh, track, height):
    """Round-ended lane boundaries within the two large running tracks."""
    c=track.minimum_rotated_rectangle.exterior.coords
    dx,dy=max(((b[0]-a[0],b[1]-a[1]) for a,b in zip(c,c[1:])),key=lambda v:hypot(*v))
    length=hypot(dx,dy)
    if not 170 < length < 185:
        return
    center=track.minimum_rotated_rectangle.centroid
    dx,dy=dx/length,dy/length
    axis=LineString([(center.x+dx*s,center.y+dy*s) for s in (-41.8,41.8)])
    for lane in range(9):
        line=axis.buffer(36.5+1.22*lane,quad_segs=32).boundary
        add_flat_polygon(mesh,"court_line",line.buffer(0.072).intersection(track),height+0.035)
    for side in (-1,1):
        a,b=[(center.x+41.8*side*dx+dy*d,center.y+41.8*side*dy-dx*d) for d in (36.5,46.26)]
        add_box(mesh,"court_line",a,b,0.22,height+0.02,height+0.039)


def outer_groves(campus, buildings, waterways, roads):
    """Scenic background beyond the mapped campus, omitted on imagery basemaps."""
    rng=Random(90)
    blocks=[campus.buffer(7)] + [g.buffer(6) for g in buildings]
    if waterways:
        blocks.append(unary_union(waterways).buffer(6))
    if roads:
        blocks.append(unary_union(roads).buffer(3))
    blocked=prep(unary_union(blocks))
    points=[]
    for i in range(1400):
        x,y=rng.uniform(-1540,1540),rng.uniform(-1550,1550)
        if x>0 and rng.random()<0.5:
            continue
        for j in range(rng.randint(5,18)):
            a,b=rng.gauss(x,33),rng.gauss(y,33)
            if not blocked.intersects(Point(a,b)):
                points.append([round(a),round(-b)])
    return points

# Tree pits flanking the sculpture, set back from the turn into Library Street.
LIBRARY_BEDS = [(-31,.83),(-21,.96),(-3,1.05),(19,.91)]


def entrance_court(mesh):
    """Book sculpture and plinth from the 新图书馆 panorama, across the road."""
    def flat(bounds,mat,y):
        poly=rotate(box(*bounds),34,origin=(0,0))
        add_flat_polygon(mesh,mat,poly,y,uv_scale=.23)
        return poly
    def beam(mat,a,b,v,depth,lo,hi):
        add_box(mesh,mat,lib_point(a,v),lib_point(b,v),depth,lo,hi)
    court=flat((-28,-37,1.4,1.34),"green_lawn",.10)
    path=flat((-13.3,-53,-7.7,1.36),"granite_path",.14)
    flat((-27,1.25,.5,4.3),"red_pavers",.134)
    flat((-15.5,4.26,-5.5,6.15),"granite_path",.138)
    for u,_ in LIBRARY_BEDS:
        # Raised beds and small lamps sit on the lawn, clear of the roadway.
        beam("cream_stone",u-2.1,u+2.1,2.5,2.28,.1,.34)
        beam("hedge_leaf",u-1.96,u+1.96,2.5,2.08,.35,.72)
        beam("bronze",u+.82,u+.96,1.28,.14,.1,4.19)
        beam("lamp_glow",u+.8,u+1.65,1.28,.27,4.09,4.22)
    for v in (-33,-40,-47):
        flat((-15.3,v,-5.7,v+.16),"red_pavers",.149)
    for u in np.arange(-15.5,-5,.99):
        beam("road_marking",u,u+.45,8.28,4.3,.139,.155)
    # Rectangular platform with an intentionally open approach on both sides.
    beam("cream_stone",-20.5,-.5,-20.4,7.2,.10,.44)
    beam("limestone",-12.2,-8.8,-24.36,.81,.115,.277)
    beam("monument_red",-13.15,-7.85,-20.5,1.7,.44,.89)
    # Two curved pages, slightly splayed and tilted. No invented inscription.
    for sign in (-1,1):
        for j in range(19):
            u=j/19
            x=-10.5+sign*2.24*u
            x1=x+sign*2.24/19
            rise=.48*sin(u*1.83)
            v=-20.55+.41*u
            beam("monument_red",x,x1,v,.66,.85+rise*.47,2.96+rise)
            beam("sandstone",x,x1,v,.49,2.96+rise,3.01+rise)
            if 1<j<17:
                for y in (1.9,2.13,2.36):
                    beam("brass",x,x1,v-.342,.036,y+rise*.6,y+.04+rise*.6)
    for u in (-24,1):
        for v in (-31,-38,-45):
            add_box(mesh,"furniture_wood",lib_point(u,v-1.45),lib_point(u,v+1.45),.61,.54,.65)
            for t in (v-1.14,v+1.14):
                beam("bronze",u-.26,u+.26,t,.16,.06,.54)
    return [court,path]
