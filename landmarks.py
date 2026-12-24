"""Photo-derived details. Horizontal coordinates in ENU metres per export_campus_3d.
Only footprints are registered. Roof curvature, finish and heights are estimates.
"""
from math import sin, cos, pi, hypot, radians
import numpy as np
from shapely.geometry import Point, Polygon, LineString, box
from shapely.ops import unary_union
from shapely.affinity import rotate
from shapely.geometry.polygon import orient
from geom_builder import (add_box, add_flat_polygon, add_extruded_polygon,
                          add_pitched_hip_roof, iter_polygons)
from campus_details import lib_point
from teaching import Face

# The round plaza is on the paved diagonal visible in the central garden.
CHIME=Point(163.59,-219.84)
CENTRE=CHIME.buffer(17.9,quad_segs=32)
COURT=rotate(box(-41,-97,19,-46),34,origin=(0,0))
XHD=box(-282,-219,-230,-178)
# East/north samples of the diagonal where it meets both arms of the garden.
DIAGONAL=LineString([(63.4,-293.5),(90,-275.5),(226.7,-182.6),(275.5,-149.5)])


def register(scene):
    for name,rgb in {
        'gym_brick':(.56,.192,.12),'metal_roof':(.69,.79,.83),
        'dark_rib':(.18,.26,.32),'champagne':(.86,.68,.43),
        'ashlar':(.76,.72,.59),'tiled_blue':(.088,.36,.58),
        'court_trim':(.54,.18,.107),'pool':(.055,.31,.37),
        'dorm_rail':(.30,.39,.42),'garden_green':(.11,.23,.04)
    }.items():
        scene.add_material(name,(*rgb,1),roughness=.25 if name=='pool' else .76)


def vertex(pt,height):
    return np.array((pt[0],height,-pt[1]))


def quad(mesh,material,a,b,c,d):
    normal=np.cross(b-a,c-a)
    normal/=np.linalg.norm(normal)
    mesh.add_triangles(material,np.array([a,b,c,a,c,d]),np.tile(normal,(6,1)))


def arch_roof(mesh,at,radius,depth,eave,rise,closed=True):
    """Shallow barrel vault with steel seams, soffit and glazed end panels."""
    def v(x,t,h=0):
        return vertex(at(x,t),eave+rise*(1-(x/radius)**2)+h)
    for i in range(32):
        x=radius*(i/16-1)
        w=x+radius/16
        for z,t in [(-depth,depth)]:
            quad(mesh,'metal_roof',v(x,z),v(w,z),v(w,t),v(x,t))
            quad(mesh,'dark_rib',v(x,z,-.24),v(x,t,-.24),v(w,t,-.24),v(w,z,-.24))
            if i%2==0:
                add_box(mesh,'dark_rib',at(x,t),at(x,z),.08,v(x,t)[1]-.05,v(x,t)[1]+.044)
        for side in [-1,1]:
            end=side*depth
            a,b=(x,w) if side<0 else (w,x)
            quad(mesh,'cream_stone',v(a,end,-.29),v(b,end,-.29),v(b,end),v(a,end))
            if closed:
                face=side*(depth-.96)
                quad(mesh,'blue_glaze',vertex(at(a,face),eave-1.35),
                     vertex(at(b,face),eave-1.35),v(b,face,-.21),v(a,face,-.21))
                if i%2==0:
                    add_box(mesh,'dark_rib',at(x-.066,face),at(x+.066,face),.32,eave-1.35,v(x,face)[1])
    for x in (-radius,radius):
        add_box(mesh,'cream_stone',at(x,-depth),at(x,depth),.43,eave-.39,eave+.07)


