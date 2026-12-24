"""Athletics geometry in survey east/north metres. The browser consumes the same axes."""
from math import cos, sin, pi
import numpy as np
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union
from geom_builder import add_box, add_flat_polygon, add_extruded_polygon
from teaching import Face

# Centres of opposite bends fitted to the nine track.geojson lane boundaries.
# The left sprint extension makes the bounding rectangle a poor centre estimate.
TRACKS = [
    ('field','致强田径场',(518.52,-167.69),(519.12,-254.08),36.45),
    ('zhiyuan','致远田径场',(133.94,-640.86),(134.54,-727.30),36.45),
    ('aien','爱恩田径场',(-414.13,358.92),(-413.78,306.53),14.96),
]
LANE = 1.22


def register(scene):
    for mat, rgb in [('seat_blue',(.08,.47,.67)),('seat_sky',(.38,.76,.83)),
                     ('seat_navy',(.07,.28,.46)),('track_edge',(.48,.21,.16)),
                     ('goal_post',(.97,.96,.92)),('net_cord',(.72,.75,.71)),
                     ('pitch_grass',(.33,.56,.18)),('pitch_green',(.27,.51,.24)),
                     ('pitch_dark',(.11,.32,.14)),('ochre_turf',(.48,.52,.16)),
                     ('seat_silver',(.58,.63,.62)),('canopy_cloth',(.96,.95,.90)),
                     ('field_led',(.88,.93,.98)),('jump_sand',(.74,.58,.38)),
                     ('mat_cover',(.24,.48,.53)),('rostrum_red',(.48,.055,.048))]:
        scene.add_material(mat,(*rgb,1),roughness=.8)


def oval(face, radius):
    return LineString([face.a,face.xy(face.width)]).buffer(radius,quad_segs=48)


def route(face,radius):
    # Start on the west straight, moving south, then follow the bends anticlockwise.
    path=[face.xy(0,radius)]
    for end,sign in [(face.width,1),(0,-1)]:
        for t in np.linspace(0,pi,41):
            path.append(face.xy(end+sign*radius*sin(t),sign*radius*cos(t)))
    return [[round(x,3),round(-y,3)] for x,y in path]


def paint_lanes(mesh,face,radius):
    # White paint is flush with the rubber. The start marks are on the straight.
    stripes=[]
    for lane in range(9):
        r=radius+LANE*lane
        stripes.append(oval(face,r+.048).difference(oval(face,r-.048)))
    def stroke(points,w):
        stripes.append(LineString([face.xy(t,d) for t,d in points]).buffer(w,cap_style=2))
    for t in (0,face.width):
        stroke([(t,radius),(t,radius+LANE*8)],.068)
    # Long numerals read from the runner's direction of travel.
    digits=['12','01346','01236','1256','02356','023456','012','0123456']
    xy=[((1,-1),(1,1)),((1,1),(0,1)),((0,1),(-1,1)),((-1,-1),(-1,1)),
        ((-1,-1),(0,-1)),((0,-1),(1,-1)),((0,-1),(0,1))]
    for i,segments in enumerate(digits):
        r=radius+(i+.5)*LANE
        for k in segments:
            stroke([(face.width-1.85+u*.85,r+v*.27) for u,v in xy[int(k)]],.063)
        for side in (-1,1):
            stroke([(face.width*.5,side*(r-.6)),(face.width*.5,side*(r-.32))],.052)
        # Staggered starts around the southern bend.
        t=2*pi*LANE*i/r
        if i:
            stroke([(face.width+(r+u)*sin(t),(r+u)*cos(t)) for u in (-.61,.61)],.06)
    add_flat_polygon(mesh,'court_line',unary_union(stripes),.191)


def goal(mesh,face,t,side,small):
    half,h=(1.5,2.) if small else (3.66,2.44)
    back=t+side*(1.12 if small else 1.85)
    for x in (-half,half):
        face.bar(mesh,'goal_post',t-.055,t+.055,x,.11,.163,h+.24)
        add_box(mesh,'goal_post',face.xy(back,x),face.xy(t,x),.074,.17,.24)
        face.bar(mesh,'goal_post',back-.03,back+.03,x,.06,.18,h+.18)
        add_box(mesh,'goal_post',face.xy(back,x),face.xy(t,x),.062,h+.13,h+.19)
    for at in (t,back):
        add_box(mesh,'goal_post',face.xy(at,-half),face.xy(at,half),.115,h+.13,h+.24)
    for x in np.arange(-half+.15,half,.22):
        face.bar(mesh,'net_cord',back-.009,back+.009,x,.018,.18,h+.14)
    for y in np.arange(.34,h+.13,.21):
        add_box(mesh,'net_cord',face.xy(back,-half),face.xy(back,half),.018,y,y+.018)
        for x in (-half,half):
            add_box(mesh,'net_cord',face.xy(back,x),face.xy(t,x),.018,y,y+.018)


