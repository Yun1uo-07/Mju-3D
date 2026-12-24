"""West side of Zhishan Bridge. Approximate landscape, not mapped campus buildings."""
from math import cos, radians, sin
import numpy as np
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union
from geom_builder import add_box, add_pitched_hip_roof


# The published water layer ends at the property line. Estimate the outside
# bank from the bridge photo, retaining the inlet beyond the northern curve.
BANK = LineString([(-149,-37),(-153,-28),(-154,-15),(-151,0),(-153,12),
                   (-158,22),(-159,34),(-164,48),(-171,61),(-167,77),
                   (-176,87),(-179,98),(-191,113),(-190,128),(-179,135),(-164,132)])


def channel(axis):
    centre = LineString(list(axis.coords)[3:-3])
    return centre.buffer(10.8,cap_style=2).union(
        Polygon([*centre.coords,*reversed(BANK.coords)]).buffer(2).buffer(-2))


def village(mesh, planting, water, roads):
    # Background massing only. Keep the existing envRoads lane and leave an
    # apron between the houses at its end. Neither POIs nor indoor floors.
    rng = np.random.default_rng(6207)
    footprints = []
    blocks = [
        (-174,-28,12,11,3,7),(-198,-24,14,13,4,-12),(-175,-8,13,12,4,-5),
        (-196,-4,15,12,3,-8),(-177,12,13,11,3,12),(-197,18,12,16,4,15),
        (-182,32,14,14,4,13),(-203,39,14,14,3,17),(-205,62,12,15,3,17),
        (-178,76,9,10,2,14),(-212,85,13,16,4,19),(-220,107,15,18,2,19),
        (-226,132,13,16,4,23),(-200,153,10,15,2,22)]
    for i,(x,y,w,d,floors,angle) in enumerate(blocks):
        a = radians(angle)
        def xy(u,v):
            return x+u*cos(a)-v*sin(a),y+u*sin(a)+v*cos(a)
        def span(mat,u1,u2,v,depth,lo,hi):
            add_box(mesh,mat,xy(u1,v),xy(u2,v),depth,lo,hi,.24)
        w *= .5
        footprint = Polygon([xy(u,v) for u,v in ((-w,-d/2),(w,-d/2),(w,d/2),(-w,d/2))])
        assert not footprint.intersects(water) and not footprint.intersects(roads)
        footprints.append(footprint)
        top = floors*3.23
        span(['limestone','ashlar','champagne'][i%3],-w,w,0,d,-.15,top)
        for j in range(floors):
            h = j*3.23
            span('bridge_rail',-w-.12,w+.12,0,d+.24,h+3.01,h+3.19)
            for side in (-1,1):
                for u in np.linspace(-w+1.78,w-1.78,4):
                    span('lab_glass',u-.74,u+.74,side*d/2,.08,h+.88,h+2.44)
                for v in np.linspace(-d/2+1.86,d/2-1.86,3):
                    span('lab_glass',side*w-.06,side*w+.06,v,1.55,h+.88,h+2.44)
                    span('bridge_rail',side*w-.21,side*w+.21,v,1.96,h+2.47,h+2.61)
        if i%3 == 0:
            roof = 'hip_charcoal' if i%2 else 'hip_terracotta'
            add_pitched_hip_roof(mesh,footprint,top,roof,roof+'_eave',slope=.285)
        else:
            span('ashlar',-w-.18,w+.18,0,d+.36,top,top+.18)
            for s in (-1,1):
                span('limestone',-w,w,d*s/2,.19,top+.18,top+.63)
                span('limestone',w*s-.1,w*s+.1,0,d,top+.18,top+.63)
            span('limestone',-w+1,-w+4,-d/2+2.6,3.24,top+.18,top+2.58)
            span('ashlar',-w+.85,-w+4.15,-d/2+2.6,3.56,top+2.58,top+2.78)

    # The west bank is wooded, with a few gaps opposite the library.
    exclusion = unary_union([roads.buffer(1),water.buffer(1.3),unary_union(footprints).buffer(1.5)])
    for row in [3.3,7.9,14.2,25,41,56]:
        for t in np.arange(0,BANK.length,5.2):
            p = BANK.interpolate(t)
            x,y = p.x-row+rng.uniform(-1,1),p.y+rng.uniform(-2,2)
            if exclusion.intersects(Point(x,y)) or (row>10 and rng.random()<.43):
                continue
            if any((u-x)**2+(v+y)**2<16 for u,v,*_ in planting):
                continue
            planting.append([round(x,2),round(-y,2),round(rng.uniform(.9,1.51),2),0])
