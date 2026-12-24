"""Student housing, by mapped footprint. Balcony orientation and fit-out
are estimates. The recessed Mingda entrance is based on campus panorama 48.
"""
from shapely.geometry import box
from shapely.geometry.polygon import orient
import numpy as np
from geom_builder import add_box, add_extruded_polygon, iter_polygons
from teaching import Face

APRON=box(-272,785,-256,806)

# (wall, vertical accent). Do not put windows across short blank stair returns.
STYLES={
    'lide':((.77,.75,.67),(.54,.29,.20)),
    'yuying':((.81,.73,.57),(.64,.44,.25)),
    'xinghe':((.78,.78,.72),(.43,.49,.49)),
    'bolan':((.81,.76,.64),(.52,.39,.28)),
    'qiushi':((.78,.78,.69),(.49,.53,.54)),
    'mingda':((.84,.79,.67),(.53,.38,.27)),
    'new':((.78,.66,.44),(.29,.17,.125)),
    'staff':((.82,.80,.74),(.35,.39,.42))
}


def register(scene):
    for key,(base,accent) in STYLES.items():
        scene.add_material('hall_'+key,(*base,1),roughness=.83)
        scene.add_material('pier_'+key,(*accent,1),roughness=.72)
    for name,tint in [('hall_doors',(.46,.41,.32)),('hall_glass',(.12,.24,.28)),
                      ('hall_window',(.18,.26,.32)),('hall_lobby',(.038,.09,.086))]:
        scene.add_material(name,(*tint,1),roughness=.48)


def style(mid):
    n=int(mid)%100
    return next(k for top,k in [(18,'lide'),(21,'yuying'),(27,'xinghe'),(31,'bolan'),
                (34,'qiushi'),(35,'mingda'),(36,'qiushi'),(39,'mingda'),(56,'new'),(58,'staff')] if n<=top)


def panel(mesh,face,material,start,end,d,low,high,bays,levels,offset):
    # One continuous plane per wing, exact UVs aligned to the piers and slab
    # edges. The atlas contains four variants horizontally and two vertically.
    x,y=face.xy(start,d)
    u,v=face.xy(end,d)
    p=[(x,low,-y),(u,low,-v),(u,high,-v),(x,high,-y)]
    uv=[(offset,0),(offset+bays/4,0),(offset+bays/4,levels/2),(offset,levels/2)]
    idx=[0,1,2,0,2,3]
    mesh.add_triangles(material,np.array(p,np.float32)[idx],
                       np.array([(face.v,0,face.u)]*6,np.float32),np.array(uv,np.float32)[idx])


