"""Make a local, self-contained field reference from the same ENU data as the viewer."""
import json
from pathlib import Path
from html import escape
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union
from shapely.affinity import affine_transform, rotate
from export_campus_3d import DEFAULT_DATA_DIR, align_floors, geojson_to_metric_shape
from geom_builder import iter_polygons
from academic import TEACH, COURTS, LAB
from promenades import passage_floors
from crossings import avenue
import west_bank
from road_network import BYPASSES, carriageway, OVERHEAD
from math import cos, sin, radians

ROOT = Path(__file__).parent
DATA = Path(DEFAULT_DATA_DIR)
OUT = ROOT / "dist"


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def draw(shape, fill, stroke="none", width=.32):
    parts = []
    for p in iter_polygons(shape.simplify(.12)):
        for ring in [p.exterior,*p.interiors]:
            parts.append("M"+" ".join(f"{x:.2f},{-y:.2f}" for x,y in ring.coords)+"Z")
    return f'<path fill-rule="evenodd" d="{"".join(parts)}" fill="{fill}" stroke="{stroke}" stroke-width="{width}"/>'


def table(head, rows):
    return '<div class="scroll"><table><thead><tr>'+''.join(f'<th>{h}</th>' for h in head)+'</tr></thead><tbody>'+''.join(
        '<tr>'+''.join(f'<td>{val}</td>' for val in row)+'</tr>' for row in rows)+'</tbody></table></div>'


def link(view, text):
    return f'<a target="_blank" rel="noopener" href="漫游闽大.html#{view}">{escape(text)} ↗</a>'


