"""Teaching blocks in the campus ENU frame. Plans control footprints.
Heights for teaching blocks, trim, dial and openings are visual estimates.
Only the training block has published section levels (2023 proposal, p.78).
"""
from math import hypot, sin, cos, pi
import numpy as np
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union
from shapely.geometry.polygon import orient

from geom_builder import (add_box, add_extruded_polygon,
                          add_pitched_hip_roof, iter_polygons)


TEACH = ("04001", "04002", "04003")
STOREY = 3.3
LAB = "04068"
LAB_DATUM = (0, 5.9, 10.1, 14.3, 18.5, 22.7, 26.9, 31.1, 35.3)
LAB_GROUND = -.30
# Source p.85, design gross floor areas. These are not polygon areas.
LAB_AREAS = (3869.20,2905.05,3439.52,3403.79,3402.85,3403.51,3402.86,2859.04)
LAB_USES = ("工程训练中心",)*3 + ("基础实验中心",) + ("公共计算机与虚拟仿真教学中心",)*2 + ("工程交叉学科中心","创客中心")
# Midpoint of gap, direction across the end wall, clear seam length. The
# original floor outlines are left intact. Dimensions in east/north metres.
JOINTS = [
    ("04001", "04002", (331.93, -204.02), (.986, .167), .72),
    ("04002", "04003", (281.29, -106.35), (.69, .724), .95),
]


# Approximate open-air courts read from the master plan and aerial.
# Clip to space not occupied by rooms. Do not edit the source floor records.
COURTS = {
    "04001": [(351,268),(376,268),(376,287),(359,287),(359,298),(344,298)],
    "04002": [(331,149),(355,149),(355,165),(372,165),(372,185),(342,185)],
    "04003": [(241,53),(274,53),(274,73),(264,73),(241,62)],
}


def open_court(mid, floors, rooms, mesh):
    court = Polygon([(x,-z) for x,z in COURTS[mid]])
    reserved = unary_union([p for layer in rooms.values() for _,p in layer])
    court = court.difference(reserved.buffer(.85))
    for lv, parts in floors.items():
        floors[lv] = iter_polygons(unary_union(parts).difference(court))
    add_extruded_polygon(mesh,court,.04,.16,"limestone","yzdm_plaza")
    bed = court.buffer(-3.2,join_style=2)
    add_extruded_polygon(mesh,bed,.16,.42,"sandstone","limestone")
    add_extruded_polygon(mesh,bed.buffer(-.28),.42,.45,"sandstone","green_lawn")
    return round(court.area,1)


def porch(mesh, entry):
    x,_,z = entry["pos"]
    u,v = entry["outward"]
    w = entry["width"]/2
    def segment(mat,left,right,d,depth,y0,y1):
        add_box(mesh,mat,(x+u*d-v*left,-z-v*d-u*left),
                (x+u*d-v*right,-z-v*d-u*right),depth,y0,y1)
    segment("limestone",-w-.88,w+.88,1.52,3.04,.01,.23)
    segment("sandstone",-w-1.08,w+1.08,3.34,.6,.01,.15)
    segment("limestone",-w-1,w+1,1.44,2.95,3.04,3.24)
    segment("bronze",-w-1,w+1,2.92,.1,3.02,3.14)
    for sign in (-1,1):
        t = sign*(w+.46)
        segment("brick_piers",t-.16,t+.16,2.55,.32,.23,3.04)
        segment("sandstone",t-.22,t+.22,2.55,.44,.23,.7)


def connector_opening(mid, a, b, lv):
    if lv > 3:
        return None
    wall = LineString([a,b])
    for first, second, center, axis, gap in JOINTS:
        if mid not in (first,second):
            continue
        p = Point(center)
        if wall.distance(p) < .68:
            at = wall.project(p)
            # Ground-level hall. Upper rooms back onto some of these joints.
            return at if lv == 1 else -1
    return None


def connector(mesh, mid, y0, y1, lv):
    for first, second, (x,y), (u,v), gap in JOINTS:
        if mid != first:
            continue
        def at(t):
            return x+u*t, y+v*t
        width = gap+.36
        add_box(mesh, "corridor_tile", at(-3.76),at(3.76),width,y0-.22,y0-.002)
        if lv==1:
            continue
        add_box(mesh, "limestone", at(-3.9),at(3.9),width+.19,y1-.31,y1+.025)
        for side in (-1,1):
            t = side*3.67
            add_box(mesh, "sandstone", at(t-.16),at(t+.16),width,y0,y1-.31)
        if lv == 3:
            add_box(mesh, "limestone", at(-4),at(4),width+.2,y1+.025,y1+.5)


