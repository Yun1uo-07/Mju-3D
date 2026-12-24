"""Single-file offline floor viewer. Source rings and game reconstruction have separate keys."""
import json,base64
from pathlib import Path
from shapely.geometry import Polygon
from shapely.ops import polylabel
d=json.loads(Path('check/mapping076.json').read_text(encoding='utf8'))
# The top three floors of the clock tower are shell-only in the renderer.
# Display the original rings in the viewer without adding playable rooms.
import sys
sys.path.insert(0,str(Path.cwd().parent))
import export_campus_3d as campus
meta=json.loads(Path('output/campus_meta.json').read_text(encoding='utf8'))
aligned=meta['indoor_buildings']['04001']['alignment']
def tower(layer,lv):
 features=json.loads(Path('../data',layer,'04001.json').read_text(encoding='utf8'))['features']
 f=next(f for f in features if f['properties']['level']==lv)
 g=campus.apply_rigid_to_geom(campus.geojson_to_metric_shape(f['geometry']),aligned)
 return f['properties'].get('no'),[[[round(x,2),round(-y,2)] for x,y in g.exterior.coords]]
for lv in (7,8,9):
 no,room=tower('rooms',lv)
 d['04001']['levels'].append(dict(level=lv,floor=tower('floors',lv)[1],rooms=[[no,room]]))
for b in d.values():
 for level in b['levels']:
  for r in level['rooms']:
   p=max((Polygon(a) for a in r[1]),key=lambda p:p.area)
   c=polylabel(p.buffer(0),tolerance=.12)
   r.extend([round(c.x,2),round(c.y,2),round(min(1.38,max(.65,c.distance(p.boundary)*.6)),2)])