def report():
    meta = read(ROOT/"output/campus_meta.json")
    buildings = {item["mapid"]:item for item in meta["buildings"]}
    raw = {f["properties"]["mapid"]:geojson_to_metric_shape(f["geometry"])
           for f in read(DATA/"buildings.geojson")["features"]}
    def layer(file):
        return unary_union([geojson_to_metric_shape(f["geometry"]) for f in read(DATA/file)["features"]])
    roads, water = layer("roadArea.geojson"), layer("water.geojson")
    spans = meta["crossings"]
    assert len({b["id"] for b in spans})==len(spans)
    shapes = {}
    rows = []
    for b in spans:
        line = LineString([(x,-z) for x,z in b["axisXZ"]])
        poly = line.buffer(b["width"]/2,cap_style=2)
        pending = b["kind"]=="pending"
        if not pending:
            assert all(not poly.intersects(o) for o in shapes.values())
            assert all(not water.contains(Point(p)) for p in line.coords)
            shapes[b["id"]]=poly
        overlap = poly.intersection(roads).area/poly.area
        if b['id']=='zhishan':
            bridge_lanes = line.buffer(3.5, cap_style=2)
            overlap = bridge_lanes.intersection(roads).area / bridge_lanes.area
            assert overlap>.99
        if b["id"].startswith(("gate-","plaza-")) and b["kind"]=="road":
            assert overlap>.99
        if b["id"].endswith("-walk"):
            cover="中轴铺装"
        else:
            cover="待核" if pending else f"{overlap:.1%}"
        size = "保留路面" if pending else f'{b["length"]:.1f} × {b["width"]:.1f}'
        rows.append([b["name"], f"{line.centroid.x:.1f} / {-line.centroid.y:.1f}", size,cover,b["basis"]])

    def bridge_map(d,key,name):
        c,s = cos(radians(36)),sin(radians(36))
        x,y = avenue(0,d)
        bounds=Polygon([avenue(u,d+t) for u,t in [(-40,-28),(40,-28),(40,28),(-40,28)]])
        def local(shape):
            return affine_transform(shape.intersection(bounds),[c,s,-s,c,-c*x-s*y,s*x-c*y])
        base = draw(local(water),"#91ced6")+draw(local(roads),"#c3c6b8")
        for code,poly in shapes.items():
            if code.startswith(key):
                base += draw(local(poly),"#fff5ce" if code.endswith("walk") else "#53736e","#174d44",.25)
        labels=''.join(f'<text x="{u}" y="1">{label}</text>' for u,label in [(-21,"西"),(20,"东")])
        return f'''<figure><svg viewBox="-40 -28 80 56" style="background:#dfebcf">{base}
        <g text-anchor="middle" fill="white" font-size="3">{labels}</g>
        <text text-anchor="middle" fill="#204b3c" font-size="2.7">步道</text>
        <path stroke="#183e36" d="M-36 24h10" stroke-width=".45"/><text x="-36" y="23" font-size="2.3">10 m</text>
        </svg><figcaption>{link("bridges" if key=="gate" else "plazaBridge",name)}</figcaption></figure>'''

    def route_map(key, name, points, width, height, track=False):
        route = LineString([(x, -z) for x,z in points])
        x0,y0,x1,y1 = route.bounds
        x, y = (x0+x1-width)/2, -(y0+y1+height)/2
        clip = box(x,-y-height,x+width,-y)
        assert clip.contains(route)
        scale = width/350
        layers = draw(water.intersection(clip),"#91ced6")
        if key == 'zhishan':
            layers += draw(west_bank.channel(route).difference(water),"#b2e4e9")
        layers += draw(roads.intersection(clip),"#bfc7b9")
        layers += draw(unary_union(list(raw.values())).intersection(clip),"#d8b691")
        if track:
            t = meta["tracks"][key]
            # The centre of lane four is half a lane inside the track centre.
            inner = Polygon(route).buffer(-3.5*t['lane_width'])
            layers += draw(inner.buffer(t['lanes']*t['lane_width']),"#cd7252")
            layers += draw(inner,"#81b776")
        line = " ".join(f"{a:.2f},{b:.2f}" for a,b in points)
        colour = "#fff3cd" if track else "#12605b"
        layers += f'<polyline points="{line}" fill="none" stroke="{colour}" stroke-width="{scale*(1.8 if track else 4)}" stroke-linejoin="round"/>'
        for (cx,cz),fill in [(points[-1],"#fff"),(points[0],"#e9a331")]:
            layers += f'<circle cx="{cx}" cy="{cz}" r="{scale*5}" fill="{fill}" stroke="#18473f" stroke-width="{scale*1.5}"/>'
        tick = 20 if track else 40
        layers += f'<g transform="translate({x+width-68*scale} {y+height-14*scale}) scale({scale})"><rect x="-6" y="-23" width="66" height="30" rx="4" fill="white" opacity=".93"/><path stroke="#23493e" fill="none" stroke-width="2" d="M0 -5V0H{tick/scale}V-5"/><text fill="#23493e" font-size="12" y="-8">{tick} m</text></g>'
        return f'<figure><svg role="img" aria-label="{name}路线" viewBox="{x} {y} {width} {height}" style="background:#dfebcf">{layers}</svg><figcaption>{link(key,name)}　{route.length:.1f} 米</figcaption></figure>'

    html = '''<!doctype html><html lang="zh-CN"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1"><title>闽江大学 · 桥位、教学楼与图书馆校核</title>
    <style>
    *{box-sizing:border-box}body{background:#f3f6f1;color:#203e37;margin:auto;max-width:1080px;padding:24px;
    font:16px/1.76 "Microsoft YaHei UI",sans-serif}header,section{margin-bottom:20px;padding:clamp(16px,4vw,36px);
    background:white;border-radius:20px}header{background:#0e5148;color:#f2f7e9}h1,h2,h3{line-height:1.35;margin:0 0 .55em}
    small{letter-spacing:.13em;color:#d4e4b7}p{margin:.5em 0 1em}figure{margin:0;min-width:0}svg{display:block;width:100%;border-radius:11px}
    a{color:#087468;text-underline-offset:.25em;display:inline-block}header a{color:#f5dc9b}.pair,.trio{display:grid;grid-template-columns:repeat(2,1fr);gap:18px}
    .trio{grid-template-columns:repeat(3,1fr)}figcaption{text-align:center;margin:10px auto 16px}
    table{width:100%;border-collapse:collapse;font:14px/1.6 "Microsoft YaHei UI",sans-serif;
    font-variant-numeric:tabular-nums;white-space:nowrap}th,td{text-align:left;padding:9px 12px;border-bottom:1px solid #e3ebe5}
    th{background:#e8f2ed}tr:nth-child(even){background:#f7faf6}.scroll{overflow:auto;margin:1em 0}
    .note{font-size:14px;color:#59716a}button{border:none;background:#eef3ed;border-radius:8px;
    padding:9px 17px;font-size:15px;cursor:pointer;color:#11463b}button[aria-pressed=true]{background:#136754;color:white}
    nav{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:16px}
    @media(max-width:680px){body{padding:10px;font-size:15px}.pair,.trio{grid-template-columns:1fr}h1{font-size:25px}h2{font-size:20px}}
    </style><header><small>MINJIANG UNIVERSITY　/　校本部</small><h1>桥位、教学楼与图书馆校核</h1>
    <p>点图下的地名可以进入相应三维视角。与「漫游闽大.html」放在同一目录即可离线查看。</p>'''
    html+=link("overview","打开三维校园")+'</header><section><h2>01　从南门走向芙蓉广场</h2>'
    html+='<p>两处过水段各保留两侧车道和一条中央步道。图中上方朝广场，浅蓝为原水面，灰色为道路面。原图在部分路面处留有断口。</p><div class="pair">'
    html+=bridge_map(382.9,"gate","靠南门的过水段")+bridge_map(257.5,"plaza","靠广场的过水段")+'</div>'
    html+='<p>另可查看 '+link("gardenBridge","中央花园步桥")+' 和 '+link("adminBridge","行政楼西南桥")+'。下列六幅桥面按水口和路面推定，三创段分两幅。现场可能是桥或涵，尚未核实。</p>'
    html+='<p>'+'　'.join(link(b["id"],b["name"]) for b in spans if b["estimated"])+'</p>'
    curve = next(b['axisXZ'] for b in spans if b['id']=='zhishan')
    html+='<h3>新图书馆与青芝河</h3><p class="note">上方朝北。金点为出发位置，白点为终点。浅青色表示根据航拍估算的西岸水面。两图比例不同。</p><div class="pair">'
    html+=route_map('zhishan','至善桥',curve,320,240)
    html+=route_map('boardwalk','群芳栈道',meta['plan']['boardwalk'],352,264)+'</div>'
    html+='<p>'+link('zhishan','至善桥')+'采用图书馆西侧弯道中线。重叠率按 7 米车行带计算，模型总宽含两侧步道。跨度、桥下水线与灯杆间距均为估算。</p>'
    html+='<p>'+link('boardwalk','群芳栈道')+'沿钟楼一侧河岸进入花园，参照校方位置图和日夜照片建模。图上规划的木栈道与模型过水段分别统计，桥底及净高待核对。</p>'
    html+=table(["模型位置","中心 X / Z（米）","桥面长 × 宽（米）","与道路重叠","定位依据"],rows)
    html+='''<p class="note">中心坐标以项目原点为零，X 向东，Z 向南。长宽为建模取值，不含引坡。重叠率取桥面与 roadArea 的相交面积除以桥面面积，仅反映图层配合程度。名称按附近地标标识，尚未核对正式桥名。</p></section>
    <section><h2>02　教学楼分层</h2><p>用首层轮廓配准各楼，所有楼层共用同一旋转和平移。浅灰显示首层外轮廓，绿色为所选楼层，红棕色为钟楼。上方为北，各楼按同一比例绘制。</p>
    <nav>'''+''.join(f'<button aria-pressed="{"true" if lv==1 else "false"}" data-f="{lv}">{lv} 层</button>' for lv in range(1,7))+'''</nav><div class="trio">'''
    details = []
    for mid in TEACH:
        b=meta["indoor_buildings"][mid]
        floors,align=align_floors(read(DATA/"floors"/(mid+".json")),raw[mid])
        assert abs(b["alignment"]["aligned_iou"]-align["aligned_iou"])<.0001
        court=Polygon([(x,-z) for x,z in COURTS[mid]])
        g=unary_union(floors[1])
        from export_campus_3d import apply_rigid_to_geom
        rooms=[(f["properties"],apply_rigid_to_geom(geojson_to_metric_shape(f["geometry"]),align))
               for f in read(DATA/"rooms"/(mid+".json"))["features"] if f["properties"]["level"]==2]
        passage_floors(mid,floors,{2:rooms})
        x0,y0,x1,y1=g.bounds
        html+=f'<figure><svg viewBox="{(x0+x1)/2-83} {-(y0+y1)/2-78} 166 156" style="background:#f4f6f1">'+draw(g,"#d4ddd7")
        for lv in range(1,7):
            outline=unary_union(floors[lv]).difference(court)
            assert abs(outline.area-b["footprint_m2"][str(lv)])<1
            html+=f'<g data-level="{lv}" style="display:{"inline" if lv==1 else "none"}">'+draw(outline,"#79b9a2","#135044")+'</g>'
        if mid=="04001":
            html+=draw(unary_union(floors[7]),"#be522e")
        html+='</svg><figcaption>'+link(mid,f'教学楼 {mid[-1]} 号')+f'　{align["aligned_iou"]:.1%}</figcaption></figure>'
        details.append([mid[-1]+" 号楼",*[f'{b["footprint_m2"][str(i)]:,.0f}' for i in range(1,7)],b["named_room_count"]])
    html+='''</div><script>for(const b of document.querySelectorAll('button'))b.onclick=()=>{
      for(const x of document.querySelectorAll('button'))x.setAttribute('aria-pressed',String(x===b));
      for(const g of document.querySelectorAll('g[data-level]'))g.style.display=g.dataset.level===b.dataset.f?'inline':'none';
    }</script>'''
    html+=table(["模型轮廓（㎡）","1 层","2 层","3 层","4 层","5 层","6 层","房间记录"],details)
    html+='''<p class="note">楼名旁的百分比是原首层和校内楼栋图形的交并比。表内面积扣除了估算的露天内院及架空区域，未扣楼梯洞口。房间记录含公共设施，同名记录可能重复。这些数值不能作建筑面积或教室数量统计。</p>'''
    html+='<p>三栋主楼均按六层表现，层高暂取 3.3 米。'+link("clock","1 号楼钟楼")+' 在 7–9 层各有约 49 ㎡ 的轮廓。两段风雨连廊下方架空，上方保留三层房间。钟楼与 1B 之间预留车道。1、2 号楼局部大厅在 2、4 层有记录，3 层缺失，仅补外墙。</p>'
    html+='''<p>楼翼层次参考 <a href="https://www.minhou.gov.cn/xjwz/zwgk/ghjh/zxgh/202309/P020230918609339823541.pdf">2023 年校园总平面图</a>，钟楼参考 <a href="https://idec.mju.edu.cn/4247/list.htm">学校风光图集</a>。内院边线、门窗、色彩和标高仍需现场核实。</p></section>
    <section><h2>03　实验实训大楼</h2>'''
    lab=buildings[LAB]["training"]
    pdf="https://www.minhou.gov.cn/xjwz/zwgk/ghjh/zxgh/202309/P020230918609341442764.pdf"
    html+='<p>'+link(LAB,'实验实训大楼')+f' 采用 <a href="{pdf}#page=78">设计方案第 78 页剖面</a>。图上的 1# 属于实训中心项目，与教学楼 1 号分开建模。模型以室外地坪为零，方案的首层比室外高 0.30 米。</p>'
    html+=table(["位置","设计标高（米）","距地面（米）","设计建筑面积（㎡）","模型外轮廓（㎡）","设计功能"],
        [[f"{i+1} 层",f"{lab['design_levels_m'][i]:.2f}",f"{lab['deck_elevations_m'][i]:.2f}",
          f"{lab['design_areas_m2'][i]:,.2f}",f"{lab['footprint_m2'][str(i+1)]:,.1f}",lab['functions'][i]]
         for i in range(8)]+[["主屋面","35.30","35.60","348.95","—","观景平台与用房"],["机房顶板","38.90","39.20","—","—","—"]])
    html+=f'<p>面积与功能来自<a href="{pdf}#page=85">第 85 页功能划分表</a>。外轮廓面积含部分挑空和平台，与设计建筑面积口径不同。按<a href="{pdf}#page=72">第 72 页平面</a>留出八层约 {lab["terrace_m2"]:.0f} ㎡ 退台，窗带参考<a href="{pdf}#page=74">第 74–77 页立面</a>，具体窗宽与材料按比例估算。</p>'
    html+='''<p class="note">第 9 层图中有电梯机房等屋面用房，按独立体块处理。这里采用设计标高，未取得竣工实测。仅绘制地上外观。</p></section>
    <section><h2>04　新图书馆与步行路线</h2>'''
    floors,_=align_floors(read(DATA/"floors/04063.json"),raw["04063"])
    passage_floors("04063",floors,{})
    def local(shape):
        return rotate(shape,-34,origin=(0,0)).intersection(box(-106,-23,101,86))
    html+='<p>面向图书馆，左侧为西区，右侧为东区。绿色为首层楼板，深灰为道路，虚线为模型中可步行的路线。两条跨路连廊从车道上方通过。</p>'
    html+='<figure><svg viewBox="-106 -86 207 109" style="background:#edf2e6" role="img" aria-label="图书馆一层与跨路连廊俯视图">'
    html+=draw(local(roads),"#687780")+draw(local(unary_union(floors[1])),"#98cdb7","#306756")
    for mid in ["04064","04065"]:
        html+=draw(local(raw[mid]),"#c8d8da","#436c72")
    html+='''<path d="M-10.5 17V-78M-39 -47.75H31" stroke="#af4825" stroke-dasharray="2 1.2" stroke-width="1.1"/>
    <path d="M-102 -7.6H95" stroke="#ffdc81" stroke-dasharray="3 1.3" stroke-width="1.3"/>
    <g font-size="5.2" text-anchor="middle" font-weight="bold" fill="#123a33">
    <text x="-56" y="-51">西区</text><text x="47" y="-51">东区</text><text x="24" y="-39">大厅</text>
    <text x="-10.5" y="-30" stroke="#edf2e6" stroke-width="2" paint-order="stroke">博学广场</text>
    <text x="-42" y="10">外侧柏油路</text><text x="22" y="16">书形雕塑</text></g>
    <rect x="-14" y="18" width="7" height="3" fill="#984633"/></svg></figure>'''
    html+='<p>'+link("boxue","博学广场")+'　'+link("libraryLobby","从西区穿过广场到东区大厅")+'　'+link("libRoad","沿外侧车道走")+'</p>'
    html+='''<p>中部开口、东西分区和服务台位置参照<a href="https://lib.mju.edu.cn/3702/list.htm">图书馆楼层导览图</a>。一、二层中部留空，三层保留文化长廊。柱距、门洞、楼梯与跨路净高依据照片和通行需要估算。图中校内道路范围取自原始面数据。</p>'''
    html+='<p>教学楼临中央花园一侧按现场反馈改为灰色石材，配红色嵌带。'+link("gallery","1、2 号楼风雨连廊")+' 和 '+link("gallery23","2、3 号楼风雨连廊")+' 均可横穿。'+link("road1b","1B 旁的柏油路")+' 沿校内步行路网补绘，模型宽约 6.1 米。</p>'
    html+='<p>'+link("04013","闽院酒店")+' 按楼层数据分为四层和六层两翼。入口、檐口及景石按<a href="https://hotels.ctrip.com/hotels/11159537.html">酒店外观照</a>估算，仅建外观。</p>'
    html+='''<p class="note">立面及绿化参考<a href="https://www.720yun.com/vr/576jz7hkkk9">校园全景漫游</a>与现场截图。点击地名后可选择第三人称漫游，从对应位置出发。</p></section>
    <section><h2>05　全景与三维模型对照</h2>
    <p>校本部的六处航拍可以旋转查看。左列打开三维模型，右列打开同一区域的实景。校方在线图库需联网，请在菜单中选择对应位置。</p>'''
    comparisons=[
        ("gate","南门","校名墙、草地和两侧车道。可比较不同时间的校门。","92287307"),
        ("furong","芙蓉广场","水岸线、旗台和进入广场的方向","92287306"),
        ("chime","晨磬广场","环形步道、灰石路面和教学楼前绿化","77843751"),
        ("libraryCourt","图书馆前庭","两侧蓝顶八角楼、花坛和外侧车道","77843754"),
        ("04051","新华都商学院","主楼、两翼和院落关系","77843755"),
        ("04043","综合体育馆","弧形屋面、入口和双跨球场顶棚","1780386153"),
        ("04051","商学院正门","小方窗、柱廊、石材分缝和门前台阶","78164771"),
        ("boxue","新图书馆","书形雕塑、拱廊与首层中央开口","78073053")]
    def view_link(i):
        if (OUT/"校园全景图库.html").is_file():
            return f'<a href="校园全景图库.html#{i}" target="_blank" rel="noopener">查看实景 ↗</a>'
        return '<a href="https://www.720yun.com/vr/576jz7hkkk9" target="_blank" rel="noopener">校方全景菜单 ↗</a>'
    html+=table(["三维模型","对照内容","全景照片"],[
        (link(k,label),note,view_link(i))
        for k,label,note,i in comparisons])
    html+='<p>'+'　'.join(link(key,title) for key,title in [
        ('04011','融侨文体中心'),('residence','学生公寓四区'),('mingda','明达 5 号楼'),
        ('dormCourt','明达社区内院'),('rideRoad','1B 路口')])+'</p>'
    html+='<p>在 1B 路口按 F 上车或下车，也可点「骑行挑战」沿田径场一侧穿过四道光门。明达 5 号楼入口参考校方全景 48，其余宿舍的立面和外廊方向按同类建筑估算。</p>'
    corrected=[escape(b['name']) for b in buildings.values() if b.get('courtyard')]
    html+='<p>公寓上层数据有矩形跨越内院的情况。以下楼栋按总图轮廓保留院落。'+ '、'.join(corrected)+'。</p>'
    html+='''<p class="note">全景取自校方地图关联的公开漫游菜单，另含其他校区及室内场景。三维模型限校本部。屋面弧度、标高、树位、铺装及立面比例按照片和视频估算，部分实景拍摄时间比现状早。</p></section>
    <section><h2>06　校内道路与架空通道</h2>
    <p>两图比例相同，上方为北。灰色是原图路面，绿色是调整后的道路，米色是设备用房。两处弯道根据房屋轮廓和可用空地推定，实际转弯位置待核对。</p><div class="pair">'''
    solid = unary_union([g for mid,g in raw.items() if mid not in OVERHEAD])
    updated = carriageway(roads,solid)
    for (old,new,half),name in zip(BYPASSES,["排涝站","综治实训大楼东设备房"]):
        center = old.union(new).envelope.centroid
        window = center.buffer(36, cap_style=3)
        x,y,r,t = window.bounds
        assert new.distance(solid) > half and updated.covers(new)
        html+=f'<figure><svg role="img" aria-label="{name}旁道路" style="background:#eaf1e6" viewBox="{x} {-t} {r-x} {t-y}">'
        html+=draw(roads.intersection(window),"#b6bbc0")
        html+=draw(updated.intersection(window),"#458579")
        html+=draw(new.buffer(.11),"#fff")
        html+=draw(solid.intersection(window),"#f3d7ac","#935e3d")
        html+=f'<g transform="translate({x+3} {-y-3})"><rect x="-1" y="-5" width="14" height="6" fill="#ffffff" opacity=".9"/>'
        html+='<path stroke="#163f35" stroke-width=".35" fill="none" d="M0 -1 V0 H10 V-1"/><text x="5" y="-1.6" font-size="2.6" fill="#143834" text-anchor="middle">10 m</text></g>'
        html+=f'</svg><figcaption>{name}旁　模型路宽约 {half*2:.1f} 米</figcaption></figure>'
    html+='</div><p>点地名进入漫游，再按 F 骑行。青芝河步桥可选第三人称，沿花园石径前往晨磬广场。</p>'
    html+='<p>'+'　'.join(link(key,label) for key,label in [
        ("pumpBend","排涝站弯道"),("haixiaPass","海峡教学楼连廊下"),("fumoPass","福墨教学楼连廊下"),
        ("adminPass","行政楼院内通道"),("gardenBridge","青芝河步桥")])+'</p>'
    html+='''<p class="note">楼间架空和行政楼雨棚净高按模型估算。按 K 拍照时，文件名中的 X、Z 为人物位置或俯视焦点，以米计。</p></section>
    <section><h2>07　三处田径场</h2><p>点击场名进入校园，选择「跑一圈」。跑圈路线沿第四道中线，圈长为模型路线长度，和比赛距离有区别。</p>'''
    html+='<p class="note">下图比例相同，上方朝北。金点是起跑位置，浅黄色为跑圈线路。</p><div class="trio">'
    html+=''.join(route_map(k,t['name'],t['loop'],170,214,True) for k,t in meta['tracks'].items())+'</div>'
    html+=table(["位置","分道","模拟一圈","场地识别"],[
        [link(key,t["name"]),str(t["lanes"]),f'{t["length"]:.1f} 米',
        {"field":"东区 · 草地大场、弯道三角草坪","zhiyuan":"西区 · 红色主席台与蓝色座席、跳远区","aien":"北区 · 三峰膜棚、灰色阶梯看台"}[key]]
        for key,t in meta["tracks"].items()])
    html+='''<p class="note">依据校图场地面和白线拟合弯道。主席台参考校运会、法学院运动会及定向赛照片。球网、灯位、座椅和棚顶的尺寸为估算。</p></section>
    <section><h2>08　现场补拍清单</h2>
    <ol><li>优先拍三创双幅、图书馆附楼西侧、图书馆北侧、西门旁与花园北水口。从岸边斜拍桥底或涵洞，再从路面拍两端接坡。至善桥可补南北两端各一张。</li>
    <li>再拍教学楼。每栋各拍正面全景、转角、入口楼号和内院。补一张能看清连廊底部和楼层交接的侧照，钟楼最好拍到塔顶。</li>
    <li>用手机 1× 横拍，留原图。注明站在哪里、面朝哪里。有一处已知尺寸就附上，例如地砖边长或两根栏杆立柱的间距。避开人脸、车牌和个人信息。</li></ol></section></html>'''
    OUT.mkdir(exist_ok=True)
    (OUT/"校园校核表.html").write_text(html,encoding="utf-8")
    print(f"Verified {len(spans)} crossing decks and 18 teaching-floor outlines.")


if __name__=="__main__":
    report()