def lighting(mesh,face,radius,key):
    small=key=='aien'
    pads=[]
    # The logistics bulletin counts 18 additional lamps on the east field
    # and 48 replacements on the west field. Grouping on masts is estimated.
    poles,cols,rows={'field':(3,3,1),'zhiyuan':(2,4,3),'aien':(2,3,2)}[key]
    for side in (-1,1):
        for t in np.linspace(face.width*.09,face.width*.91,poles):
            d=side*(radius+12.35)
            if small and side>0:
                t=-7.1 if t<face.width*.5 else face.width+7.1
                d=radius+13.1
            height=12.8 if small else 18.6
            pad=Point(face.xy(t,d)).buffer(.51,quad_segs=5)
            add_extruded_polygon(mesh,pad,.075,.6,'ashlar','cream_stone')
            face.bar(mesh,'lamp_pole',t-.11,t+.11,d,.22,.54,height)
            for row in range(rows):
                y=height+row*.55
                face.bar(mesh,'ashlar',t-cols*.35,t+cols*.35,d,.14,y+.13,y+.21)
                for j in range(cols):
                    u=t+.69*(j-cols/2)+.045
                    face.bar(mesh,'dark_rib',u,u+.59,d-side*.15,.21,y,y+.45)
                    face.bar(mesh,'field_led',u+.04,u+.55,d-side*.27,.046,y+.04,y+.41)
            pads.append(pad)
    return pads


def draw(scene, surfaces, markings, classify):
    sports=scene.create_mesh('Campus_SportsCourts')
    track=scene.create_mesh('Campus_Track')
    masks=[]
    covered=set()
    records={}
    for key,name,a,b,radius in TRACKS:
        face=Face(a,b)
        small=key=='aien'
        zone=oval(face,radius+LANE*8+.38)
        # Keep the original sprint extension, end zones and infield.
        indices=[i for i,(_,g) in enumerate(surfaces) if g.intersection(zone).area>g.area*.8]
        ring=next(g for i,(_,g) in enumerate(surfaces) if i in indices and g.interiors)
        pitch=next(g for i,(p,g) in enumerate(surfaces) if i in indices and p.get('fill')=='#5ABD7D')
        covered.update(indices)
        base=zone.union(Polygon(ring.exterior))
        masks.append(base)
        add_flat_polygon(track,'track_edge',base.buffer(.25).difference(base),.158)
        add_flat_polygon(track,'track_red',base,.162,uv_scale=.36)
        if small:
            add_flat_polygon(track,'pitch_dark',oval(face,radius-.08),.166)
        if key=='field':
            # North fan: two inlaid grass triangles either side of the runway.
            for side in (-1,1):
                patch=Polygon([face.xy(t,side*u) for t,u in [(-12,3),(-32,3),(-12,25)]])
                add_flat_polygon(track,'ochre_turf',patch.difference(pitch),.168,uv_scale=.093)
        grass='pitch_grass' if key=='field' else 'pitch_green'
        add_flat_polygon(track,grass,pitch,.17,uv_scale=.093)
        if key=='zhiyuan':
            for i in range(-10,10,2):
                s=face.width/2+1.1+5.25*i
                band=Polygon([face.xy(t,u) for t,u in [(s,-38),(s,38),(s+5.25,38),(s+5.25,-38)]])
                add_flat_polygon(track,'pitch_dark',band.intersection(pitch),.174,uv_scale=.093)
            for side in (-1,1):
                t=face.width*.5+1.1+side*61.5
                face.bar(track,'dark_rib',t-2.01,t+2.01,0,6.02,.163,.28)
                face.bar(track,'mat_cover',t-2,t+2,0,6,.28,.92)
                for dx in [-1.75,-.6,.6,1.75]:
                    face.bar(track,'cream_stone',t+dx,t+dx+.048,0,6.01,.925,.94)
            # Long-jump lane and recessed sand bed on the open east side.
            face.bar(track,'track_red',5,81,-53,1.34,.09,.163)
            for d in [-53.65,-52.35]:
                face.bar(track,'court_line',5,81,d,.055,.163,.171)
            face.bar(track,'court_line',69,69.22,-53,1.3,.163,.173)
            face.bar(track,'jump_sand',71,80,-53,3.1,.163,.176)
            masks.append(LineString([face.xy(t,-53) for t in [5,81]]).buffer(1.7))
        paint_lanes(track,face,radius)
        masks.extend(lighting(track,face,radius,key))
        # Use the source pitch lines (including Zhiyuan's transverse fields).
        pitch_lines=[line.intersection(pitch) for line in markings if pitch.intersects(line)]
        paint=unary_union(pitch_lines).buffer(.062,quad_segs=2)
        add_flat_polygon(track,'court_line',paint,.186)
        for side in (-1,1):
            center=face.width*.5+(.49 if small else 1.1)
            goal(track,face,center+side*(21 if small else 52.3),side,small)
        path=route(face,radius+LANE*3.5)
        assert base.covers(LineString([(x,-z) for x,z in path]))
        records[key]=dict(name=name,loop=path,lanes=8,inner=radius,lane_width=LANE,
                          length=round(LineString(path).length,1))
    other=[]
    for i,(props,g) in enumerate(surfaces):
        if i in covered:
            continue
        mat,y=classify(props)
        if props.get('fill')=='#1AFAF2' and g.area>1200:
            mat='pool'
        else:
            other.append(g)
        add_flat_polygon(sports,mat,g,y,uv_scale=.14)
        masks.append(g)
    # track.geojson is linework for all the courts, not a second red road.
    mask=unary_union(other)
    lines=unary_union([l for l in markings if l.intersects(mask)])
    paint=lines.intersection(mask).buffer(.057,quad_segs=2).intersection(mask)
    add_flat_polygon(sports,'court_line',paint,.184)
    return masks,records


