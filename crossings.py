"""Calibrated campus crossings. Coordinates in local east, north metres.
Only render a span where there is evidence of a deck. Keep the unverified
drainage crossings in the audit and use roadArea at those locations.
"""
from math import sin, cos, radians
import numpy as np
from shapely.geometry import LineString, Point
from shapely.ops import unary_union
from geom_builder import add_box


def avenue(u, d):
    a = radians(36)
    return 326.6 + cos(a)*u + sin(a)*d, -501.2 + sin(a)*u - cos(a)*d


def span(key, name, line, width, kind, evidence):
    return dict(id=key, name=name, line=line, width=width, kind=kind, basis=evidence)


def across(key, name, x, z, angle, length, width, kind, evidence):
    dx, dz = cos(radians(angle))*length/2, sin(radians(angle))*length/2
    return span(key, name, LineString([(x-dx, -z+dz), (x+dx, -z-dz)]), width, kind, evidence)


# Positions come from cross-sections of roadArea at each bank, not the
# disconnected roads polylines. Each row has two carriageways and a promenade.
CROSSINGS = []
for key, name, start, end, west, east in [
        ("gate", "南门侧", 373.8, 392.0, -20.95, 19.60),
        ("plaza", "广场侧", 247.0, 268.0, -20.75, 20.10)]:
    for side, label, offset, width in [
            ("west", "西侧车道", west, 8.9), ("walk", "中央步道", -.58, 19.9),
            ("east", "东侧车道", east, 9.8)]:
        CROSSINGS.append(span(key+"-"+side, name+" · "+label,
            LineString([avenue(offset, start), avenue(offset, end)]), width,
            "foot" if side == "walk" else "road",
            "两岸水线与中轴铺装" if side == "walk" else "路面横断面与两岸水线"))
CROSSINGS.extend([
    across("admin", "行政楼西南", 417.9, 542, 99, 20.8, 7, "road", "道路面与两侧河口"),
    across("garden", "务成楼至中央花园", 69.7, 403, 115, 27.8, 5.2, "foot", "步道路面、岸线与影像"),
    across("innovation", "三创学院旁", 110, -205, 62, 15, 15.6, "pending", "双幅道路与水渠交汇"),
    across("annex", "新图书馆附楼西侧", -116.5, 70.4, -33, 17, 10, "pending", "路口两侧水口"),
    across("north", "新图书馆北侧", -68, -108, 55, 14, 8, "pending", "道路两侧水口"),
    across("west", "西门旁", -208.8, 448, -40, 15, 4, "pending", "窄路两侧水口"),
])
DECKS = [b for b in CROSSINGS if b["kind"] != "pending"]
KEEP_CLEAR = unary_union([b["line"].buffer(b["width"]/2 + 1.7) for b in DECKS])
# In these zones there is an accurately digitised road surface. Suppress the
# approximate duplicate line layer including the obsolete span east of admin.
SURFACE_ONLY = unary_union([
    LineString([avenue(0, 130), avenue(0, 448)]).buffer(31, cap_style=2),
    Point(427, -542).buffer(35), Point(110, 205).buffer(34),
    *[b["line"].buffer(10) for b in CROSSINGS[7:]]
])
LANES = [LineString([avenue(u, 130), avenue(v, 448)])
         for u, v in [(-20.55, -21.05), (20.6, 19.35)]]


def water_gaps():
    # The source cuts the water off at the curb on three lanes. Connect only
    # the missing channel below each deck. No new stream at uncertain sites.
    for b in DECKS:
        if b["kind"] == "road":
            a = b["line"]
            inset = 2.8
            yield LineString([a.interpolate(inset), a.interpolate(-inset)]).buffer(
                b["width"]/2 + (5.8 if b["id"] == "admin" else 1.5), cap_style=2)


def records():
    return [{**{k:v for k,v in b.items() if k != "line"},
             "axisXZ":[[round(x,3),round(-y,3)] for x,y in b["line"].coords],
             "length":round(b["line"].length,2)} for b in CROSSINGS]


def build_bridge(mesh, b):
    a, end = b["line"].coords
    length = b["line"].length
    ux, uy = (end[0]-a[0])/length, (end[1]-a[1])/length
    half = b["width"]*.5
    foot = b["kind"] == "foot"
    surface = "bridge_deck" if foot else "road_asphalt"
    height = .435
    def point(d, w):
        return a[0]+d*ux-w*uy, a[1]+d*uy+w*ux
    def beam(mat, l, r, w, width, lo, hi):
        add_box(mesh, mat, point(l,w), point(r,w), width, lo, hi, .28)
    beam("sandstone", 0,length,0,2*half,.09,.35)
    beam(surface, 0,length,0,2*half,.35,height)
    for sign in (-1,1):
        # Continuous ramps keep the student's feet on the deck. Winding is
        # corrected in world space so the floor ray can hit both approaches.
        d = 0 if sign < 0 else length
        outer = d+sign*3.1
        low = .177 if b["id"].endswith("-walk") else .124
        def v(t, w, y):
            x,n = point(t,w)
            return np.array([x,y,-n])
        verts = [v(d,-half,height), v(d,half,height),v(outer,half,low),v(outer,-half,low),
                 v(d,-half,.035),v(d,half,.035),v(outer,half,.035),v(outer,-half,.035)]
        for quad in [(0,1,2,3),(0,3,7,4),(1,5,6,2),(2,6,7,3)]:
            p,q,r,s = [verts[i] for i in quad[::-sign]]
            normal = np.cross(q-p,r-p)
            normal /= np.linalg.norm(normal)
            mesh.add_triangles(surface,np.asarray([p,q,r,p,r,s],np.float32),
                np.tile(normal.astype(np.float32),(6,1)),
                np.asarray([[v[0]*.28,-v[2]*.28] for v in [p,q,r,p,r,s]],np.float32))
        w = (half-.26)*sign
        beam("sandstone",0,length,w,.54,height,height+.16)
        beam("bridge_rail",0,length,w,.25,height+.92,height+1.07)
        beam("limestone",0,length,w,.16,height+.3,height+.39)
        n = round(length/2.3)
        for i in range(n+1):
            t = .19+i*(length-.38)/n
            radius = .19 if i in (0,n) else .135
            beam("bridge_rail",t-radius,t+radius,w,2*radius,height,height+1.16)
            beam("limestone",t-radius-.04,t+radius+.04,w,2*radius+.08,height+1.16,height+1.25)
            if i<n:
                for j in (1,2,3):
                    mid=t+(length-.38)*j/(4*n)
                    beam("bridge_rail",mid-.046,mid+.046,w,.12,height+.39,height+.92)
    if not foot:
        for i in range(1, int(length-2), 5):
            beam("road_marking",i,i+2.1,0,.13,height+.003,height+.014)
