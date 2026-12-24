


def build_zhishan(mesh,b):
    """Swept section, including both approaches, for the S-curve west of the library."""
    guide=np.asarray(b['line'].coords)
    tangent=np.gradient(guide,axis=0)
    tangent/=np.linalg.norm(tangent,axis=1)[:,None]
    guide=np.vstack([guide[0]-RAMP*tangent[0],guide,guide[-1]+RAMP*tangent[-1]])
    tangent=np.vstack([tangent[0],tangent,tangent[-1]])
    normal=np.stack([tangent[:,1],-tangent[:,0]],axis=1)
    station=np.r_[0,np.cumsum(np.linalg.norm(np.diff(guide,axis=0),axis=1))]
    half=b['width']*.5
    height=.435
    def pt(i,d):
        return guide[i]+d*normal[i]
    def strip(mat,i,left,right,h0,h1):
        def v(j,d,h):
            x,y=pt(j,d)
            return [x,h,-y]
        # North-facing guide: walk from the west side to the east, then north.
        pts=np.array([v(i,left,h0),v(i,right,h0),v(i+1,right,h1),v(i+1,left,h1)])
        uv=np.array([[d*.18,station[j]*.18] for d,j in [(left,i),(right,i),(right,i+1),(left,i+1)]])
        norm=np.cross(pts[1]-pts[0],pts[2]-pts[0])
        norm/=np.linalg.norm(norm)
        idx=[0,1,2,0,2,3]
        mesh.add_triangles(mat,pts[idx],np.tile(norm,(6,1)),uv[idx])
    for i in range(len(guide)-1):
        ramp=i==0 or i==len(guide)-2
        h0=.125 if i==0 else height
        h1=.125 if i==len(guide)-2 else height
        strip('road_asphalt',i,-half,half,h0,h1)
        if i%3==1 and not ramp:
            strip('road_marking_yellow',i,-.072,.072,h0+.009,h1+.009)
        # White warning diamonds and expansion joints visible from above.
        if i in (12,88):
            center = pt(i,1.74 if i==12 else -1.74)
            for a in [-1,1]:
                for c in [-1,1]:
                    add_box(mesh,'road_marking',center+.48*a*normal[i],
                            center+1.35*c*tangent[i],.105,height+.003,height+.012)
        if i in (5,31,57,83,96):
            add_box(mesh,'ashlar',pt(i,-3.64),pt(i,3.64),.105,height+.001,height+.006)
        if not ramp:
            add_box(mesh,'ashlar',guide[i]-.05*tangent[i],guide[i+1]+.05*tangent[i+1],10.64,.117,.336)
        for side in [-1,1]:
            d=side*3.48
            strip('road_marking',i,d-.052,d+.052,h0+.01,h1+.01)
            lo,hi=sorted((3.71*side,half*side))
            strip('bridge_deck',i,lo,hi,h0+(.017 if i==0 else .122),h1+(.017 if i==len(guide)-2 else .122))
            if ramp:
                continue
            d=side*(half-.18)
            p,q=pt(i,d),pt(i+1,d)
            add_box(mesh,'limestone',pt(i,side*4.535),pt(i+1,side*4.535),1.66,.236,.553)
            add_box(mesh,'bridge_rail',p,q,.161,.696,1.314)
            add_box(mesh,'bridge_rail',p,q,.245,1.312,1.396)
            add_box(mesh,'bridge_rail',p-.133*tangent[i],p+.133*tangent[i],.284,.53,1.61)
            if i==len(guide)-3:
                add_box(mesh,'bridge_rail',q-.133*tangent[i],q+.133*tangent[i],.284,.53,1.61)
            if i%9==4:
                up=tangent[i]
                pole=pt(i,side*5.06)
                add_box(mesh,'lamp_pole',pole-.074*up,pole+.074*up,.148,.55,6.28)
                add_box(mesh,'lamp_pole',pole,pt(i,side*4.02),.093,6.11,6.23)
                add_box(mesh,'lamp_glow',pt(i,side*4.0),pt(i,side*4.53),.245,6.01,6.117)
                # Twin red pennants carried by the lamp posts in the aerial photo.
                for k in [-1,1]:
                    add_box(mesh,'rostrum_red',pole+k*.115*up,pole+k*.606*up,.036,3.47,4.45)
                    add_box(mesh,'champagne',pole,pole+k*.67*up,.044,4.45,4.49)
                    add_box(mesh,'champagne',pole+k*.115*up,pole+k*.606*up,.052,3.54,3.57)
        if i%11==4:
            add_box(mesh,'ashlar',pt(i,-4.21),pt(i,4.21),1.18,.01,.19)
