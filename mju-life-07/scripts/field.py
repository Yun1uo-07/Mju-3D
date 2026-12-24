from pathlib import Path
import json,csv,base64,re
from io import BytesIO
from PIL import Image
root=Path(__file__).resolve().parents[1]
meta=json.loads((root/'output/campus_meta.json').read_text(encoding='utf8'))
def image(name,w=960):
    src=Image.open(root/'preview-pages'/(name+'.jpg'))
    src.thumbnail((w,round(w*760/1320)))
    mem=BytesIO();src.save(mem,'JPEG',quality=86)
    return 'data:image/jpeg;base64,'+base64.b64encode(mem.getvalue()).decode('ascii')
sites=[
 ('gallery','1B 至 C 区连廊','04001','先拍两侧楼体连在一起的全宽，再在柱间朝两个方向各拍一次。补拍柱脚和石板路交界，最好能看见一个完整开间。'),
 ('teachingOne','1 号楼内街','04001','站在树池之间正对拱门。向左右各走几步，露出被树遮住的柱子，进拱门后回头补一张。'),
 ('road1b','1B 旁柏油路','04001','在路口拍到黑色车道、石板路、路缘石和楼侧面，再朝田径场方向沿路拍。'),
 ('gallery23','2、3 号楼之间','04002','将两栋楼的转角、顶层连廊和底下通道同时入镜，重点拍能不能直接穿行。'),
 ('teachingThree','3 号楼楼梯间','04003','拍楼梯间大玻璃和两侧立面。走到楼背面拍后墙和低层楼翼。'),
 ('clock','钟楼与檐口','04001','从远处拍到塔顶和塔底。再从侧面拍与主楼怎么相接。'),
 ('boxue','图书馆正立面','04063','从博学广场正中拍一张含屋顶的全景。左右各走十几步，拍清挑檐、拱顶、楼梯和平台。'),
 ('libraryLobby','图书馆首层通廊','04063','从外面拍入口净空，走到中段再往两边各拍一张。补导视牌、天花和门套近景。'),
 ('libRoad','图书馆外侧柏油路','04063','在步道上拍两个方向。把空中连廊、桥头和车道边线放在同一张图里。')]
locs={'04001':'1B、C 连廊、钟楼','04002':'二三号楼接头和背立面','04003':'楼梯间、拱廊、背面','04063':'架空层、双向外阶和侧路','04042':'工科 A 外墙与入口','04040':'工科 B 设备层和后墙','04041':'工科 C 门厅和连廊','04010':'行政楼前庭与入口','04011':'文体中心屋面与入口','04043':'体育馆顶棚和场地连接','04012':'旧馆两侧楼体及门厅','04044':'第一食堂入口及服务面','04045':'第二食堂转角和入口','04046':'第三食堂入口和雨棚','04047':'第四食堂侧面和入口','04013':'闽院酒店入口与长立面'}
rows=[]
for b in meta['buildings']:
    mid=b['mapid'];style=b['style']
    priority='先拍' if mid in {'04001','04002','04003','04063'} else '第二批' if mid in locs or style in ['dorm','college','lab'] else '顺路'
    part=locs.get(mid,{'dorm':'入口楼号、阳台、空调外机、楼梯和楼间距','admin':'屋檐、窗格、台阶与入口道路','lab':'楼梯间、设备区与楼间连廊','college':'入口、窗墙比例与转角','sport':'看台与球场交界'}.get(style,'公共道路可见的入口、转角、屋顶轮廓'))
    method='独立精修，可进，局部估算' if priority=='先拍' else ('有室内，示意' if b.get('has_indoor') else '原校园外观，细节待核')
    rows.append([mid,b['name'],priority,part,method,round(b['center'][0],2),round(b['center'][2],2)])
rows.sort(key=lambda x: (['先拍','第二批','顺路'].index(x[2]),x[0]))
with open(root/'全校实拍索引.csv','w',encoding='utf-8-sig',newline='') as f:
    wr=csv.writer(f);wr.writerow(['编号','名称','补拍顺序','重点拍摄位置','当前依据','X 米','Z 米']);wr.writerows(rows)
