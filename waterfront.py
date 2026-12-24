"""Qingzhi river walk. Plan coordinates are east/south in metres, like the camera."""
from math import ceil
import numpy as np
from shapely.geometry import LineString, Point
from geom_builder import add_box

# Ordered from the teaching side towards the bend of the central garden.
# The university's six-site diagram establishes the bank. Turns and platform
# dimensions are inferred from the water layer and photographs.
GUIDE = [(375,400.32),(375,421),(370,434),(354,434),(335,439),(319,437),
         (304,437),(282,435),(268,429),(249,411),(233,398),(214,386),
         (195,376),(178,370),(162,357),(152,349),(129,347),(107,346),
         (93,342),(81.84,338.28)]


def path():
    pts=np.asarray(GUIDE,float)
    for _ in range(3):
        blend=np.empty((len(pts)*2,2))
        blend[0],blend[-1]=pts[0],pts[-1]
        blend[1:-1:2]=pts[:-1]*.75+pts[1:]*.25
        blend[2:-1:2]=pts[:-1]*.25+pts[1:]*.75
        pts=blend
    arc=LineString(pts)
    return np.array([arc.interpolate(t).coords[0] for t in np.linspace(0,arc.length,ceil(arc.length/2.12)+1)])


AXIS=path()
CLEAR=LineString(AXIS*[1,-1]).buffer(3.36).union(Point(335,-439).buffer(10))



def register(scene):
    for mat,rgb in [('river_boards',(.43,.237,.133)),('river_rail',(.10,.076,.065)),
                    ('river_edge',(.28,.143,.074))]:
        scene.add_material(mat,(*rgb,1),roughness=.63)


def build(scene):
    mesh=scene.create_mesh('Qingzhi_Walk')
    tangent=np.gradient(AXIS,axis=0)
    tangent/=np.linalg.norm(tangent,axis=1)[:,None]
    # The left edge faces the water. The projecting bay is part of the
    # continuous deck, so neither a guardrail nor a seam crosses its entrance.
    normal=np.stack([tangent[:,1],-tangent[:,0]],axis=1)
    distance=np.r_[0,np.cumsum(np.linalg.norm(np.diff(AXIS,axis=0),axis=1))]
    bay=np.clip((12-np.abs(distance-distance[np.argmin(abs(AXIS[:,0]-335))]))/6,0,1)
    left=AXIS+normal*(1.96+bay[:,None]*4.05)
    right=AXIS-normal*1.96
    height=.286
    levels=height-np.maximum(0,1-np.minimum(distance,distance[-1]-distance)/3.8)*.117

    def en(p):
        return p[0],-p[1]

    def post(p,w,h,bottom,mat):
        x,y=en(p)
        add_box(mesh,mat,(x-w*.5,y),(x+w*.5,y),w,bottom,h)

    for i in (0,-1):
        add_box(mesh,'river_edge',en(left[i]),en(right[i]),.068,.065,levels[i]+.002)
    for i,(a,b) in enumerate(zip(AXIS,AXIS[1:])):
        p,q,r,s=left[i],left[i+1],right[i+1],right[i]
        start,end=levels[i:i+2]
        verts=np.array([(p[0],start,p[1]),(q[0],end,q[1]),(r[0],end,r[1]),(s[0],start,s[1])])
        order=[0,2,1,0,3,2]
        assert np.cross(verts[2]-verts[0],verts[1]-verts[0])[1]>0
        u,v=distance[i:i+2]/2.4
        uv=np.array([[(3.92+bay[i]*4.05)/4,u],[(3.92+bay[i+1]*4.05)/4,v],[0,v],[0,u]])
        mesh.add_triangles('river_boards',verts[order],np.tile([0.,1.,0.],(6,1)),uv[order])
        for side,edge in enumerate((left,right)):
            x,y=edge[i],edge[i+1]
            add_box(mesh,'river_edge',en(x),en(y),.14,.072,min(start,end)+.006)
            if i%3==0:
                post(x,.25,start,.012,'ashlar')
            if i<2 or i>=len(AXIS)-3 or (side and distance[i]>190):
                continue
            post(x,.096,1.45,height,'river_rail')
            if i==len(AXIS)-4 or (side and distance[i+1]>190):
                post(y,.096,1.45,height,'river_rail')
            add_box(mesh,'river_rail',en(x),en(y),.125,1.346,1.437)
            add_box(mesh,'river_rail',en(x),en(y),.054,.408,.463)
            # Warm strip recessed into the inside face of the wooden handrail.
            inset=(1 if side else -1)*.051
            add_box(mesh,'lamp_glow',en(x+normal[i]*inset),en(y+normal[i+1]*inset),.03,1.313,1.349)
            count=ceil(np.linalg.norm(y-x)/.165)
            for j in range(1,count):
                post(x+(y-x)*j/count,.024,1.349,.46,'river_rail')
    return AXIS.round(3).tolist()