def grandstand(mesh,mid,footprint):
    """Model the two west-side rostra from separate campus photographs."""
    main=mid=='04075'
    f=Face((81.65,-739.4),(80.92,-632.6)) if main else Face((-448.6,304.1),(-449.06,375.9))
    add_extruded_polygon(mesh,footprint,.085,.28,'ashlar','cream_stone')
    rows=10 if main else 8
    # Leave a central stage for the covered Zhiyuan rostrum.
    sections=[(0,35),(72,f.width)] if main else [(0,23),(49,f.width)]
    for start,end in sections:
        count=round((end-start)/9.2)
        bay=(end-start)/count
        for row in range(rows):
            y=.6+.355*row
            d=-.46-.823*row
            f.bar(mesh,'limestone',start,end,d,.825,.2,y)
            for j in range(count):
                left=start+j*bay
                f.bar(mesh,'ashlar',left,left+1.04,d+.207,.416,y-.17,y+.008)
                tint='seat_sky' if row%5==0 else 'seat_navy' if j%3==1 else 'seat_blue'
                if not main:
                    tint='limestone' if (row+2*j)%4==0 else 'seat_silver'
                for u in np.arange(left+1.18,left+bay-.46,.535):
                    f.bar(mesh,tint,u,u+.486,d,.445,y,y+.146)
                    f.bar(mesh,tint,u,u+.486,d-.201,.093,y+.14,y+.492)
        back=-.823*rows
        f.bar(mesh,'dark_rib',start,end,back,.07,y+.91,y+.994)
        for t in np.arange(start+.1,end,2.05):
            f.bar(mesh,'dark_rib',t,t+.054,back,.07,y,y+.94)
    if not main:
        return aien_roof(mesh,f)
    f.bar(mesh,'gym_brick',35,72,-9.4,22.5,.27,1.94)
    for j in range(9):
        f.bar(mesh,'ashlar',39,68,4.9-.35*j,.35,.09,.31+.185*j)
    f.bar(mesh,'limestone',35,72,-15.3,8.5,1.94,7.2)
    f.bar(mesh,'cream_stone',35.25,71.75,-10.99,.19,2.22,6.25)
    f.bar(mesh,'rostrum_red',35,72,-4.55,11.86,1.94,1.98)
    f.bar(mesh,'cream_stone',35,72,-10.76,.7,6.26,6.48)
    for x in np.linspace(36,71,10):
        f.bar(mesh,'field_led',x-.34,x+.34,2.9,.28,7.32,7.66)
    for x in (35.5,71.5):
        f.bar(mesh,'cream_stone',x-.33,x+.33,-1.15,.66,1.9,8.91)
    for t in np.linspace(35.5,71.5,13):
        f.bar(mesh,'cream_stone',t-.125,t+.125,-11.4,.32,7.15,8.87)
        f.bar(mesh,'dark_rib',t-.063,t+.063,-7,20,7.64,7.76)
        f.bar(mesh,'dark_rib',t-.063,t+.063,-7,20,8.75,8.9)
        # A V-braced roof truss, visible from the stage and the west straight.
        for k in range(16):
            x0,x1=-17+1.25*k,-17+1.25*(k+1)
            h0,h1=(8.8,7.68) if k%2 else (7.68,8.8)
            truss(mesh,f,t,x0,h0,x1,h1)
    for d in np.arange(-16,3,1.6):
        f.bar(mesh,'ashlar',34.4,72.6,d,.105,8.71,8.91)
    f.bar(mesh,'metal_roof',34.15,72.85,-7.5,22,8.9,9.24)
    f.bar(mesh,'cream_stone',34.15,72.85,3.49,.22,8.7,9.3)
    return 9.3