def build(mesh,mid,g,h,levels):
    key=style(mid)
    body,trim='hall_'+key,'pier_'+key
    modern=key in ('new','staff')
    h0=1.77 if key=='new' else .42
    pitch=(h-h0)/levels
    add_extruded_polygon(mesh,g,0,h0,'ashlar','ashlar')
    upper=g
    if key=='new':
        # The southern doorway has sky above the canopy. Set the linking
        # block back, keeping a low enclosed lobby at the mapped entrance.
        upper=g.difference(box(-269.47,799,-259.44,833.5))
        link=g.difference(upper)
        add_extruded_polygon(mesh,link,h0,6.26,body,'roof_dorm')
        # The lower connector returns to the tall wing behind the light well.
        add_extruded_polygon(mesh,link.intersection(box(-270,817,-259,834)),6.26,10.3,body,'roof_dorm')
        for t in range(4):
            x=-268.9+t*2.35
            add_box(mesh,'hall_lobby',(x,816.95),(x+1.98,816.95),.11,7.03,9.61)
        for x in [-269.54,-259.36]:
            add_box(mesh,trim,(x,804.96),(x,820.9),.23,h0,h)
            for k in range(1,6):
                y=h0+k*pitch
                add_box(mesh,'hall_lobby',(x,808.4),(x,810.6),.27,y+.41,y+2.54)
    add_extruded_polygon(mesh,upper,h0,h,body,'roof_dorm',top_uv_scale=.26)
    # Perimeter parapet follows even the splayed ends of the northeast courts.
    add_extruded_polygon(mesh,upper.difference(upper.buffer(-.22)),h,h+.69,body,'cream_stone')
    add_extruded_polygon(mesh,upper.buffer(.29,join_style=2,mitre_limit=1.2),h-.17,h+.055,'cream_stone','roof_dorm',top_uv_scale=.26)
    count=0
    for poly in iter_polygons(g):
        shape=orient(poly)
        for ring in [shape.exterior,*shape.interiors]:
            for a,b in zip(ring.coords,list(ring.coords)[1:]):
                f=Face(a,b)
                w=f.width
                if w<5.7:
                    continue
                if key=='new' and abs(a[1]-805)<.5 and abs(b[1]-805)<.5:
                    continue
                if w<8.95:
                    f.bar(mesh,trim,.08,w-.08,.045,.13,h0,h)
                    panel(mesh,f,'hall_window',w*.28,w*.72,.121,h0,h,1,levels,0)
                    continue
                balcony=not modern and w>15
                # Only 82 cm to the curb on this face. Keep the windows flush.
                if mid=='04038' and min(a[1],b[1])>681:
                    balcony=False
                corridor=balcony and (f.u<-.5 or (abs(f.u)<=.5 and f.v>0))
                n=max(2,round(w/(3.65 if key in ('lide','yuying') else 3.9)))
                count+=n
                bay=(w-.36)/n
                mat='hall_doors' if corridor else 'hall_glass' if balcony else 'hall_window'
                panel(mesh,f,mat,.18,w-.18,.034,h0,h,n,levels,(count%4)/4)
                if balcony:
                    projection=1.42 if corridor else 1.12
                    for level in range(levels):
                        y=h0+level*pitch
                        f.bar(mesh,'cream_stone',.05,w-.05,projection*.48,projection+.095,y-.193,y+.015)
                        f.bar(mesh,'dorm_rail',.18,w-.18,projection-.08,.064,y+1.01,y+1.08)
                        if not corridor:
                            f.bar(mesh,body,.19,w-.19,projection-.09,.12,y,y+.61)
                        else:
                            f.bar(mesh,'dorm_rail',.18,w-.18,projection-.08,.037,y+.34,y+.386)
                        f.bar(mesh,'dorm_rail',.18,w-.18,projection-.08,.036,y+.746,y+.794)
                        for i in range(n):
                            t=.18+(i+.5)*bay
                            f.bar(mesh,'dorm_rail',t-.025,t+.025,projection-.08,.053,y+.01,y+1.05)
                    f.bar(mesh,'cream_stone',.05,w-.05,.5*projection,projection+.23,h-.17,h+.04)
                else:
                    for level in range(1,levels):
                        y=h0+level*pitch
                        f.bar(mesh,'cream_stone',0,w,.083,.21,y-.14,y+.02)
                for i in range(n+1):
                    t=.18+i*bay
                    if corridor:
                        if i%3==0 or i==n:
                            f.bar(mesh,body,t-.095,t+.095,projection-.12,.19,h0,h)
                        else:
                            f.bar(mesh,'dorm_rail',t-.03,t+.03,projection-.08,.066,h0,h)
                    else:
                        depth=1.14 if balcony else .32
                        mat=trim if i%4==0 or i==n else body
                        f.bar(mesh,mat,t-.12,t+.12,depth*.45,depth,h0,h)
                        if balcony and i%2==1:
                            f.bar(mesh,'window_aluminium',t-.052,t+.052,depth,.114,.12,h-.22)
                if w>29:
                    # Stair landing overrun on the inside of the wall.
                    t=w*.49
                    f.bar(mesh,body,t-2.37,t+2.37,-3.75,3.4,h,h+1.86)
                    f.bar(mesh,'cream_stone',t-2.58,t+2.58,-3.75,3.78,h+1.86,h+2.04)
    if key=='new':
        lobby(mesh,h)
    return dict(residence_style=key,facade_bays=count,footprint_basis='buildings.geojson')