def gym(mesh,g):
    # Long axis follows the actual north/south hall frontage, not the nearby courts.
    add_extruded_polygon(mesh,g,.08,11.55,'gym_brick','dark_rib')
    add_extruded_polygon(mesh,g.buffer(.11),.08,1.23,'ashlar','ashlar')
    arch_roof(mesh,lambda x,t:(-255.6+x,520.06+t),33.35,56.94,12.88,5.35)
    for y,side in [(464.32,-1),(575.96,1)]:
        for h in (1.23,8.38,9.08,10.63,11.29):
            add_box(mesh,'cream_stone',(-287.97,y),(-223.05,y),1.04,h,h+(.38 if h>11 else .115))
        # The stair tower is recessed to one side of three close-set bays.
        add_box(mesh,'ashlar',(-286.94,y+side*.94),(-283.14,y+side*.94),2.22,.1,11.61)
        for h in np.arange(1.42,11.4,.49):
            add_box(mesh,'ashlar',(-283.14,y+side*.73),(-223.53,y+side*.73),.076,h,h+.036)
        for h in (3.2,6.7,9.69):
            add_box(mesh,'blue_glaze',(-286.48,y+side*2.06),(-283.56,y+side*2.06),.17,h,h+1.21)
        for x in (-275,-261,-247):
            # Three arched window bays, fanlights and thin white surrounds.
            def pt(u,k=0):
                return x+u,y+side*(.82+k)
            for j in range(24):
                u=(j-12)*.46
                def top(t):
                    return 5.3+3.31*max(0,1-(t/5.52)**2)**.5
                a,b=(u,u+.46) if side<0 else (u+.46,u)
                quad(mesh,'blue_glaze',vertex(pt(a),.41),vertex(pt(b),.41),
                     vertex(pt(b),top(b)),vertex(pt(a),top(a)))
                quad(mesh,'limestone',vertex(pt(a,.06),top(a)),vertex(pt(b,.06),top(b)),
                     vertex(pt(b,.06),top(b)+.32),vertex(pt(a,.06),top(a)+.32))
                if j%3==0:
                    add_box(mesh,'dark_rib',pt(u-.065),pt(u+.065),.31,.34,top(u))
            for h in (3.7,5.34):
                add_box(mesh,'cream_stone',pt(-5.7,.06),pt(5.7,.06),.37,h,h+.18)
            for k in (-1,1):
                add_box(mesh,'cream_stone',pt(5.67*k-.21,.13),pt(5.67*k+.21,.13),.45,.18,5.56)
            add_box(mesh,'limestone',pt(-5.91,1.3),pt(5.91,1.3),3,3.43,3.72)
    for x in [-287.74,-223.13]:
        for y in np.arange(469,574,6.3):
            add_box(mesh,'blue_glaze',(x,y-2.66),(x,y+2.66),1.16,2,10.4)
            add_box(mesh,'cream_stone',(x,y-2.93),(x,y-2.57),1.53,.33,12.86)
        for h in (1.9,5.45,8.81,11.35):
            add_box(mesh,'limestone',(x,464),(x,576),1.46,h,h+.28)
        add_box(mesh,'blue_glaze',(x,464),(x,576),.92,11.59,12.76)


def court_roofs(mesh):
    # Two paired spans over the four courts in gnm.geojson.
    for offset in (-9.53,9.53):
        def at(x,t):
            return -224.77+.829*(x+offset)-.5592*t,411.97+.5592*(x+offset)+.829*t
        arch_roof(mesh,at,9.56,32.16,7.31,1.58,False)
        for side in [-1,1]:
            for z in np.linspace(-31.14,31.14,9):
                x=9.14*side
                add_box(mesh,'limestone',at(x-.19,z),at(x+.19,z),.43,.15,7.35)
                add_box(mesh,'dark_rib',at(x-.32,z),at(x+.32,z),.76,.16,.91)
        for z in np.linspace(-31.14,31.14,9):
            add_box(mesh,'dark_rib',at(-9.24,z),at(9.24,z),.22,6.97,7.25)


