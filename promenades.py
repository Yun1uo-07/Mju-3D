"""Campus path corrections from the on-site report, public panoramas and floor guide.
Horizontal coordinates are east/north in Python. Only the digitised axes below
use the viewer's east/south coordinates for comparison with the walk graph.
"""
from math import hypot
import numpy as np
from shapely.geometry import LineString, Point, box, Polygon
from shapely.affinity import rotate
from shapely.ops import unary_union
from geom_builder import add_box, add_flat_polygon, add_extruded_polygon, iter_polygons
from campus_details import lib_point
from teaching import FIELD_ASPHALT


def xz_line(points):
    return LineString([(x,-z) for x,z in points])


def lib_box(x0,v0,x1,v1):
    return rotate(box(x0,v0,x1,v1),34,origin=(0,0))


# Road 1B is present in walk.json but absent from roadArea. It passes through
# the neck between the clock tower and 1B and joins the athletics field road.
CLOCK_ROAD = xz_line([(307,319),(315,322),(326,324),(339,325.4),(351,325.4),
                      (367,324.9),(377,324.6),(399,326.3),(414,326.2),(444.1,324)])
TOWER_CUT = box(373.7,-329.55,380,-318.23)
INNER_ARC = xz_line([(200,78),(222,87),(240,98),(258,111),(273,126),
                     (287,144),(298,164),(306,183),(312,203),(315,222),
                     (315,244),(312,265),(307,285),(298,306),(287,326),
                     (275,343),(259,361)])
STONE_ZONE = INNER_ARC.buffer(16.5,cap_style=2).union(
    Polygon([(180,-77),(219,-78),(265,-135),(290,-192),(298,-259),
             (269,-330),(260,-365),(195,-315),(163,-244),(160,-152)]))
LIB_STREET = lib_box(-123,-6.8,114,14)

LIB_HALL = lib_box(-22.08,18.5,1.04,74.4)
LINKS = {
    "04001": xz_line([(332,204.3),(333.6,216.4),(334.6,229.4),(334.5,241),(334.3,248.4)]),
    "04002": xz_line([(281.5,106.7),(290.8,117),(299,127.6),(309.1,142.6)]),
}
# Two storeys of open air below the occupied 3F. Small projections at
# the ends are part of the gallery too. Preserve the floor-1 paving.
BAYS = {
    "04001": Polygon([(326,-203),(344,-200),(348,-220),(346,-247.6),(326,-249.3)]),
    "04002": Polygon([(276,-107),(293,-96),(319,-132),(310,-142),(300,-147)]),
}
def register(scene):
    for name, color in {
        "granite_path":(.59,.59,.55), "red_pavers":(.52,.20,.106),
        "cream_stone":(.87,.84,.75), "sand_pillar":(.87,.59,.29),
        "glass_teal":(.044,.23,.24), "hotel_white":(.94,.926,.89),
        "hotel_wood":(.27,.081,.027), "brass":(.89,.52,.11),
        "lantern_red":(.95,.029,.007), "monument_red":(.34,.115,.086),
        "hedge_leaf":(.134,.28,.055), "waterline":(.15,.2,.22)
    }.items():
        scene.add_material(name,(*color,1),roughness=.35 if name in ("glass_teal","brass") else .83)


def road_surfaces(mesh, roads):
    """Assign stone to the existing curved road surface, including its joins."""
    lane = CLOCK_ROAD.buffer(3.05, cap_style=2)
    apron = unary_union([axis.buffer(8.3, cap_style=2) for axis in LINKS.values()])
    links = unary_union([xz_line([(313,225),(354,225)]).buffer(4.6),
                         xz_line([(274,134),(301,116)]).buffer(3.8)])
    stone = unary_union([roads.intersection(STONE_ZONE),apron,links,
                         INNER_ARC.buffer(11.4,cap_style=2)]).difference(lane)
    road = roads.difference(STONE_ZONE).union(lane).difference(stone)
    add_flat_polygon(mesh,"granite_path",stone,.14,uv_scale=.23)
    # Thin cream border and muted red inlays seen on the garden-facing side.
    stripes=[]
    for s in (-8.9,-7.7,5.5,9.2):
        stripe=INNER_ARC.offset_curve(s)
        stripes.append(stripe.buffer(.44 if s in (-8.9,5.5) else .135))
    for t in np.arange(6,INNER_ARC.length-3,11.8):
        p=INNER_ARC.interpolate(t)
        q=INNER_ARC.interpolate(t+.2)
        dx,dy=(q.x-p.x)*5,(q.y-p.y)*5
        stripes.append(LineString([(p.x+dy*9,p.y-dx*9),(p.x-dy*9,p.y+dx*9)]).buffer(.37))
    add_flat_polygon(mesh,"red_pavers",unary_union(stripes).intersection(stone),.151,uv_scale=.32)
    add_flat_polygon(mesh,"cream_stone",stone.boundary.buffer(.15).intersection(stone),.154)
    # Round the two inside corners at 1B and stop the sidewalk before the turn.
    mouth=lane.union(FIELD_ASPHALT)
    fillet=mouth.buffer(2.4).buffer(-2.4).difference(mouth).intersection(box(432,-334,444,-314))
    road=road.union(fillet)
    edge=CLOCK_ROAD.buffer(4.45,cap_style=2).difference(lane).difference(FIELD_ASPHALT.buffer(.35)).difference(fillet)
    add_flat_polygon(mesh,"granite_path",edge.difference(stone),.139,uv_scale=.25)
    for s in (-1,1):
        line=CLOCK_ROAD.offset_curve(s*2.8)
        add_flat_polygon(mesh,"road_marking",line.buffer(.052).difference(FIELD_ASPHALT.buffer(2.3)),.145)
    return road,stone.union(edge)


