"""Fourth canteen's south elevation, based on the 2026 campus guide photograph."""
import numpy as np
from shapely.geometry import box
from shapely.geometry.polygon import orient
from geom_builder import add_box, add_extruded_polygon,add_flat_polygon,add_pitched_hip_roof
from teaching import Face
from landmarks import vertex

APRON=box(-202,737.5,-146,758.25)


def register(scene):
    for mat,rgb in [('dining_cladding',(.9,.79,.58)),('dining_screen',(.107,.103,.099)),
                    ('dining_glass',(.08,.16,.18)),('dining_sign',(.15,.14,.12))]:
        scene.add_material(mat,(*rgb,1),roughness=.63)


def build(scene,outline):
    mesh=scene.create_mesh('B04047_Juyuan')
    f=Face((-174,758.15),(-173,758.15))
    def bar(mat,l,r,d,w,h0,h1):
        f.bar(mesh,mat,l,r,d,w,h0,h1)
    def windows(l,r,d,y,n,h):
        bar('dining_glass',l,r,d,.14,y,y+h)
        for i in range(n+1):
            t=l+i*(r-l)/n
            bar('ashlar',t-.034,t+.034,d+.1,.078,y,y+h)
        bar('ashlar',l,r,d+.1,.08,y+h*.75,y+h*.75+.066)
    # Preserve the side returns and the surveyed irregular back wall.
    core=outline.difference(box(-194,757,-154,761.3))
    add_extruded_polygon(mesh,core,.09,12.55,'dining_cladding','cream_stone')
    edges=list(orient(core,sign=1).exterior.coords)
    for p,q in zip(edges,edges[1:]):
        side=Face(p,q)
        if side.width<10 or max(p[1],q[1])<762:
            continue
        bays=max(1,round(side.width/4))
        for j in range(bays):
            t=(j+.5)*side.width/bays
            for level in range(3):
                h=1.13+level*3.91
                side.bar(mesh,'dining_glass',t-1.36,t+1.36,.04,.11,h,h+2)
                side.bar(mesh,'cream_stone',t-.043,t+.043,.1,.11,h,h+2)
                side.bar(mesh,'cream_stone',t-1.45,t+1.45,.17,.39,h-.1,h+.04)
    add_flat_polygon(mesh,'granite_path',APRON,.157,uv_scale=.23)
    for level in range(3):
        y=level*3.91
        windows(-20,20,-3.03,y+.32,32,3.22)
        bar('cream_stone',-20,20,-1.47,3.49,y+.11,y+.33)
        if level:
            bar('dining_screen',-20,20,.05,.052,y+1.22,y+1.298)
            for i in range(127):
                u=-19.85+.314*i
                bar('dining_screen',u,u+.024,.05,.036,y+.32,y+1.23)
        for s in [-1,1]:
            windows(min(16*s,19.6*s),max(16*s,19.6*s),-.21,y+1,3,1.99)
    for u in [-20,-16,-8,0,8,16,20]:
        bar('ashlar',u-.28,u+.28,.12,.73,.18,12.7)
    bar('dining_cladding',-20,20,-1.43,3.91,11.62,13.18)
    bar('ashlar',-20.2,20.2,-1.55,4.32,13.18,13.33)
    bar('cream_stone',-10,10,1.78,3.38,3.5,3.73)
    for sign in [-1,1]:
        for bay in range(3):
            x=sign*(1.68+bay*2.4)
            bar('dining_glass',x-1.16,x+1.16,.032,.14,.32,3.38)
            for dx in (-1.15,0,1.15):
                bar('ashlar',x+dx-.04,x+dx+.04,.13,.09,.33,3.43)
            for dx in [-.135,.135]:
                bar('champagne',x+dx-.02,x+dx+.02,.22,.052,.96,1.86)
            bar('rostrum_red',x-1.14,x+1.14,.182,.016,1.24,1.29)
            bar('ashlar',x-1.16,x+1.16,.156,.14,2.74,2.83)
            bar('ceiling_light',x-.59,x+.59,2.41,.17,3.448,3.51)
        bar('ashlar',sign*4-3.72,sign*4+3.72,1.09,1.6,.155,.24)
    for sign in [-1,1]:
        u=24*sign
        bar('dining_cladding',u-4,u+4,-4.13,8.22,12.53,15.54)
        roof=box(-174+u-4.3,757.78,-174+u+4.3,766.71)
        add_pitched_hip_roof(mesh,roof,15.54,'dark_rib','ashlar',max_rise=1.7)
        for i in range(4):
            windows(u-1.07,u+1.07,.11,.88+i*3.76,2,2.46)
        for j in range(2):
            for t in [-3.15,3.15]:
                bar('dining_screen',u+t-.25,u+t+.25,.1,.24,13.14+j*1.26,13.65+j*1.26)
        x=24.44*sign
        bar('dining_screen',x-2.72,x+2.72,.37,.53,3.3,11.1)
        l,r=x-2.62,x+2.62
        a,b,c,d=[vertex(f.xy(t,.65),y) for t,y in [(l,3.46),(r,3.46),(r,10.94),(l,10.94)]]

        mesh.add_triangles('dining_sign',np.array([a,b,c,a,c,d]),np.tile([0,0,1.],(6,1)),
                           np.array([(0,0),(1,0),(1,1),(0,0),(1,1),(0,1)]))
        # Open centre aisle, twin shallow shelters and parking lines.
        x=sign*17.8
        bar('metal_roof',x-9.8,x+9.8,6.04,4.1,2.71,2.89)
        for j in range(-2,3):
            t=x+j*4.81
            bar('ashlar',t-.063,t+.063,6.39,.125,.15,2.71)
            add_box(mesh,'dorm_rail',f.xy(t,4.03),f.xy(t,8.05),.12,2.61,2.74)
        for j in range(-10,11):
            t=x+j*.895
            for near in [4.4,10.85]:
                add_box(mesh,'court_line',f.xy(t,near),f.xy(t,near+2.16),.035,.16,.165)
    return 17.24
