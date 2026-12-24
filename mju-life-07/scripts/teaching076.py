"""Rebuild teaching interiors using the original Mju room rings, not search POIs.
Run from mju-life-07. Plan coordinates on disk are east/north, here (+x,+z) = east/south.
"""
import json, sys, math, argparse
from pathlib import Path
import numpy as np
from shapely.geometry import Point, Polygon, LineString
from shapely.ops import unary_union
from shapely.prepared import prep
from shapely import STRtree
from dataclasses import dataclass,asdict
from recess import jobs, rewrite
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT.parent))
import export_campus_3d as campus
from geom_builder import add_box,iter_polygons
from academic import TEACH

# Start at the open edge facing the main corridor. +s goes towards the turn.
# Dimensions include landing. None of the 2D plan attributes gives a riser height.
@dataclass
class Core:
    label:str
    x:float
    z:float
    sign:int
    width:float=3.0
    def point(self,u,s):
        return self.x+self.sign*u,-self.z-self.sign*s
    def rect(self,l,r,a,b):
        return Polygon([self.point(l,a),self.point(r,a),self.point(r,b),self.point(l,b)])
    @property
    def hole(self):
        w=self.width/2
        return self.rect(-w,w,0,4.5)
    @property
    def approach(self):
        return self.rect(-1.25,1.25,-1.52,0)

CORES={
 '04001':[Core('1A',347.24,258.34,-1), Core('1B',380.43,310.12,1,2.88)],
 '04002':[Core('2A',379.07,145.33,1,2.86), Core('2B',386.63,193.83,1)],
 '04003':[Core('3A',233.18,39.25,1), Core('3B西',293.12,81.33,-1,3.38), Core('3B东',325.15,81.04,-1,3.34)]
}
def read(path):
    return json.loads(Path(path).read_text(encoding='utf-8-sig'))

def beam(mesh,mat,a,b,w,h):
    # Oriented box with a true continuous slope, including the underside of both flights.
    d=np.subtract(b,a);v=d/np.linalg.norm(d)
    r=np.cross(v,[0,1,0]);r/=np.linalg.norm(r)
    n=np.cross(r,v)
    span=np.array([d*.5,r*w*.5,n*h*.5])
    center=(np.array(a)+b)*.5
    pos=[]; normals=[]
    for i in range(3):
        for side in (1,-1):
            face=span[i]*side; normal=face/np.linalg.norm(face)
            j=span[(i+1)%3];k=span[(i+2)%3]
            if np.dot(np.cross(j,k),face)<0:j=-j
            pos.extend(center+face+np.array([-j-k,j-k,j+k,-j-k,j+k,-j+k]))
            normals.extend([normal]*6)
    mesh.add_triangles(mat,np.asarray(pos),np.asarray(normals))

from courts077 import Survey