def passage_floors(mid,floors,rooms):
    """Apply voids before fitting stairs, room walls, ceilings and furniture."""
    if mid=="04063":
        for lv in (1,2,3):
            cut=LIB_HALL
            # The two entrances on the 1F guide face one another across
            # 博学广场. Recess to the lobby lines, keeping the utility rooms.
            if lv==1:
                cut=cut.union(lib_box(-33.45,35.0,12.48,60.45))
            if lv==3:
                cut=cut.difference(lib_box(-23,59,2,62.35))
            floors[lv]=iter_polygons(unary_union(floors[lv]).difference(cut))
    if mid in BAYS:
        upper=unary_union(floors[2])
        protected=unary_union([p for _,p in rooms[2]]).buffer(.12)
        floors[2]=iter_polygons(upper.difference(BAYS[mid].difference(protected)))
    if mid=="04001":
        floors[1]=iter_polygons(unary_union(floors[1]).difference(TOWER_CUT))


def library_portal(a,b):
    """Opening at either end of the transverse public path on the 1F plan."""
    wall=rotate(LineString([a,b]),-34,origin=(0,0))
    for u in (-33.45,12.48):
        center=Point(u,47.75)
        if wall.distance(center)<.4:
            t=wall.project(center)
            if 3<t<wall.length-3:
                return t-2.65,t+2.65
    return None


def in_arcade(mid,a,b,lv):
    if lv not in (1,2) or mid not in BAYS:
        return False
    point=LineString([a,b]).centroid
    return BAYS[mid].buffer(.24).covers(point)


def gallery(mesh,mid,top):
    line=LINKS[mid]
    n=7 if mid=="04001" else 6
    for j in range(n+1):
        t=.66+(line.length-1.32)*j/n
        p=line.interpolate(t)
        q=line.interpolate(t+.2)
        ux,uy=(q.x-p.x)*5,(q.y-p.y)*5
        def at(offset,d=0):
            return p.x-uy*offset+ux*d,p.y+ux*offset+uy*d
        for s in (-1,1):
            for mat,rad,y0,y1 in [("sandstone",.61,.22,.79),("sand_pillar",.46,.79,top-.5),
                                  ("cream_stone",.57,top-.52,top-.25)]:
                add_box(mesh,mat,at(s*3.12,-rad),at(s*3.12,rad),rad*2,y0,y1)
            for k in range(3):
                y=.84+.18*k
                add_box(mesh,"brick_piers",at(s*3.12,-.469),at(s*3.12,.469),.95,y,y+.058)
        add_box(mesh,"cream_stone",at(-3.72),at(3.72),.48,top-.53,top-.18)
        add_box(mesh,"ceiling_light",at(-1.24),at(1.24),.14,top-.58,top-.53)
    for s in (-1,1):
        for mat,h,thick in [("cream_stone",top-.42,.34),("sand_pillar",top+2.43,.45),
                            ("limestone",top+3.19,.55)]:
            coords=list(line.offset_curve(s*3.74).simplify(.12).coords)
            for a,b in zip(coords,coords[1:]):
                add_box(mesh,mat,a,b,thick,h,h+.25)
    # Floor-level stripe running the full length of each covered path.
    for s in (-1,1):
        add_flat_polygon(mesh,"red_pavers",line.offset_curve(s*2.31).buffer(.13),.247)


def skywalk(mesh,mid,footprint):
    """The two library appendages cross a live road above vehicle height."""
    if mid=="04064":
        gap=lib_box(-75,-3.12,-68,19.9)
        path=footprint.intersection(gap)
        rest=footprint.difference(gap)
    else:
        path,rest=footprint,None
    add_extruded_polygon(mesh,path,4.33,4.77,"limestone","corridor_tile","limestone",include_bottom=True)
    add_extruded_polygon(mesh,path,4.77,6.85,"blue_glaze","limestone")
    add_extruded_polygon(mesh,path.buffer(.22),6.85,7.16,"limestone","roof_library_old","limestone",include_bottom=True)
    for poly in iter_polygons(path):
        line=list(poly.simplify(.14).exterior.coords)
        for a,b in zip(line,line[1:]):
            add_box(mesh,"cream_stone",a,b,.22,4.72,5.37)
            length=hypot(b[0]-a[0],b[1]-a[1])
            if length<1: continue
            for t in np.linspace(.03,.97,max(2,round(length/2.5))):
                x,y=LineString([a,b]).interpolate(t,normalized=True).coords[0]
                add_box(mesh,"limestone",(x-.07,y),(x+.07,y),.22,5.35,6.9)
    for u in ([-72.56,-70.1] if mid=="04064" else [39.1,42.05]):
        for v in (-2.1,15.35):
            add_box(mesh,"cream_stone",lib_point(u-.33,v),lib_point(u+.33,v),.72,.08,4.35)
    return rest