shots=[('gate','致强田径场 · 入口'),('fence','致强田径场 · 路侧'),('one','1A · 一层'),('two','2B · 一层'),('three','3A · 一层'),('stairs','3B · 折返楼梯'),('turn','3B · 休息平台'),('upper','3A · 三层')]
links=''.join('<figure><img alt="'+name+'" src="data:image/jpeg;base64,'+base64.b64encode(Path('preview-pages/walk076b-'+key+'.jpg').read_bytes()).decode()+'"><figcaption>'+name+'</figcaption></figure>' for key,name in shots)
page="""<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>闽大同游 · 教学楼对照</title>
<style>
body{font:15px system-ui,sans-serif;margin:auto;padding:16px;max-width:1080px;color:#173f38;background:#f4f6f2} header,nav,footer{display:flex;align-items:center;flex-wrap:wrap;gap:9px}header{justify-content:space-between}h1{font-size:22px}button,input,select,a{font:inherit;background:white;border:1px solid #b5c9c2;padding:.52em .85em;border-radius:9px;color:inherit;text-decoration:none} button,select{cursor:pointer}button[aria-pressed=true],a{background:#145f53;color:white}svg{width:100%;height:62vh;min-height:360px}article{margin:14px 0;background:#fff;border-radius:16px;border:1px solid #dae2de;overflow:auto}text{text-anchor:middle;dominant-baseline:central;font-weight:600;pointer-events:none}p{line-height:1.7;color:#45635b}small{margin-right:14px}i{display:inline-block;width:12px;height:12px;border:1px solid #647f78;vertical-align:-1px;margin-right:6px;border-radius:3px}
section{display:grid;grid-template-columns:1fr 1fr;gap:15px}figure{margin:0}img{width:100%;border-radius:10px}figcaption{padding:5px 0 8px}#note{font-weight:600;margin-top:16px}input{width:140px}g.room{cursor:pointer}g.room:hover path{fill:#f8cf83} @media(max-width:690px){section{grid-template-columns:1fr}svg{min-width:650px;height:460px}}
</style>
<header><h1>闽大同游 · 教学楼对照</h1><a href="MJU-Life.html">打开漫游 ↗</a></header>
<nav><div id="build"></div><select id="level" aria-label="楼层"></select><form><input type="search" placeholder="输入门牌，如 1A101" aria-label="房间号"><button>查找</button></form><button id="zoom">放大</button></nav>
<div id="note" aria-live="polite"></div><p id="basis"></p><article><svg viewBox="0 0 150 150" aria-label="楼层平面"></svg></article>
<footer><small><i style="background:#d2ebe2"></i>楼板及公共空间</small><small><i style="background:#edf0ef"></i>项目房间轮廓</small><small><i style="background:#006bba"></i>游戏门洞</small><small><i style="background:#f2b765"></i>游戏折返梯</small><small>↑ 北</small></footer>
<p>按项目的楼层、房间及梯段图层绘制。蓝点和橙色楼梯表示本版游戏中的位置。这里只画室内楼梯，未标蓝点的房间暂未确认独立通道。3A104 等重复编号按原数据保留。1 号楼 7 至 9 层是钟楼体量。此图供模型核对。</p>
<h2>现场反馈 · 游戏画面</h2><section>SHOTS</section>
<script>
const data=DATA, $=s=>document.querySelector(s), svg=$('svg'), level=$('#level'),note=$('#note')
let mid='04001',lv=1,sel=''
const el=(t,attrs,parent=svg,text='')=>{const node=document.createElementNS(svg.namespaceURI,t);for(const [a,b]of Object.entries(attrs))node.setAttribute(a,b);node.textContent=text;parent.append(node);return node}
const path=r=>r.map(p=>'M'+p.join('L')+'Z').join('')
function draw(){
 svg.replaceChildren()
 const b=data[mid],l=b.levels.find(x=>x.level===lv)
 document.querySelectorAll('#build button').forEach(e=>e.setAttribute('aria-pressed',e.dataset.id===mid))
 level.replaceChildren(...b.levels.map(v=>new Option(v.level+' 层',v.level,false,lv===v.level)))
 const p=l.floor.flat(),xs=p.map(q=>q[0]),ys=p.map(q=>q[1]),x=Math.min(...xs),y=Math.min(...ys)
 svg.setAttribute('viewBox',[x-4,y-4,Math.max(...xs)-x+8,Math.max(...ys)-y+8].join(' '))
 el('path',{d:path(l.floor),fill:'#d2ebe2',stroke:'#3f7563','stroke-width':.23,'fill-rule':'evenodd'})
 for(const [id,rings,x,y,size] of l.rooms){
   const g=el('g',{class:'room'})
   el('path',{d:path(rings),fill:id===sel?'#81c7ff':'#edf0ef',stroke:'#58796c','stroke-width':.106,'fill-rule':'evenodd'},g)
   el('text',{x,y,'font-size':Math.min(size,Math.max(.68,10/(id||'').length)),fill:'#203d39'},g,id||'')
   g.onclick=()=>{sel=id;draw()}
 }
 for(const [i,no,x,z,u,v] of b.doors)if(i===lv){
  el('circle',{cx:x,cy:z,r:.39,fill:'#006bba'})
  el('path',{d:'M'+x+','+z+'l'+u*.93+','+v*.93,stroke:'#006bba','stroke-width':.19})
 }
 if(lv<=6)for(const {label,x,z,width:w,sign:s} of b.cores){
  el('rect',{x:x-w/2,y:z+Math.min(0,4.5*s),width:w,height:4.5,fill:'#f2b765',stroke:'#9a5c1f','stroke-width':.12})
  el('text',{x,y:z+2.25*s,'font-size':.93,fill:'#633e14'},svg,label)
 }
 const basis=b.cores.map(c=>c.label+' '+(c.near.length===6?'六层都有邻近梯段':c.near.length?'仅 '+c.near.join('、')+' 层有邻近梯段':'按楼板和房间间隙推定')).join('　·　')
 $('#basis').textContent=lv>6?'钟楼上部只做外观。':basis+(mid==='04001'?'　·　钟楼连廊仅接 3 至 5 层，2 层与 6 层待核。':'')
 const count=l.rooms.filter(r=>r[0]===sel).length
 note.textContent=mid.at(-1)+' 号楼 · '+lv+' 层　'+(sel?sel+(count>1?'　同号 '+count+' 处':''):(b.doors.filter(q=>q[0]===lv).length+' 个游戏门洞'))
}
for(const id of Object.keys(data)){
 const b=document.createElement('button');b.textContent=id.at(-1)+' 号楼';b.dataset.id=id
 b.onclick=()=>{mid=id;lv=Math.min(lv,6);sel='';draw()};$('#build').append(b)
}
level.onchange=()=>{lv=+level.value;sel='';draw()}
$('form').onsubmit=e=>{
 e.preventDefault()
 const q=$('input').value.toUpperCase().trim()
 for(const [id,b] of Object.entries(data))for(const l of b.levels)if(q&&l.rooms.some(r=>r[0]===q)){mid=id;lv=l.level;sel=q;draw();return}
 note.textContent='没有找到这个门牌，请核对楼号和分区。'
}
$('#zoom').onclick=()=>{const big=svg.style.width==='180%';svg.style.width=big?'':'180%';svg.style.height=big?'':'110vh';$('#zoom').textContent=big?'放大':'还原'}
draw()
</script></html>"""
Path('dist/教学楼对照.html').write_text(page.replace('SHOTS',links).replace('DATA',json.dumps(d,ensure_ascii=False,separators=(',',':')).replace('</','<\\/')),encoding='utf8')
