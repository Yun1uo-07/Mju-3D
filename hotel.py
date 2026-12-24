"""闽院酒店. Floor outlines are mapped, heights and facade details are photo estimates."""
from math import cos, sin, pi, hypot
import numpy as np
from shapely.geometry import Polygon, Point, LineString, box
from shapely.affinity import rotate, translate, affine_transform
from shapely.ops import triangulate, unary_union
from shapely.geometry.polygon import orient
from geom_builder import (add_box, add_flat_polygon, add_extruded_polygon,
                          add_pitched_hip_roof, iter_polygons)

C,S = cos(pi/5),sin(pi/5)


def at(s,d):
    # s increases towards the right-hand wing when viewed from the avenue.
    return 455.2+C*d-S*s,-826+S*d+C*s


def world(g):
    return affine_transform(g,[C,-S,S,C,455.2,-826])


APPROACH=world(box(1,-12,49,13))


def facade(s):
    return .0136*s*s


def rooms(mesh,outline,levels):
    """Recessed dark window panels on the guest wings, clear of the lobby."""
    for poly in iter_polygons(outline):
        points=list(orient(poly).exterior.coords)
        for a,b in zip(points,points[1:]):
            length=hypot(b[0]-a[0],b[1]-a[1])
            if length<2.55:
                continue
            ux,uy=(b[0]-a[0])/length,(b[1]-a[1])/length
            n=max(1,round(length/3.68))
            for j in range(n):
                t=(j+.5)*length/n
                d,s=a[0]+t*ux,a[1]+t*uy
                if d>-6 and -22<s<22 and uy>.2:
                    continue
                def point(x,r):
                    return at(s+uy*x-ux*r,d+ux*x+uy*r)
                for level in levels:
                    y=level*3.3+1.15
                    add_box(mesh,'bronze',point(-1.02,.045),point(1.02,.045),.12,y,y+1.56)
                    add_box(mesh,'blue_glaze',point(-.96,.11),point(.96,.11),.06,y+.06,y+1.5)
                    add_box(mesh,'cream_stone',point(-1.13,.12),point(1.13,.12),.33,y-.08,y+.065)
                    add_box(mesh,'bronze',point(-.036,.15),point(.036,.15),.05,y,y+1.56)


