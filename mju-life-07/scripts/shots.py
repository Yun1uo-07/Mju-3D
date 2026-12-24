"""Offline field notes. No location, camera or networking permission."""
import json,math
from pathlib import Path
root=Path(__file__).resolve().parents[1]
m=json.loads((root/'output/campus_meta.json').read_text(encoding='utf8'))
p=m['plan'];q=m['quarters']
data={b['mapid']:b for b in m['buildings']}
groups=[('青芝河与钟楼',(220,278,253,258),['west','fork','end','east']),('松园与立德、毓英',(178,-211,426,331),['04044',*['040'+str(k) for k in range(14,22)]]),('篁园、梅园与行合',(-204,-546,536,399),['04045','04046',*['040'+str(k) for k in range(22,28)]]),('博览与求实',(-235,-616,340,248),['04028','04029','04030','04031','04032','04033','04034','04036']),('菊园、明达与人才公寓',(-348,-917,305,365),['04047','04056','04035','04037','04038','04039','04057','04058'])]
special={'west':(289,427,'西端上栈道','拍清木板在哪里开始，旁边是不是石路。'),'fork':(318,430,'贴岸段','向东拍木板与林下铺地的接缝。'),'end':(365,432,'东段起点','沿岸拍栏杆和路面高差。'),'east':(424,464,'东端出口','沿栈道向路口拍，再从路口回拍入口和护栏。')}
def path(line):
 return 'M'+' '.join(f'{x:.1f},{z:.1f}' for x,z in line)
def page(i,title,rect,ids):
 x,z,w,h=rect
 def inside(a,b):return x-12<a<x+w+12 and z-12<b<z+h+12
 markup=''
 for k,fill,stroke,width in [('water','#a5d6dd','none',0),('buildings','#d0c8b7','#b7ae96',.7),('roads','none','#fafafa',5.3),('paths','none','#fff',2.6)]:
  d=''.join(path(poly)+('Z' if fill!='none' else '') for poly in p[k] if any(inside(*v) for v in poly))
  markup+=f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{width}"/>'
 if i==0:
  for k,color in [('promenade','#ad9778'),('boardwalk','#a8602c')]:
   markup+=f'<path fill="none" d="{path(p[k])}" stroke="{color}" stroke-width="3.4" stroke-dasharray="5 2"/>'
  markup+='<text x="369" y="324" font-size="9" fill="#473e2c">钟楼</text>'
 rows=''
 for j,k in enumerate(ids,1):
  if k in special:xx,zz,name,desc=special[k]
  else:
   xx,_,zz=data[k]['center']
   name=q[k]['name']
   tip={'04044':'正门和右侧窗带，退后拍全挑檐。','04045':'橙色框两侧、车道和台阶同框。','04046':'左侧楼梯落点、弧形店面和旁边的路。','04047':'拍两侧塔楼、雨棚及车位，留出中间通道。','04056':'门厅已有全景，优先拍台阶两侧与内院。'}
   desc=tip.get(k,'先拍楼号和门前道路，再拍侧面外廊、阳台或转角。')
  radius=w*.034
  markup+=f'<g role="button" tabindex="0" data-id="{k}" transform="translate({xx} {zz})"><circle r="{radius}" fill="#07594e" stroke="white" stroke-width="{w*.004}"/><text y="{radius*.359}" fill="white" font-size="{radius*1.09}" text-anchor="middle">{j}</text></g>'
  rows+=f'<label id="stop-{k}"><input value="{k}" type="checkbox"><span>{j:02}　{name}<small>{desc}</small></span></label>'
 return f'<section hidden><h2>{title}</h2><svg viewBox="{x} {z} {w} {h}">{markup}</svg><footer>↑ 北　·　点数字找清单　·　示意位置，现场为准</footer>{rows}</section>'
head="""<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>闽大同游 · 补拍路线</title>
<style>body{max-width:610px;margin:20px auto 60px;background:#f8f8f3;color:#123e37;padding:0 16px;font-family:system-ui,sans-serif}h1{font-size:25px;margin:6px 0}p,small,footer{line-height:1.55;color:#536962;font-size:14px}small{display:block;margin-top:4px}header{display:flex;justify-content:space-between;align-items:center;font-size:14px}nav{display:flex;position:sticky;top:0;padding:12px 0;background:#f8f8f3;gap:4px}button{flex:1;border-radius:9px;padding:11px 3px;font-size:14px;color:#164e44;background:#e4eae4;border:none}button.on{background:#07594e;color:#fff}h2{font-size:20px}svg{border-radius:14px;width:100%;background:#dfead9}footer{text-align:center;font-size:12px;padding:5px 0 10px}g{cursor:pointer}label{scroll-margin-top:76px;display:flex;align-items:center;padding:13px 8px;gap:10px;border-bottom:1px solid #dce4de}label:has(:checked){opacity:.6}input{width:22px;height:22px;accent-color:#087060;flex-shrink:0}label:focus-within{background:#edf1df}</style>
<header>闽大同游　/　外景记录<b id="count"></b></header><h1>先拍栈道两端和临水侧</h1>
<p>有空再沿途拍食堂和住处，不必专程走完。图上虚线是游戏推定位置。找不到就拍实际入口和附近楼号，附一张地图标点截图，别照着虚线找路。</p>
<p>手机 1× 横拍原图即可。每处先拍一张带路口的远景、正面和左右斜角。行人和车辆不影响判断，有遮挡就横移几步补一张。避开正脸、车牌、宿舍内景和门禁信息。</p>
<nav>"""+''.join(f'<button>{t}</button>' for t in ['栈道','东区','二三堂','博览','明达'])+'</nav>'
tail="""<script>
const all=s=>[...document.querySelectorAll(s)]
function show(i){all('button').forEach((b,n)=>b.classList.toggle('on',i===n));all('section').forEach((s,n)=>s.hidden=i!==n)}
all('button').forEach((b,i)=>b.onclick=()=>show(i))
function tally(){document.getElementById('count').textContent=all('input:checked').length+' / '+all('input').length}
all('input').forEach(el=>{try{el.checked=localStorage.getItem('mju-shot-'+el.value)==='1'}catch{}el.onchange=()=>{try{localStorage.setItem('mju-shot-'+el.value,el.checked?'1':'0')}catch{}tally()}})
all('g').forEach(el=>{el.onclick=()=>{const target=document.getElementById('stop-'+el.dataset.id);target.scrollIntoView({block:'center'});target.querySelector('input').focus({preventScroll:true})};el.onkeydown=e=>{if(e.key==='Enter')el.onclick()}})
tally();show(0)
</script></html>"""
(root/'dist/补拍路线.html').write_text(head+''.join(page(i,*g) for i,g in enumerate(groups))+tail,encoding='utf8')