def towers(mesh,mid):
    """The two facing blue-roof wings flanking the Library plaza."""
    u=-48.59 if mid=='04011' else 25.94
    for v in (-18.04,-94.43):
        p=Polygon([lib_point(u+7.59*cos(pi/8+i*pi/4),v+7.59*sin(pi/8+i*pi/4)) for i in range(8)])
        add_extruded_polygon(mesh,p,0,13.35,'champagne','limestone')
        for h in (.42,4.35,8.37,11.96,13.14):
            add_extruded_polygon(mesh,p.buffer(.29,join_style=2),h,h+.19,'cream_stone','limestone','limestone',include_bottom=True)
        add_pitched_hip_roof(mesh,p,13.46,'hip_skyblue','dark_rib',.55,.41,3.21)
        ring=list(p.exterior.coords)
        for a,b in zip(ring,ring[1:]):
            edge=LineString([a,b])
            def pos(t):return edge.interpolate(t,normalized=True).coords[0]
            for y in [1.17,4.84,8.8]:
                add_box(mesh,'cream_stone',pos(.175),pos(.825),.33,y-.12,y+2.92)
                add_box(mesh,'blue_glaze',pos(.201),pos(.799),.38,y,y+2.77)
                for s in [.35,.5,.65]:
                    add_box(mesh,'limestone',pos(s-.009),pos(s+.009),.44,y,y+2.77)
                add_box(mesh,'limestone',pos(.19),pos(.81),.47,y+1.88,y+1.99)
    # Recessed central entrances, large panes with a stone frame.
    front,side=(-51.86,1) if mid=='04011' else (27.3,-1)
    def beam(mat,d,a,b,w,h,k):
        add_box(mesh,mat,lib_point(front+d*side,a),lib_point(front+d*side,b),w,h,k)
    for y in [-63,-49]:
        beam('ashlar',1.71,y-.58,y+.58,3.62,.2,6.6)
    beam('ashlar',1.71,-63.65,-48.35,3.72,5.2,6.72)
    beam('blue_glaze',0,-61.25,-50.75,.54,.28,8.54)
    for v in np.linspace(-61.2,-50.8,10):
        beam('cream_stone',.32,v-.052,v+.052,.13,.25,8.73)
    for h in [3.06,4.44,7.08,8.52]:
        beam('limestone',.33,-61.3,-50.7,.17,h,h+.13)


def garden_seats(mesh):
    """Recess the seats into bays, leaving the mapped path free for walking."""
    pads=[]
    for d,side in [(27,1),(52,-1),(82,1),(153,-1)]:
        p=DIAGONAL.interpolate(d)
        q=DIAGONAL.interpolate(d+side)
        f=Face(p.coords[0],q.coords[0])
        pad=Polygon([f.xy(u,v) for u,v in [(-1.84,2),(1.84,2),(1.84,4.24),(-1.84,4.24)]])
        pads.append(pad)
        add_flat_polygon(mesh,'ashlar',pad,.158,uv_scale=.35)
        for u in (-.86,.86):
            f.bar(mesh,'dark_rib',u-.055,u+.055,3.33,.48,.142,.575)
            f.bar(mesh,'dark_rib',u-.043,u+.043,3.62,.065,.53,1.06)
        for i in range(5):
            f.bar(mesh,'hotel_wood',-1.16,1.16,3.09+i*.106,.092,.568,.627)
        for i in range(3):
            f.bar(mesh,'hotel_wood',-1.16,1.16,3.548,.085,.728+i*.115,.828+i*.115)
        for u in (-1.64,1.64):
            f.bar(mesh,'dark_rib',u-.074,u+.074,2.58,.148,.14,.67)
            f.bar(mesh,'lamp_glow',u-.062,u+.062,2.58,.124,.669,.813)
            f.bar(mesh,'dark_rib',u-.084,u+.084,2.58,.168,.812,.846)
    return pads


def garden_trees(points,avoid):
    # Leave both entrances to the square and the crossing with the outer loop clear.
    for i in range(1,21):
        t=i*11.9
        if 96<t<146 or 166<t<191:
            continue
        face=Face(DIAGONAL.interpolate(t).coords[0], DIAGONAL.interpolate(t+1).coords[0])
        for side in (-1,1):
            x,y=face.xy(.41*sin(i*side),side*(5.34+.35*sin(i*1.7)))
            if avoid.intersects(Point(x,y)):
                continue
            if all(hypot(px-x,pz+y)>5.3 for px,pz,_,_ in points):
                points.append([round(x,2),round(-y,2),round(.94+.12*cos(i*2.5+side),2),4])