def aien_roof(mesh,f):
    from landmarks import vertex,quad
    def pos(t,d,y):
        return vertex(f.xy(t,d),y)
    def brace(a,b,r=.045):
        p,q=pos(*a),pos(*b)
        normal=np.cross(q-p,[0,1,0])
        normal*=r/np.linalg.norm(normal)
        up=np.cross(normal,q-p)
        up*=r/np.linalg.norm(up)
        rim=[normal+up,normal-up,-normal-up,up-normal]
        for u,v in zip(rim,rim[1:]+rim[:1]):
            quad(mesh,'cream_stone',p+u,p+v,q+v,q+u)
    f.bar(mesh,'gym_brick',23,49,-4,10,.22,1.76)
    f.bar(mesh,'cream_stone',23,49,-8.68,.45,1.76,5.98)
    for row in range(9):
        f.bar(mesh,'limestone',25,47,3.56-.3*row,.302,.08,.35+.176*row)
    for x in [23,49]:
        f.bar(mesh,'gym_brick',x-.25,x+.25,-3.85,9.68,1.75,6.11)
        for depth in [-8.41,1.15]:
            brace((x,depth,8.43),(x+(6 if x>36 else -6),depth,3.44),.061)
    for depth in [-8.41,1.15]:
        for y in [5.76,6.31,8.4]:
            f.bar(mesh,'cream_stone',22.8,49.2,depth,.085,y,y+.085)
        for j in range(24):
            a,b=(5.8,6.36) if j%2==0 else (6.36,5.8)
            brace((23+j*26/24,depth,a),(23+(j+1)*26/24,depth,b))
        for x in np.linspace(23,49,4):
            f.bar(mesh,'cream_stone',x-.076,x+.076,depth,.152,5.76,8.52)
    # Three membranes. Interpolate concentric rings to create a concave fabric
    # profile rising to the steel ridge above the stage.
    for j in range(3):
        x=23+(j+.5)*26/3
        brace((x,-8.41,8.41),(x,1.15,8.41))
        f.bar(mesh,'cream_stone',x-.048,x+.048,-3.63,.10,7.97,8.42)
        def ring(r):
            return [pos(x+a*r,-3.63+b*r,6.27+1.79*(1-r)**2)
                    for a,b in [(-4.33,-4.78),(-4.33,4.78),(4.33,4.78),(4.33,-4.78)]]
        for i in range(7):
            a,b=ring(1-i*.14),ring(1-(i+1)*.14)
            for k in range(4):
                face=[a[k-1],a[k],b[k],b[k-1]]
                quad(mesh,'canopy_cloth',*face)
                quad(mesh,'canopy_cloth',*reversed(face))
        quad(mesh,'canopy_cloth',*ring(.02))
    return 8.52


def truss(mesh,f,t,d0,h0,d1,h1):
    from landmarks import vertex, quad
    def v(side,d,h):
        return vertex(f.xy(t+side*.043,d),h)
    def web(side):
        return [v(side,d,h) for d,h in ((d0,h0-.061),(d1,h1-.061),(d1,h1+.061),(d0,h0+.061))]
    a,b=web(-1),web(1)
    quad(mesh,'ashlar',*a)
    quad(mesh,'ashlar',*reversed(b))
    for i in (0,2):
        quad(mesh,'ashlar',a[i],b[i],b[i+1],a[i+1])