html="""<!doctype html><html lang=zh-CN><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>闽大同游 · 现场取景册</title>
<style>*{box-sizing:border-box}body{margin:0;background:#f5f4ed;color:#173e36;font:15px/1.7 system-ui,'Microsoft YaHei'}main{margin:auto;max-width:940px;padding:24px 16px 80px}h1{font-size:28px;margin:0 0 8px;letter-spacing:.03em}h2{font-size:21px;margin:24px 0 6px}small{color:#486f5f;letter-spacing:.07em;font-weight:600}p{margin:6px 0 12px}.card,section{background:#fff;border:1px solid #e0e5db;border-radius:16px;overflow:hidden}.card label{display:block;font-size:17px;font-weight:650;padding:12px 14px 0}.card p{padding:0 15px 6px}input{accent-color:#187760}input[type=checkbox]{width:19px;height:19px;vertical-align:middle;margin-right:8px}#list{display:grid;gap:13px;grid-template-columns:repeat(auto-fit,minmax(min(365px,100%),1fr))}img{display:block;width:100%}section{padding:15px;display:grid;grid-template-columns:1fr 1fr;gap:15px}canvas{width:100%;background:#eff5ec;border-radius:13px}input[type=search],select{width:100%;border:1px solid #ccdace;border-radius:10px;padding:11px 10px;font:inherit;background:white;color:inherit;margin-bottom:8px}#count{font-size:13px;float:right;background:#14695d;color:white;padding:4px 10px;border-radius:20px}#focus{padding:8px 0}b{color:#177460}aside{padding:15px;background:#e4ece1;border-radius:12px} @media(max-width:620px){section{grid-template-columns:1fr}canvas{max-height:340px;object-fit:contain}}</style>
<main><small>MINJIANG　/　FIELD NOTES</small><span id=count></span><h1>现场取景册</h1>
<p>时间有限，先拍 1B 连廊和新馆首层。下方都是游戏截图，实景若有差异请以现场为准。可以离线使用。</p>
<aside><b>一处先拍 4 张</b>　正面全景、左斜侧、右斜侧、走进通道后回头。手机用 1 倍主摄，走动换位置，保留原图。若想进一步重建局部，沿可通行路线每隔一两步拍一张，相邻画面约七成重叠，转角前后都拍。<br>路人和车不影响一般参考。被挡住的地方换个角度补拍，避免正脸、车牌、宿舍内部和非开放区域。若方便，可记下一块地砖或一扇门的宽度。文件夹按楼号和朝向命名。</aside>
<h2>第一批 · 九个视角</h2><div id=list></div>
<h2>其他位置 · 楼栋索引</h2><p>按楼名或编号检索定位。圆点是原校园数据的建筑中心，定位为示意，非实时导航。</p>
<section><canvas id=map width=820 height=820></canvas><div><input type=search id=search placeholder="搜索食堂、宿舍、工科楼…"><select id=sel></select><div id=focus></div><p>桥梁请从两岸各沿桥面拍一次，侧面再拍桥底和坡道。田径场从两个弯道拍看台、主席台和旁边的球场。</p><small>原始地理资料来自学校地图与 Mju-3D，个人现场核对用。勾选只保存在本机。</small></div></section>
</main><script>const data=DATA;
const $=id=>document.getElementById(id);
const count=()=>{$('count').textContent=document.querySelectorAll('input:checked').length+' / 9'};
for(const [id,title,mid,caption,url] of data.sites){
 const card=document.createElement('div');card.className='card';card.innerHTML='<img alt="'+title+'"><label><input type=checkbox>'+title+'</label><p>'+caption+'</p>';card.querySelector('img').src=url
 const b=card.querySelector('input');try{b.checked=localStorage.getItem('cam-'+id)==='1'}catch{}
 b.onchange=()=>{count();try{localStorage.setItem('cam-'+id,b.checked?'1':'0')}catch{}}
 $('list').append(card)
}
count()
function draw(){
 const row=data.rows.find(x=>x[0]===$('sel').value)
 const ctx=$('map').getContext('2d');ctx.clearRect(0,0,820,820)
 ctx.save();ctx.translate(410,410);ctx.scale(.41,.41)
 for(const [type,color] of [['water','#94c8d3'],['roads','#ffffff'],['buildings','#9eb5a6']]){
  ctx.fillStyle=ctx.strokeStyle=color
  for(const pts of data.plan[type]){ctx.beginPath();for(const [x,z] of pts)ctx.lineTo(x,z);if(type==='roads'){ctx.lineWidth=11;ctx.stroke()}else ctx.fill()}
 }
 if(row){ctx.strokeStyle='#fff';ctx.lineWidth=10;ctx.fillStyle='#c24826';ctx.beginPath();ctx.arc(row[5],row[6],30,0,Math.PI*2);ctx.fill();ctx.stroke()}
 ctx.restore();ctx.fillStyle='#215548';ctx.font='bold 30px system-ui';ctx.fillText('↑ 北',34,56)
 $('focus').textContent=row?row[2]+' · '+row[1]+'。建议拍'+row[3]+'。'+row[4]:'没有匹配的楼栋'
}
function filter(){const q=$('search').value.trim().toLowerCase();$('sel').replaceChildren(...data.rows.filter(x=>(x[0]+x[1]+x[3]).toLowerCase().includes(q)).map(x=>new Option(x[0]+' · '+x[1],x[0])));draw()}
$('sel').onchange=draw;$('search').oninput=filter;filter()
</script></html>"""
doc={'sites':[[*s,image('final-'+s[0],820)] for s in sites],'rows':rows,'plan':{k:meta['plan'][k] for k in ['water','roads','buildings']}}
(root/'现场取景册.html').write_text(html.replace('=DATA;','='+json.dumps(doc,ensure_ascii=False)+';'),encoding='utf8')
print('field notes',len(rows))
