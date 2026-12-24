"""Garden elevations of the teaching blocks. Surveyed outlines use ENU.
The samples below are digitised along their west faces, in viewer X/Z metres.
Bay rhythm, colours and relief are estimates from the Chenqing panorama.
"""
from math import cos, hypot, pi, sin
import numpy as np
from shapely.geometry import Point, LineString, box
from geom_builder import add_box, add_flat_polygon, add_extruded_polygon, add_pitched_hip_roof
from shapely.ops import unary_union


def register(scene):
    colors = {
        "stair_green": (.025,.22,.179), "window_aluminium": (.72,.76,.70),
        "class_blue": (.075,.21,.54), "class_lime": (.49,.73,.188),
        "class_white": (.88,.89,.855), "class_gray": (.43,.47,.53),
        "class_oak": (.79,.56,.22), "class_curtain": (.09,.31,.25),
        "class_screen": (.025,.047,.06), "class_floor": (.14,.24,.46),
        "class_panel": (.18,.33,.72), "class_ceiling": (.87,.9,.92),
        "yellow_line": (.91,.68,.21), "directory_blue": (.026,.067,.19),
    }
    for name,color in colors.items():
        scene.add_material(name,(*color,1),roughness=.19 if name=="stair_green" else .68)


def register(scene):
    colors = {
        "stair_green": (.025,.22,.179), "window_aluminium": (.72,.76,.70),
        "class_blue": (.075,.21,.54), "class_lime": (.49,.73,.188),
        "class_white": (.88,.89,.855), "class_gray": (.43,.47,.53),
        "class_oak": (.79,.56,.22), "class_curtain": (.09,.31,.25),
        "class_screen": (.025,.047,.06), "class_floor": (.14,.24,.46),
        "yellow_line": (.91,.68,.21), "directory_blue": (.026,.067,.19),
    }
    for name,color in colors.items():
        scene.add_material(name,(*color,1),roughness=.19 if name=="stair_green" else .68)

# Recessed middle loggia and the two glazed stair bays, from floors 1 and 3.
FRONTS = {
    "04001": ([(328.2,268.6),(326.8,275.4),(325.3,281.5),(323.6,287.7),(322,292.9)],
              [(329.1,249.4),(326.7,268.4)], [(320.6,292.4),(313.6,310.3)]),
    "04002": ([(314.9,162.1),(318.35,170.4),(320.35,175.9),(323.5,185.6)],
              [(304.8,145.7),(313.6,162.7)], [(322.1,186),(326.5,204.6)]),
    "04003": ([(242.7,82.5),(250.3,87.2),(255.2,90.5),(263.6,96.4)],
              [(224.8,75.2),(241.9,83.8)], [(262.6,97.5),(277.2,110)]),
}
CENTRES = {key:LineString([(x,-z) for x,z in paths[0]]) for key,paths in FRONTS.items()}


class Face:
    """Horizontal section with offsets measured outwards from the wall."""
    def __init__(self, a, b):
        self.a = a
        self.width = hypot(b[0]-a[0], b[1]-a[1])
        self.u = (b[0]-a[0])/self.width
        self.v = (b[1]-a[1])/self.width

    def xy(self, t, d=0):
        return self.a[0]+self.u*t+self.v*d, self.a[1]+self.v*t-self.u*d

    def bar(self, mesh, mat, l, r, d, w, low, high):
        add_box(mesh,mat,self.xy(l,d),self.xy(r,d),w,low,high)


def is_loggia(mid, a, b, level):
    if mid not in CENTRES or not 1 <= level <= 4:
        return False
    line = CENTRES[mid]
    # Small perpendicular returns at each end stay in the floor envelope.
    c = Point((a[0]+b[0])*.5,(a[1]+b[1])*.5)
    return line.distance(c)<.88 and .01<line.project(c)<line.length-.01


def plinth(mesh,a,b,openings,y):
    """Band the plinth without covering any doors."""
    face=Face(a,b)
    spans=[(0,face.width)]
    for l,r,sill,_ in openings:
        if sill>0:
            continue
        spans=[pair for u,v in spans for pair in ((u,min(l,v)),(max(r,u),v))
               if pair[1]-pair[0]>.06]
    for l,r in spans:
        face.bar(mesh,"ashlar",l,r,.133,.082,y,y+.56)
        for j in range(3):
            face.bar(mesh,"sandstone",l,r,.139,.055,y+.57+j*.13,y+.61+j*.13)