def upper_halls(mesh, floors, y0, y1):
    # Both wings contain large halls registered on 2 and 4 but absent on 3.
    # Close only the shared envelope. No invented classrooms or extra slab.
    common = unary_union(floors[2]).intersection(unary_union(floors[4]))
    shell = common.difference(unary_union(floors[3]).buffer(.05))
    for poly in iter_polygons(shell):
        if poly.area < 30:
            continue
        coords = list(poly.simplify(.18).exterior.coords)
        for a,b in zip(coords,coords[1:]):
            length = hypot(b[0]-a[0],b[1]-a[1])
            if length < .1:
                continue
            add_box(mesh,"ext_wall_teach",a,b,.24,y0-.22,y1-.22)
            add_box(mesh,"limestone",a,b,.65,y1-.31,y1+.025)
            for i in range(round(length/4)):
                t = (i+.5)/round(length/4)
                def point(f):
                    return a[0]+(b[0]-a[0])*f, a[1]+(b[1]-a[1])*f
                add_box(mesh,"blue_glaze",point(t-1.08/length),point(t+1.08/length),.3,y0+.95,y1-.63)


def clock_face(mesh, a, b, height):
    # A bronze dial with relief markers. The face is in the plane of a long
    # octagon edge. Local u points right, v up, depth positive outwards.
    n = hypot(b[0]-a[0],b[1]-a[1])
    dx,dy = (b[0]-a[0])/n,(b[1]-a[1])/n
    x,y = (a[0]+b[0])/2,(a[1]+b[1])/2
    normal = np.array([dy,0,dx],np.float32)
    def quad(mat, pts, depth):
        p,q,r,s = pts
        tri = (p,q,r,p,r,s)
        positions = [[x+dx*u+dy*depth,height+v,-y-dy*u+dx*depth] for u,v in tri]
        mesh.add_triangles(mat,np.array(positions,np.float32),np.tile(normal,(6,1)),np.array(tri,np.float32))
    def polar(t,r):
        return r*sin(t),r*cos(t)
    for i in range(64):
        t,f = i*pi/32,(i+1)*pi/32
        quad("bronze",[polar(t,1.15),polar(f,1.15),polar(f,1.22),polar(t,1.22)],.035)
    for i in range(12):
        t = i*pi/6
        size = .05 if i%3==0 else .03
        quad("bronze",[polar(t-size,.85),polar(t+size,.85),polar(t+size,1.1),polar(t-size,1.1)],.045)
    for t,length,d in [(pi*2/6,1,.065),(-pi*1.83/6,.72,.08)]:
        def tip(u,v):
            return u*cos(t)+v*sin(t), -u*sin(t)+v*cos(t)
        quad("bronze",[tip(-.05,-.13),tip(.05,-.13),tip(.05,length),tip(-.05,length)],d)


def clock_storey(mesh, footprint, lv, y0, y1):
    """Octagonal shaft, ochre clock stage and open lantern under a low cap."""
    poly = orient(footprint.simplify(.17),1)
    def slab(width, bottom, top, mat):
        add_extruded_polygon(mesh,poly.buffer(width,join_style=2),bottom,top,
                             wall_mat=mat,top_mat=mat,bottom_mat=mat,include_bottom=True)
    slab(.22,y0-.21,y0+.16,"limestone")
    if lv < 9:
        slab(0,y0+.16,y1-.21,"clock_ochre")
    coords=list(poly.exterior.coords)
    for a,b in zip(coords,coords[1:]):
        length = hypot(b[0]-a[0],b[1]-a[1])
        if lv<=7 and length<3:
            add_box(mesh,"blue_glaze",a,b,.13,y0+.17,y1-.22)
            add_box(mesh,"limestone",a,b,.17,y0+2.42,y0+2.51)
            x,y = (a[0]+b[0])/2,(a[1]+b[1])/2
            add_box(mesh,"bronze",(x-.045,y),(x+.045,y),.16,y0+.18,y1-.22)
        if lv==8 and length>3:
            clock_face(mesh,a,b,(y0+y1)/2)
        if lv==9:
            x,y=a
            add_box(mesh,"limestone",(x-.15,y),(x+.15,y),.30,y0+.15,y1-.16)
            add_box(mesh,"limestone",a,b,.16,y0+1.02,y0+1.15)
    if lv==9:
        slab(.41,y1-.18,y1+.05,"limestone")
        add_pitched_hip_roof(mesh,poly,y1+.05,"roof_teach","limestone",overhang=.41,slope=.19,max_rise=.84)