def plaza(mesh,roads):
    # Preserve the open approach to the library and the mapped asphalt lane at u=7.
    def rect(x,y,a,b):
        return rotate(box(x,y,a,b),34,origin=(0,0))
    def tile(mat,g,y):
        add_flat_polygon(mesh,mat,g,y,uv_scale=.245)
    apron=box(-282,458,-227,464.34).union(box(-263.36,437,-256.97,460)).difference(roads)
    # Stone traverse between the avenue and the covered courts.
    lane=LineString([(-282,422.7),(-226,460.22)]).buffer(4.33,cap_style=2)
    tile('granite_path',roads.intersection(lane),.167)
    tile('granite_path',apron,.172)
    for x in (-275,-261,-247):
        for sign in (-1,1):
            tile('red_pavers',apron.intersection(box(x+sign*6-.17,447,x+sign*6+.17,464)),.178)
    tile('granite_path',CENTRE,.187)
    inlays=[CENTRE.boundary.buffer(.28),CHIME.buffer(2.72).boundary.buffer(.16)]
    for k in range(-2,3):
        a,b=CHIME.coords[0]
        inlays.extend([box(a+k*6-.19,b-18,a+k*6+.19,b+18),box(a-18,b+k*6-.19,a+18,b+k*6+.19)])
    tile('red_pavers',rotate(unary_union(inlays).intersection(CENTRE),34,origin=CHIME),.194)
    a,b=CHIME.coords[0]
    tile('dark_rib',rotate(box(a-1.1,b-1.1,a+1.1,b+1.1),34,origin=CHIME),.198)
    # Stone paths connecting the square to the garden diagonal.
    walk=DIAGONAL.buffer(2.16,cap_style=2)
    tile('granite_path',walk,.168)
    for side in (-1,1):
        strip=DIAGONAL.offset_curve(side*1.87).buffer(.093,cap_style=2)
        tile('red_pavers',strip.difference(CENTRE),.172)
    for x in [-35,-28,-21,-14,-7,0,15]:
        tile('red_pavers',rect(x,-98,x+.24,-48),.159)
    for v in (-97,-88,-79,-70,-61,-52):
        tile('red_pavers',rect(-40,v,3.9,v+.26),.16)
    for u in (-22.1,-15.1,-8.1,-1.1):
        g=rect(u-2.27,-76,u+2.27,-58)
        add_extruded_polygon(mesh,g,.14,.42,'ashlar','garden_green')
        tile('green_lawn',g.buffer(-.33),.43)
        for v in (-74.5,-59.5):
            add_extruded_polygon(mesh,Point(lib_point(u,v)).buffer(1.34),.42,.94,'garden_green','hedge_leaf')
    for v in (-88.4,-54):
        for u in np.arange(4.86,9.82,.86):
            tile('road_marking',rect(u,v,u+.44,v+3.28),.173)
    # Business School courtyard and reflecting pool.
    pond=Point(-256.3,-201.45).buffer(7.71,quad_segs=28)
    tile('granite_path',XHD,.163)
    add_extruded_polygon(mesh,pond.buffer(.53),.14,.45,'dark_rib','ashlar')
    tile('pool',pond,.46)
    for x in (-276,-236):
        for z in [-205.8,-196.9]:
            tile('green_lawn',box(x-3.65,z-3.12,x+3.65,z+3.12),.176)
    return [walk,CENTRE,XHD,COURT,apron,lane,*garden_seats(mesh)]


def streets(mesh,roads):
    # A narrow flush curb follows the actual polygon, so there is no curb
    # across a junction. Trim the edge before the bridge approaches.
    from crossings import KEEP_CLEAR
    from promenades import LIB_STREET, CLOCK_ROAD, STONE_ZONE
    boundary=roads.boundary.buffer(.118,quad_segs=3)
    clean=boundary.difference(unary_union([KEEP_CLEAR,LIB_STREET,STONE_ZONE,
                                          CLOCK_ROAD.buffer(4.6),CENTRE]))
    add_flat_polygon(mesh,'ashlar',clean,.143,uv_scale=.51)
    # Crossings at two sports blocks and the dormitory spine.
    for x,n in [(-211.12,[-475,-553,-610,-677]),(-293.4,[-541,-586])]:
        for y in n:
            for k in range(-4,5):
                g=box(x+k*.82-.22,-y-1.74,x+k*.82+.22,-y+1.74).intersection(roads)
                if g.area>.03:
                    add_flat_polygon(mesh,'road_marking',g,.165)