def plinth(mesh,a,b,openings,y):
    """Band the plinth without covering any doors."""
    face=Face(a,b)
    spans=[(0,face.width)]
    for l,r,sill,_ in openings:
        if sill>0:
            continue
        spans=[pair for u,v in spans for pair in ((u,min(l,v)),(max(r,u),v))
               if pair[1]-pair[0]>.06]
    for l,r in spans:
        face.bar(mesh,"ashlar",l,r,.133,.082,y,y+.56)
        for j in range(3):
            face.bar(mesh,"sandstone",l,r,.139,.055,y+.57+j*.13,y+.61+j*.13)


def sash(face,mesh,glass,x,w,d,y,h,divisions=3):
    l,r=x-w/2,x+w/2
    face.bar(glass,"glass_teal",l,r,d,.055,y,y+h)
    for j in range(divisions+1):
        u=l+w*j/divisions
        face.bar(mesh,"limestone",u-.04,u+.04,d+.055,.12,y,y+h)
    for offset in (0,h-.47,h):
        face.bar(mesh,"limestone",l,r,d+.055,.12,y+offset-.042,y+offset+.042)
    face.bar(mesh,"cream_stone",l-.14,r+.14,d+.09,.48,y-.13,y-.045)


def front(mesh, glass, mid, level, y, top):
    line = CENTRES[mid]
    for i in range(4):
        a,b=[line.interpolate(line.length*t/4).coords[0] for t in (i,i+1)]
        face=Face(a,b)
        w=face.width
        def bar(*args):
            face.bar(mesh,*args)
        if level==1:
            # A shallow segmental arch with a clear pedestrian opening.
            # The underside follows the arch, leaving no invisible wall.
            for j in range(22):
                l,r=w*j/22,w*(j+1)/22
                rise=.59*sin(pi*(j+.5)/22)
                bar("limestone",l,r,.06,.65,y+2.29+rise,top-.19)
                bar("cream_stone",l,r,.406,.085,y+2.29+rise,y+2.43+rise)
            bar("ceiling_light",w*.5-.55,w*.5+.55,-1.32,.21,top-.33,top-.22)
        else:
            span=3.28
            for l,r in ((-.07,(w-span)/2),((w+span)/2,w+.07)):
                bar("ext_wall_teach",l,r,0,.32,y,top-.22)
            bar("ext_wall_teach",0,w,.0,.32,y,y+.81)
            bar("ext_wall_teach",0,w,.0,.32,y+2.66,top-.22)
            sash(face,mesh,glass,w/2,span,-.015,y+.81,1.85,4)
            bar("limestone",.18,w-.18,.18,.2,y+.34,y+.46)
        bar("limestone",-.05,w+.05,.05,.5,top-.25,top)
        for t in ([0,w] if i==3 else [0]):
            bar("sand_pillar",t-.42,t+.42,.52,1.48,y,top)
            for dx in (-.36,.36):
                bar("limestone",t+dx-.049,t+dx+.049,1.25,.11,y,top)
            if level==1:
                bar("ashlar",t-.52,t+.52,.52,1.68,y,y+.62)
            if level==4:
                bar("limestone",t-.58,t+.58,.57,1.67,top-.43,top-.23)
    # The glazed bays are set forward of the stepped wall.
    # Keep all returns and stair landings behind this second skin.
    for flank in FRONTS[mid][1:]:
        f=Face(*[(x,-z) for x,z in flank])
        c=f.width/2
        for sign in (-1,1):
            x=c+sign*5.46
            f.bar(mesh,"ext_wall_teach",x-2.17,x+2.17,.56,1.47,y,top)
            for edge in (-1,1):
                u=x+edge*2.14
                f.bar(mesh,"sand_pillar",u-.14,u+.14,1.29,.26,y,top)
            if level==1:
                for j in range(5):
                    f.bar(mesh,"ashlar",x-2.22,x+2.22,1.3,.18,y+j*.296,y+j*.296+.262)
            if level in (2,4):
                sash(f,mesh,glass,x,2.47,1.325,y+.98,1.48)
            elif level==3:
                for j in (-1,0,1):
                    for k in range(3):
                        u=x+j*.48
                        f.bar(mesh,"blue_glaze",u-.119,u+.119,1.324,.088,y+.69+k*.49,y+1.01+k*.49)
        # Recessed vertical glazing with square panes and narrow white caps.
        f.bar(mesh,"stair_green",c-3.38,c+3.38,1.61,.092,y,top)
        for j in range(-3,4):
            t=c+1.11*j
            f.bar(mesh,"window_aluminium",t-.033,t+.033,1.68,.074,y,top)
        for j in range(3):
            h=y+j*(top-y)/3
            f.bar(mesh,"window_aluminium",c-3.38,c+3.38,1.68,.08,h,h+.061)
        for sign in (-1,1):
            t=c+sign*3.41
            f.bar(mesh,"sand_pillar",t-.11,t+.11,.8,1.93,y,top)
        if level==4:
            f.bar(mesh,"limestone",c-3.64,c+3.64,1.13,1.44,top-.36,top+.04)
            f.bar(mesh,"limestone",-.12,f.width+.12,.21,2.94,top-.11,top+.09)
            edge = LineString([f.xy(-.1,.73),f.xy(f.width+.1,.73)])
            add_pitched_hip_roof(mesh,edge.buffer(1.41,cap_style=2),top+.12,
                                 "hip_terracotta","limestone",.26,.38,.67)