def lobby(mesh,h):
    # Two solid end walls, covered stair, gold fascia and glazed doors.
    f=Face((-264.33,804.94),(-263.33,804.94))
    def bar(m,l,r,d,w,y,top):
        f.bar(mesh,m,l,r,d,w,y,top)
    for side in (-1,1):
        # Cream stone pillars and dark picket fence in front of the planters.
        for j in range(4):
            t=side*(6.46+3.95*j)
            bar('hall_new',t-.26,t+.26,9.65,.52,.1,1.83)
            bar('cream_stone',t-.3,t+.3,9.65,.6,1.83,1.92)
        l,r=sorted([side*6.46,side*18.31])
        for y in [.39,1.4]:
            bar('dorm_rail',l,r,9.65,.049,y,y+.062)
        for t in np.arange(l,r,.184):
            bar('dorm_rail',t-.017,t+.017,9.65,.032,.33,1.55)
        t=side*6.65
        bar('pier_new',t-1.77,t+1.77,2.12,4.42,.14,h+.3)
        for i in range(27):
            y=.54+i*.734
            bar('hotel_wood',t-1.76,t+1.76,4.34,.024,y,y+.021)
        bar('hall_new',side*5.02-.17,side*5.02+.17,3.04,5.8,.18,5.75)
        for j in range(5):
            d=5.58+j*.904
            y=1.77-j*.381
            bar('dorm_rail',side*4.48-.031,side*4.48+.031,d,.062,y-.08,y+1)
        start,end=f.xy(side*4.48,5.48),f.xy(side*4.48,9.61)
        # Sloping handrail with square section along the outer stair edges.
        a=np.array([start[0],2.80,-start[1]])
        b=np.array([end[0],1.14,-end[1]])
        for i in range(4):
            n=np.array([(i==0)-(i==2),((i==1)-(i==3))*.925,((i==1)-(i==3))*.38])
            t=np.cross(n,b-a)
            t=t/np.linalg.norm(t)*.04
            p,q=a+n*.04,b+n*.04
            mesh.add_triangles('dorm_rail',np.float32([p-t,q-t,q+t,p-t,q+t,p+t]),
                               np.float32([n]*6),np.zeros((6,2),np.float32))
    bar('granite_path',-4.8,4.8,2.8,5.66,.11,1.77)
    for i in range(11):
        bar('limestone',-4.8,4.8,5.8+i*.356,.367,.06,1.77-i*.147)
        y=1.77-i*.147
        bar('monument_red',-.126,.126,5.991+i*.356,.016,y-.118,y-.036)
        for side in [-1,1]:
            bar('window_aluminium',side*4.6,side*.2,5.935+i*.356,.031,y,y+.006)
    bar('granite_path',-5,5,10.55,2.1,.05,.148)
    bar('hall_lobby',-4.88,4.88,.27,.14,1.77,5.11)
    for t in range(-4,5):
        bar('dorm_rail',t-.04,t+.04,.39,.09,1.77,5.14)
    bar('dorm_rail',-5,5,.42,.1,4.39,4.49)
    bar('hall_new',-5.45,5.45,3,6.09,5.37,6.25)
    bar('brass',-5.49,5.49,6.063,.085,6.22,6.32)
    bar('brass',-5.49,5.49,6.063,.085,5.36,5.411)
    bar('hotel_wood',-4.84,4.84,.61,.41,4.53,5.38)
    # Transom glazing and paired door pulls.
    for t in [-2.14,-1.86,-.14,.14,1.86,2.14]:
        bar('window_aluminium',t-.031,t+.031,.49,.06,2.65,3.37)
    for t in [-4.6,4.6]:
        bar('ashlar',t-1.1,t+1.1,5.85,.18,5.15,5.38)