def apartment(mesh,g,h,levels):
    # Projecting horizontal aprons and balustrades on the long facades.
    for shape in iter_polygons(g.simplify(.52)):
        ring=list(orient(shape).exterior.coords)
        for a,b in zip(ring,ring[1:]):
            length=hypot(b[0]-a[0],b[1]-a[1])
            if length<21:
                continue
            u,v=(b[0]-a[0])/length,(b[1]-a[1])/length
            def pos(t,offset):
                return a[0]+u*t+v*offset,a[1]+v*t-u*offset
            for level in range(1,levels):
                y=.55+(h-.55)*level/levels
                add_box(mesh,'cream_stone',pos(.31,.4),pos(length-.31,.4),1.07,y-.21,y+.02)
                add_box(mesh,'dorm_rail',pos(.32,.85),pos(length-.32,.85),.081,y+.74,y+.88)
                add_box(mesh,'ashlar',pos(.32,.82),pos(length-.32,.82),.13,y,y+.47)
            for t in np.linspace(.39,length-.39,round(length/4)+1):
                add_box(mesh,'cream_stone',pos(t-.116,.48),pos(t+.116,.48),.91,.45,h-.14)


def xinhua(mesh,g):
    from geom_builder import add_architectural_building
    main=g.intersection(box(-282,-190,-230,-134))
    wings=g.difference(main)
    for shape,h,floors in [(wings,13.04,3),(main,17.8,4)]:
        add_architectural_building(mesh,shape,.12,h,floors,'bldg_neo_chinese','ashlar','dark_rib',
                                   3.86,'hip_charcoal','bronze')
        for j in range(1,floors+1):
            y=.12+(h-.12)*j/floors
            add_extruded_polygon(mesh,shape.buffer(.33,join_style=2),y-.29,y-.04,'ashlar',
                                  'cream_stone','limestone',include_bottom=True)
    # The front elevation is pale coursed stone with punched openings.
    def strip(material,x,w,d,thickness,low,high):
        add_box(mesh,material,(x-w/2,-d),(x+w/2,-d),thickness,low,high)
    strip('ashlar',-256,46.04,179.78,.48,.19,17.75)
    for h in np.arange(.8,17.74,.65):
        strip('sandstone',-256,46.05,180.02,.052,h,h+.035)
    for x in range(-276,-233,5):
        for floor in range(4):
            if (floor==3 and -262<x<-250) or (floor==0 and -265<x<-247):
                continue
            y=2.09+4.26*floor
            strip('limestone',x,1.94,180.044,.12,y-.13,y+1.89)
            strip('blue_glaze',x,1.68,180.105,.08,y,y+1.75)
            strip('bronze',x,1.71,180.14,.08,y+1.11,y+1.21)
            strip('dark_rib',x,.08,180.14,.083,y,y+1.7)
            strip('cream_stone',x,2.04,180.14,.47,y-.17,y-.03)
    strip('blue_glaze',-256,9.6,180.14,.27,14.59,17.49)
    for h in (15.47,16.36):
        strip('bronze',-256,9.61,180.37,.09,h,h+.071)
    for x in np.arange(-260.8,-251.1,1.2):
        add_box(mesh,'bronze',(x-.051,-180.32),(x+.051,-180.32),.12,14.6,17.49)
    # Dark-slate courtyard roofs and a stone-framed entrance facing south.
    add_box(mesh,'blue_glaze',(-261.3,-179.94),(-250.66,-179.94),1.02,.26,5.42)
    for x in (-262,-250):
        add_box(mesh,'ashlar',(x-.68,-181.4),(x+.68,-181.4),4.73,.16,6.67)
    add_box(mesh,'limestone',(-263,-181.43),(-249,-181.43),4.87,5.51,6.78)
    for x in np.arange(-260.7,-250,.94):
        add_box(mesh,'dark_rib',(x-.049,-180.49),(x+.049,-180.49),.18,.2,5.57)
    for x in (-258.04,-253.96):
        p=Point(x,-182.65)
        add_extruded_polygon(mesh,p.buffer(.39,quad_segs=7),.19,5.51,'limestone','ashlar')
        for h in (.76,5.22):
            add_extruded_polygon(mesh,p.buffer(.54,quad_segs=7),h,h+.22,'cream_stone','ashlar')
    for j in range(4):
        add_box(mesh,'ashlar',(-262,-182.97+j*.28),(-250,-182.97+j*.28),3,.13,.25+j*.136)