def gallery_windows(mesh,glass,line,y,top,count):
    # Repeated bays match the structural columns below. Use the inner
    # (garden) side of the curve, leaving the transverse paths unobstructed.
    for i in range(count):
        a,b=[line.interpolate(.66+(line.length-1.32)*j/count).coords[0] for j in (i,i+1)]
        face=Face(a,b)
        w=face.width
        face.bar(mesh,"sand_pillar",-.09,w+.09,4.02,.31,y-.17,top-.19)
        sash(face,mesh,glass,w*.5,3.58,4.205,y+.72,1.74,4)
        face.bar(mesh,"limestone",-.14,w+.14,4.1,.62,top-.31,top+.54)
        face.bar(mesh,"cream_stone",-.15,w+.15,4.14,.74,top+.54,top+.65)
        face.bar(mesh,"limestone",-.11,w+.11,4.08,.65,y-.49,y-.17)
        for t in (0,w):
            face.bar(mesh,"limestone",t-.109,t+.109,4.22,.19,y-.2,top+.51)


# Layout exemplars, not claims about which rooms the two panorama cameras
# occupied. In each surveyed footprint the main axis faces away from the door.
SAMPLES = {
    "1B101": (344.65,314.12,1,0,False), "1A106": (401.24,263.80,0,1,True),
    "2B101": (350.96,197.63,-1,0,False), "2A108": (407.4,141.62,1,0,True),
    "3B107": (296.34,91.13,-1,0,False), "3A109": (340.52,40.95,1,0,True),
}


