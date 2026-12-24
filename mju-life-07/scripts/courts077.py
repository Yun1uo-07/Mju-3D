"""Survey overrides in the local east/south frame. Source floor and room rings stay intact."""
from shapely.geometry import box
from shapely.ops import unary_union
from geom_builder import add_box,add_extruded_polygon,iter_polygons
import academic

# Restrict the correction to the courts. Keep the lower halls outside the U,
# the projecting stair/service cores, the tower and the spans *between* buildings.
COURTS = {
    "04001": ((331.7,261.9,394,307.1),281.0,371.1),
    "04002": ((324.25,145.12,389.8,190.4),167.8,365.7),
}
def rect(x,z,X,Z):
    return box(x,-Z,X,-z)

class Survey:
    def open_court(self,mid,floors,rooms,mesh):
        self.unplaced=[]
        if mid=="04003":
            area=academic.open_court(mid,floors,rooms,mesh)
            # Trim the little return on the east face so one continuous line of
            # posts can support the slabs. The west face opens onto the old court.
            trim=rect(281.86,48.43,285.11,75.47)
            for lv,parts in floors.items():
                assert not any(p.intersection(trim).area>.02 for _,p in rooms[lv])
                floors[lv]=iter_polygons(unary_union(parts).difference(trim))
            return area
        bounds,z,x=COURTS[mid]
        void=max(iter_polygons(rect(*bounds).difference(unary_union(floors[4]))),key=lambda p:p.area)
        if mid=='04002':
            void=void.difference(rect(380.5,145,389,150.1))
        for lv in (1,2,3):
            keep=[]
            for pr,p in rooms[lv]:
                overlap=p.intersection(void).area
                if overlap < .25:
                    keep.append((pr,p))
                else:
                    assert overlap>p.area*.98,(pr['no'],overlap,p.area)
                    self.unplaced.append(dict(level=lv,no=pr['no'],reason='原图定位与实地反馈的内院空地冲突'))
            rooms[lv]=keep
            floors[lv]=[p for p in iter_polygons(unary_union(floors[lv]).difference(void)) if p.area>=1.]
            assert len(floors[lv])==1
        # Stone paving over the existing lawn, clipped to the ground-floor perimeter.
        cross=rect(322,z-1.86,412,z+1.86).union(rect(x-1.28,bounds[1],x+1.28,bounds[3]))
        walk=cross.difference(unary_union(floors[1])).intersection(rect(bounds[0],bounds[1],412,bounds[3]))
        for tile in iter_polygons(walk):
            if tile.area<5:continue
            add_extruded_polygon(mesh,tile,.065,.171,'limestone','sandstone')
            add_extruded_polygon(mesh,tile.buffer(-.105,join_style=2),.171,.181,'limestone','yzdm_plaza')
        return round(void.area,1)

    def open_edge(self,a,b):
        if self.mid!='04003':return False
        x,z=(a[0]+b[0])/2,-(a[1]+b[1])/2
        return (abs(x-281.86)<.32 and 48.42<z<75.5) or (abs(x-274)<.24 and 52.96<z<73.04)

    def arcade(self,mesh,lv,y0,y1):
        if self.mid!='04003':return
        for side,x,posts in [(1,281.65,[48.69,53.23,58.22,63.10,68.06,72.86,75.25]),
                             (-1,274.21,[53.23,58.22,63.10,68.06,72.86])]:
            def strip(mat,x,z,Z,w,lo,hi):
                add_box(mesh,mat,(x,-z),(x,-Z),w,y0+lo,y0+hi)
            height=y1-y0
            a,b=posts[0]-.21,posts[-1]+.21
            strip('sand_pillar',x,a,b,.458,height-.48,height-.22)
            strip('limestone',x+side*.06,a,b,.54,height-.22,height)
            for z in posts:
                strip('sand_pillar',x,z-.21,z+.21,.42,0,height-.48)
                strip('cream_stone',x,z-.248,z+.248,.496,height-.59,height-.48)
                if lv==1:
                    strip('baseboard_dark',x,z-.255,z+.255,.51,0,.36)
                    strip('limestone',x,z-.27,z+.27,.54,.36,.414)
            if lv==1:continue
            for left,right in zip(posts,posts[1:]):
                l,r=left+.21,right-.21
                strip('cream_stone',x,l,r,.21,0,.5)
                strip('limestone',x,l,r,.25,.50,.556)
                for h in [.665,1.03]:
                    strip('handrail_metal',x,l,r,.058,h,h+.052)
                n=round((r-l)/.47)
                for i in range(1,n):
                    t=l+(r-l)*i/n
                    strip('handrail_metal',x,t-.017,t+.017,.034,.556,1.03)