def training_facade(mesh, a, b, lv, y0, y1):
    """Vertical window bays and paired lights based on elevations 74–77.
    Long faces follow the building axes. Short returns use an estimated bay.
    """
    dx,dy=b[0]-a[0],b[1]-a[1]
    length=hypot(dx,dy)
    if length<.1:
        return
    ux,uy=dx/length,dy/length
    def at(t,offset):
        return a[0]+ux*t+uy*offset,a[1]+uy*t-ux*offset
    def strip(mat,start,end,offset,depth,lo,hi):
        add_box(mesh,mat,at(start,offset),at(end,offset),depth,lo,hi)
    # 1.50 m parapet above the main roof, corresponding to 36.800 on plan.
    if lv==8:
        strip("ext_wall_library",0,length,0,.24,y1,y1+1.50)
        strip("limestone",0,length,0,.38,y1+1.50,y1+1.58)
    if length<2.8:
        return
    # Keep stacked openings in register wherever the footprint continues.
    if lv<=2:
        strip("limestone",0,length,.04,.32,y1-.23,y1+.025)
    horizontal=abs(ux)>.9
    if length>90:
        count,margin=27,10.3
    elif horizontal and length>60:
        count,margin=15,1.3
    elif not horizontal and 53<length<56:
        count,margin=16,1.7
    else:
        count,margin=max(1,round(length/3.95)),.64
    step=(length-2*margin)/count
    for i in range(count):
        c=margin+(i+.5)*step
        x,y=at(c,0)
        # Glazed entrance and circulation bays on the north and inner elevations.
        lobby=(horizontal and -y<561 and 36<x<59 and lv<=2)
        atrium=(not horizontal and 42<x<46 and 608 < -y <619)
        broad=lobby or atrium
        w=step*(.49 if broad else .318)
        low=y0+(.04 if lobby or lv==1 and i%7==3 else .85)
        high=y1-(.34 if broad else .96)
        if lv>1 and not broad:
            strip("lab_recess",c-w,c+w,.021,.036,y0,y1 if lv<8 else high)
        strip("lab_glass",c-w,c+w,.062,.052,low,high)
        for t in (c-w,c,c+w):
            strip("bronze",t-.035,t+.035,.105,.065,low,high)
        strip("bronze",c-w,c+w,.105,.065,high-.62,high-.56)
        strip("limestone",c-w-.08,c+w+.08,.09,.26,low-.08,low)


def training_block(mesh, floors, rooms, alignment):
    """Separate roof plant from the eight occupied storeys. All elevations
    are relative to grade in GLB and to ±0.000 in the source record."""
    elevations=[round(z-LAB_GROUND,2) for z in LAB_DATUM]
    # Roof outline matches the 8F enclosed area on p.72. The 8F floor
    # polygon also covers the long recessed outdoor terrace above storey 7.
    eighth=unary_union(floors[8])
    roof=unary_union(floors[9]).intersection(eighth)
    terrace=eighth.difference(roof)
    for lv in range(1,9):
        poly=(roof if lv==8 else unary_union(floors[lv])).simplify(.18)
        y0,y1=elevations[lv-1:lv+1]
        if lv==1:
            add_extruded_polygon(mesh,poly,0,y0,"podium_stone")
        add_extruded_polygon(mesh,poly,y0,y1,"ext_wall_library" if lv>1 else "sandstone","roof_lab")
        for p in iter_polygons(poly):
            line=list(orient(p,1).exterior.coords)
            for a,b in zip(line,line[1:]):
                training_facade(mesh,a,b,lv,y0,y1)
    for p in iter_polygons(terrace):
        if p.area<10:
            continue
        base=elevations[7]
        bed=p.buffer(-2,join_style=2)
        add_extruded_polygon(mesh,bed,base,base+.38,"limestone","green_lawn")
        line=list(p.simplify(.18).exterior.coords)
        for a,b in zip(line,line[1:]):
            if a[0]<42 or b[0]<42 or hypot(a[0]-b[0],a[1]-b[1])<20:
                continue
            add_box(mesh,"limestone",a,b,.18,base,base+.42)
            add_box(mesh,"bronze",a,b,.08,base+1.14,base+1.23)
            for j in range(27):
                x,y=LineString([a,b]).interpolate(j/26,normalized=True).coords[0]
                add_box(mesh,"bronze",(x-.04,y),(x+.04,y),.08,base+.42,base+1.14)
    # Room polygons supply roof plant footprints. Floor 9 itself contains
    # the roof terrace, so extruding that level would add a false full storey.
    plant = unary_union(rooms).buffer(.52,join_style=2).buffer(-.28,join_style=2)
    plant = plant.intersection(roof)
    for p in iter_polygons(plant):
        if p.area < 3:
            continue
        top=38.9-LAB_GROUND
        add_extruded_polygon(mesh,p,elevations[-1],top,"ext_wall_library","roof_lab")
        add_extruded_polygon(mesh,p.buffer(.18),top,top+.18,"limestone","roof_lab")
    return dict(alignment=alignment, design_levels_m=LAB_DATUM, design_grade_m=LAB_GROUND,
                deck_elevations_m=elevations, plant_level_m=38.9, roof_room_polygons=len(rooms),
                design_areas_m2=LAB_AREAS, functions=LAB_USES, terrace_m2=round(terrace.area,1),
                footprint_m2={str(lv):round((roof if lv==8 else unary_union(floors[lv])).area,1)
                              for lv in range(1,9)})