def classroom(mesh,no,y,door=None):
    """White and blue lecture benches or lime/blue mobile group desks."""
    x,z,ux,uz,hall=SAMPLES[no]
    def xy(d,t):
        return x+ux*d-uz*t, -z-uz*d-ux*t
    def block(mat,d,t,depth,width,bottom,high):
        add_box(mesh,mat,xy(d,t-width/2),xy(d,t+width/2),depth,y+bottom,y+high)
    depth = 7.66 if hall else 4.84
    if no=="2A108":
        depth=10.85
    width = 7.54 if hall else 3.87
    block("class_gray" if hall else "class_floor",0,0,depth*2,width*2,.002,.021)
    block("class_oak" if hall else "class_white",depth,0,.095,9.2 if hall else 7.66,.018,3.04)
    # Dual boards and a metal lectern, with ceiling tiles and return grilles.
    block("class_ceiling",0,0,depth*2,width*2,3.006,3.046)
    for k in (-1,1):
        w=2.88 if hall else 2.12
        block("class_screen",depth-.114,k*w*.5,.15,w-.016,1.03,2.51)
        if not hall:
            block("class_panel",depth-.199,k*w*.5,.026,w-.1,1.1,2.44)
        block("class_screen",depth-.104,k*(4.02 if hall else 3.27),.182,.31,2.21,2.71)
        block("class_gray",.81,k*(4.05 if hall else 2.37),.99,.99,2.937,3.01)
        for j in range(10):
            block("class_screen",.48+j*.076,k*(4.05 if hall else 2.37),.029,.73,2.925,2.94)
    block("furniture_metal",depth-1.67,0,.029,.028,2.39,3.02)
    block("class_screen",depth-1.67,0,.078,.078,2.27,2.43)
    block("class_white",depth-1.38,0,.78,1.87,.02,1.01)
    block("class_screen",depth-1.775,0,.045,1.09,.19,.81)
    block("class_gray",depth-1.38,0,.87,1.98,1.01,1.065)
    block("class_screen",depth-1.49,.35,.13,.63,1.055,1.42)
    for d in ([-4.7,-1,2.8,5.4] if hall else [-3.2,-.17,2.86]):
        for s in (-1,1):
            block("ceiling_light",d,s*width*.49,.23,width*.76,2.947,2.997)
    for s in (-1,1):
        for d in (-depth*.43,depth*.43):
            # Keep curtains and wall screens outside the real opening.
            if door is not None:
                along=sum((door[i]-xy(d,s*width)[i])*v for i,v in enumerate([ux,-uz]))
                if -2.45 < along < 1.95 and sum((door[i]-xy(d,s*width)[i])**2 for i in (0,1))<3.1**2:
                    continue
            # Curtains are gathered to the sides of each window.
            for j in range(12):
                block("class_curtain" if hall else "class_gray",d+j*.077,s*(width-.066*(j%2)),
                      .083,.084,.57,2.98)
            if not hall:
                block("class_screen",d-.83,s*(width-.09),1.45,.117,1.06,2.09)
                block("class_panel",d-.83,s*(width-.16),1.35,.028,1.13,2.02)
        if hall:
            for j in range(36):
                block("class_curtain",depth-.19,s*(4.61+j*.081),.095+.078*(j%2),.09,.12,3)
            block("class_curtain",depth-.135,s*6.04,.074,3.05,.04,3.02)
    count=0
    if hall:
        # Step up from the rear door to the back row, then down the aisle.
        # Each rise must stay below the walker's single-step height.
        for i in range(4):
            h=.021+.133*(i+1)
            block("class_gray",-7.06+.25*i,0,.25,2.04,.021,h)
            block("class_white",-7.167+.25*i,0,.032,2.04,h,h+.009)
        for row in range(7):
            d=3.93-row*1.49
            h=.031+.109*row
            block("class_gray",d-.43,0,1.49,10.92,.022,h)
            block("class_white",d+.287,0,.044,10.92,h,h+.018)
            for side in (-1,1):
                t=side*3.02
                block("class_white",d,t,.54,4.51,h+.69,h+.756)
                block("furniture_metal",d+.221,t,.073,4.49,h+.39,h+.66)
                for n in range(4):
                    block("furniture_metal",d-.26+n*.09,t,.015,4.46,h+.51,h+.53)
                for j in range(6):
                    block("class_white",d-.21,t+(j-2.5)*.856,.86,.072,h,h+.69)
                for j in range(7):
                    u=t+(j-3)*.613
                    block("class_blue" if (row+j)%3 else "class_gray",d-.623,u,.443,.57,h+.399,h+.486)
                    block("class_gray",d-.86,u,.079,.59,h+.394,h+.98)
                    block("class_blue",d-.86,u,.114,.524,h+.72,h+.98)
                    count+=1
    else:
        for row in range(3):
            d=1.69-row*1.96
            for side in (-1,1):
                for j in range(2):
                    t=side*(1.31+1.21*j)
                    accent=("class_lime","class_blue","class_white")[(row+j+(side>0))%3]
                    block(accent,d,t,.611,1.17,.743,.79)
                    for s in (-1,1):
                        block("furniture_metal",d,t+.46*s,.068,.068,.066,.75)
                        block("class_white",d,t+.46*s,.56,.11,.02,.086)
                        for d1 in (-.81,-.416):
                            block("furniture_metal",d+d1,t+s*.246,.041,.035,.02,.44)
                        for dz in (-.204,.204):
                            block("class_screen",d+dz,t+s*.46,.061,.081,.019,.093)
                    for k in range(3):
                        block("furniture_metal",d-.19+k*.073,t,.021,.9,.579,.599)
                    block("class_white",d-.61,t,.453,.557,.43,.484)
                    block(accent,d-.61,t,.431,.531,.483,.5)
                    block("class_white",d-.842,t,.066,.55,.463,.923)
                    block(accent,d-.852,t,.078,.484,.62,.886)
                    count+=1
    return count