def exterior(mesh,floors):
    def block(mat,s0,s1,d,depth,lo,hi):
        add_box(mesh,mat,at(s0,d),at(s1,d),depth,lo,hi)
    def plan(level):
        footprint=translate(unary_union(floors[level]),xoff=-455.2,yoff=826)
        return rotate(footprint,-36,origin=(0,0)).simplify(.8)
    # In the campus polygons the projecting canopy was included even on 4F.
    # Make it a separate roof with a walkable porch underneath.
    s_range=range(-20,22)
    front=Polygon([(facade(s),s) for s in s_range]+[(14,21),(14,-20)])
    base=plan(1).union(box(-5,-20,7,21)).difference(front)
    wing=plan(4).difference(box(-3.8,-22,14,22))
    upper=plan(6).difference(box(-3.8,-22,14,22))
    for outline,lo,hi,levels in [(base,.12,10.35,range(3)),(wing,10.35,13.78,[3]),
                                  (upper,13.78,20.14,[4,5])]:
        add_extruded_polygon(mesh,world(outline),lo,hi,'hotel_white','waterline',
                             'hotel_white',include_bottom=True)
        rooms(mesh,outline,levels)
    for shape,h in [(wing.difference(upper.buffer(.15)),13.78),(upper,20.14)]:
        add_pitched_hip_roof(mesh,world(shape),h,'hip_charcoal','bronze',.42,.19,1.25)

    def strip(mat,start,end,offset,width,lo,hi):
        for i in range(start,end):
            add_box(mesh,mat,at(i,facade(i)+offset),at(i+1,facade(i+1)+offset),
                    width,lo,hi)
    strip('waterline',-20,21,.055,.14,.12,1.43)
    strip('bronze',-20,21,.04,.34,10.22,10.43)
    strip('hip_charcoal',-20,21,.04,.5,10.43,10.57)
    for a,b,lo,hi in [(-14,-10,.6,8.24),(-5,5,.65,8.2),(9,18,6.4,8.26),
                      *((k,k+1,1.44,5.85) for k in (9,12,15,18))]:
        strip('blue_glaze',a,b,.15,.12,lo,hi)
        for s in range(a,b+1):
            block('bronze',s-.042,s+.042,facade(s)+.22,.095,lo,hi)
        for y in [lo,hi]+([4.25,6.36] if hi-lo>6 else []):
            strip('bronze',a,b,.218,.11,y,y+.062)

    # Upswept, stepped parapets. The two heights follow the two floor stacks.
    for s,h in [(-14,21.74),(14,15.62)]:
        n=56
        for j in range(n):
            x=14*j/n-7
            t=abs(x+.125)/7
            y=h-1.04*(1-((t-.69)/.51)**2) if t>.18 else h
            block('hotel_white',s+x,s+x+.25,-3.55,1.05,10.32,y)
            block('hip_charcoal',s+x,s+x+.25,-3.55,1.51,y-.035,y+.26)
    # Double glazed doors, timber transoms, brass handles and a lit soffit.
    for s in (-2.22,-1.12,0,1.12,2.22):
        block('hotel_wood',s-.064,s+.064,.38,.19,.7,4.28)
    for y in (.78,3.59,4.28):
        block('hotel_wood',-2.32,2.32,.38,.19,y,y+.15)
    for s in (-.21,.21):
        block('brass',s-.035,s+.035,.56,.069,1.47,2.51)
    for d in (2.2,4.5,6.72):
        block('lamp_glow',-1.45,1.45,d,.23,6.17,6.25)
    for j in range(4):
        block('sandstone',-4.7,4.7,5.23-.18*j,10.46-.36*j,.12+.15*j,.27+.15*j)
    for s in (-3.74,3.74):
        for d in [1.03,7.93]:
            block('hotel_wood',s-.29,s+.29,d,.58,.68,6.51)
            for y,w,mat in [(.69,.78,'waterline'),(4.8,.66,'brass'),(5.63,1.05,'hotel_wood')]:
                block(mat,s-w/2,s+w/2,d,w,y,y+.14)
        add_box(mesh,'hotel_wood',at(s,0),at(s,8.66),.68,5.86,6.54)
    block('hotel_wood',-4.23,4.23,7.93,.84,5.11,6.37)
    for i in range(-6,7):
        block('hotel_wood',i*.71-.12,i*.71+.12,4.55,9.21,6.25,6.56)
    add_pitched_hip_roof(mesh,world(box(.34,-4.42,8.45,4.42)),6.57,'hip_charcoal','hotel_wood',.65,.34,1.42)
    block('bronze',-2.86,2.86,4.38,.34,7.95,8.17)
    # In the 07:33 front view, the ends of the tile eave rise above the
    # portico. The fascia and exposed rafters follow the same curve.
    for i in range(-34, 34):
        s = (i+.5)*.16
        bend = (abs(s)/5.44)**6
        y = 6.36+1.23*bend
        block('hotel_wood',s-.08,s+.08,8.29,1.39,y-.39,y)
        block('hip_charcoal',s-.08,s+.08,8.62,1.56,y,y+.27)
        block('bronze',s-.08,s+.08,9.39,.08,y+.14,y+.22)
        if i % 2 == 0:
            block('hotel_wood',s-.067,s+.067,8.49,1.51,y-.45,y-.29)
    for side in (-1,1):
        for j in range(4):
            a = side*3.74
            block('hotel_wood',a-.45-.18*j,a+.45+.18*j,7.9,.88+.26*j,5.2+j*.22,5.44+j*.22)
    for i in range(-4,5):
        a=i*.43
        block('brass',a-.021,a+.021,1.01,.071,3.7,4.14)
    # Approach island and two curved paths to the porte-cochère.
    lawn=[(11,0),(15,7),(22,8.2),(30,5),(37,3.4),(42,3.3)]
    shape=Polygon([at(s,d) for d,s in lawn]+[at(-s,d) for d,s in lawn[:0:-1]])
    add_flat_polygon(mesh,'green_lawn',shape,.166,uv_scale=.09)
    add_flat_polygon(mesh,'cream_stone',world(box(9.36,-2.1,42,2.1)),.19,uv_scale=.22)
    # Flush basin on the entrance island. The jet is non-solid, in avenue.js.
    add_flat_polygon(mesh,'waterline',world(box(16.32,-2.98,18.48,-.82)),.207)
    add_flat_polygon(mesh,'pool',world(box(16.46,-2.84,18.34,-.96)),.218)

    for i in range(-9,10):
        block('waterline',i*1.61-.39,i*1.61+.39,53,.76,.126,.155)
    for side in (-1,1):
        path=LineString([at(side*(s+1.65),d) for d,s in lawn])
        add_flat_polygon(mesh,'granite_path',path.buffer(1.52),.177,uv_scale=.22)
        for d,s in [(18,11.16),(24,11.1),(30,8.42),(36,6.91)]:
            s*=side
            block('bronze',s-.104,s+.104,d,.21,.14,.78)
            block('lamp_glow',s-.14,s+.14,d,.28,.78,.96)
            block('bronze',s-.17,s+.17,d,.34,.96,1.04)
    # Stone inscription on the visitor's right, outside the drive.
    for i in range(13):
        p=Point(at(11.1+2.41*cos(i*2*pi/13),24+1.53*sin(i*2*pi/13))).buffer(.73,quad_segs=3)
        add_extruded_polygon(mesh,p,.12,.63+.15*cos(i*2),'hedge_leaf','hedge_leaf')
    # Crown, shoulders and flared foot of the standing stone, with a flat
    # forward face for the vertical inscription in preview/garden.js.
    outline=Polygon([(9.59,.14),(12.41,.14),(12.38,1.43),(12.07,3.12),
                     (11.82,4.59),(11.56,5.25),(10.88,5.46),(10.09,5.32),
                     (9.78,4.94),(9.74,3.33),(9.52,1.55)])
    def stone_face(tri):
        vertices=np.array([[at(s,d)[0],h,-at(s,d)[1]] for s,d,h in tri])
        a,b,c=vertices
        n=np.cross(b-a,c-a)
        mesh.add_triangles("bronze",vertices,np.tile(n/np.linalg.norm(n),(3,1)))
    for tri in triangulate(outline):
        if not outline.covers(tri):
            continue
        pts=list(orient(tri).exterior.coords)[:-1]
        stone_face([(s,24.69,h) for s,h in pts])
        stone_face([(s,23.32,h) for s,h in reversed(pts)])
    ring=list(orient(outline).exterior.coords)
    for (s,y),(t,h) in zip(ring,ring[1:]):
        stone_face([(t,24.69,h),(s,24.69,y),(s,23.32,y)])
        stone_face([(s,23.32,y),(t,23.32,h),(t,24.69,h)])
    return dict(floor_areas_m2=[round(unary_union(floors[l]).area,1) for l in sorted(floors)],
                wings=[4,6],facade_basis="photo-estimate")