class Layout(Survey):
    def __init__(self,mid,old):
        self.mid=mid; self.cores=CORES[mid];self.old=old
        self.doors=[];self.count=[];self.plans=[];self.snap=[]
    def fit_stairs(self,stairs,floors,rooms):
        self.floors=floors;self.rooms=rooms
        for c in self.cores:
            hits=sorted(k for k in stairs if any(p.intersection(c.hole.buffer(.24)).area>.45 for _,p,_ in stairs[k]))
            for lv in range(1,7):
                deck=unary_union(floors[lv])
                for shape in (c.hole,c.approach):
                    assert deck.buffer(-.15).covers(shape),(c,lv,'edge',shape.difference(deck).area)
                    assert not any(shape.buffer(.13).intersects(p) for _,p in rooms[lv]),(c,lv,'room')
            self.snap.append(dict(**asdict(c),near=hits))
        return {lv:[({},c.hole,c) for c in self.cores] for lv in range(1,6)}, []
    def level(self,lv,poly):
        self.lv=lv
        # An opening of 1.04m eliminates the 10-30cm slivers between traced room outlines.
        # Retain actual hall floor only; check the outward-facing side, not the shared edge.
        self.shaft=unary_union([c.hole.buffer(.12) for c in self.cores])
        lit=poly.difference(self.shaft)
        clear=unary_union([g for g in iter_polygons(lit.buffer(-.52,quad_segs=3)) if g.area>10]).buffer(.522,quad_segs=3)
        self.clear=prep(clear)
        self.aprons=prep(lit)
        room_polys=[p for pr,p in self.rooms[lv]]
        self.room_tree=STRtree(room_polys)
        previous=[r for r in self.old if r['level']==lv and r['door']]
        def near_other(r):
            p=Point(r['door'][0],-r['door'][2])
            return len(self.room_tree.query(p.buffer(.33),predicate='intersects'))>1
        self.count.append(dict(level=lv,rooms=len(room_polys),old=len(previous),
                              narrow=sum(near_other(r) for r in previous),placed=0))
        self.plans.append((lv,unary_union(self.floors[lv]),clear))
        return clear
    def door(self,sp,props,ext):
        # The field survey shows three open galleries between the 1B wing and
        # clock shaft. Neither the void under the bridge nor its roof is an aisle.
        if self.mid=='04001' and props.get('no') in ('1B210','1B606'):
            return None
        best=None
        chain=list(sp.exterior.coords)
        for i,(a,b) in enumerate(zip(chain,chain[1:])):
            vx,vy=b[0]-a[0],b[1]-a[1];L=math.hypot(vx,vy)
            if L<1.16:continue
            tx,ty=vx/L,vy/L
            def at(t,d):return (a[0]+tx*t+ty*d,a[1]+ty*t-tx*d)
            w=min(1.42,L-.22)
            lo=w/2+.1
            # Prefer a complete wall facing a public aisle, with space on both sides of the threshold.
            for t in dict.fromkeys([L/2,lo+.14,L-lo-.14,*np.arange(lo,L-lo,.58)]):
                if t<lo or t>L-lo:continue
                if not self.clear.contains(Point(at(t,.78))):continue
                if not self.aprons.covers(Polygon([at(t+s,d) for s,d in [(-.48,.13),(.48,.13),(.48,1.14),(-.48,1.14)]])):continue
                if ext and LineString([at(t-w/2,0),at(t+w/2,0)]).intersects(ext):continue
                if not sp.covers(LineString([at(t-.4,-.75),at(t+.4,-.75)])):continue
                depth=sum(self.clear.contains(Point(at(t,d))) for d in (1.55,2.1,2.7))
                through=sum(self.clear.covers(LineString([at(t,1.25),at(t+dist,1.25)])) for dist in [-7,-3,3,7])
                score=min(L,3.2)+.38*depth+1.1*w+2.6*through-abs(t-L/2)/L
                # Preserve a view down the corridor. Long stretches of parallel
                # doors are on the inside face of each classroom bar.
                if str(props.get('no',''))[1:2] in ('A','B') and abs(tx)>.95:
                    along=1 if props['no'][1]=='A' else -1
                    line={'04001':(260.6,308.1),'04002':(143.9,191.35),'04003':(38,85.4)}[self.mid][along==-1]
                    if abs(-at(t,1.32)[1]-line)<1.8:
                        score+=10-min(abs(t-L/2),1)
                if self.mid=='04001' and 329.8 < -at(t,0)[1] <330.4:
                    score+=15-7*abs(376.8-at(t,0)[0])
                if best is None or score>best[0]:
                    best=(score,(i,t-w/2,t+w/2,at(t,0)),(ty,tx),t)
                    if depth==3 and through==4 and t==L/2:break
        if best is None:return None
        hit=best[1];x,n=hit[3];dx,dz=best[2]
        self.doors.append([self.lv,props.get('no') or props.get('name'),round(x,3),round(-n,3),round(dx,5),round(dz,5)])
        self.count[-1]['placed']+=1
        return hit

    def sidelight(self,mesh,pr,a,b,y,room,hit):
        if not hit or str(pr.get('no',''))[1:2] not in ('A','B','C') or room.area<24:return []
        length=math.dist(a,b)
        if length<2.32:return []
        u,v=(b[0]-a[0])/length,(b[1]-a[1])/length
        def pt(t,d=0):return a[0]+u*t+v*d,a[1]+v*t-u*d
        t=length*.5
        if not self.clear.covers(LineString([pt(t-.91,.72),pt(t+.91,.72)])):return []
        # High lights bring a consistent rhythm without making private rooms transparent.
        if not self.aprons.covers(LineString([pt(t-.9,.18),pt(t+.9,.18)])):return []
        width=min(length-.74,2.26)
        l,r=t-width*.5,t+width*.5
        add_box(mesh,'glass_teal',pt(l),pt(r),.043,y+1.61,y+2.44)
        for z in [1.56,2.44]:
            add_box(mesh,'limestone',pt(l),pt(r),.188,y+z,y+z+.058)
        for i in (l+.032,t,r-.032):
            add_box(mesh,'cream_stone',pt(i-.03),pt(i+.03),.128,y+1.617,y+2.44)
        return [(l,r,1.56,2.498)]

    def guards(self,mesh,y):
        for c in self.cores:
            self.rim(mesh,c,y,True)
    def rim(self,mesh,c,y,top):
        w=c.width/2
        def rail(u,t,v,s):
            for h in (.49,.985):
                add_box(mesh,'handrail_metal',c.point(u,t),c.point(v,s),.048,y+h,y+h+.05)
            for f in np.linspace(0,1,math.ceil(math.hypot(u-v,t-s)/.65)+1):
                a=u*(1-f)+v*f;b=t*(1-f)+s*f
                add_box(mesh,'handrail_metal',c.point(a-.02,b),c.point(a+.02,b),.04,y,y+.985)
        if top:rail(-w,4.53,w,4.53)
        for k in [-1,1]:
            a=k*(w+.027)
            rail(a,0,a,4.5)
        if top:rail(-w,-.025,0,-.025)
    def build(self,mesh,mat,rail,poly,c,y0,y1):
        w=c.width/2
        def at(u,h,s):
            a,b=c.point(u,s)
            return [a,h,-b]
        h=(y1-y0)/20;run=2.9
        # Solid return wall and stringer bearings at the turn. Keep the corridor side open.
        add_box(mesh,'int_wall',c.point(-w,4.455),c.point(w,4.455),.085,y0,y1)
        for side in (-1,1):
            a=side*(w-.065)
            add_box(mesh,'limestone',c.point(a-.064,3.49),c.point(a+.064,3.49),.205,y0,y1)
        if self.lv==1:
            # Close the low wedge below the returning stair at ground level.
            add_box(mesh,'int_wall',c.point(.026,3.014),c.point(w-.014,3.014),.10,y0,y0+1.55)
            add_box(mesh,'int_wall',c.point(.026,3.716),c.point(.026,4.41),.09,y0,y0+1.5)
            add_box(mesh,'int_wall',c.point(-w+.046,3.016),c.point(-w+.046,4.41),.09,y0,y0+1.5)
            add_box(mesh,'int_wall',c.point(w-.046,3.016),c.point(w-.046,4.41),.09,y0,y0+1.5)
        if self.lv>1:self.rim(mesh,c,y0,False)
        landing=(y0+y1)/2
        add_box(mesh,'corridor_tile',c.point(-w,3.7),c.point(w,3.7),1.6,landing-.19,landing)
        for d in (1,-1):
            # Viewed from the hall, climb left, turn, return on the right.
            center=-w/2*d
            def s(f):return f*run if d>0 else (1-f)*run
            base=y0 if d>0 else landing
            beam(mesh,'floor_slab',at(center,base-.122,s(0)),at(center,base+10*h-.122,s(1)),w-.044,.135)
            for i in range(10):
                t=s((i+.5)/10)
                a,b=center-(w-.038)/2,center+(w-.038)/2
                y=base+(i+1)*h
                add_box(mesh,mat,c.point(a,t),c.point(b,t),.29,y-h-.104,y)
                add_box(mesh,'baseboard_dark',c.point(a+.06,t-.108*d),c.point(b-.06,t-.108*d),.022,y,y+.004)
            for u in (-d*.048,-d*(w-.075)):
                for t in np.linspace(.032,.968,6):
                    y=base+math.ceil(t*10)*h
                    add_box(mesh,rail,c.point(u-.018,s(t)),c.point(u+.018,s(t)),.036,y,y+.976)
                for hh in (.56,1.035):
                    beam(mesh,rail,at(u,base+hh,s(0)),at(u,base+10*h+hh,s(1)),.046,.052)
        return dict(id=c.label,steps=20,rise=h)

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('--plans',type=Path,default=Path('E:/Mju/web/data'))
    args=ap.parse_args()
    data=args.plans if args.plans.exists() else ROOT.parent/'data'
    path=ROOT/'output/campus_meta.json'
    meta=read(path); log={}
    original=read(ROOT.parent/'data/buildings.geojson')['features']
    base=ROOT/'check/teaching076';base.mkdir(exist_ok=True,parents=True)
    for mid in TEACH:
        for layer in ('floors','rooms','stairs'):
            k=Path(layer)/(mid+'.json')
            if read(data/k)!=read(ROOT.parent/'data'/k):raise ValueError(f'{k} changed, check alignment')
        poly=campus.geojson_to_metric_shape(next(f['geometry'] for f in original if f['properties']['mapid']==mid))
        b=next(v for v in meta['buildings'] if v['mapid']==mid)
        name='indoor_'+mid
        pathglb=base/(name+'.glb')
        # Persist the original door positions for repeatable comparisons.
        old=base/(mid+'-original.json')
        if not old.exists():
            old.write_text(json.dumps([r for r in meta['indoor_rooms'] if r['mapid']==mid]),encoding='utf8')
        layout=Layout(mid,read(old))
        report=campus.export_indoor_building(str(data),str(pathglb),mid,b,poly,campus.load_style(campus.DEFAULT_STYLE_PATH),circulation=layout)
        prior=meta['indoor_buildings'][mid]
        assert report['alignment']==prior['alignment'],(report['alignment'],prior['alignment'])
        rooms=report.pop('rooms');report.pop('stairs')
        assert len(rooms)+len(layout.unplaced)==len(layout.old)
        prior['unplaced']=layout.unplaced
        prior['named_room_count']=len(rooms)
        prior.update(report)
        prior['stair_cores']=layout.snap
        prior['door_axes']=layout.doors
        meta['indoor_rooms']=[r for r in meta['indoor_rooms'] if r['mapid']!=mid]+rooms
        log[mid]=dict(unplaced=layout.unplaced,counts=layout.count,cores=layout.snap,doors=layout.doors,levels=[])
        print(mid,layout.count,layout.snap,flush=True)
        for lv,floor,clear in layout.plans:
            def rings(g):
                return [[[round(x,2),round(-y,2)] for x,y in loop.coords] for p in iter_polygons(g.simplify(.04)) for loop in [p.exterior,*p.interiors]]
            log[mid]['levels'].append(dict(level=lv,floor=rings(floor),rooms=[[p.get('no'),rings(r)] for p,r in layout.rooms[lv]]))
    for mid in TEACH:
        name='indoor_'+mid
        rewrite(name,jobs[name],source=base)
    path.write_text(json.dumps(meta,ensure_ascii=False,separators=(',',':')),encoding='utf8')
    (ROOT/'check/mapping076.json').write_text(json.dumps(log,ensure_ascii=False),encoding='utf8')
if __name__=='__main__':main()