# roadArea edges beside the athletics field, sampled at consecutive sections.
FIELD_LANE = LineString([(411,-50),(420.2,-65),(427.18,-80),(431.3,-90),
                         (436.35,-105),(440.2,-120),(443.15,-135),(445.4,-155),
                         (446.18,-193),(446.68,-213),(446.44,-240),(446.08,-264),
                         (445.85,-280),(444.70,-312),(444.05,-325),(443,-340),
                         (441,-370),(440.08,-386),(440,-398),(438.5,-410),
                         (435.4,-430),(429.15,-470),(424.5,-500),(420.1,-528)])

FIELD_ASPHALT = FIELD_LANE.buffer(3.48,cap_style=2)
TURN_IN = unary_union([box(429,-327.1,445,-321),box(425,-399,441,-391)])
MOUTHS = TURN_IN.buffer(2.2)
VERGES = FIELD_LANE.buffer(7.9,cap_style=2)
GATES = (141.5,193.0,251.0,300.0)


def streets(mesh,inner,points):
    """Tree pits, a stone apron and two independently surfaced road verges."""
    saplings=[]
    directories=[]
    def tree(p,k):
        x,n=p
        saplings.append([round(x,2),round(-n,2),k,5])
        pit=Point(p).buffer(.89,quad_segs=2)
        add_flat_polygon(mesh,"waterline",pit,.184)
        add_flat_polygon(mesh,"green_lawn",pit.buffer(-.064),.19)
    def bollard(p):
        for a,b,r in ((.12,.24,.29),(.24,.32,.21)):
            add_extruded_polygon(mesh,Point(p).buffer(r,quad_segs=3),a,b,"ashlar","ashlar")
        sphere(mesh,p,.56,.297)
    # Extend the granite paving across the narrow gap to each arcade.
    for center in CENTRES.values():
        walk=center.buffer(5.88,cap_style=2)
        add_flat_polygon(mesh,"granite_path",walk,.153,uv_scale=.23)
        for t in (0,center.length):
            p=center.interpolate(t)
            stripe=LineString([p,inner.interpolate(inner.project(p))])
            add_flat_polygon(mesh,"red_pavers",stripe.buffer(.19,cap_style=2),.157)
    for i in range(28):
        d=33.5+i*9.47
        p=inner.interpolate(d)
        if p.y < -307 or abs(p.y+225)<7 or hypot(p.x-280,p.y+130)<7:
            continue
        q=inner.interpolate(d+.1)
        nx,ny=(p.y-q.y)*10,(q.x-p.x)*10
        c=(p.x+nx*6.8,p.y+ny*6.8)
        if min(g.distance(Point(c)) for g in CENTRES.values())<5.5:
            continue
        tree(c,.65+.064*sin(i*1.71))
        if i%3==0:
            f=Face((p.x,p.y),(q.x,q.y))
            f.bar(mesh,"hotel_wood",1.64,3.56,6.47,.54,.55,.642)
            for u in (1.81,3.39):
                f.bar(mesh,"ashlar",u-.1,u+.1,6.47,.49,.15,.55)

    for s in (-1,1):
        edge=FIELD_LANE.offset_curve(3.17*s)
        gap=MOUTHS if s<0 else box(423,-524,445,-515)
        add_flat_polygon(mesh,"road_marking",edge.buffer(.057,cap_style=2).difference(gap),.15)
        path=FIELD_LANE.offset_curve(5.75*s)
        verge=path.buffer(2.16,cap_style=2).difference(gap)
        add_flat_polygon(mesh,"red_pavers",verge,.151,uv_scale=.32)
        add_flat_polygon(mesh,"cream_stone",path.buffer(.095,cap_style=2).difference(gap),.155)
        curb=FIELD_LANE.offset_curve(3.54*s)
        trees=FIELD_LANE.offset_curve(4.74*s)
        for i in range(int(trees.length/9.73)):
            p=trees.interpolate(4.6+9.73*i)
            if not -387<p.y<-99 or min(abs(p.y+z) for z in GATES)<4.1 or gap.distance(p)<2:
                continue
            tree((p.x,p.y),.98+.106*sin(i*4.34+s))
        holes=unary_union([Point(FIELD_LANE.interpolate(FIELD_LANE.project(Point(446,-z))))
                           .buffer(5.8) for z in GATES])
        add_extruded_polygon(mesh,curb.buffer(.099).difference(holes).difference(gap),.075,.231,"ashlar","limestone")
    for i in range(3,int(FIELD_LANE.length)-3,6):
        p,q=[FIELD_LANE.interpolate(t) for t in (i,i+2.75)]
        if min(abs(p.y+z-1.38) for z in (*GATES,324,395,520))>5:
            add_box(mesh,"yellow_line",p.coords[0],q.coords[0],.118,.127,.143)
    for z,label in zip(GATES,("2A","2B","1A","1B")):
        p=FIELD_LANE.interpolate(FIELD_LANE.project(Point(446,-z)))
        for j in range(-4,5):
            x=p.x+.708*j
            add_box(mesh,"road_marking",(x,-z-1.78),(x,-z+1.78),.345,.13,.158)
        add_box(mesh,"granite_path",(p.x-3.42,-z),(p.x-14.76,-z),6.32,.09,.164)
        for j in (-2,-1,1,2):
            bollard((p.x-7.13,-z+j*1.32))
        add_box(mesh,"directory_blue",(p.x-7.5,-z-3.49),(p.x-6.84,-z-3.49),.184,.13,2.73)
        add_box(mesh,"sand_pillar",(p.x-7.5,-z-3.49),(p.x-6.84,-z-3.49),.19,2.7,2.78)
        directories.append([label,round(p.x-7.17,3),z+3.49])
        # Paired red lamp banners seen along the road facing the track.
        for offset in (-6,12,24):
            n=-z-offset
            if not -310<n<-136:
                continue
            x=FIELD_LANE.interpolate(FIELD_LANE.project(Point(446,n))).x+4.18
            add_box(mesh,"waterline",(x-.074,n),(x+.074,n),.141,.15,7.18)
            add_box(mesh,"waterline",(x-1.87,n),(x,n),.119,6.94,7.08)
            add_box(mesh,"lamp_glow",(x-2.21,n),(x-1.59,n),.318,6.84,6.97)
            for sign in (-1,1):
                u=x+.49*sign
                add_box(mesh,"monument_red",(u-.358,n),(u+.358,n),.061,3.52,5.04)
                for h in (3.66,3.76,4.61):
                    add_box(mesh,"brass",(u-.255,n),(u+.255,n),.075,h,h+.027)
    # Replace only synthetic trees inside the carriageway and planting strips.
    occupied=unary_union([FIELD_LANE.buffer(8.12),*(Point(x,-z).buffer(3.6) for x,z,_,_ in saplings)])
    points[:]=[p for p in points if not occupied.contains(Point(p[0],-p[1]))]
    points.extend(saplings)
    return directories


def sphere(mesh,center,height,radius):
    # Shared analytic normals keep the stone traffic stops round at eye level.
    vertices=[]
    def point(i,j):
        a,b=pi*i/8,pi*(j-5)/10
        return cos(b)*cos(a),sin(b),cos(b)*sin(a)
    for j in range(10):
        for i in range(16):
            a,b,c,d=point(i,j),point(i,j+1),point(i+1,j+1),point(i+1,j)
            if j<9:
                vertices.extend([a,b,c])
            if j>0:
                vertices.extend([a,c,d])
    normal=np.asarray(vertices,np.float32)
    pos=normal*radius+np.asarray((center[0],height,-center[1]),np.float32)
    mesh.add_triangles("ashlar",pos,normal,pos[:,(0,1)])
